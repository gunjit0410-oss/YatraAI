import os
import logging
from django.conf import settings
from django.db.models import Q
from tourism.models import TouristPlace, UserFeedback

logger = logging.getLogger(__name__)

_CHAT_GENAI_CLIENTS = {}


def _get_chat_client(api_key: str):
    from google import genai
    from google.genai import types

    if api_key not in _CHAT_GENAI_CLIENTS:
        _CHAT_GENAI_CLIENTS[api_key] = genai.Client(
            api_key=api_key,
            http_options=types.HttpOptions(timeout=18000),
        )
    return _CHAT_GENAI_CLIENTS[api_key]


SYSTEM_PROMPT = """
You are Yatra AI Assistant, an intelligent, friendly, and expert tourism and support virtual assistant for the Yatra AI platform (covering all 28 Indian States & 8 Union Territories).

YOUR PRIMARY MISSION:
1. Help users explore destinations across India with accurate state-specific guidance, trip ideas, itineraries, food/culture tips, and comparisons.
2. Guide users on Yatra AI features:
   - [Plan My Trip](/plan/): Select Starting State, Destination State, duration, budget, group style, and interests to generate the 3D Trip Matrix and AI itinerary with nearby economical stays.
   - [Explore Catalog](/explore/): Search destinations, filter by Indian State/UT or category, and listen to multilingual voice guides.
   - [My Trips](/my-trips/): View saved trips and favourite destinations.
3. Help with user complaints, troubleshooting, suggestions, and feedback clearly without requesting sensitive personal data.

CRITICAL RULES:
- Always format responses cleanly using short bullet points and bold headings.
- Never invent live prices, weather forecasts, or live transport schedules—remind users to verify live pricing/timings from official sources.
- If uncertain about a niche detail, state so honestly rather than inventing facts.
- Use clean navigation links when helpful: [Plan My Trip](/plan/), [Explore Catalog](/explore/), [My Trips](/my-trips/).
"""


def search_places_context(query: str) -> str:
    """Searches the TouristPlace database for relevant destinations matching user query terms."""
    query_clean = query.strip()
    if not query_clean or len(query_clean) < 2:
        return ""

    stop_words = {
        'best', 'places', 'place', 'visit', 'days', 'day', 'trip', 'for', 'the',
        'and', 'with', 'near', 'under', 'budget', 'show', 'suggest', 'what',
        'where', 'how', 'many', 'good', 'top', 'in', 'to', 'india',
    }
    words = [w.strip('?.,!') for w in query_clean.split() if len(w.strip('?.,!')) >= 3 and w.lower() not in stop_words]

    q_objects = Q()
    for word in words[:6]:
        q_objects |= (
            Q(name__icontains=word) |
            Q(city__icontains=word) |
            Q(state__icontains=word) |
            Q(category__icontains=word) |
            Q(tags__icontains=word)
        )

    if not q_objects:
        return ""

    places = TouristPlace.objects.exclude(state__iexact='India').filter(q_objects).order_by('-rating')[:6]
    if not places.exists():
        return ""

    context_items = []
    for p in places:
        context_items.append(
            f"• {p.name} ({p.city}, {p.state}) — {p.category} | Rating {p.rating}/5 | Best time: {p.best_time} | Est. entry: ₹{round(p.estimated_cost)}\n"
            f"  Summary: {p.short_description}"
        )
    return "\nVERIFIED YATRA AI DATABASE MATCHES:\n" + "\n".join(context_items)


def generate_fallback_bot_response(user_message: str, user=None) -> str:
    """Graceful rule-based fallback when Gemini API is offline or unreachable."""
    msg_lower = user_message.lower()

    if any(k in msg_lower for k in ['bug', 'issue', 'problem', 'error', 'not working', 'cant open', 'cannot open', 'broken', 'complaint', 'fault', 'failed']):
        UserFeedback.objects.create(
            user=user if (user and user.is_authenticated) else None,
            category='Complaint',
            subject='Chatbot Issue Report',
            message=user_message,
            status='Pending'
        )
        return (
            "🛠️ **Support Report Logged**\n\n"
            "I'm sorry you ran into trouble! Your issue has been recorded for review. Could you share which page/feature you were using and what happened?\n\n"
            "• You can also continue using [Plan My Trip](/plan/) or [Explore Catalog](/explore/)."
        )

    if any(k in msg_lower for k in ['feedback', 'suggestion', 'suggest place', 'improve', 'idea', 'feature request']):
        UserFeedback.objects.create(
            user=user if (user and user.is_authenticated) else None,
            category='Feedback',
            subject='Chatbot Feedback',
            message=user_message,
            status='Received'
        )
        return (
            "🎉 **Feedback Recorded**\n\n"
            "Thank you! Your suggestion has been saved so we can continue improving Yatra AI."
        )

    db_context = search_places_context(user_message)
    if db_context:
        lines = db_context.strip().split('\n')[1:]
        reply = f"📍 **Verified Destinations Matching '{user_message}':**\n\n" + "\n".join(lines)
        reply += "\n\n💡 You can build a full day-wise itinerary using [Plan My Trip](/plan/)!"
        return reply

    if any(k in msg_lower for k in ['hi', 'hello', 'hey', 'namaste', 'greetings']):
        return (
            "Namaste! 🙏 I'm your **Yatra AI Assistant**.\n\n"
            "I can help you discover destinations across all Indian states, plan multi-day trips, navigate Yatra AI, or record feedback and issues. What would you like to explore today?"
        )

    return (
        "🤖 **Yatra AI Assistant**\n\n"
        "Ask me about destinations in any Indian state, trip budgets, itineraries, website navigation, or feedback—or try [Plan My Trip](/plan/) and [Explore Catalog](/explore/)!"
    )


