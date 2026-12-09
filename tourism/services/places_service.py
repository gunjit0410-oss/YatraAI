import hashlib
import logging
import os
import urllib.parse
import requests
from django.conf import settings
from django.core.cache import cache
from django.db.models import Q

from tourism.models import TouristPlace

logger = logging.getLogger(__name__)

# Complete canonical list of all 28 Indian States and 8 Union Territories
INDIAN_STATES_AND_UTS = [
    # 28 States
    {"name": "Andhra Pradesh", "type": "State", "lat": 16.5062, "lng": 80.6480},
    {"name": "Arunachal Pradesh", "type": "State", "lat": 27.0844, "lng": 93.6053},
    {"name": "Assam", "type": "State", "lat": 26.1445, "lng": 91.7362},
    {"name": "Bihar", "type": "State", "lat": 25.5941, "lng": 85.1376},
    {"name": "Chhattisgarh", "type": "State", "lat": 21.2514, "lng": 81.6296},
    {"name": "Goa", "type": "State", "lat": 15.2993, "lng": 74.1240},
    {"name": "Gujarat", "type": "State", "lat": 23.0225, "lng": 72.5714},
    {"name": "Haryana", "type": "State", "lat": 29.0588, "lng": 76.0856},
    {"name": "Himachal Pradesh", "type": "State", "lat": 31.1048, "lng": 77.1734},
    {"name": "Jharkhand", "type": "State", "lat": 23.3441, "lng": 85.3096},
    {"name": "Karnataka", "type": "State", "lat": 12.9716, "lng": 77.5946},
    {"name": "Kerala", "type": "State", "lat": 9.9312, "lng": 76.2673},
    {"name": "Madhya Pradesh", "type": "State", "lat": 23.2599, "lng": 77.4126},
    {"name": "Maharashtra", "type": "State", "lat": 19.0760, "lng": 72.8777},
    {"name": "Manipur", "type": "State", "lat": 24.8170, "lng": 93.9368},
    {"name": "Meghalaya", "type": "State", "lat": 25.5788, "lng": 91.8933},
    {"name": "Mizoram", "type": "State", "lat": 23.7271, "lng": 92.7176},
    {"name": "Nagaland", "type": "State", "lat": 25.6751, "lng": 94.1086},
    {"name": "Odisha", "type": "State", "lat": 20.2961, "lng": 85.8245},
    {"name": "Punjab", "type": "State", "lat": 31.6340, "lng": 74.8723},
    {"name": "Rajasthan", "type": "State", "lat": 26.9124, "lng": 75.7873},
    {"name": "Sikkim", "type": "State", "lat": 27.3389, "lng": 88.6065},
    {"name": "Tamil Nadu", "type": "State", "lat": 13.0827, "lng": 80.2707},
    {"name": "Telangana", "type": "State", "lat": 17.3850, "lng": 78.4867},
    {"name": "Tripura", "type": "State", "lat": 23.8315, "lng": 91.2868},
    {"name": "Uttar Pradesh", "type": "State", "lat": 26.8467, "lng": 80.9462},
    {"name": "Uttarakhand", "type": "State", "lat": 30.3165, "lng": 78.0322},
    {"name": "West Bengal", "type": "State", "lat": 22.5726, "lng": 88.3639},
    # 8 Union Territories
    {"name": "Andaman and Nicobar Islands", "type": "Union Territory", "lat": 11.6234, "lng": 92.7265},
    {"name": "Chandigarh", "type": "Union Territory", "lat": 30.7333, "lng": 76.7794},
    {"name": "Dadra and Nagar Haveli and Daman and Diu", "type": "Union Territory", "lat": 20.3974, "lng": 72.8328},
    {"name": "Delhi", "type": "Union Territory", "lat": 28.6139, "lng": 77.2090},
    {"name": "Jammu and Kashmir", "type": "Union Territory", "lat": 34.0837, "lng": 74.7973},
    {"name": "Ladakh", "type": "Union Territory", "lat": 34.1526, "lng": 77.5771},
    {"name": "Lakshadweep", "type": "Union Territory", "lat": 10.5667, "lng": 72.6417},
    {"name": "Puducherry", "type": "Union Territory", "lat": 11.9416, "lng": 79.8083},
]

STATE_LOOKUP = {item["name"].lower(): item for item in INDIAN_STATES_AND_UTS}

