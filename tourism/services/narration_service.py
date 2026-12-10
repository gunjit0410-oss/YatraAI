import hashlib
import logging
import os
import re
import requests
from django.conf import settings
from django.core.cache import cache

logger = logging.getLogger(__name__)

_NARRATION_CLIENTS = {}

LANGUAGE_SPECS = {
    "hi": {"name": "Hindi", "bcp47": "hi-IN", "tts_tl": "hi", "script": "Devanagari", "range": (0x0900, 0x097F)},
    "bh": {"name": "Bhojpuri", "bcp47": "hi-IN", "tts_tl": "hi", "script": "Devanagari", "range": (0x0900, 0x097F)},
    "mr": {"name": "Marathi", "bcp47": "mr-IN", "tts_tl": "mr", "script": "Devanagari", "range": (0x0900, 0x097F)},
    "gu": {"name": "Gujarati", "bcp47": "gu-IN", "tts_tl": "gu", "script": "Gujarati", "range": (0x0A80, 0x0AFF)},
    "te": {"name": "Telugu", "bcp47": "te-IN", "tts_tl": "te", "script": "Telugu", "range": (0x0C00, 0x0C7F)},
    "ml": {"name": "Malayalam", "bcp47": "ml-IN", "tts_tl": "ml", "script": "Malayalam", "range": (0x0D00, 0x0D7F)},
    "en": {"name": "English", "bcp47": "en-IN", "tts_tl": "en-IN", "script": "Latin", "range": (0x0041, 0x007A)},
}

# Unicode codepoint bases for phonetic transliteration across Indian scripts
SCRIPT_BASES = {
    "hi": 0x0900,
    "bh": 0x0900,
    "mr": 0x0900,
    "gu": 0x0A80,
    "te": 0x0C00,
    "ml": 0x0D00,
}

MONTH_TRANSLATIONS = {
    "hi": {"january": "जनवरी", "february": "फ़रवरी", "march": "मार्च", "april": "अप्रैल", "may": "मई", "june": "जून", "july": "जुलाई", "august": "अगस्त", "september": "सितंबर", "october": "अक्टूबर", "november": "नवंबर", "december": "दिसंबर", "to": "से", "and": "और", "for": "के लिए", "snow": "बर्फबारी"},
    "bh": {"january": "जनवरी", "february": "फरवरी", "march": "मार्च", "april": "अप्रैल", "may": "मई", "june": "जून", "july": "जुलाई", "august": "अगस्त", "september": "सितंबर", "october": "अक्टूबर", "november": "नवंबर", "december": "दिसंबर", "to": "से", "and": "आ", "for": "खातिर", "snow": "बर्फ"},
    "mr": {"january": "जानेवारी", "february": "फेब्रुवारी", "march": "मार्च", "april": "एप्रिल", "may": "मे", "june": "जून", "july": "जुलै", "august": "ऑगस्ट", "september": "सप्टेंबर", "october": "ऑक्टोबर", "november": "नोव्हेंबर", "december": "डिसेंबर", "to": "ते", "and": "आणि", "for": "साठी", "snow": "हिमवर्षाव"},
    "gu": {"january": "જાન્યુઆરી", "february": "ફેબ્રુઆરી", "march": "માર્ચ", "april": "એપ્રિલ", "may": "મે", "june": "જૂન", "july": "જુલાઈ", "august": "ઓગસ્ટ", "september": "સપ્ટેમ્બર", "october": "ઓક્ટોબર", "november": "નવેમ્બર", "december": "ડિસેમ્બર", "to": "થી", "and": "અને", "for": "માટે", "snow": "બરફ"},
    "te": {"january": "జనవరి", "february": "ఫిబ్రవరి", "march": "మార్చి", "april": "ఏప్రిల్", "may": "మే", "june": "జూన్", "july": "జులై", "august": "ఆగస్టు", "september": "సెప్టెంబర్", "october": "అక్టోబర్", "november": "నవంబర్", "december": "డిసెంబర్", "to": "నుండి", "and": "మరియు", "for": "కోసం", "snow": "మంచు"},
    "ml": {"january": "ജനുവരി", "february": "ഫെബ്രുവരി", "march": "മാർച്ച്", "april": "ഏപ്രിൽ", "may": "മേയ്", "june": "ജൂൺ", "july": "ജൂലൈ", "august": "ഓഗസ്റ്റ്", "september": "സെപ്റ്റംബർ", "october": "ഒക്ടോബർ", "november": "നവംബർ", "december": "ഡിസംബർ", "to": "മുതൽ", "and": "ഉം", "for": "വേണ്ടി", "snow": "മഞ്ഞ്"},
}


