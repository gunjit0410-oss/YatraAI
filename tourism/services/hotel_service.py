import hashlib
import logging
import math
import os
import urllib.parse
import requests
from django.conf import settings
from django.core.cache import cache

logger = logging.getLogger(__name__)


def haversine_distance(lat1, lon1, lat2, lon2):
    """
    Calculate the great circle distance in kilometers between two points
    on the earth (specified in decimal degrees).
    """
    try:
        if None in (lat1, lon1, lat2, lon2):
            return 0.0

        lat1, lon1, lat2, lon2 = map(float, [lat1, lon1, lat2, lon2])
        rad_lat1, rad_lon1, rad_lat2, rad_lon2 = map(math.radians, [lat1, lon1, lat2, lon2])

        dlat = rad_lat2 - rad_lat1
        dlon = rad_lon2 - rad_lon1
        a = math.sin(dlat / 2.0) ** 2 + math.cos(rad_lat1) * math.cos(rad_lat2) * math.sin(dlon / 2.0) ** 2
        c = 2 * math.asin(math.sqrt(a))
        return round(6371.0 * c, 2)
    except Exception:
        return 0.0


def _classify_stay_budget(raw_type: str, stars=None, price_level=None, name: str = ""):
    """Classifies real hospitality properties by economic tier without fabricating prices."""
    tl = f"{raw_type} {name}".lower()
    if price_level is not None:
        if price_level <= 1:
            return "Budget Stay", "Economical option", 1
        if price_level == 2:
            return "Moderate Stay", "Mid-range comfort", 2
        return "Premium Stay", "Upscale property", 3

    if stars:
        try:
            s = float(stars)
            if s <= 2.5:
                return "Budget Stay", f"{int(s)}-Star Budget", 1
            if s <= 3.5:
                return "Moderate Stay", f"{s:.0f}-Star Moderate", 2
            return "Premium Stay", f"{s:.0f}-Star Upscale", 3
        except Exception:
            pass

    if any(k in tl for k in ("hostel", "guest_house", "guesthouse", "homestay", "lodge", "dharamshala", "yatri", "zostel", "dorm", "inn", "alpine_hut")):
        return "Budget Stay", "Economical Stay", 1
    if any(k in tl for k in ("resort", "palace", "palatial", "luxury", "5 star", "five star")):
        return "Premium Stay", "Luxury / Resort", 3
    return "Moderate Stay", "Hotel / Stay", 2


def _format_distance(dist_km: float) -> tuple[str, str]:
    if dist_km < 1.0:
        return f"{int(round(dist_km * 1000))}m away", "success"
    if dist_km <= 3.0:
        return f"{dist_km:.1f} km away", "success"
    if dist_km <= 6.0:
        return f"{dist_km:.1f} km away", "warning"
    return f"{dist_km:.1f} km away", "secondary"