LOCAL_VERIFIED_IMAGES = {
    "kanha national park": "/static/images/places/kanha.jpg",
    "mehrangarh fort": "/static/images/places/mehrangarh.jpg",
    "kashi vishwanath": "/static/images/places/kashi.jpg",
    "ajanta": "/static/images/places/ajanta.jpg",
    "kedarnath": "/static/images/places/kedarnath.jpg",
    "dal lake": "/static/images/places/dallake.jpg",
    "cherrapunji": "/static/images/places/cherrapunji.jpg",
    "gandikota": "/static/images/places/gandikota.jpg",
    "dhanushkodi": "/static/images/places/dhanushkodi.jpg",
    "kumbhalgarh": "/static/images/places/kumbhalgarh.jpg",
}

INVALID_IMAGE_KEYWORDS = (
    ".svg", "flag_of", "map_of", "locator", "blank", "diagram",
    "gulf", "satellite", "relief", "topo", "chart", "logo",
    "emblem", "coat_of_arms", "seal", "district_map", "location_map",
    "india_map", "monogram", "icon", "montage", "delight_india",
    "postcard", "collage",
)


def normalize_state_name(raw_state: str) -> str:
    """Normalizes common aliases (e.g. J&K, New Delhi) to canonical State/UT names."""
    if not raw_state:
        return ""
    clean = raw_state.strip()
    lower = clean.lower()
    aliases = {
        "jammu & kashmir": "Jammu and Kashmir",
        "j&k": "Jammu and Kashmir",
        "new delhi": "Delhi",
        "nct of delhi": "Delhi",
        "pondicherry": "Puducherry",
        "orissa": "Odisha",
        "uttaranchal": "Uttarakhand",
        "andaman & nicobar": "Andaman and Nicobar Islands",
        "andaman & nicobar islands": "Andaman and Nicobar Islands",
        "daman & diu": "Dadra and Nagar Haveli and Daman and Diu",
    }
    if lower in aliases:
        return aliases[lower]
    if lower in STATE_LOOKUP:
        return STATE_LOOKUP[lower]["name"]
    for item in INDIAN_STATES_AND_UTS:
        if lower in item["name"].lower() or item["name"].lower() in lower:
            return item["name"]
    return clean


def get_state_coordinates(state_name: str) -> dict:
    """Returns canonical coordinates for a given Indian state or union territory."""
    norm = normalize_state_name(state_name)
    entry = STATE_LOOKUP.get(norm.lower())
    if entry:
        return {"name": entry["name"], "type": entry["type"], "lat": entry["lat"], "lng": entry["lng"]}
    return {"name": state_name or "India", "type": "State", "lat": 20.5937, "lng": 78.9629}


def _match_local_verified_image(place_name: str) -> str:
    lower = (place_name or "").lower()
    for key, path in LOCAL_VERIFIED_IMAGES.items():
        if key in lower:
            return path
    return ""


def _is_valid_wiki_thumbnail(url: str, place_name: str = "") -> bool:
    if not url:
        return False
    lower = url.lower()
    if any(bad in lower for bad in INVALID_IMAGE_KEYWORDS):
        return False
    # Reject human portraits for monuments/forts/palaces unless requested
    name_l = (place_name or "").lower()
    if any(w in lower for w in ("portrait", "maharaja_", "raja_")) and not any(
        k in name_l for k in ("statue", "museum", "portrait")
    ):
        return False
    return True


def _verify_extract_location(extract: str, title: str, city: str = "", state: str = "") -> bool:
    """Rejects Wikipedia articles clearly located in a different state or foreign country."""
    text = f"{title} {extract}".lower()
    if not text.strip():
        return True

    norm_state = normalize_state_name(state).lower() if state else ""
    city_l = (city or "").strip().lower()

    # If the article explicitly describes a location outside India (e.g. Philippines) when target is India
    foreign_markers = ("philippines", "pakistan", "nepal", "bangladesh", "sri lanka", "united states", "california", "indonesia")
    if any(fm in text for fm in foreign_markers) and "india" not in text:
        return False

    # Require at least one matching regional anchor if extract is substantial
    if len(extract or "") > 60 and (norm_state or city_l):
        state_tokens = [w for w in norm_state.split() if len(w) > 3 and w != "and"]
        has_state = (norm_state and norm_state in text) or (
            len(state_tokens) >= 1 and all(t in text for t in state_tokens)
        )
        # Allow short regional names like Kashmir / Orissa / Uttranchal
        if "jammu" in norm_state and "kashmir" in text:
            has_state = True
        if "odisha" in norm_state and "orissa" in text:
            has_state = True
        has_city = bool(city_l and city_l in text)
        has_india = "india" in text
        if not (has_state or has_city):
            # Reject if another Indian city/state conflict is evident without India/target anchor
            if not has_india:
                return False
            # Even with India, reject e.g. "Delhi" for Mandu MP or "Shimla" for Pachmarhi MP
            conflict_cities = {
                "delhi": "delhi",
                "shimla": "himachal pradesh",
                "simla": "himachal pradesh",
                "jaipur": "rajasthan",
                "mumbai": "maharashtra",
            }
            for c_tok, s_tok in conflict_cities.items():
                if c_tok in text and norm_state and s_tok not in norm_state and city_l != c_tok:
                    return False
    return True


