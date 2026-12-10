import hashlib
import logging
import os
import urllib.parse
from concurrent.futures import ThreadPoolExecutor, as_completed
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

# Geographic bounding boxes (min_lat, max_lat, min_lng, max_lng) for all 28 States & 8 UTs
STATE_BOUNDING_BOXES = {
    "andhra pradesh": (12.6, 19.2, 76.7, 84.8),
    "arunachal pradesh": (26.6, 29.5, 91.5, 97.4),
    "assam": (24.1, 28.0, 89.6, 96.0),
    "bihar": (24.3, 27.6, 83.3, 88.3),
    "chhattisgarh": (17.75, 24.15, 80.2, 84.4),
    "goa": (14.85, 15.85, 73.65, 74.35),
    "gujarat": (20.1, 24.75, 68.1, 74.5),
    "haryana": (27.6, 30.95, 74.4, 77.6),
    "himachal pradesh": (30.3, 33.25, 75.55, 79.1),
    "jharkhand": (21.95, 25.35, 83.3, 87.95),
    "karnataka": (11.55, 18.5, 74.05, 78.6),
    "kerala": (8.15, 12.85, 74.85, 77.45),
    "madhya pradesh": (21.05, 26.9, 74.0, 82.85),
    "maharashtra": (15.6, 22.05, 72.6, 80.95),
    "manipur": (23.8, 25.7, 93.0, 94.8),
    "meghalaya": (25.0, 26.15, 89.8, 92.85),
    "mizoram": (21.9, 24.55, 92.2, 93.45),
    "nagaland": (25.2, 27.05, 93.3, 95.3),
    "odisha": (17.78, 22.6, 81.35, 87.55),
    "punjab": (29.5, 32.55, 73.85, 76.95),
    "rajasthan": (23.0, 30.2, 69.45, 78.3),
    "sikkim": (27.05, 28.15, 88.0, 88.95),
    "tamil nadu": (8.05, 13.6, 76.2, 80.35),
    "telangana": (15.8, 19.95, 77.2, 81.35),
    "tripura": (22.9, 24.55, 91.1, 92.35),
    "uttar pradesh": (23.85, 30.45, 77.05, 84.65),
    "uttarakhand": (28.7, 31.48, 77.55, 81.05),
    "west bengal": (21.5, 27.25, 85.8, 89.9),
    "andaman and nicobar islands": (6.7, 13.7, 92.15, 94.0),
    "chandigarh": (30.65, 30.82, 76.7, 76.88),
    "dadra and nagar haveli and daman and diu": (20.0, 20.85, 70.8, 73.25),
    "delhi": (28.4, 28.9, 76.8, 77.38),
    "jammu and kashmir": (32.25, 35.2, 73.7, 76.9),
    "ladakh": (32.5, 36.1, 75.7, 79.9),
    "lakshadweep": (8.2, 11.7, 72.0, 73.8),
    "puducherry": (10.8, 16.8, 79.65, 82.3),
}

NON_PLACE_EXACT_NAMES = {
    "india",
    "republic of india",
    *{item["name"].lower() for item in INDIAN_STATES_AND_UTS},
    "jammu & kashmir",
    "andaman & nicobar islands",
    "daman and diu",
    "dadra and nagar haveli",
    "orissa",
    "uttaranchal",
    "pondicherry",
}

def build_exact_state_q(state_name: str) -> Q:
    """Builds a strict Django Q filter matching only the canonical Indian state/UT and its official aliases."""
    norm = normalize_state_name(state_name)
    if not norm:
        return Q(pk__in=[])
    q = Q(state__iexact=norm)
    lower = norm.lower()
    if " and " in lower:
        q |= Q(state__iexact=norm.replace(" and ", " & "))
    if lower == "jammu and kashmir":
        q |= Q(state__iexact="Jammu & Kashmir")
    elif lower == "odisha":
        q |= Q(state__iexact="Orissa")
    elif lower == "puducherry":
        q |= Q(state__iexact="Pondicherry")
    elif lower == "uttarakhand":
        q |= Q(state__iexact="Uttaranchal")
    return q