def _transliterate_word_indic(word: str, base: int) -> str:
    """
    Lightweight phonetic Latin -> Indic script transliterator (Devanagari, Gujarati, Telugu, Malayalam)
    so proper nouns in fallback scripts stay 100% inside the native script with zero English tokens.
    """
    def c(off):
        return chr(base + off)

    digraphs = [
        ("chh", 0x1B), ("ksh", 0x15), ("sh", 0x36), ("ch", 0x1A),
        ("th", 0x25), ("dh", 0x27), ("bh", 0x2D), ("ph", 0x2B),
        ("gh", 0x18), ("kh", 0x16), ("jh", 0x1D), ("ng", 0x19),
    ]
    singles = {
        "k": 0x15, "c": 0x15, "g": 0x17, "j": 0x1C, "t": 0x24,
        "d": 0x26, "n": 0x28, "p": 0x2A, "f": 0x2B, "b": 0x2C,
        "m": 0x2E, "y": 0x2F, "r": 0x30, "l": 0x32, "v": 0x35,
        "w": 0x35, "s": 0x38, "h": 0x39, "q": 0x15, "z": 0x1C, "x": 0x15,
    }
    indep_vowels = {"a": 0x05, "e": 0x0F, "i": 0x07, "o": 0x13, "u": 0x09}
    matras = {"aa": 0x3E, "ee": 0x40, "oo": 0x42, "ai": 0x48, "au": 0x4C, "i": 0x3F, "u": 0x41, "e": 0x47, "o": 0x4B, "a": 0x3E}
    virama = 0x4D

    w = re.sub(r"[^a-zA-Z]", "", word).lower()
    if not w:
        return ""

    out = []
    i = 0
    while i < len(w):
        matched_cons = None
        for dg, off in digraphs:
            if w.startswith(dg, i):
                matched_cons = off
                i += len(dg)
                break
        if matched_cons is None and w[i] in singles:
            matched_cons = singles[w[i]]
            i += 1

        if matched_cons is not None:
            out.append(c(matched_cons))
            # Check trailing vowel matra
            if i < len(w):
                found_m = False
                for mv in ("aa", "ee", "oo", "ai", "au"):
                    if w.startswith(mv, i):
                        out.append(c(matras[mv]))
                        i += 2
                        found_m = True
                        break
                if not found_m and w[i] in matras:
                    # Short 'a' is inherent in Indic consonants (skip adding aa-matra except at end if non-inherent)
                    if w[i] != "a":
                        out.append(c(matras[w[i]]))
                    i += 1
                elif not found_m and i < len(w) and w[i] in singles:
                    # Half-consonant cluster
                    out.append(c(virama))
            continue

        if w[i] in indep_vowels:
            out.append(c(indep_vowels[w[i]]))
            i += 1
        else:
            i += 1
    return "".join(out)


def _localize_text_to_script(text: str, lang_key: str) -> str:
    """Translates month keywords and transliterates all remaining Latin words into target script."""
    if lang_key == "en" or not text:
        return text
    base = SCRIPT_BASES.get(lang_key)
    if not base:
        return text
    vocab = MONTH_TRANSLATIONS.get(lang_key, {})

    def _repl(match):
        tok = match.group(0)
        tl = tok.lower()
        if tl in vocab:
            return vocab[tl]
        return _transliterate_word_indic(tok, base) or tok

    return re.sub(r"[A-Za-z]+", _repl, text)