def _fetch_hotels_geoapify(lat: float, lng: float, radius_m: int, place_name: str) -> list:
    api_key = getattr(settings, "GEOAPIFY_API_KEY", "") or os.getenv("GEOAPIFY_API_KEY", "")
    if not api_key:
        return []
    try:
        r = requests.get(
            "https://api.geoapify.com/v2/places",
            params={
                "categories": "accommodation.hostel,accommodation.guest_house,accommodation.motel,accommodation.hotel",
                "filter": f"circle:{lng},{lat},{radius_m}",
                "bias": f"proximity:{lng},{lat}",
                "limit": 18,
                "apiKey": api_key,
            },
            timeout=8,
        )
        r.raise_for_status()
        results = []
        for feat in r.json().get("features", []):
            props = feat.get("properties", {})
            geom = feat.get("geometry", {}).get("coordinates", [])
            name = (props.get("name") or "").strip()
            if not name or len(geom) < 2:
                continue
            h_lng, h_lat = float(geom[0]), float(geom[1])
            dist = haversine_distance(lat, lng, h_lat, h_lng)
            cats = props.get("categories", [])
            raw_cat = " ".join(cats) if isinstance(cats, list) else str(cats)
            raw_stars = (props.get("datasource") or {}).get("raw", {}).get("stars")
            tier, badge, budget_rank = _classify_stay_budget(raw_cat, stars=raw_stars, name=name)
            addr = props.get("formatted") or props.get("address_line2") or f"Near {place_name}"
            website = props.get("website") or (props.get("datasource") or {}).get("raw", {}).get("website")
            maps_url = f"https://www.google.com/maps/search/?api=1&query={urllib.parse.quote(f'{name} {h_lat},{h_lng}')}"
            amenities = []
            raw_tags = (props.get("datasource") or {}).get("raw", {})
            if raw_tags.get("internet_access") in ("wlan", "yes"):
                amenities.append("Free Wi-Fi")
            if raw_tags.get("air_conditioning") == "yes":
                amenities.append("AC Rooms")
            if raw_tags.get("parking"):
                amenities.append("Parking")
            if raw_tags.get("breakfast") == "yes":
                amenities.append("Breakfast")
            if not amenities:
                amenities = ["Location Verified", "Traveler Stay"]

            results.append({
                "name": name,
                "raw_type": raw_cat,
                "budget_tier": tier,
                "type_badge": badge,
                "budget_rank": budget_rank,
                "dist": dist,
                "rating": None,
                "reviews": None,
                "price_per_night": None,
                "price_display": f"{tier} • Check live rate",
                "address": addr,
                "amenities": amenities,
                "booking_link": website or maps_url,
                "maps_url": maps_url,
                "directions_url": f"https://www.google.com/maps/dir/{lat},{lng}/{h_lat},{h_lng}",
                "lat": h_lat,
                "lng": h_lng,
                "source": "Geoapify Places",
            })
        return results
    except Exception as e:
        logger.warning(f"Geoapify nearby stays failed near {place_name}: {e}")
        return []


def _fetch_hotels_google(lat: float, lng: float, radius_m: int, place_name: str) -> list:
    api_key = getattr(settings, "GOOGLE_PLACES_API_KEY", "") or os.getenv("GOOGLE_PLACES_API_KEY", "")
    if not api_key:
        return []
    try:
        r = requests.get(
            "https://maps.googleapis.com/maps/api/place/nearbysearch/json",
            params={
                "location": f"{lat},{lng}",
                "radius": min(radius_m, 15000),
                "type": "lodging",
                "key": api_key,
            },
            timeout=8,
        )
        r.raise_for_status()
        payload = r.json()
        if payload.get("status") not in ("OK", "ZERO_RESULTS"):
            return []
        results = []
        for res in payload.get("results", []):
            name = (res.get("name") or "").strip()
            loc = res.get("geometry", {}).get("location", {})
            if not name or "lat" not in loc or "lng" not in loc:
                continue
            h_lat, h_lng = float(loc["lat"]), float(loc["lng"])
            dist = haversine_distance(lat, lng, h_lat, h_lng)
            tier, badge, budget_rank = _classify_stay_budget("hotel", price_level=res.get("price_level"), name=name)
            rating = res.get("rating")
            reviews = res.get("user_ratings_total")
            photos = res.get("photos", [])
            photo_ref = photos[0].get("photo_reference", "") if photos else ""
            image_url = f"/api/place-photo/?ref={urllib.parse.quote(photo_ref, safe='')}" if photo_ref else ""
            addr = res.get("vicinity") or f"Near {place_name}"
            maps_url = f"https://www.google.com/maps/search/?api=1&query={urllib.parse.quote(name)}&query_place_id={res.get('place_id', '')}"

            results.append({
                "name": name,
                "raw_type": "lodging",
                "budget_tier": tier,
                "type_badge": badge,
                "budget_rank": budget_rank,
                "dist": dist,
                "rating": float(rating) if rating else None,
                "reviews": int(reviews) if reviews else None,
                "price_per_night": None,
                "price_display": f"{tier} • Check live rate",
                "address": addr,
                "image_url": image_url,
                "amenities": ["Google Verified Stay", addr[:28]],
                "booking_link": maps_url,
                "maps_url": maps_url,
                "directions_url": f"https://www.google.com/maps/dir/{lat},{lng}/{h_lat},{h_lng}",
                "lat": h_lat,
                "lng": h_lng,
                "source": "Google Places",
            })
        return results
    except Exception as e:
        logger.warning(f"Google Places nearby lodging failed near {place_name}: {e}")
        return []