def _reverse_geocode_state(lat: float, lng: float) -> str:
    """Cached OpenStreetMap Nominatim reverse lookup to verify exact state for boundary coordinates."""
    cache_key = f"rev_state_{round(lat, 2)}_{round(lng, 2)}"
    cached = cache.get(cache_key)
    if cached is not None:
        return cached
    try:
        r = requests.get(
            "https://nominatim.openstreetmap.org/reverse",
            params={"lat": lat, "lon": lng, "format": "jsonv2", "zoom": 5, "addressdetails": 1},
            headers={"User-Agent": "YatraAI-TourismPlatform/1.0 (https://yatra-ai-ten.vercel.app)"},
            timeout=5,
        )
        if r.status_code == 200:
            addr = r.json().get("address", {})
            if addr.get("country_code", "").lower() != "in":
                cache.set(cache_key, "__FOREIGN__", 86400 * 7)
                return "__FOREIGN__"
            raw_st = addr.get("state") or addr.get("state_district") or ""
            norm = normalize_state_name(raw_st)
            cache.set(cache_key, norm, 86400 * 7)
            return norm
    except Exception:
        pass
    return ""

def _is_valid_place_candidate(
    name: str,
    target_state: str,
    lat: float,
    lng: float,
    raw_state: str = "",
    extract: str = "",
    reverse_verify: bool = False,
) -> bool:
    """
    Strictly validates that a candidate place:
    1) Is a real landmark/attraction name (not a state, country, or Wikipedia list page),
    2) Falls inside target_state's geographic bounding box,
    3) Does not carry conflicting state metadata or conflicting extract location.
    """
    clean_name = (name or "").strip()
    nl = clean_name.lower()
    if len(clean_name) < 3:
        return False
    if nl in NON_PLACE_EXACT_NAMES:
        return False
    if nl.startswith(("list of ", "tourism in ", "protected areas", "history of ", "geography of ", "culture of ", "districts of ")):
        return False

    norm_target = normalize_state_name(target_state)
    target_l = norm_target.lower()

    # Check bounding box for target state
    bbox = STATE_BOUNDING_BOXES.get(target_l)
    if bbox:
        min_lat, max_lat, min_lng, max_lng = bbox
        if not (min_lat <= float(lat) <= max_lat and min_lng <= float(lng) <= max_lng):
            return False

    # Check explicit state metadata if supplied by Geoapify/Overpass/Google
    if raw_state:
        norm_raw = normalize_state_name(raw_state)
        if norm_raw and norm_raw.lower() != target_l:
            return False

    # Check Wikipedia extract if supplied: reject if located in a different Indian state
    if extract:
        ex_l = extract.lower()
        target_tokens = [target_l]
        if target_l == "odisha":
            target_tokens.append("orissa")
        elif target_l == "puducherry":
            target_tokens.append("pondicherry")
        elif target_l == "jammu and kashmir":
            target_tokens.append("kashmir")
        elif target_l == "andaman and nicobar islands":
            target_tokens.extend(["andaman", "nicobar", "port blair"])
        elif target_l == "dadra and nagar haveli and daman and diu":
            target_tokens.extend(["daman", "diu", "silvassa", "dadra"])
        elif target_l == "lakshadweep":
            target_tokens.extend(["lakshadweep", "kavaratti", "minicoy", "agatti", "bangaram"])

        has_target = any(t in ex_l or t in nl for t in target_tokens)
        # Ensure we didn't capture an attraction primarily situated in another state
        for st_item in INDIAN_STATES_AND_UTS:
            st_l = st_item["name"].lower()
            if st_l == target_l:
                continue
            # Patterns strongly indicating another state is the primary location
            if (f"in {st_l}" in ex_l or f"{st_l}, india" in ex_l) and not has_target:
                return False
        if not has_target:
            return False

    if reverse_verify:
        actual_state = _reverse_geocode_state(float(lat), float(lng))
        if actual_state == "__FOREIGN__":
            return False
        if actual_state and actual_state.lower() != target_l:
            return False

    return True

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