def _get_client(api_key: str):
    from google import genai
    from google.genai import types

    if api_key not in _NARRATION_CLIENTS:
        _NARRATION_CLIENTS[api_key] = genai.Client(
            api_key=api_key,
            http_options=types.HttpOptions(timeout=15000),
        )
    return _NARRATION_CLIENTS[api_key]


def _matches_target_script(text: str, lang_key: str) -> bool:
    """Ensures narration uses ONLY the target regional script (never switching back to English)."""
    if lang_key == "en":
        return True
    spec = LANGUAGE_SPECS.get(lang_key)
    if not spec:
        return True
    lo, hi = spec["range"]
    alpha_chars = [ch for ch in text if ch.isalpha()]
    if not alpha_chars:
        return False
    # Strictly forbid any Latin word >= 2 chars in non-English narration output
    if re.search(r"[A-Za-z]{2,}", text):
        return False
    target_chars = sum(1 for ch in alpha_chars if lo <= ord(ch) <= hi)
    return (target_chars / len(alpha_chars)) >= 0.85


def _split_into_sentences(text: str) -> list[str]:
    """Splits narration into crisp sentences suitable for continuous chunked Web Speech without cutoff."""
    raw = re.split(r"(?<=[।\.!\?])\s+", text.strip())
    sentences = []
    for chunk in raw:
        clean = re.sub(r"\s+", " ", chunk).strip()
        if not clean:
            continue
        if len(clean) > 155 and "," in clean:
            subparts = [p.strip() for p in clean.split(",") if p.strip()]
            buf = ""
            for sp in subparts:
                if len(buf) + len(sp) < 130:
                    buf = f"{buf}, {sp}" if buf else sp
                else:
                    if buf:
                        sentences.append(buf)
                    buf = sp
            if buf:
                sentences.append(buf)
        else:
            sentences.append(clean)
    return sentences


def _build_pure_native_fallback(
    lang_key: str,
    place_name: str,
    city: str,
    state: str,
    category: str,
    best_time: str,
) -> str:
    """
    Pure native-script multi-sentence narration with phonetic transliteration of place names
    and localized season names so ZERO English tokens ever appear.
    """
    p_loc = _localize_text_to_script(place_name, lang_key)
    c_loc = _localize_text_to_script(city, lang_key)
    s_loc = _localize_text_to_script(state, lang_key)
    cat_loc = _localize_text_to_script(category or "Destination", lang_key)
    bt_loc = _localize_text_to_script(best_time or "October to March", lang_key)

    if lang_key == "hi":
        return (
            f"नमस्ते। आपका स्वागत है {p_loc} की यात्रा पर। "
            f"यह प्रसिद्ध {cat_loc} स्थल {c_loc}, {s_loc} में स्थित है। "
            f"अपनी स्थापत्य सुंदरता, स्थानीय संस्कृति और ऐतिहासिक महत्व के कारण यह यात्रियों के बीच अत्यंत लोकप्रिय है। "
            f"इस स्थान की यात्रा के लिए सबसे अच्छा समय {bt_loc} माना जाता है।"
        )
    if lang_key == "bh":
        return (
            f"प्रणाम। {p_loc} के यात्रा पर रउआ सभे के स्वागत बा। "
            f"ई सुंदर पर्यटन स्थल {c_loc}, {s_loc} में स्थित बा। "
            f"अपना सांस्कृतिक पहचान आ प्राकृतिक खूबसूरती खातिर ई जगह भारत भर में मशहूर बा। "
            f"इहाँ घूमे खातिर सबसे बढ़िया समय {bt_loc} होला।"
        )
    if lang_key == "mr":
        return (
            f"नमस्कार। {p_loc} या प्रसिद्ध पर्यटन स्थळावर आपले मनःपूर्वक स्वागत आहे। "
            f"हे सुंदर ठिकाण {c_loc}, {s_loc} येथे वसलेले आहे। "
            f"येथील सांस्कृतिक वारसा आणि निसर्गसौंदर्य प्रवाशांना भुरळ घालते। "
            f"या ठिकाणाला भेट देण्यासाठी सर्वोत्तम कालावधी {bt_loc} आहे।"
        )
    if lang_key == "gu":
        return (
            f"નમસ્તે. {p_loc} ની મુલાકાતમાં આપનું હાર્દિક સ્વાગત છે. "
            f"આ પ્રખ્યાત પર્યટન સ્થળ {c_loc}, {s_loc} ખાતે આવેલું છે. "
            f"તેની અદ્ભુત સુંદરતા અને સમૃદ્ધ વારસા માટે આ સ્થળ દેશભરમાં જાણીતું છે. "
            f"અહીં ફરવા માટેનો શ્રેષ્ઠ સમય {bt_loc} છે."
        )
    if lang_key == "te":
        return (
            f"నమస్కారం. {p_loc} పర్యాటక ప్రదేశానికి మీకు స్వాగతం. "
            f"ఈ ప్రసిద్ధ ప్రదేశం {c_loc}, {s_loc} లో ఉంది. "
            f"ఇక్కడి చారిత్రక వైభవం మరియు ప్రకృతి సౌందర్యం పర్యాటకులను ఎంతో ఆకట్టుకుంటాయి. "
            f"ఈ ప్రదేశాన్ని సందర్శించడానికి ఉత్తమ సమయం {bt_loc}."
        )
    if lang_key == "ml":
        return (
            f"നമസ്കാരം. {p_loc} സന്ദർശനത്തിലേക്ക് സ്വാഗതം. "
            f"ഈ പ്രശസ്തമായ വിനോദസഞ്ചാര കേന്ദ്രം {c_loc}, {s_loc} സംസ്ഥാനത്താണ് സ്ഥിതി ചെയ്യുന്നത്. "
            f"ഇവിടുത്തെ സാംസ്കാരിക പൈതൃകവും പ്രകൃതിഭംഗിയും സഞ്ചാരികളെ ആകർഷിക്കുന്നു. "
            f"ഈ സ്ഥലം സന്ദർശിക്കാൻ ഏറ്റവും അനുയോജ്യമായ സമയം {bt_loc} ആണ്."
        )
    return (
        f"Welcome to {place_name}, located in {city}, {state}. "
        f"Known as a celebrated {category.lower()} destination, it showcases memorable heritage and regional character. "
        f"The ideal season to visit is typically {best_time or 'October to March'}."
    )