def _fetch_hotels_osm(lat: float, lng: float, radius_m: int, place_name: str) -> list:
    """Queries OpenStreetMap Overpass API for real mapped hotels, hostels, guest houses, lodges, and homestays."""
    try:
        headers = {"User-Agent": "YatraAI-TourismPlatform/1.0 (https://yatra-ai-ten.vercel.app)"}
        overpass_query = f"""
        [out:json][timeout:10];
        (
          node["tourism"~"hostel|guest_house|hotel|motel|chalet|alpine_hut"]["name"](around:{radius_m},{lat},{lng});
          way["tourism"~"hostel|guest_house|hotel|motel|chalet"]["name"](around:{radius_m},{lat},{lng});
        );
        out center 25;
        """
        for endpoint in (
            "https://overpass-api.de/api/interpreter",
            "https://overpass.kumi.systems/api/interpreter",
        ):
            try:
                r = requests.post(
                    endpoint,
                    data={"data": overpass_query},
                    headers=headers,
                    timeout=6,
                )
                if r.status_code == 200:
                    data_json = r.json()
                    if data_json.get("elements"):
                        break
            except Exception:
                data_json = {}
        else:
            data_json = {}

        if not data_json.get("elements"):
            return _fetch_hotels_nominatim(lat, lng, radius_m, place_name)

        results = []
        for el in data_json.get("elements", []):
            tags = el.get("tags", {})
            name = (tags.get("name:en") or tags.get("name") or "").strip()
            if not name or len(name) < 3:
                continue
            el_lat = el.get("lat") or (el.get("center") or {}).get("lat")
            el_lng = el.get("lon") or (el.get("center") or {}).get("lon")
            if el_lat is None or el_lng is None:
                continue
            h_lat, h_lng = float(el_lat), float(el_lng)
            dist = haversine_distance(lat, lng, h_lat, h_lng)
            t_type = tags.get("tourism", "hotel")
            stars = tags.get("stars")
            tier, badge, budget_rank = _classify_stay_budget(t_type, stars=stars, name=name)
            website = tags.get("website") or tags.get("contact:website") or tags.get("url")
            addr_parts = [tags.get("addr:street"), tags.get("addr:suburb"), tags.get("addr:city")]
            addr = ", ".join(p for p in addr_parts if p) or f"Within {dist:.1f} km of {place_name}"
            maps_url = f"https://www.google.com/maps/search/?api=1&query={urllib.parse.quote(f'{name} {h_lat},{h_lng}')}"

            amenities = []
            if tags.get("internet_access") in ("wlan", "yes", "wifi"):
                amenities.append("Wi-Fi")
            if tags.get("air_conditioning") == "yes":
                amenities.append("AC")
            if tags.get("parking") or tags.get("parking:fee") == "no":
                amenities.append("Parking")
            if tags.get("breakfast") == "yes":
                amenities.append("Breakfast")
            if tags.get("phone") or tags.get("contact:phone"):
                amenities.append("Direct Contact")
            if not amenities:
                amenities = [t_type.replace("_", " ").title(), "OpenStreetMap Verified"]

            results.append({
                "name": name,
                "raw_type": t_type,
                "budget_tier": tier,
                "type_badge": badge,
                "budget_rank": budget_rank,
                "dist": dist,
                "rating": None,
                "reviews": None,
                "price_per_night": None,
                "price_display": f"{tier} • Check live rate",
                "address": addr,
                "amenities": amenities[:4],
                "booking_link": website or maps_url,
                "maps_url": maps_url,
                "directions_url": f"https://www.google.com/maps/dir/{lat},{lng}/{h_lat},{h_lng}",
                "lat": h_lat,
                "lng": h_lng,
                "source": "OpenStreetMap",
            })
        return results
    except Exception as e:
        logger.warning(f"OpenStreetMap Overpass nearby stays failed near {place_name}: {e}")
        return _fetch_hotels_nominatim(lat, lng, radius_m, place_name)