def infer_best_time_to_visit(name: str, city: str, state: str, category: str = "") -> str:
    """Returns realistic region-specific visiting months across Indian climate zones."""
    nl = f"{name} {city}".lower()
    st = normalize_state_name(state).lower()
    cat = (category or "").lower()

    # Specific iconic Himalayan / Hill / Island micro-climates
    if any(k in nl for k in ("manali", "rohtang", "solang", "kullu", "jibhi", "kasol", "spiti")):
        if "spiti" in nl:
            return "May to October"
        return "March to June and October to February"
    if any(k in nl for k in ("ladakh", "leh", "pangong", "nubra", "zanskar", "khardung")):
        return "May to September"
    if any(k in nl for k in ("valley of flowers", "kedarnath", "badrinath", "gangotri", "yamunotri", "hemkund")):
        return "May to June and September to October"
    if any(k in nl for k in ("gulmarg", "pahalgam", "sonamarg", "dal lake", "srinagar", "kashmir")):
        return "April to October (Dec–Feb for Snow)"
    if any(k in nl for k in ("munnar", "wayanad", "ooty", "kodaikanal", "coorg", "kodagu", "valparai", "agumbe")):
        return "September to March"
    if any(k in nl for k in ("shillong", "cherrapunji", "mawlynnong", "dawki", "tawang", "ziro", "gangtok", "tsomgo", "yumthang", "darjeeling")):
        return "March to June and October to December"
    if any(k in nl for k in ("dudhsagar", "lonavala", "khandala", "kaas plateau", "pachmarhi", "chitrakote")):
        return "July to February"
    if any(k in nl for k in ("ranthambore", "kanha", "bandhavgarh", "jim corbett", "kaziranga", "gir ")):
        return "November to May"

    # State-wide seasonal patterns
    state_seasons = {
        "goa": "November to February",
        "kerala": "September to March",
        "andaman and nicobar islands": "November to April",
        "lakshadweep": "October to March",
        "himachal pradesh": "March to June and September to December",
        "uttarakhand": "March to June and September to November",
        "jammu and kashmir": "April to October",
        "ladakh": "May to September",
        "sikkim": "March to June and October to December",
        "meghalaya": "March to June and October to December",
        "arunachal pradesh": "October to April",
        "assam": "November to April",
        "nagaland": "October to May",
        "manipur": "October to March",
        "mizoram": "October to March",
        "tripura": "October to March",
        "chhattisgarh": "September to March",
        "rajasthan": "October to March",
        "gujarat": "November to February",
        "uttar pradesh": "October to March",
        "madhya pradesh": "October to March",
        "maharashtra": "October to March",
        "karnataka": "October to March",
        "tamil nadu": "November to February",
        "andhra pradesh": "November to February",
        "telangana": "October to March",
        "odisha": "October to March",
        "west bengal": "October to March",
        "bihar": "October to March",
        "jharkhand": "October to March",
        "punjab": "October to March",
        "haryana": "October to March",
        "delhi": "October to March",
        "chandigarh": "October to March",
        "puducherry": "November to March",
    }
    if st in state_seasons:
        if "beach" in cat:
            return "November to February"
        if "hill station" in cat and st in ("tamil nadu", "kerala", "karnataka"):
            return "September to March"
        return state_seasons[st]
    return "October to March"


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
        raw_candidates = []
        norm_target = normalize_state_name(state_name)
        seen = set()
        for feat in places_res.json().get("features", []):
            props = feat.get("properties", {})
            geom = feat.get("geometry", {}).get("coordinates", [])
            name = (props.get("name") or "").strip()
            if not name or len(geom) < 2 or name.lower() in seen:
                continue

            lat = float(geom[1])
            lng = float(geom[0])
            raw_state = (props.get("state") or "").strip()
            if not _is_valid_place_candidate(name, norm_target, lat, lng, raw_state=raw_state):
                continue

            seen.add(name.lower())
            city = (props.get("city") or props.get("county") or props.get("state_district") or norm_target).strip()
            cats = props.get("categories", [])
            category = _map_external_category(cats, name)
            wiki_tag = (props.get("wiki_and_media") or {}).get("wikipedia", "") or (props.get("datasource", {}).get("raw", {}).get("wikipedia", ""))
            address = props.get("formatted") or f"{name}, {city}, {norm_target}, India"
            raw_candidates.append((name, city, category, lat, lng, wiki_tag, address))

        def _build_geo_item(cand):
            name, city, category, lat, lng, wiki_tag, address = cand
            image_url = resolve_accurate_place_image(name, city=city, state=norm_target, wiki_title=wiki_tag)
            return {
                "name": name,
                "city": city,
                "state": norm_target,
                "category": category,
                "latitude": lat,
                "longitude": lng,
                "description": f"{name} is a notable {category.lower()} destination located at {address}.",
                "short_description": f"Popular {category.lower()} attraction in {city}, {norm_target}.",
                "rating": 4.5,
                "estimated_cost": 300.0,
                "recommended_duration": 3.0,
                "best_time": infer_best_time_to_visit(name, city, norm_target, category),
                "image_url": image_url,
                "tags": f"{category}|{city}|{norm_target}",
                "provider": "Geoapify",
            }

        items = []
        with ThreadPoolExecutor(max_workers=5) as pool:
            for item in pool.map(_build_geo_item, raw_candidates[:limit]):
                items.append(item)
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

        norm_target = normalize_state_name(state_name)
        items = []
        seen = set()
        for res in payload.get("results", []):
            name = (res.get("name") or "").strip()
            loc = res.get("geometry", {}).get("location", {})
            if not name or "lat" not in loc or "lng" not in loc or name.lower() in seen:
                continue

            lat = float(loc["lat"])
            lng = float(loc["lng"])
            formatted_addr = res.get("formatted_address", f"{norm_target}, India")
            # Detect conflicting state in Google address string
            addr_l = formatted_addr.lower()
            raw_addr_state = ""
            for st_entry in INDIAN_STATES_AND_UTS:
                st_l = st_entry["name"].lower()
                if st_l != norm_target.lower() and (f", {st_l}" in addr_l or f" {st_l} " in addr_l):
                    raw_addr_state = st_entry["name"]
                    break
            if not _is_valid_place_candidate(name, norm_target, lat, lng, raw_state=raw_addr_state):
                continue

            seen.add(name.lower())
            addr_parts = [p.strip() for p in formatted_addr.split(",") if p.strip()]
            city = addr_parts[-3] if len(addr_parts) >= 3 else (addr_parts[0] if addr_parts else norm_target)
            category = _map_external_category(res.get("types", []), name)

            photos = res.get("photos", [])
            photo_ref = photos[0].get("photo_reference", "") if photos else ""
            image_url = resolve_accurate_place_image(
                name, city=city, state=norm_target, google_photo_ref=photo_ref
            )

            items.append({
                "name": name,
                "city": city[:95],
                "state": norm_target,
                "category": category,
                "latitude": lat,
                "longitude": lng,
                "description": f"{name} ({formatted_addr}) — featured {category.lower()} landmark in {norm_target}.",
                "short_description": f"Verified {category.lower()} spot in {city}, {norm_target}.",
                "rating": float(res.get("rating") or 4.5),
                "estimated_cost": 400.0,
                "recommended_duration": 3.0,
                "best_time": infer_best_time_to_visit(name, city, norm_target, category),
                "image_url": image_url,
                "tags": f"{category}|{city[:30]}|{norm_target}",
                "provider": "Google Places",
            })
            if len(items) >= limit:
                break
        return items
    except Exception as e:
        logger.warning(f"Google Places API failed for {state_name}: {e}")
        return []