def _title_relevance_score(
    place_name: str, candidate_title: str, city: str = "", state: str = "", extract: str = ""
) -> float:
    """Scores how closely a Wikipedia article title matches the target place name and region."""
    if not _verify_extract_location(extract, candidate_title, city=city, state=state):
        return -1.0

    normalized_name = place_name.lower().replace("amer fort", "amber fort").replace("amer ", "amber ")
    stop = {
        "the", "of", "and", "in", "at", "temple", "fort", "palace", "park",
        "national", "lake", "beach", "valley", "falls", "caves", "gardens",
        "meadows", "island", "complex", "sacred", "float", "floating", "painted",
        "hill", "station", "cliffs", "coffee", "plantations", "royal", "cenotaphs",
        "asiatic", "lions", "meteorite", "saline", "snow", "tea", "unique",
        "chinese", "net", "coast", "village", "rainforest", "plateau", "cleanest",
        "asia",
    }
    raw_words = [w for w in normalized_name.replace("&", " ").replace(",", " ").replace("'", " ").split() if len(w) > 2]
    core_words = [w for w in raw_words if w not in stop] or raw_words
    title_lower = candidate_title.lower().replace("mysuru", "mysore").replace("kodagu", "coorg")

    if not core_words:
        return 0.0

    penalty = 0.0
    if any(bad in title_lower for bad in ["road", "highway", "constituency", "railway station", "airport", "list of"]):
        if not any(bad in normalized_name for bad in ["road", "station", "airport"]):
            penalty = 0.6

    matches = sum(1 for w in core_words if w in title_lower)
    ratio = matches / len(core_words)

    # Boost if the title starts with the main proper noun (e.g. "Sarnath", "Munnar", "Amber Fort")
    if core_words[0] in title_lower and len(title_lower.split()) <= 3:
        ratio = max(ratio, 0.72)

    return ratio - penalty


def _build_wiki_search_queries(place_name: str, city: str = "", state: str = "") -> list[str]:
    clean_name = place_name.replace("Amer Fort", "Amber Fort").replace("Amer ", "Amber ")
    special_overrides = {
        "coorg": "Kodagu Coorg Karnataka",
        "mandu": "Mandu Madhya Pradesh Jahaz Mahal",
        "gwalior fort": "Gwalior Fort Madhya Pradesh",
        "gir national park": "Gir Forest National Park Gujarat",
        "lonar": "Lonar Lake Maharashtra",
        "cheetinad": "Chettinad Tamil Nadu",
        "chettinad": "Chettinad Tamil Nadu",
        "pangi valley": "Pangi Himachal Pradesh",
        "agumbe": "Agumbe Karnataka",
        "gokarna": "Gokarna Karnataka",
        "majuli": "Majuli Assam",
        "pachmarhi": "Pachmarhi Madhya Pradesh",
        "kaas plateau": "Kaas Plateau Maharashtra",
        "mawlynnong": "Mawlynnong Meghalaya",
        "tsomgo": "Lake Tsomgo Sikkim",
        "sarnath": "Sarnath Varanasi",
        "orchha": "Orchha Madhya Pradesh",
        "mahabalipuram": "Mahabalipuram Tamil Nadu",
        "daringbadi": "Daringbadi Odisha",
        "valparai": "Valparai Tamil Nadu",
        "jibhi": "Jibhi Himachal Pradesh",
        "ziro valley": "Ziro Arunachal Pradesh",
        "lonavala": "Lonavala Maharashtra",
        "munnar": "Munnar Kerala",
        "gulmarg": "Gulmarg Jammu and Kashmir",
        "shekhawati": "Shekhawati Rajasthan",
        "fort kochi": "Fort Kochi Kerala",
        "rishikesh": "Rishikesh Uttarakhand",
        "somnath": "Somnath temple Gujarat",
    }
    queries = []
    nl = clean_name.lower()
    for key, q in special_overrides.items():
        if key in nl:
            queries.append(q)

    primary_part = clean_name.split("&")[0].strip()
    if city:
        queries.append(f"{primary_part} {city}")
    if state:
        queries.append(f"{primary_part} {state}")
    queries.append(clean_name)
    if primary_part != clean_name:
        queries.append(primary_part)
    # Deduplicate preserving order
    return list(dict.fromkeys(q for q in queries if q))