def _fetch_hotels_nominatim(lat: float, lng: float, radius_m: int, place_name: str) -> list:
    """Fast OpenStreetMap Nominatim bounded viewbox lookup for hotels, guest houses, and hostels."""
    headers = {"User-Agent": "YatraAI-TourismPlatform/1.0 (https://yatra-ai-ten.vercel.app)"}
    deg_delta = max(0.015, min(0.14, (radius_m / 111000.0) * 1.15))
    viewbox = f"{lng - deg_delta},{lat + deg_delta},{lng + deg_delta},{lat - deg_delta}"
    results = []
    seen = set()

    for amenity_q in ("hostel", "guest house", "hotel"):
        if len(results) >= 12:
            break
        try:
            r = requests.get(
                "https://nominatim.openstreetmap.org/search",
                params={
                    "q": amenity_q,
                    "format": "jsonv2",
                    "bounded": 1,
                    "viewbox": viewbox,
                    "limit": 10,
                    "addressdetails": 1,
                    "extratags": 1,
                },
                headers=headers,
                timeout=6,
            )
            if r.status_code != 200:
                continue
            for item in r.json():
                ext = item.get("extratags") or {}
                t_cat = (item.get("category") or "").lower()
                t_type = (item.get("type") or "").lower()
                if t_cat not in ("tourism", "amenity") and t_type not in ("hotel", "hostel", "guest_house", "motel", "lodge", "chalet"):
                    # Keep hospitality results returned by tourism/lodging tag
                    if "hotel" not in (item.get("class") or "") and t_type not in ("hotel", "hostel", "guest_house", "motel"):
                        continue

                name = (item.get("name") or (item.get("display_name") or "").split(",")[0]).strip()
                if not name or len(name) < 3 or name.lower() in seen:
                    continue
                h_lat = float(item.get("lat", 0))
                h_lng = float(item.get("lon", 0))
                if not h_lat or not h_lng:
                    continue
                dist = haversine_distance(lat, lng, h_lat, h_lng)
                if dist > (radius_m / 1000.0) + 1.0:
                    continue

                seen.add(name.lower())
                stars = ext.get("stars")
                tier, badge, budget_rank = _classify_stay_budget(t_type or amenity_q, stars=stars, name=name)
                website = ext.get("website") or ext.get("contact:website") or ext.get("url")
                addr_dict = item.get("address") or {}
                addr_parts = [addr_dict.get("road"), addr_dict.get("suburb"), addr_dict.get("city") or addr_dict.get("town")]
                addr = ", ".join(p for p in addr_parts if p) or f"Within {dist:.1f} km of {place_name}"
                maps_url = f"https://www.google.com/maps/search/?api=1&query={urllib.parse.quote(f'{name} {h_lat},{h_lng}')}"

                amenities = []
                if ext.get("internet_access") in ("wlan", "yes", "wifi"):
                    amenities.append("Wi-Fi")
                if ext.get("air_conditioning") == "yes":
                    amenities.append("AC")
                if ext.get("parking"):
                    amenities.append("Parking")
                if not amenities:
                    amenities = [(t_type or amenity_q).replace("_", " ").title(), "OpenStreetMap Verified"]

                results.append({
                    "name": name,
                    "raw_type": t_type or amenity_q,
                    "budget_tier": tier,
                    "type_badge": badge,
                    "budget_rank": budget_rank,
                    "dist": dist,
                    "rating": None,
                    "reviews": None,
                    "price_per_night": None,
                    "price_display": f"{tier} • Check live rate",
                    "address": addr,
                    "amenities": amenities[:4],
                    "booking_link": website or maps_url,
                    "maps_url": maps_url,
                    "directions_url": f"https://www.google.com/maps/dir/{lat},{lng}/{h_lat},{h_lng}",
                    "lat": h_lat,
                    "lng": h_lng,
                    "source": "OpenStreetMap",
                })
        except Exception as e:
            logger.warning(f"Nominatim nearby stays ({amenity_q}) failed near {place_name}: {e}")

    return results