def _fetch_from_osm(state_name: str, query: str = "", limit: int = 12) -> list:
    """OpenStreetMap Overpass API discovery bounded strictly within the requested Indian State/UT."""
    try:
        headers = {"User-Agent": "YatraAI-TourismPlatform/1.0 (https://yatra-ai-ten.vercel.app)"}
        norm_state = normalize_state_name(state_name)

        # Query exact administrative state boundary polygon first (never bleeds into neighbouring states)
        escaped_state = norm_state.replace('"', "")
        overpass_query = f"""
        [out:json][timeout:10];
        area["name"~"^{escaped_state}$",i]["boundary"="administrative"]["admin_level"~"4|6"]->.searchArea;
        (
          node["tourism"~"attraction|museum|viewpoint|zoo"]["name"](area.searchArea);
          way["tourism"~"attraction|museum|viewpoint"]["name"](area.searchArea);
          node["historic"~"monument|castle|fort|memorial|archaeological_site|palace"]["name"](area.searchArea);
          way["historic"~"monument|castle|fort|memorial|archaeological_site|palace"]["name"](area.searchArea);
          node["natural"~"peak|waterfall|beach"]["name"](area.searchArea);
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
        candidates = []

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

            raw_state = (tags.get("addr:state") or "").strip()
            if not _is_valid_place_candidate(
                name, norm_state, float(el_lat), float(el_lng), raw_state=raw_state
            ):
                continue

            seen_names.add(name.lower())
            city = (tags.get("addr:city") or tags.get("addr:district") or norm_state).strip()
            raw_cat = [tags.get("tourism", ""), tags.get("historic", ""), tags.get("natural", ""), tags.get("amenity", "")]
            category = _map_external_category(raw_cat, name)
            wiki_tag = tags.get("wikipedia", "")
            candidates.append((name, city, category, float(el_lat), float(el_lng), tags.get("description", ""), wiki_tag))
            if len(candidates) >= limit:
                break

        def _build_osm_item(c):
            name, city, category, lat, lng, desc, wiki_tag = c
            image_url = resolve_accurate_place_image(name, city=city, state=norm_state, wiki_title=wiki_tag)
            return {
                "name": name[:190],
                "city": city[:95],
                "state": norm_state,
                "category": category,
                "latitude": lat,
                "longitude": lng,
                "description": desc or f"{name} is a prominent {category.lower()} attraction located in {city}, {norm_state}, India.",
                "short_description": f"Notable {category.lower()} destination in {city}, {norm_state}.",
                "rating": 4.6,
                "estimated_cost": 350.0,
                "recommended_duration": 3.0,
                "best_time": infer_best_time_to_visit(name, city, norm_state, category),
                "image_url": image_url,
                "tags": f"{category}|{city[:30]}|{norm_state}",
                "provider": "OpenStreetMap",
            }

        items = []
        if candidates:
            with ThreadPoolExecutor(max_workers=5) as pool:
                for item in pool.map(_build_osm_item, candidates):
                    items.append(item)
        return items
    except Exception as e:
        logger.warning(f"OpenStreetMap Overpass query failed for {state_name}: {e}")
        return []


def _fetch_geotagged_state_attractions(state_name: str, query: str = "", limit: int = 12) -> list:
    """
    Secondary fallback using parallel geotagged Wikimedia/Wikipedia heritage & attraction categories,
    strictly validated against target state bounding boxes and regional extracts.
    """
    norm_state = normalize_state_name(state_name)
    headers = {"User-Agent": "YatraAI-TourismPlatform/1.0 (https://yatra-ai-ten.vercel.app)"}
    items = []
    seen = set()

    state_search_aliases = {
        "Punjab": ["Category:Tourist attractions in Punjab, India", "Harmandir Sahib Amritsar Jallianwala Bagh Wagah Punjab India"],
        "Andaman and Nicobar Islands": ["Category:Tourist attractions in the Andaman and Nicobar Islands", "Cellular Jail Radhanagar Beach Ross Island Andaman India"],
        "Dadra and Nagar Haveli and Daman and Diu": ["Category:Daman and Diu", "Diu Fort Daman Silvassa Dadra and Nagar Haveli India"],
        "Lakshadweep": ["Category:Lakshadweep", "Bangaram Agatti Minicoy Kavaratti Lakshadweep India"],
        "Tripura": ["Category:Tourist attractions in Tripura", "Ujjayanta Palace Neermahal Unakoti Tripura India"],
        "Ladakh": ["Category:Tourist attractions in Ladakh", "Pangong Lake Thikse Monastery Magnetic Hill Leh Ladakh India"],
        "Puducherry": ["Category:Tourist attractions in Puducherry", "Auroville Promenade Beach Basilica Puducherry India"],
    }
    queries = []
    if query:
        queries.append(("search", f"{query} {norm_state} India"))
    for extra in state_search_aliases.get(norm_state, []):
        if extra.startswith("Category:"):
            queries.append(("category", extra))
        else:
            queries.append(("search", extra))
    queries.extend([
        ("category", f"Category:Tourist attractions in {norm_state}"),
        ("category", f"Category:Monuments and memorials in {norm_state}"),
        ("category", f"Category:Forts in {norm_state}"),
        ("category", f"Category:Temples in {norm_state}"),
        ("category", f"Category:National parks in {norm_state}"),
        ("search", f"tourist attractions temples forts waterfalls in {norm_state} India"),
    ])

    def _run_wiki_query(q_pair):
        q_kind, q_val = q_pair
        try:
            if q_kind == "category":
                params = {
                    "action": "query",
                    "generator": "categorymembers",
                    "gcmtitle": q_val.replace(" ", "_"),
                    "gcmnamespace": 0,
                    "gcmlimit": 20,
                    "prop": "coordinates|pageimages|extracts",
                    "piprop": "thumbnail",
                    "pithumbsize": 800,
                    "exintro": 1,
                    "explaintext": 1,
                    "exchars": 380,
                    "format": "json",
                }
            else:
                params = {
                    "action": "query",
                    "generator": "search",
                    "gsrsearch": q_val,
                    "gsrlimit": 16,
                    "prop": "coordinates|pageimages|extracts",
                    "piprop": "thumbnail",
                    "pithumbsize": 800,
                    "exintro": 1,
                    "explaintext": 1,
                    "exchars": 380,
                    "format": "json",
                }
            r = requests.get("https://en.wikipedia.org/w/api.php", params=params, headers=headers, timeout=8)
            if r.status_code != 200:
                return []
            return list((r.json().get("query", {}).get("pages", {}) or {}).values())
        except Exception:
            return []

    with ThreadPoolExecutor(max_workers=4) as pool:
        page_batches = list(pool.map(_run_wiki_query, queries))

    for pages in page_batches:
        for page in pages:
            title = (page.get("title") or "").strip()
            if not title or title.lower() in seen:
                continue
            extract = (page.get("extract") or "").strip()
            if query and query.lower() not in title.lower() and query.lower() not in extract.lower():
                continue

            coords = page.get("coordinates") or []
            if not coords:
                continue
            lat = float(coords[0].get("lat", 0))
            lng = float(coords[0].get("lon", 0))

            if not _is_valid_place_candidate(
                title, norm_state, lat, lng, extract=extract, reverse_verify=True
            ):
                continue

            thumb = (page.get("thumbnail") or {}).get("source", "")
            if not _is_valid_wiki_thumbnail(thumb, place_name=title):
                thumb = _match_local_verified_image(title) or ""

            seen.add(title.lower())
            category = _map_external_category([extract[:150]], title)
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
                "best_time": infer_best_time_to_visit(title, norm_state, norm_state, category),
                "image_url": thumb,
                "tags": f"{category}|{norm_state}",
                "provider": "OpenStreetMap / Wikimedia",
            })
            if len(items) >= limit:
                return items
    return items


def discover_places_for_state(state_name: str, query: str = "", category: str = "", limit: int = 12) -> list:
    """
    Dynamically discovers tourist places in any Indian state/UT using:
    1. Geoapify Places API (primary if configured)
    2. Google Places API (compatible if configured)
    3. OpenStreetMap Overpass API (polygon-bounded)
    4. Parallel Wikimedia geotagged attractions discovery (fallback)
    Persists state-validated places to TouristPlace and returns exact matching records.
    """
    norm_state = normalize_state_name(state_name)
    if not norm_state:
        return []

    cache_key = f"discover_places_v2_{hashlib.md5(f'{norm_state}_{query}_{category}'.lower().encode()).hexdigest()}"
    cached_ids = cache.get(cache_key)
    if cached_ids is not None:
        return list(TouristPlace.objects.filter(id__in=cached_ids).order_by("-rating", "name"))

    exact_state_q = build_exact_state_q(norm_state)
    existing_qs = TouristPlace.objects.filter(exact_state_q)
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

    # Re-query strictly matching state records
    final_qs = TouristPlace.objects.filter(exact_state_q)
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