def resolve_accurate_place_image(
    place_name: str,
    city: str = "",
    state: str = "",
    google_photo_ref: str = "",
    wiki_title: str = "",
) -> str:
    """
    Resolves a verified, place-specific photograph URL using:
    1. Verified local landmark asset
    2. Google Places photo proxy reference (when Google Places API key is set)
    3. Exact Wikipedia/Wikimedia Commons page image matching place_name + city/state
    Returns "" if no verified accurate photograph can be found (never returns an unrelated photo).
    """
    local_path = _match_local_verified_image(place_name)
    if local_path:
        return local_path

    google_key = getattr(settings, "GOOGLE_PLACES_API_KEY", "") or os.getenv("GOOGLE_PLACES_API_KEY", "")
    if google_photo_ref and google_key:
        encoded_ref = urllib.parse.quote(google_photo_ref, safe="")
        return f"/api/place-photo/?ref={encoded_ref}"

    cache_key = "wiki_img_" + hashlib.md5(f"{place_name}_{city}_{state}_{wiki_title}".lower().encode("utf-8")).hexdigest()
    cached = cache.get(cache_key)
    if cached is not None:
        return cached

    headers = {"User-Agent": "YatraAI-TourismPlatform/1.0 (https://yatra-ai-ten.vercel.app)"}

    # Try exact Wikipedia title first if provided by Geoapify/OSM
    if wiki_title:
        clean_title = wiki_title.split(":", 1)[-1].replace(" ", "_")
        try:
            r = requests.get(
                f"https://en.wikipedia.org/api/rest_v1/page/summary/{urllib.parse.quote(clean_title)}",
                headers=headers,
                timeout=6,
            )
            if r.status_code == 200:
                data = r.json()
                thumb = (data.get("originalimage") or data.get("thumbnail") or {}).get("source", "")
                if _is_valid_wiki_thumbnail(thumb):
                    cache.set(cache_key, thumb, 86400 * 7)
                    return thumb
        except Exception:
            pass

    # Query Wikipedia Search API for exact landmark match with regional extract verification
    search_queries = _build_wiki_search_queries(place_name, city=city, state=state)

    best_url = ""
    best_score = 0.0

    for q in search_queries:
        try:
            r = requests.get(
                "https://en.wikipedia.org/w/api.php",
                params={
                    "action": "query",
                    "generator": "search",
                    "gsrsearch": q,
                    "gsrlimit": 5,
                    "prop": "pageimages|extracts",
                    "piprop": "thumbnail",
                    "pithumbsize": 800,
                    "exintro": 1,
                    "explaintext": 1,
                    "exchars": 450,
                    "exlimit": 5,
                    "format": "json",
                },
                headers=headers,
                timeout=6,
            )
            if r.status_code != 200:
                continue
            pages = r.json().get("query", {}).get("pages", {})
            if not pages:
                continue

            for page in sorted(pages.values(), key=lambda x: x.get("index", 999)):
                title = page.get("title", "")
                thumb = page.get("thumbnail", {}).get("source", "")
                extract = page.get("extract", "")
                if not _is_valid_wiki_thumbnail(thumb, place_name=place_name):
                    continue
                score = _title_relevance_score(
                    place_name, title, city=city, state=state, extract=extract
                )
                if score > best_score and score >= 0.5:
                    best_score = score
                    best_url = thumb
            if best_score >= 0.72:
                break
        except Exception:
            continue

    cache.set(cache_key, best_url, 86400 * 3 if best_url else 3600)
    return best_url