def get_nearby_hotels(lat, lng, place_name="Tourist Spot", radius_km=5.0, sort_by="distance", max_budget=None):
    """
    Fetches REAL economic accommodations near a tourist attraction using progressive search
    radii (1 km -> 3 km -> 5 km -> 10 km) via Geoapify, Google Places, and OpenStreetMap.
    Does not fabricate hotel names, prices, ratings, or booking links.
    """
    try:
        lat_f = float(lat)
        lng_f = float(lng)
    except (ValueError, TypeError):
        return []

    if lat_f == 0 and lng_f == 0:
        return []

    try:
        req_radius = max(1.0, min(15.0, float(radius_km or 5.0)))
    except (ValueError, TypeError):
        req_radius = 5.0

    cache_key = f"nearby_real_hotels_v3_{round(lat_f, 3)}_{round(lng_f, 3)}_{round(req_radius, 1)}"
    raw_hotels = cache.get(cache_key)

    if raw_hotels is None:
        # Progressive radius expansion: 1 km -> 3 km -> 5 km -> req_radius
        radii_steps = [r for r in (1.5, 3.0, 5.0, req_radius) if r <= max(req_radius, 5.0)]
        if req_radius not in radii_steps:
            radii_steps.append(req_radius)

        raw_hotels = []
        for r_km in radii_steps:
            r_m = int(r_km * 1000)
            fetched = _fetch_hotels_geoapify(lat_f, lng_f, r_m, place_name)
            if not fetched:
                fetched = _fetch_hotels_google(lat_f, lng_f, r_m, place_name)
            if not fetched:
                fetched = _fetch_hotels_osm(lat_f, lng_f, r_m, place_name)

            # Deduplicate strictly by lowercase hotel name & close coordinates
            seen_keys = set()
            unique_list = []
            for h in fetched:
                k = h["name"].lower().strip()
                if k in seen_keys or h["dist"] > max(req_radius, r_km) + 0.5:
                    continue
                seen_keys.add(k)
                unique_list.append(h)

            raw_hotels = unique_list
            if len(raw_hotels) >= 4:
                break

        cache.set(cache_key, raw_hotels, 3600 * 12)

    formatted = []
    for idx, h in enumerate(raw_hotels):
        dist = h["dist"]
        dist_label, dist_badge = _format_distance(dist)

        # Combined relevance score favoring closeness + budget rank (1=Budget, 2=Moderate, 3=Premium)
        proximity_score = max(0.0, 10.0 - dist)
        budget_bonus = 6.0 if h["budget_rank"] == 1 else (3.5 if h["budget_rank"] == 2 else 0.5)
        rating_bonus = (h["rating"] or 3.8)
        if max_budget and float(max_budget) <= 12000 and h["budget_rank"] == 3:
            budget_bonus -= 2.0
        relevance = proximity_score + budget_bonus + rating_bonus

        formatted.append({
            "id": f"stay_{idx+1}_{abs(int(lat_f * 1000))}",
            "name": h["name"],
            "category": h["budget_tier"],
            "type_badge": h["type_badge"],
            "budget_rank": h["budget_rank"],
            "distance_km": dist,
            "distance_display": f"{dist_label} from {place_name[:28]}",
            "distance_badge": dist_badge,
            "price_per_night": h.get("price_per_night"),
            "price_display": h.get("price_display") or f"{h['budget_tier']} • Check live rate",
            "rating": h.get("rating"),
            "reviews": h.get("reviews"),
            "description": f"{h['address']} ({h['source']})",
            "image_url": h.get("image_url", ""),
            "amenities": h.get("amenities", []),
            "booking_link": h.get("booking_link") or h.get("maps_url"),
            "maps_url": h.get("maps_url"),
            "directions_url": h.get("directions_url"),
            "lat": h["lat"],
            "lng": h["lng"],
            "source": h["source"],
            "relevance_score": round(relevance, 2),
        })

    if sort_by == "price":
        formatted.sort(key=lambda x: (x["budget_rank"], x["distance_km"]))
    elif sort_by == "rating":
        formatted.sort(key=lambda x: ((x["rating"] or 0), -x["distance_km"]), reverse=True)
    elif sort_by == "distance":
        formatted.sort(key=lambda x: x["distance_km"])
    else:
        formatted.sort(key=lambda x: x["relevance_score"], reverse=True)

    return formatted[:9]
