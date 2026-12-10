import hashlib
import json
import logging
import os
from django.conf import settings
from django.core.cache import cache

logger = logging.getLogger(__name__)

# Reuse GenAI client instances per API key to avoid repeated TLS/client setup overhead
_GENAI_CLIENTS = {}


def _get_genai_client(api_key: str):
    from google import genai
    from google.genai import types

    if api_key not in _GENAI_CLIENTS:
        _GENAI_CLIENTS[api_key] = genai.Client(
            api_key=api_key,
            http_options=types.HttpOptions(timeout=18000),
        )
    return _GENAI_CLIENTS[api_key]


def generate_fallback_itinerary(preferences: dict, recommended_places: list) -> dict:
    """
    Generates a deterministic day-wise itinerary when Gemini AI is unavailable or offline.
    """
    num_days = max(1, int(preferences.get('num_days', 3)))
    starting = preferences.get('starting_location', 'India').strip() or 'India'
    dest = preferences.get('destination', 'India').title()
    pace = preferences.get('travel_pace', 'Balanced')
    interests = ", ".join(preferences.get('interests', ['Heritage', 'Nature']))

    days_list = []
    num_places = len(recommended_places)

    if num_places == 0:
        return {
            "days": [],
            "summary": f"No destinations are currently available for this location ({dest}). Try another destination.",
            "no_places": True,
            "source": "System Notification"
        }

    place_index = 0
    day_titles = [
        "Arrival & Architectural Icons",
        "Natural Wonders & Local Heritage",
        "Cultural Trails & Regional Cuisine",
        "Leisure Exploration & Viewpoints",
        "Hidden Corners & Departure Circuit",
    ]

    for day in range(1, num_days + 1):
        morning_place = recommended_places[place_index % num_places]
        place_index += 1
        afternoon_place = recommended_places[place_index % num_places]
        place_index += 1
        evening_place = recommended_places[place_index % num_places]
        place_index += 1

        title = f"Day {day}: {day_titles[(day - 1) % len(day_titles)]}"
        if day == 1 and starting and starting.lower() != dest.lower():
            title = f"Day 1: Departure from {starting} & {dest} Highlights"

        days_list.append({
            "day_number": day,
            "title": title,
            "morning": {
                "place_name": morning_place.name,
                "place_id": getattr(morning_place, 'id', None),
                "city": morning_place.city,
                "lat": morning_place.latitude,
                "lng": morning_place.longitude,
                "activity": f"Morning visit to {morning_place.name} ({morning_place.category}). Explore key viewpoints and heritage architecture.",
                "duration": f"{morning_place.recommended_duration} Hours",
                "estimated_cost": morning_place.estimated_cost,
                "tip": f"Recommended visiting window: {morning_place.best_time}."
            },
            "afternoon": {
                "place_name": afternoon_place.name,
                "place_id": getattr(afternoon_place, 'id', None),
                "city": afternoon_place.city,
                "lat": afternoon_place.latitude,
                "lng": afternoon_place.longitude,
                "activity": f"Explore {afternoon_place.name} followed by regional cuisine near {afternoon_place.city}.",
                "duration": f"{afternoon_place.recommended_duration} Hours",
                "estimated_cost": afternoon_place.estimated_cost,
                "tip": f"Carry water and allocate time for local markets around {afternoon_place.city}."
            },
            "evening": {
                "place_name": evening_place.name,
                "place_id": getattr(evening_place, 'id', None),
                "city": evening_place.city,
                "lat": evening_place.latitude,
                "lng": evening_place.longitude,
                "activity": f"Evening promenade and sunset views at {evening_place.name}.",
                "duration": "2.5 Hours",
                "estimated_cost": round(evening_place.estimated_cost * 0.5, 2),
                "tip": "Arrive 45 minutes before dusk for golden-hour photography."
            }
        })

    flags = getattr(settings, 'FEATURE_FLAGS', {})
    source_label = (
        "Personalized Travel Planner"
        if not flags.get('ENABLE_ADVANCED_AI_RECOMMENDATIONS', True)
        else "Smart Rule Engine (Offline Fallback)"
    )

    return {
        "days": days_list,
        "summary": f"Curated {num_days}-day itinerary departing from {starting} to {dest}, tailored for {preferences.get('travel_type', 'Friends')} with a {pace.lower()} pace focusing on {interests}.",
        "source": source_label
    }


def _rehydrate_itinerary_places(parsed: dict, recommended_places: list) -> dict:
    """
    Injects verified DB coordinates, city names, and costs back into Gemini output
    so the prompt doesn't waste tokens copying latitude/longitude arrays.
    """
    by_id = {getattr(p, 'id', None): p for p in recommended_places if getattr(p, 'id', None)}
    by_name = {p.name.lower().strip(): p for p in recommended_places}

    for day_obj in parsed.get('days', []):
        for slot_key in ('morning', 'afternoon', 'evening'):
            slot = day_obj.get(slot_key)
            if not isinstance(slot, dict):
                continue
            matched = by_id.get(slot.get('place_id')) or by_name.get(str(slot.get('place_name', '')).lower().strip())
            if not matched and slot.get('place_name'):
                target_l = str(slot.get('place_name', '')).lower()
                for cand_name, cand_obj in by_name.items():
                    if target_l in cand_name or cand_name in target_l:
                        matched = cand_obj
                        break
            if matched:
                slot['place_id'] = getattr(matched, 'id', None)
                slot['place_name'] = matched.name
                slot['city'] = matched.city
                slot['lat'] = matched.latitude
                slot['lng'] = matched.longitude
                if not slot.get('estimated_cost'):
                    slot['estimated_cost'] = matched.estimated_cost
    return parsed