def _map_external_category(raw_categories, name: str = "") -> str:
    """Maps Geoapify, Google Places, or OSM categories into TouristPlace.CATEGORY_CHOICES."""
    joined = " ".join(raw_categories).lower() if isinstance(raw_categories, (list, tuple)) else str(raw_categories).lower()
    combined = f"{joined} {name.lower()}"

    if any(k in combined for k in ["temple", "shrine", "church", "mosque", "gurudwara", "monastery", "stupa", "religion", "spiritual", "ashram", "ghat"]):
        return "Spiritual"
    if any(k in combined for k in ["beach", "coast", "bay", "island"]):
        return "Beach"
    if any(k in combined for k in ["wildlife", "sanctuary", "zoo", "tiger", "bird", "safari", "national park"]):
        return "Wildlife"
    if any(k in combined for k in ["hill", "mountain", "peak", "pass", "ridge", "meadow"]):
        return "Hill Station"
    if any(k in combined for k in ["fort", "palace", "monument", "historic", "heritage", "museum", "archaeolog", "caves", "tomb", "memorial"]):
        return "Heritage"
    if any(k in combined for k in ["trek", "adventure", "canyon", "rapids", "rafting", "ski", "paragliding"]):
        return "Adventure"
    if any(k in combined for k in ["lake", "waterfall", "falls", "river", "forest", "garden", "park", "natural", "valley", "botanical"]):
        return "Nature"
    return "Culture"


def _fetch_from_geoapify(state_name: str, query: str = "", limit: int = 16) -> list:
    """Primary External Places Provider: Geoapify Places API."""
    api_key = getattr(settings, "GEOAPIFY_API_KEY", "") or os.getenv("GEOAPIFY_API_KEY", "")
    if not api_key:
        return []

    try:
        # Step 1: Geocode the Indian state to obtain bounding box or center
        geo_text = f"{query}, {state_name}, India" if query else f"{state_name}, India"
        geo_res = requests.get(
            "https://api.geoapify.com/v1/geocode/search",
            params={"text": geo_text, "filter": "countrycode:in", "limit": 1, "apiKey": api_key},
            timeout=8,
        )
        geo_res.raise_for_status()
        features = geo_res.json().get("features", [])
        if not features:
            coords = get_state_coordinates(state_name)
            filter_param = f"circle:{coords['lng']},{coords['lat']},120000"
        else:
            bbox = features[0].get("bbox")
            if bbox and len(bbox) == 4:
                filter_param = f"rect:{bbox[0]},{bbox[1]},{bbox[2]},{bbox[3]}"
            else:
                lon, lat = features[0]["geometry"]["coordinates"]
                filter_param = f"circle:{lon},{lat},120000"

        # Step 2: Query tourist attractions, monuments, parks, museums, natural sights
        places_res = requests.get(
            "https://api.geoapify.com/v2/places",
            params={
                "categories": "tourism.attraction,tourism.sights,heritage,natural,religion,leisure.park,entertainment.museum",
                "filter": filter_param,
                "limit": limit,
                "apiKey": api_key,
            },
            timeout=10,
        )
        places_res.raise_for_status()
        items = []
        for feat in places_res.json().get("features", []):
            props = feat.get("properties", {})
            geom = feat.get("geometry", {}).get("coordinates", [])
            name = (props.get("name") or "").strip()
            if not name or len(geom) < 2:
                continue

            city = (props.get("city") or props.get("county") or props.get("state_district") or state_name).strip()
            resolved_state = normalize_state_name(props.get("state") or state_name)
            cats = props.get("categories", [])
            category = _map_external_category(cats, name)
            wiki_tag = (props.get("wiki_and_media") or {}).get("wikipedia", "") or (props.get("datasource", {}).get("raw", {}).get("wikipedia", ""))
            address = props.get("formatted") or f"{name}, {city}, {resolved_state}, India"

            image_url = resolve_accurate_place_image(name, city=city, state=resolved_state, wiki_title=wiki_tag)

            items.append({
                "name": name,
                "city": city,
                "state": resolved_state,
                "category": category,
                "latitude": float(geom[1]),
                "longitude": float(geom[0]),
                "description": f"{name} is a notable {category.lower()} destination located at {address}.",
                "short_description": f"Popular {category.lower()} attraction in {city}, {resolved_state}.",
                "rating": 4.5,
                "estimated_cost": 300.0,
                "recommended_duration": 3.0,
                "best_time": "October to March",
                "image_url": image_url,
                "tags": f"{category}|{city}|{resolved_state}",
                "provider": "Geoapify",
            })
        return items
    except Exception as e:
        logger.warning(f"Geoapify Places API failed for {state_name}: {e}")
        return []