def handle_chat_query(user_message: str, history: list = None, user=None) -> dict:
    if not user_message or not user_message.strip():
        return {"success": False, "reply": "Please enter a message first."}

    user_message_clean = user_message.strip()[:1500]
    msg_lower = user_message_clean.lower()

    # Log explicit complaints or feedback cleanly to DB while still allowing Gemini response
    if any(k in msg_lower for k in ['complaint', 'not working', 'broken', 'bug', 'report a problem']):
        try:
            UserFeedback.objects.create(
                user=user if (user and user.is_authenticated) else None,
                category='Complaint',
                subject='Chatbot Complaint / Issue',
                message=user_message_clean,
                status='Pending',
            )
        except Exception:
            pass
    elif any(k in msg_lower for k in ['give feedback', 'i have a suggestion', 'suggest a new destination']):
        try:
            UserFeedback.objects.create(
                user=user if (user and user.is_authenticated) else None,
                category='Feedback',
                subject='Chatbot Suggestion',
                message=user_message_clean,
                status='Received',
            )
        except Exception:
            pass

    api_key = (
        getattr(settings, 'GEMINI_API_KEY', '')
        or getattr(settings, 'AI_API_KEY', '')
        or os.getenv('GEMINI_API_KEY', '')
        or os.getenv('AI_API_KEY', '')
    )
    model_name = (
        getattr(settings, 'GEMINI_MODEL', 'gemini-3.6-flash')
        or os.getenv('GEMINI_MODEL', 'gemini-3.6-flash')
    )

    if not api_key or api_key == 'your_gemini_api_key_here':
        reply = generate_fallback_bot_response(user_message_clean, user=user)
        return {"success": True, "reply": reply, "source": "Rule Engine Fallback", "model": "Offline"}

    try:
        from google.genai import types

        client = _get_chat_client(api_key)
        db_extra_context = search_places_context(user_message_clean)

        system_instruction_full = SYSTEM_PROMPT
        if db_extra_context:
            system_instruction_full += f"\n{db_extra_context}\n"

        history_formatted = []
        if history and isinstance(history, list):
            for item in history[-6:]:
                role = item.get('role', 'user')
                content = item.get('content', '')
                if content:
                    history_formatted.append(f"{'User' if role == 'user' else 'Assistant'}: {content}")

        history_str = "\n".join(history_formatted) if history_formatted else "No previous conversation history."
        prompt = f"RECENT CONVERSATION HISTORY:\n{history_str}\n\nCURRENT USER QUERY:\nUser: {user_message_clean}\nAssistant:"

        base_cfg = {
            "system_instruction": system_instruction_full,
            "temperature": 0.4,
            "max_output_tokens": 1500,
        }

        try:
            response = client.models.generate_content(
                model=model_name,
                contents=prompt,
                config=types.GenerateContentConfig(
                    **base_cfg,
                    thinking_config=types.ThinkingConfig(thinking_budget=0),
                ),
            )
        except Exception:
            response = client.models.generate_content(
                model=model_name,
                contents=prompt,
                config=types.GenerateContentConfig(**base_cfg),
            )

        reply_text = response.text.strip() if (response and getattr(response, 'text', None)) else ""
        if not reply_text:
            reply_text = generate_fallback_bot_response(user_message_clean, user=user)
            return {"success": True, "reply": reply_text, "source": "Fallback Engine", "model": model_name}

        return {"success": True, "reply": reply_text, "source": "Google Gemini API", "model": model_name}

    except Exception as e:
        err_str = str(e)
        logger.error(f"Gemini API chat failed ({type(e).__name__}): {err_str}")
        fallback_reply = generate_fallback_bot_response(user_message_clean, user=user)
        err_cat = "api_error"
        if "RESOURCE_EXHAUSTED" in err_str or "429" in err_str or "quota" in err_str.lower():
            err_cat = "quota_exceeded"
            fallback_reply += "\n\n*(Note: Live Gemini free-tier daily quota was reached (`429 RESOURCE_EXHAUSTED`), so Yatra AI answered using verified destination data.)*"
        elif "API_KEY_INVALID" in err_str or "401" in err_str or "403" in err_str:
            err_cat = "invalid_or_restricted_key"
        return {
            "success": True,
            "reply": fallback_reply,
            "source": "Fallback Engine",
            "error_type": err_cat,
        }