def generate_native_narration(
    place_name: str,
    city: str = "",
    state: str = "",
    category: str = "",
    description: str = "",
    best_time: str = "",
    lang_key: str = "en",
) -> dict:
    """
    Produces a complete audio-guide narration strictly inside the user's selected language
    with zero Latin/English script mixing even under offline/quota-limited fallback.
    """
    lang_key = (lang_key or "en").lower().strip()
    if lang_key not in LANGUAGE_SPECS:
        lang_key = "en"
    spec = LANGUAGE_SPECS[lang_key]

    cache_sig = hashlib.md5(f"{place_name}_{city}_{state}_{lang_key}".lower().encode("utf-8")).hexdigest()
    cache_key = f"narration_v3_{lang_key}_{cache_sig}"
    cached = cache.get(cache_key)
    if cached:
        return cached

    if lang_key == "en":
        clean_desc = (description or "").strip()
        text = (
            f"Welcome to {place_name}, located in {city}, {state}. "
            f"{clean_desc} "
            f"The best time to explore {place_name} is {best_time or 'October to March'}."
        )
        res = {
            "success": True,
            "language": lang_key,
            "language_name": spec["name"],
            "bcp47": spec["bcp47"],
            "text": text,
            "segments": _split_into_sentences(text),
            "source": "English Script",
        }
        cache.set(cache_key, res, 86400 * 7)
        return res

    api_key = (
        getattr(settings, "GEMINI_API_KEY", "")
        or getattr(settings, "AI_API_KEY", "")
        or os.getenv("GEMINI_API_KEY", "")
        or os.getenv("AI_API_KEY", "")
    )
    model_name = (
        getattr(settings, "GEMINI_MODEL", "gemini-3.6-flash")
        or os.getenv("GEMINI_MODEL", "gemini-3.6-flash")
    )

    script_text = ""
    source_used = "Pure Native Script Engine"

    if api_key and api_key != "your_gemini_api_key_here":
        try:
            from google.genai import types

            client = _get_client(api_key)
            prompt = (
                f"Write a warm, clear audio tour-guide narration of 4 complete sentences about the Indian destination below strictly in {spec['name']} ({spec['script']} script ONLY).\n"
                f"CRITICAL RULES:\n"
                f"1. Output ONLY {spec['name']} in {spec['script']} script.\n"
                f"2. DO NOT use ANY English words, Latin letters, brackets, emojis, bullet points, or headings.\n"
                f"3. Transliterate all place names ({place_name}, {city}, {state}) into {spec['script']} script.\n"
                f"4. Translate visiting months ({best_time or 'October to March'}) into {spec['name']}.\n\n"
                f"Destination: {place_name} in {city}, {state} ({category})\n"
                f"Details: {(description or '')[:480]}"
            )

            cfg = {"temperature": 0.25, "max_output_tokens": 700}
            try:
                resp = client.models.generate_content(
                    model=model_name,
                    contents=prompt,
                    config=types.GenerateContentConfig(
                        **cfg,
                        thinking_config=types.ThinkingConfig(thinking_budget=0),
                    ),
                )
            except Exception:
                resp = client.models.generate_content(
                    model=model_name,
                    contents=prompt,
                    config=types.GenerateContentConfig(**cfg),
                )

            candidate = (getattr(resp, "text", "") or "").strip()
            candidate = re.sub(r"[*_`#]", "", candidate).strip()
            candidate = _localize_text_to_script(candidate, lang_key)
            if candidate and _matches_target_script(candidate, lang_key):
                script_text = candidate
                source_used = "Gemini Native Translation"
        except Exception as e:
            logger.warning(f"Gemini narration translation fallback ({lang_key}): {e}")

    if not script_text:
        script_text = _build_pure_native_fallback(
            lang_key, place_name, city, state, category, best_time
        )

    res = {
        "success": True,
        "language": lang_key,
        "language_name": spec["name"],
        "bcp47": spec["bcp47"],
        "text": script_text,
        "segments": _split_into_sentences(script_text),
        "source": source_used,
    }
    cache.set(cache_key, res, 86400 * 7 if source_used == "Gemini Native Translation" else 3600)
    return res