def _fetch_from_google_places(state_name: str, query: str = "", limit: int = 16) -> list:
    """Compatible Provider: Google Places Text Search API."""
    api_key = getattr(settings, "GOOGLE_PLACES_API_KEY", "") or os.getenv("GOOGLE_PLACES_API_KEY", "")
    if not api_key:
        return []

    try:
        search_text = f"{query} tourist attractions in {state_name}, India".strip()
        r = requests.get(
            "https://maps.googleapis.com/maps/api/place/textsearch/json",
            params={"query": search_text, "region": "in", "key": api_key},
            timeout=10,
        )
        r.raise_for_status()
        payload = r.json()
        if payload.get("status") not in ("OK", "ZERO_RESULTS"):
            logger.warning(f"Google Places API status={payload.get('status')} message={payload.get('error_message')}")
            return []

        items = []
        for res in payload.get("results", [])[:limit]:
            name = (res.get("name") or "").strip()
            loc = res.get("geometry", {}).get("location", {})
            if not name or "lat" not in loc or "lng" not in loc:
                continue

            formatted_addr = res.get("formatted_address", f"{state_name}, India")
            addr_parts = [p.strip() for p in formatted_addr.split(",") if p.strip()]
            city = addr_parts[-3] if len(addr_parts) >= 3 else (addr_parts[0] if addr_parts else state_name)
            category = _map_external_category(res.get("types", []), name)

            photos = res.get("photos", [])
            photo_ref = photos[0].get("photo_reference", "") if photos else ""
            image_url = resolve_accurate_place_image(
                name, city=city, state=state_name, google_photo_ref=photo_ref
            )

            items.append({
                "name": name,
                "city": city[:95],
                "state": normalize_state_name(state_name),
                "category": category,
                "latitude": float(loc["lat"]),
                "longitude": float(loc["lng"]),
                "description": f"{name} ({formatted_addr}) — featured {category.lower()} landmark in {state_name}.",
                "short_description": f"Verified {category.lower()} spot in {city}, {state_name}.",
                "rating": float(res.get("rating") or 4.5),
                "estimated_cost": 400.0,
                "recommended_duration": 3.0,
                "best_time": "October to March",
                "image_url": image_url,
                "tags": f"{category}|{city[:30]}|{state_name}",
                "provider": "Google Places",
            })
        return items
    except Exception as e:
        logger.warning(f"Google Places API failed for {state_name}: {e}")
        return []


def _fetch_from_osm(state_name: str, query: str = "", limit: int = 12) -> list:
    """OpenStreetMap Overpass API discovery across India (relaxed radius + timeout guard)."""
    try:
        state_coords = get_state_coordinates(state_name)
        headers = {"User-Agent": "YatraAI-TourismPlatform/1.0 (https://yatra-ai-ten.vercel.app)"}

        lat = state_coords["lat"]
        lng = state_coords["lng"]
        radius_m = 120000

        # Query tourist attractions, monuments, museums, forts and natural landmarks
        overpass_query = f"""
        [out:json][timeout:10];
        (
          node["tourism"~"attraction|museum|viewpoint|zoo"]["name"](around:{radius_m},{lat},{lng});
          way["tourism"~"attraction|museum|viewpoint"]["name"](around:{radius_m},{lat},{lng});
          node["historic"~"monument|castle|fort|memorial|archaeological_site|palace"]["name"](around:{radius_m},{lat},{lng});
          way["historic"~"monument|castle|fort|memorial|archaeological_site|palace"]["name"](around:{radius_m},{lat},{lng});
          node["natural"~"peak|waterfall|beach"]["name"](around:{radius_m},{lat},{lng});
        );
        out center {limit * 3};
        """

        r = requests.post(
            "https://overpass-api.de/api/interpreter",
            data={"data": overpass_query},
            headers=headers,
            timeout=12,
        )
        if r.status_code != 200:
            return []

        elements = r.json().get("elements", [])
        seen_names = set()
        items = []
        norm_state = normalize_state_name(state_name)

        for el in elements:
            tags = el.get("tags", {})
            name = (tags.get("name:en") or tags.get("name") or "").strip()
            if not name or name.lower() in seen_names or len(name) < 3:
                continue
            if query and query.lower() not in name.lower():
                continue

            el_lat = el.get("lat") or (el.get("center") or {}).get("lat")
            el_lng = el.get("lon") or (el.get("center") or {}).get("lon")
            if el_lat is None or el_lng is None:
                continue

            seen_names.add(name.lower())
            city = (tags.get("addr:city") or tags.get("addr:district") or norm_state).strip()
            raw_cat = [tags.get("tourism", ""), tags.get("historic", ""), tags.get("natural", ""), tags.get("amenity", "")]
            category = _map_external_category(raw_cat, name)
            wiki_tag = tags.get("wikipedia", "")
            image_url = resolve_accurate_place_image(name, city=city, state=norm_state, wiki_title=wiki_tag)

            items.append({
                "name": name[:190],
                "city": city[:95],
                "state": norm_state,
                "category": category,
                "latitude": float(el_lat),
                "longitude": float(el_lng),
                "description": tags.get("description") or f"{name} is a prominent {category.lower()} attraction located in {city}, {norm_state}, India.",
                "short_description": f"Notable {category.lower()} destination in {city}, {norm_state}.",
                "rating": 4.6,
                "estimated_cost": 350.0,
                "recommended_duration": 3.0,
                "best_time": "October to March",
                "image_url": image_url,
                "tags": f"{category}|{city[:30]}|{norm_state}",
                "provider": "OpenStreetMap",
            })
            if len(items) >= limit:
                break

        return items
    except Exception as e:
        logger.warning(f"OpenStreetMap Overpass query failed for {state_name}: {e}")
        return []