def generate_ai_itinerary(preferences: dict, recommended_places: list) -> dict:
    """
    Generates a personalized day-wise itinerary using Gemini LLM API with:
    - Cached identical plan lookups
    - Compact prompt payload + server-side coordinate re-hydration
    - Zero-thinking budget on Flash models for low latency
    - Automatic deterministic fallback on API error/timeout
    """
    if not recommended_places:
        return {
            "days": [],
            "summary": "No destinations are currently available for this location. Try another destination.",
            "no_places": True,
            "source": "System Notification"
        }

    flags = getattr(settings, 'FEATURE_FLAGS', {})
    if not flags.get('ENABLE_ADVANCED_AI_RECOMMENDATIONS', True):
        return generate_fallback_itinerary(preferences, recommended_places)

    # Check itinerary response cache
    place_sig = sorted(getattr(p, 'id', p.name) for p in recommended_places[:8])
    cache_payload = {
        "s": preferences.get("starting_location", ""),
        "d": preferences.get("destination", ""),
        "n": int(preferences.get("num_days", 3)),
        "t": preferences.get("travel_type", "Friends"),
        "p": preferences.get("travel_pace", "Balanced"),
        "i": sorted(preferences.get("interests", [])),
        "ids": place_sig,
    }
    cache_key = "itin_v2_" + hashlib.md5(json.dumps(cache_payload, sort_keys=True, default=str).encode("utf-8")).hexdigest()
    cached_plan = cache.get(cache_key)
    if cached_plan:
        return cached_plan

    api_key = getattr(settings, 'GEMINI_API_KEY', '') or getattr(settings, 'AI_API_KEY', '') or os.getenv('GEMINI_API_KEY', '') or os.getenv('AI_API_KEY', '')
    model_name = getattr(settings, 'GEMINI_MODEL', 'gemini-3.6-flash') or os.getenv('GEMINI_MODEL', 'gemini-3.6-flash')

    if not api_key or api_key == 'your_gemini_api_key_here':
        logger.info("AI API key missing or default. Utilizing local fallback itinerary engine.")
        return generate_fallback_itinerary(preferences, recommended_places)

    try:
        from google.genai import types

        client = _get_genai_client(api_key)

        # Compact schema: server re-hydrates lat/lng/city after generation
        places_compact = [
            {
                "id": getattr(p, 'id', None),
                "name": p.name,
                "city": p.city,
                "cat": p.category,
                "cost": p.estimated_cost,
                "hrs": p.recommended_duration,
            }
            for p in recommended_places[:8]
        ]

        start_loc = preferences.get('starting_location', 'India')
        dest_loc = preferences.get('destination', 'India')
        num_days = max(1, int(preferences.get('num_days', 3)))
        circuit_note = (
            f"Intra-state circuit starting from {start_loc}."
            if start_loc.lower() == dest_loc.lower()
            else f"Begin Day 1 departing from {start_loc} to {dest_loc}."
        )

        prompt = (
            f"Create a {num_days}-day Indian travel JSON itinerary ({preferences.get('travel_type', 'Friends')}, "
            f"pace={preferences.get('travel_pace', 'Balanced')}, budget=₹{preferences.get('budget', 15000)}, "
            f"interests={', '.join(preferences.get('interests', []))}). {circuit_note}\n"
            f"Use ONLY these verified places (return exact id and place_name): {json.dumps(places_compact, separators=(',', ':'))}\n"
            f'Return strict JSON: {{"days":[{{"day_number":1,"title":"...","morning":{{"place_id":1,"place_name":"...","activity":"Concise 1-2 sentences","duration":"3 Hours","estimated_cost":300,"tip":"Short tip"}},"afternoon":{{...}},"evening":{{...}}}}],"summary":"1-2 sentences"}}'
        )

        config_kwargs = {
            "response_mime_type": "application/json",
            "temperature": 0.25,
            "max_output_tokens": 2048,
        }
        try:
            config = types.GenerateContentConfig(
                **config_kwargs,
                thinking_config=types.ThinkingConfig(thinking_budget=0),
            )
            response = client.models.generate_content(model=model_name, contents=prompt, config=config)
        except Exception:
            # Fallback if installed model/SDK variant rejects thinking_budget=0
            config = types.GenerateContentConfig(**config_kwargs)
            response = client.models.generate_content(model=model_name, contents=prompt, config=config)

        raw_text = response.text.strip()
        if raw_text.startswith("```json"):
            raw_text = raw_text[7:]
        if raw_text.startswith("```"):
            raw_text = raw_text[3:]
        if raw_text.endswith("```"):
            raw_text = raw_text[:-3]

        parsed = json.loads(raw_text.strip())
        parsed = _rehydrate_itinerary_places(parsed, recommended_places)
        parsed['source'] = 'Gemini AI'
        cache.set(cache_key, parsed, 3600 * 6)
        return parsed

    except Exception as e:
        logger.error(f"Error calling Gemini AI API: {str(e)}. Falling back to offline engine.")
        return generate_fallback_itinerary(preferences, recommended_places)