def synthesize_narration_audio(text: str, lang_key: str) -> tuple[bytes | None, str]:
    """
    Synthesizes crystal-clear MPEG audio exclusively in the requested target language.
    Returns (audio_bytes, error_message). Never falls back to English for non-English requests.
    """
    lang_clean = (lang_key or "").lower().strip()
    if lang_clean not in LANGUAGE_SPECS:
        return None, f"Unsupported narration language: {lang_key}"

    clean_text = re.sub(r"\s+", " ", (text or "").strip())
    if not clean_text:
        return None, "Empty narration text."

    # Keep chunks well within ~200 chars for fast, complete sentence synthesis
    chunk = clean_text[:220]
    spec = LANGUAGE_SPECS[lang_clean]
    tts_tl = spec["tts_tl"]

    cache_key = "tts_mp3_v1_" + hashlib.md5(f"{lang_clean}_{chunk}".encode("utf-8")).hexdigest()
    cached_audio = cache.get(cache_key)
    if cached_audio:
        return cached_audio, ""

    try:
        r = requests.get(
            "https://translate.google.com/translate_tts",
            params={
                "ie": "UTF-8",
                "client": "tw-ob",
                "tl": tts_tl,
                "q": chunk,
            },
            headers={"User-Agent": "Mozilla/5.0"},
            timeout=10,
        )
        if r.status_code == 200 and r.content and len(r.content) > 256:
            cache.set(cache_key, r.content, 86400 * 7)
            return r.content, ""
        return None, f"TTS engine returned status {r.status_code} for {spec['name']}."
    except Exception as e:
        logger.warning(f"Audio synthesis failed for {lang_clean}: {e}")
        return None, f"Unable to synthesize {spec['name']} audio right now."