def _fetch_geotagged_state_attractions(state_name: str, query: str = "", limit: int = 12) -> list:
    """
    Secondary fallback using geotagged Wikimedia/Wikipedia heritage & attraction articles
    strictly filtered to India coordinates and state context when Overpass rate-limits or misses.
    """
    norm_state = normalize_state_name(state_name)
    headers = {"User-Agent": "YatraAI-TourismPlatform/1.0 (https://yatra-ai-ten.vercel.app)"}
    items = []
    seen = set()

    queries = []
    if query:
        queries.append(f"{query} {norm_state} India")
    queries.extend([
        f"Category:Tourist attractions in {norm_state}",
        f"famous monuments temples parks in {norm_state} India",
    ])

    for q in queries:
        if len(items) >= limit:
            break
        try:
            if q.startswith("Category:"):
                cat_title = q.replace(" ", "_")
                params = {
                    "action": "query",
                    "generator": "categorymembers",
                    "gcmtitle": cat_title,
                    "gcmnamespace": 0,
                    "gcmlimit": 20,
                    "prop": "coordinates|pageimages|extracts",
                    "piprop": "thumbnail",
                    "pithumbsize": 800,
                    "exintro": 1,
                    "explaintext": 1,
                    "exchars": 320,
                    "format": "json",
                }
            else:
                params = {
                    "action": "query",
                    "generator": "search",
                    "gsrsearch": q,
                    "gsrlimit": 16,
                    "prop": "coordinates|pageimages|extracts",
                    "piprop": "thumbnail",
                    "pithumbsize": 800,
                    "exintro": 1,
                    "explaintext": 1,
                    "exchars": 320,
                    "format": "json",
                }
            r = requests.get("https://en.wikipedia.org/w/api.php", params=params, headers=headers, timeout=8)
            if r.status_code != 200:
                continue
            pages = r.json().get("query", {}).get("pages", {})
            for page in pages.values():
                title = (page.get("title") or "").strip()
                if not title or title.lower() in seen:
                    continue
                tl = title.lower()
                if tl == norm_state.lower() or tl.startswith(("list of ", "tourism in ", "protected areas")):
                    continue
                if query and query.lower() not in tl and query.lower() not in (page.get("extract") or "").lower():
                    continue
                coords = page.get("coordinates") or []
                if not coords:
                    continue
                lat = float(coords[0].get("lat", 0))
                lng = float(coords[0].get("lon", 0))
                # Bounding box for India
                if not (6.0 <= lat <= 38.0 and 67.0 <= lng <= 98.0):
                    continue
                extract = (page.get("extract") or "").strip()
                thumb = (page.get("thumbnail") or {}).get("source", "")
                if not _is_valid_wiki_thumbnail(thumb, place_name=title):
                    thumb = _match_local_verified_image(title) or ""

                seen.add(tl)
                category = _map_external_category([extract[:120]], title)
                short_desc = extract.split(". ")[0][:240] if extract else f"Notable {category.lower()} attraction in {norm_state}."
                items.append({
                    "name": title[:190],
                    "city": norm_state[:95],
                    "state": norm_state,
                    "category": category,
                    "latitude": lat,
                    "longitude": lng,
                    "description": extract or short_desc,
                    "short_description": short_desc,
                    "rating": 4.6,
                    "estimated_cost": 300.0,
                    "recommended_duration": 3.0,
                    "best_time": "October to March",
                    "image_url": thumb,
                    "tags": f"{category}|{norm_state}",
                    "provider": "OpenStreetMap / Wikimedia",
                })
                if len(items) >= limit:
                    break
        except Exception as e:
            logger.warning(f"Geotagged discovery failed for {norm_state}: {e}")
    return items


def discover_places_for_state(state_name: str, query: str = "", category: str = "", limit: int = 12) -> list:
    """
    Dynamically discovers tourist places in any Indian state/UT using:
    1. Geoapify Places API (primary if configured)
    2. Google Places API (compatible if configured)
    3. OpenStreetMap Overpass API (fallback)
    Persists discovered places to TouristPlace and returns matching TouristPlace objects.
    Uses caching to prevent redundant external API requests.
    """
    norm_state = normalize_state_name(state_name)
    if not norm_state:
        return []

    cache_key = f"discover_places_{hashlib.md5(f'{norm_state}_{query}_{category}'.lower().encode()).hexdigest()}"
    cached_ids = cache.get(cache_key)
    if cached_ids is not None:
        return list(TouristPlace.objects.filter(id__in=cached_ids).order_by("-rating", "name"))

    # Check existing DB places first
    existing_qs = TouristPlace.objects.filter(
        Q(state__iexact=norm_state) | Q(state__icontains=norm_state)
    )
    if query:
        existing_qs = existing_qs.filter(
            Q(name__icontains=query) | Q(city__icontains=query) | Q(description__icontains=query)
        )
    if category and category.lower() != "all":
        existing_qs = existing_qs.filter(category__iexact=category)

    existing_list = list(existing_qs.order_by("-rating"))

    # Fetch from external Places APIs when DB has fewer than 6 matching entries or explicit external query
    if len(existing_list) < 6 or query:
        external_items = _fetch_from_geoapify(norm_state, query=query, limit=limit)
        if not external_items:
            external_items = _fetch_from_google_places(norm_state, query=query, limit=limit)
        if not external_items:
            external_items = _fetch_from_osm(norm_state, query=query, limit=limit)
        if not external_items:
            external_items = _fetch_geotagged_state_attractions(norm_state, query=query, limit=limit)

        for item in external_items:
            try:
                place_obj, created = TouristPlace.objects.get_or_create(
                    name=item["name"],
                    state=item["state"],
                    defaults={
                        "city": item["city"],
                        "category": item["category"],
                        "description": item["description"],
                        "short_description": item["short_description"][:295],
                        "best_time": item["best_time"],
                        "estimated_cost": item["estimated_cost"],
                        "recommended_duration": item["recommended_duration"],
                        "latitude": item["latitude"],
                        "longitude": item["longitude"],
                        "rating": item["rating"],
                        "image_url": item["image_url"],
                        "tags": item["tags"][:250],
                        "is_hidden_gem": False,
                        "sustainability_score": 8.5,
                    },
                )
                # Upgrade blank image if resolved later
                if not created and not place_obj.image_url and item["image_url"]:
                    place_obj.image_url = item["image_url"]
                    place_obj.save(update_fields=["image_url"])
            except Exception as e:
                logger.warning(f"Failed saving discovered place {item.get('name')}: {e}")

    # Re-query merged DB records
    final_qs = TouristPlace.objects.filter(
        Q(state__iexact=norm_state) | Q(state__icontains=norm_state)
    )
    if query:
        final_qs = final_qs.filter(
            Q(name__icontains=query) | Q(city__icontains=query) | Q(description__icontains=query)
        )
    if category and category.lower() != "all":
        final_qs = final_qs.filter(category__iexact=category)

    results = list(final_qs.order_by("-rating", "name")[:max(limit, 12)])
    if results:
        cache.set(cache_key, [p.id for p in results], 3600 * 6)
    return results
