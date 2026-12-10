import json
from django.shortcuts import render, redirect, get_object_or_404
from django.contrib.auth import login, logout, authenticate
from django.contrib.auth.forms import AuthenticationForm
from django.contrib.auth.decorators import login_required
from django.contrib import messages
from django.db.models import Q
from django.http import JsonResponse, HttpResponse
from django.views.decorators.csrf import ensure_csrf_cookie
from rest_framework.decorators import api_view
from rest_framework.response import Response

from .models import TouristPlace, SavedTrip, Favourite, UserFeedback
from .forms import PlanTripForm, CustomUserCreationForm
from .services.recommendation import get_recommendations, get_active_places_queryset
from .services.ai_service import generate_ai_itinerary
from .services.budget_service import calculate_trip_budget
from .services.places_service import (
    INDIAN_STATES_AND_UTS,
    build_exact_state_q,
    discover_places_for_state,
    get_state_coordinates,
    normalize_state_name,
)


from django.conf import settings

@ensure_csrf_cookie
def home_view(request):
    """Landing Page with 3D React Production UI or fallback Django template."""
    dist_index = settings.BASE_DIR / 'frontend' / 'dist' / 'index.html'
    if dist_index.exists():
        return render(request, 'index.html')

    active_qs = get_active_places_queryset()
    featured_places = active_qs.order_by('-rating')[:12]
    enable_hidden_gems = getattr(settings, 'FEATURE_FLAGS', {}).get('ENABLE_HIDDEN_GEMS', True)
    hidden_gems = active_qs.filter(is_hidden_gem=True)[:4] if enable_hidden_gems else []
    
    categories = [
        {'name': 'Heritage', 'icon': 'fa-landmark', 'count': active_qs.filter(category='Heritage').count()},
        {'name': 'Nature', 'icon': 'fa-tree', 'count': active_qs.filter(category='Nature').count()},
        {'name': 'Adventure', 'icon': 'fa-mountain', 'count': active_qs.filter(category='Adventure').count()},
        {'name': 'Culture', 'icon': 'fa-masks-theater', 'count': active_qs.filter(category='Culture').count()},
        {'name': 'Spiritual', 'icon': 'fa-om', 'count': active_qs.filter(category='Spiritual').count()},
        {'name': 'Beach', 'icon': 'fa-umbrella-beach', 'count': active_qs.filter(category='Beach').count()},
        {'name': 'Hill Station', 'icon': 'fa-cloud-sun-rain', 'count': active_qs.filter(category='Hill Station').count()},
        {'name': 'Food', 'icon': 'fa-utensils', 'count': active_qs.filter(category='Food').count()},
    ]

    context = {
        'featured_places': featured_places,
        'hidden_gems': hidden_gems,
        'categories': categories,
    }
    return render(request, 'home.html', context)


CATEGORY_THEMES = {
    'heritage': {
        'name': 'Heritage',
        'icon': 'fa-landmark',
        'badge': 'Architectural Marvels & Historical Legends',
        'subtitle': 'Explore ancient forts, royal palaces, and UNESCO world heritage monuments across India.',
        'gradient': 'linear-gradient(135deg, #1e1b4b 0%, #431407 50%, #78350f 100%)',
        'accent_color': '#f59e0b',
        'text_badge_bg': 'rgba(245, 158, 11, 0.2)',
        'hero_img': '/static/images/places/kumbhalgarh.jpg',
    },
    'nature': {
        'name': 'Nature',
        'icon': 'fa-tree',
        'badge': 'Serene Wilderness & Natural Wonders',
        'subtitle': 'Immerse yourself in lush valleys, cascading waterfalls, crystal rivers, and pristine green landscapes.',
        'gradient': 'linear-gradient(135deg, #064e3b 0%, #022c22 50%, #14532d 100%)',
        'accent_color': '#10b981',
        'text_badge_bg': 'rgba(16, 185, 129, 0.2)',
        'hero_img': '/static/images/places/cherrapunji.jpg',
    },
    'wildlife': {
        'name': 'Wildlife',
        'icon': 'fa-paw',
        'badge': 'Wild Safaris & Forest Sanctuaries',
        'subtitle': 'Encounter royal Bengal tigers, Asiatic lions, and rare species in India\'s premier national parks.',
        'gradient': 'linear-gradient(135deg, #451a03 0%, #78350f 50%, #1c1917 100%)',
        'accent_color': '#f97316',
        'text_badge_bg': 'rgba(249, 115, 22, 0.2)',
        'hero_img': '/static/images/places/kanha.jpg',
    },
    'spiritual': {
        'name': 'Spiritual',
        'icon': 'fa-om',
        'badge': 'Sacred Pilgrimages & Peaceful Ghats',
        'subtitle': 'Discover ancient holy temples, mystical riverside ghats, and timeless spiritual tranquility.',
        'gradient': 'linear-gradient(135deg, #311042 0%, #4c1d95 50%, #1e1b4b 100%)',
        'accent_color': '#a855f7',
        'text_badge_bg': 'rgba(168, 85, 247, 0.2)',
        'hero_img': '/static/images/places/kashi.jpg',
    },
    'adventure': {
        'name': 'Adventure',
        'icon': 'fa-mountain',
        'badge': 'Adrenaline & Extreme Explorations',
        'subtitle': 'Conquer dramatic granite canyons, high Himalayan passes, and thrilling offbeat trails.',
        'gradient': 'linear-gradient(135deg, #7f1d1d 0%, #991b1b 50%, #1e293b 100%)',
        'accent_color': '#ef4444',
        'text_badge_bg': 'rgba(239, 68, 68, 0.2)',
        'hero_img': '/static/images/places/gandikota.jpg',
    },
    'hill-station': {
        'name': 'Hill Station',
        'icon': 'fa-cloud-sun-rain',
        'badge': 'Misty Peaks & Mountain Retreats',
        'subtitle': 'Escape to cool pine-scented hills, mist-shrouded valleys, and serene tea plantation slopes.',
        'gradient': 'linear-gradient(135deg, #0f172a 0%, #0e7490 50%, #164e63 100%)',
        'accent_color': '#06b6d4',
        'text_badge_bg': 'rgba(6, 182, 212, 0.2)',
        'hero_img': 'https://images.unsplash.com/photo-1593693397690-362cb9666fc2?q=80&w=1200',
    },
    'culture': {
        'name': 'Culture',
        'icon': 'fa-masks-theater',
        'badge': 'Living Traditions & Folk Heritage',
        'subtitle': 'Experience vibrant living art forms, Portuguese heritage quarters, and sacred island traditions.',
        'gradient': 'linear-gradient(135deg, #4c0519 0%, #831843 50%, #2e1065 100%)',
        'accent_color': '#ec4899',
        'text_badge_bg': 'rgba(236, 72, 153, 0.2)',
        'hero_img': 'https://images.unsplash.com/photo-1582510003544-4d00b7f74220?q=80&w=1200',
    },
    'beach': {
        'name': 'Beach',
        'icon': 'fa-umbrella-beach',
        'badge': 'Sun, Sand & Ocean Coastlines',
        'subtitle': 'Relax along golden sandy shores, coastal cliff views, and pristine oceanic horizons.',
        'gradient': 'linear-gradient(135deg, #0c4a6e 0%, #0284c7 50%, #0369a1 100%)',
        'accent_color': '#38bdf8',
        'text_badge_bg': 'rgba(56, 189, 248, 0.2)',
        'hero_img': '/static/images/places/dhanushkodi.jpg',
    },
}


def category_detail_view(request, category_slug):
    """Unique custom-themed landing page for each travel category."""
    slug_lower = category_slug.lower().strip()
    theme = CATEGORY_THEMES.get(slug_lower)
    
    if not theme:
        cat_name = category_slug.replace('-', ' ').title()
        theme = {
            'name': cat_name,
            'icon': 'fa-compass',
            'badge': f'Explore {cat_name}',
            'subtitle': f'Discover top-rated destinations under {cat_name}.',
            'gradient': 'linear-gradient(135deg, #0f172a 0%, #1e293b 100%)',
            'accent_color': '#f59e0b',
            'text_badge_bg': 'rgba(245, 158, 11, 0.2)',
            'hero_img': 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?q=80&w=1200',
        }
    
    active_qs = get_active_places_queryset()
    places = active_qs.filter(category__iexact=theme['name']).order_by('-rating')
    enable_hidden_gems = getattr(settings, 'FEATURE_FLAGS', {}).get('ENABLE_HIDDEN_GEMS', True)
    hidden_gems = places.filter(is_hidden_gem=True) if enable_hidden_gems else active_qs.none()
    
    context = {
        'theme': theme,
        'places': places,
        'hidden_gems': hidden_gems,
        'total_count': places.count(),
    }
    return render(request, 'category_detail.html', context)



def explore_view(request):
    """Search and filter page for tourist places."""
    active_qs = get_active_places_queryset()
    qs = active_qs

    query = request.GET.get('q', '').strip()
    category = request.GET.get('category', '').strip()
    state = request.GET.get('state', '').strip()
    max_cost = request.GET.get('max_cost', '').strip()
    hidden_only = request.GET.get('hidden_gem', '').strip()

    if query:
        qs = qs.filter(
            Q(name__icontains=query) |
            Q(city__icontains=query) |
            Q(state__icontains=query) |
            Q(description__icontains=query) |
            Q(tags__icontains=query)
        )

    if category:
        qs = qs.filter(category__iexact=category)

    if state:
        norm_state = normalize_state_name(state)
        state_filter = build_exact_state_q(norm_state or state)

        if qs.filter(state_filter).count() < 4:
            discover_places_for_state(norm_state or state, query=query, category=category, limit=12)
        qs = qs.filter(state_filter)

    if max_cost and max_cost.isdigit():
        qs = qs.filter(estimated_cost__lte=float(max_cost))

    enable_hidden_gems = getattr(settings, 'FEATURE_FLAGS', {}).get('ENABLE_HIDDEN_GEMS', True)
    if hidden_only == '1' and enable_hidden_gems:
        qs = qs.filter(is_hidden_gem=True)

    states_list = [s['name'] for s in INDIAN_STATES_AND_UTS]
    categories_list = TouristPlace.CATEGORY_CHOICES

    context = {
        'places': qs,
        'query': query,
        'selected_category': category,
        'selected_state': state,
        'max_cost': max_cost,
        'hidden_only': hidden_only,
        'states': states_list,
        'categories': categories_list,
    }
    return render(request, 'explore.html', context)


def place_detail_view(request, pk):
    """Detailed view for a single tourist place."""
    place = get_object_or_404(TouristPlace, pk=pk)
    is_favourite = False
    if request.user.is_authenticated:
        is_favourite = Favourite.objects.filter(user=request.user, place=place).exists()

    nearby_places = get_active_places_queryset().filter(state=place.state).exclude(pk=place.pk)[:3]

    context = {
        'place': place,
        'is_favourite': is_favourite,
        'nearby_places': nearby_places,
    }
    return render(request, 'place_detail.html', context)


def plan_trip_view(request):
    """Core Trip Planner preference form view."""
    if request.method == 'POST':
        form = PlanTripForm(request.POST)
        if form.is_valid():
            # Store in session for recommendations view
            request.session['trip_preferences'] = form.cleaned_data
            return redirect('recommendations')
    else:
        saved_prefs = request.session.get('trip_preferences')
        initial_dest = request.GET.get('dest', '')
        if saved_prefs and not initial_dest:
            form = PlanTripForm(initial=saved_prefs)
        else:
            initial_data = {'destination': normalize_state_name(initial_dest)} if initial_dest else {}
            form = PlanTripForm(initial=initial_data)

    return render(request, 'plan_trip.html', {
        'form': form,
        'initial_step': request.GET.get('step', '1'),
    })


def recommendations_view(request):
    """Displays ranked places from local recommendation engine."""
    preferences = request.session.get('trip_preferences')

    if not preferences:
        messages.info(request, "Please enter your travel preferences first.")
        return redirect('plan_trip')

    recommendations = get_recommendations(preferences, limit=12)

    context = {
        'preferences': preferences,
        'recommendations': recommendations,
    }
    return render(request, 'recommendations.html', context)


def itinerary_view(request):
    """Generates day-wise itinerary, budget analysis, and interactive map route."""
    if request.method == 'POST':
        place_ids = request.POST.getlist('selected_places')
        preferences = request.session.get('trip_preferences', {})

        if not place_ids:
            # Pick top 6 recommendations automatically if none checked
            recs = get_recommendations(preferences, limit=6)
            places = [r['place'] for r in recs]
        else:
            places = list(TouristPlace.objects.filter(id__in=place_ids))

        # Store selected place IDs in session
        request.session['selected_place_ids'] = [p.id for p in places]

    else:
        preferences = request.session.get('trip_preferences', {})
        place_ids = request.session.get('selected_place_ids', [])
        if not preferences:
            return redirect('plan_trip')

        if place_ids:
            places = list(TouristPlace.objects.filter(id__in=place_ids))
        else:
            recs = get_recommendations(preferences, limit=6)
            places = [r['place'] for r in recs]

    # 1. Generate AI Itinerary (or Fallback)
    itinerary_data = generate_ai_itinerary(preferences, places)

    # 2. Calculate Budget
    budget_info = calculate_trip_budget(preferences, places)

    # 3. Prepare Map Coordinates List
    map_places = []
    for p in places:
        map_places.append({
            'id': p.id,
            'name': p.name,
            'city': p.city,
            'lat': p.latitude,
            'lng': p.longitude,
            'category': p.category,
            'image': p.image_url,
            'cost': p.estimated_cost
        })

    # Save current itinerary context in session for saving
    request.session['current_itinerary'] = itinerary_data
    request.session['current_budget_info'] = budget_info

    context = {
        'preferences': preferences,
        'places': places,
        'itinerary': itinerary_data,
        'budget': budget_info,
        'map_places_json': json.dumps(map_places),
    }
    return render(request, 'itinerary.html', context)


@login_required
def save_trip_view(request):
    """Saves generated itinerary to user's account."""
    if request.method == 'POST':
        preferences = request.session.get('trip_preferences', {})
        place_ids = request.session.get('selected_place_ids', [])
        itinerary_data = request.session.get('current_itinerary', {})
        budget_info = request.session.get('current_budget_info', {})

        if not preferences:
            messages.error(request, "No active trip session found.")
            return redirect('plan_trip')

        dest = preferences.get('destination', 'India')
        days = preferences.get('num_days', 3)
        trip_name = f"{days}-Day {dest.title()} Explorer"

        trip = SavedTrip.objects.create(
            user=request.user,
            trip_name=trip_name,
            starting_location=preferences.get('starting_location', 'Origin'),
            destination=dest,
            num_days=days,
            budget=preferences.get('budget', 15000),
            travel_type=preferences.get('travel_type', 'Friends'),
            travel_pace=preferences.get('travel_pace', 'Balanced'),
            interests=", ".join(preferences.get('interests', [])),
            itinerary_json=itinerary_data,
            total_estimated_cost=budget_info.get('total_estimated', 0.0)
        )

        if place_ids:
            trip.selected_places.set(TouristPlace.objects.filter(id__in=place_ids))

        messages.success(request, f"Trip '{trip_name}' successfully saved to your profile!")
        return redirect('my_trips')

    return redirect('itinerary')


@login_required
def my_trips_view(request):
    """Displays saved trips for the authenticated user."""
    trips = SavedTrip.objects.filter(user=request.user)
    favourites = Favourite.objects.filter(user=request.user).select_related('place')

    context = {
        'trips': trips,
        'favourites': favourites,
    }
    return render(request, 'my_trips.html', context)


@login_required
def saved_trip_detail_view(request, pk):
    """Detail view for a previously saved trip."""
    trip = get_object_or_404(SavedTrip, pk=pk, user=request.user)
    places = trip.selected_places.all()

    map_places = []
    for p in places:
        map_places.append({
            'id': p.id,
            'name': p.name,
            'city': p.city,
            'lat': p.latitude,
            'lng': p.longitude,
            'category': p.category,
            'image': p.image_url,
            'cost': p.estimated_cost
        })

    context = {
        'trip': trip,
        'places': places,
        'itinerary': trip.itinerary_json,
        'map_places_json': json.dumps(map_places),
    }
    return render(request, 'saved_trip_detail.html', context)


@login_required
def delete_trip_view(request, pk):
    """Deletes a saved trip."""
    if request.method == 'POST':
        trip = get_object_or_404(SavedTrip, pk=pk, user=request.user)
        trip.delete()
        messages.success(request, "Trip removed successfully.")
    return redirect('my_trips')


def hidden_gems_view(request):
    """Dedicated page highlighting lesser-known eco-tourism hidden gems."""
    if not getattr(settings, 'FEATURE_FLAGS', {}).get('ENABLE_HIDDEN_GEMS', True):
        return redirect('explore')
    hidden_gems = TouristPlace.objects.filter(is_hidden_gem=True).order_by('-sustainability_score')
    return render(request, 'hidden_gems.html', {'hidden_gems': hidden_gems})


@login_required
def toggle_favourite_view(request, place_id):
    """AJAX / POST toggle for favouriting a tourist place."""
    place = get_object_or_404(TouristPlace, id=place_id)
    fav, created = Favourite.objects.get_or_create(user=request.user, place=place)
    
    if not created:
        fav.delete()
        is_fav = False
        msg = f"Removed {place.name} from Favourites."
    else:
        is_fav = True
        msg = f"Added {place.name} to Favourites!"

    if request.headers.get('x-requested-with') == 'XMLHttpRequest':
        return JsonResponse({'status': 'ok', 'is_favourite': is_fav, 'message': msg})

    messages.info(request, msg)
    return redirect('place_detail', pk=place_id)


# Authentication Views
def register_view(request):
    """User registration view."""
    if request.user.is_authenticated:
        return redirect('my_trips')

    if request.method == 'POST':
        form = CustomUserCreationForm(request.POST)
        if form.is_valid():
            user = form.save()
            login(request, user)
            messages.success(request, f"Welcome to YatraAI, {user.username}!")
            return redirect('my_trips')
    else:
        form = CustomUserCreationForm()

    return render(request, 'register.html', {'form': form})


def login_view(request):
    """User login view."""
    if request.user.is_authenticated:
        return redirect('my_trips')

    if request.method == 'POST':
        form = AuthenticationForm(request, data=request.POST)
        if form.is_valid():
            user = form.get_user()
            login(request, user)
            messages.success(request, f"Welcome back, {user.username}!")
            next_url = request.GET.get('next', 'my_trips')
            return redirect(next_url)
    else:
        form = AuthenticationForm()

    return render(request, 'login.html', {'form': form})


def logout_view(request):
    """User logout view."""
    logout(request)
    messages.info(request, "You have logged out successfully.")
    return redirect('home')


# REST API Authentication Views
@ensure_csrf_cookie
@api_view(['GET'])
def api_auth_status(request):
    """Returns current user authentication status as JSON."""
    if request.user.is_authenticated:
        return Response({
            'is_authenticated': True,
            'username': request.user.username,
            'email': request.user.email,
        })
    return Response({'is_authenticated': False, 'username': None})


@api_view(['POST'])
def api_login_view(request):
    """API Login view for JSON requests."""
    try:
        data = request.data if isinstance(request.data, dict) else json.loads(request.body.decode('utf-8'))
    except Exception:
        data = request.POST

    username = data.get('username', '').strip()
    password = data.get('password', '')

    user = authenticate(request, username=username, password=password)
    if user is not None:
        login(request, user)
        return Response({'success': True, 'username': user.username, 'message': f'Welcome back, {user.username}!'})
    return Response({'success': False, 'message': 'Invalid username or password.'}, status=400)


@api_view(['POST'])
def api_register_view(request):
    """API Register view for JSON requests."""
    try:
        data = request.data if isinstance(request.data, dict) else json.loads(request.body.decode('utf-8'))
    except Exception:
        data = request.POST

    username = data.get('username', '').strip()
    password = data.get('password', '')
    email = data.get('email', '').strip()

    if not username or not password:
        return Response({'success': False, 'message': 'Username and password are required.'}, status=400)

    from django.contrib.auth.models import User
    if User.objects.filter(username=username).exists():
        return Response({'success': False, 'message': 'Username is already taken.'}, status=400)

    user = User.objects.create_user(username=username, password=password, email=email)
    login(request, user)
    return Response({'success': True, 'username': user.username, 'message': f'Welcome to YatraAI, {user.username}!'})


@api_view(['POST', 'GET'])
def api_logout_view(request):
    """API Logout view."""
    logout(request)
    return Response({'success': True, 'message': 'Logged out successfully.'})


# REST API endpoints for DRF
@api_view(['GET'])
def api_destinations_list(request):
    """Returns distinct states and cities from the database for dynamic autocomplete."""
    active_qs = get_active_places_queryset()
    states = list(active_qs.values_list('state', flat=True).distinct().order_by('state'))
    cities = list(active_qs.values_list('city', flat=True).distinct().order_by('city'))
    return Response({
        'states': states,
        'cities': cities
    })


@api_view(['GET'])
def api_places_list(request):
    """DRF Endpoint listing places as JSON with full spatial coordinates & metadata."""
    places = get_active_places_queryset()
    enable_hidden_gems = getattr(settings, 'FEATURE_FLAGS', {}).get('ENABLE_HIDDEN_GEMS', True)
    data = []
    for p in places:
        data.append({
            'id': p.id,
            'name': p.name,
            'state': p.state,
            'city': p.city,
            'category': p.category,
            'description': p.description,
            'short_description': p.short_description,
            'best_time': p.best_time,
            'estimated_cost': p.estimated_cost,
            'recommended_duration': p.recommended_duration,
            'latitude': p.latitude,
            'longitude': p.longitude,
            'rating': p.rating,
            'image_url': p.image_url,
            'tags': p.tag_list,
            'is_hidden_gem': p.is_hidden_gem if enable_hidden_gems else False,
            'sustainability_score': p.sustainability_score,
        })
    return Response(data)


@api_view(['POST'])
def api_chat_view(request):
    """
    POST API Endpoint for Yatra AI Floating Chatbot.
    Receives user message and optional conversation history, returns AI response.
    """
    if not getattr(settings, 'FEATURE_FLAGS', {}).get('ENABLE_CHATBOT', True):
        return Response({'success': False, 'reply': 'Assistant is disabled in this version.'}, status=403)

    try:
        data = request.data if isinstance(request.data, dict) else json.loads(request.body.decode('utf-8'))
    except Exception:
        data = request.POST

    user_message = data.get('message', '').strip()
    history = data.get('history', [])

    if not user_message:
        return Response({'success': False, 'reply': 'Please type a message before sending.'}, status=400)

    from .services.chatbot_service import handle_chat_query
    res = handle_chat_query(
        user_message,
        history=history,
        user=request.user if request.user.is_authenticated else None
    )
    return Response(res)


@api_view(['POST'])
def api_feedback_view(request):
    """
    POST API Endpoint for explicitly submitting user complaints, feedback, or suggestions.
    """
    try:
        data = request.data if isinstance(request.data, dict) else json.loads(request.body.decode('utf-8'))
    except Exception:
        data = request.POST

    category = data.get('category', 'Feedback')
    message = data.get('message', '').strip()
    subject = data.get('subject', 'User Direct Submission')
    contact_email = data.get('email', '')

    if not message:
        return Response({'success': False, 'message': 'Message body cannot be empty.'}, status=400)

    fb = UserFeedback.objects.create(
        user=request.user if request.user.is_authenticated else None,
        category=category,
        subject=subject,
        message=message,
        contact_email=contact_email
    )
    return Response({'success': True, 'message': 'Thank you! Your feedback has been recorded successfully.', 'id': fb.id})


@api_view(['GET'])
def api_nearby_hotels_view(request):
    """
    GET API Endpoint to fetch nearby budget/economic hotel recommendations for a tourist spot.
    Query params: lat, lng, place_id, place_name, radius, sort
    """
    if not getattr(settings, 'FEATURE_FLAGS', {}).get('ENABLE_HOTEL_RECOMMENDATIONS', True):
        return Response({
            'success': False,
            'hotels': [],
            'message': 'Hotel recommendations are disabled in this version.'
        }, status=403)

    lat = request.GET.get('lat') or request.GET.get('latitude')
    lng = request.GET.get('lng') or request.GET.get('longitude')
    place_name = request.GET.get('place_name', 'Spot')
    
    try:
        radius = float(request.GET.get('radius', 5.0))
    except (ValueError, TypeError):
        radius = 5.0

    sort_by = request.GET.get('sort') or request.GET.get('sort_by') or 'distance'
    max_budget = request.GET.get('max_budget')

    if (not lat or not lng) and request.GET.get('place_id'):
        try:
            place = TouristPlace.objects.get(pk=request.GET.get('place_id'))
            lat = place.latitude
            lng = place.longitude
            if not place_name or place_name == 'Spot':
                place_name = place.name
        except TouristPlace.DoesNotExist:
            pass

    from .services.hotel_service import get_nearby_hotels
    hotels = get_nearby_hotels(
        lat=lat,
        lng=lng,
        place_name=place_name,
        radius_km=radius,
        sort_by=sort_by,
        max_budget=max_budget,
    )

    return Response({
        'success': True,
        'place_name': place_name,
        'lat': lat,
        'lng': lng,
        'total_found': len(hotels),
        'hotels': hotels
    })


@api_view(['POST'])
def api_save_trip_view(request):
    """API endpoint for saving a generated itinerary from the SPA."""
    if not request.user.is_authenticated:
        return Response({'success': False, 'message': 'Authentication required.'}, status=401)

    try:
        data = request.data if isinstance(request.data, dict) else json.loads(request.body.decode('utf-8'))
    except Exception:
        data = {}

    itinerary_json = data.get('itinerary_json') or {}
    trip_name = data.get('trip_name') or itinerary_json.get('trip_name') or 'My Yatra Trip'
    destination = data.get('destination') or itinerary_json.get('destination') or 'India'
    starting_location = data.get('starting_location') or 'New Delhi'
    num_days = int(data.get('num_days') or itinerary_json.get('num_days') or 3)
    budget = float(data.get('budget') or itinerary_json.get('total_budget') or 15000)
    total_estimated_cost = float(data.get('total_estimated_cost') or itinerary_json.get('total_estimated_cost') or 0)
    travel_type = data.get('travel_type') or 'Friends'
    travel_pace = data.get('travel_pace') or 'Balanced'
    interests = data.get('interests') or ''
    if isinstance(interests, list):
        interests = ', '.join(interests)

    trip = SavedTrip.objects.create(
        user=request.user,
        trip_name=trip_name,
        starting_location=starting_location,
        destination=destination,
        num_days=num_days,
        budget=budget,
        travel_type=travel_type,
        travel_pace=travel_pace,
        interests=interests,
        itinerary_json=itinerary_json,
        total_estimated_cost=total_estimated_cost,
    )

    selected_places = itinerary_json.get('selected_places', [])
    place_ids = [p.get('id') for p in selected_places if isinstance(p, dict) and p.get('id')]
    if place_ids:
        trip.selected_places.set(TouristPlace.objects.filter(id__in=place_ids))

    return Response({
        'success': True,
        'message': f"Trip '{trip_name}' saved successfully!",
        'id': trip.id,
    })


@api_view(['GET'])
def api_my_trips_view(request):
    """API endpoint returning the authenticated user's saved trips."""
    if not request.user.is_authenticated:
        return Response({'trips': []})

    trips = SavedTrip.objects.filter(user=request.user).order_by('-created_at')
    data = []
    for t in trips:
        data.append({
            'id': t.id,
            'trip_name': t.trip_name,
            'destination': t.destination,
            'starting_location': t.starting_location,
            'num_days': t.num_days,
            'budget': t.budget,
            'total_estimated_cost': t.total_estimated_cost,
            'created_at': t.created_at.strftime('%b %d, %Y'),
            'itinerary_json': t.itinerary_json,
        })
    return Response({'trips': data})


@api_view(['DELETE', 'POST'])
def api_delete_trip_view(request, pk):
    """API endpoint for deleting a saved trip owned by the authenticated user."""
    if not request.user.is_authenticated:
        return Response({'success': False, 'message': 'Authentication required.'}, status=401)

    trip = get_object_or_404(SavedTrip, pk=pk, user=request.user)
    trip.delete()
    return Response({'success': True, 'message': 'Trip deleted successfully.'})


@api_view(['GET'])
def api_favourites_list_view(request):
    """API endpoint returning the authenticated user's favourite destination IDs and items."""
    if not request.user.is_authenticated:
        return Response({'favourite_ids': [], 'favourites': []})

    favs = Favourite.objects.filter(user=request.user).select_related('place').order_by('-created_at')
    favourite_ids = []
    items = []
    for f in favs:
        p = f.place
        favourite_ids.append(p.id)
        items.append({
            'id': p.id,
            'name': p.name,
            'state': p.state,
            'city': p.city,
            'category': p.category,
            'description': p.description,
            'short_description': p.short_description,
            'best_time': p.best_time,
            'estimated_cost': p.estimated_cost,
            'recommended_duration': p.recommended_duration,
            'latitude': p.latitude,
            'longitude': p.longitude,
            'rating': p.rating,
            'image_url': p.image_url,
            'tags': p.tag_list,
            'is_hidden_gem': False if getattr(settings, 'MINOR_PROJECT_MODE', False) else p.is_hidden_gem,
            'sustainability_score': p.sustainability_score,
        })
    return Response({'favourite_ids': favourite_ids, 'favourites': items})


@api_view(['POST'])
def api_toggle_favourite_view(request, place_id):
    """API endpoint to toggle a place in the authenticated user's favourites."""
    if not request.user.is_authenticated:
        return Response({'success': False, 'message': 'Authentication required.'}, status=401)

    place = get_object_or_404(TouristPlace, pk=place_id)
    fav, created = Favourite.objects.get_or_create(user=request.user, place=place)
    if not created:
        fav.delete()
        is_fav = False
        msg = f"Removed {place.name} from Favourites."
    else:
        is_fav = True
        msg = f"Added {place.name} to Favourites."

    return Response({'success': True, 'is_favourite': is_fav, 'place_id': place.id, 'message': msg})


@api_view(['POST'])
def api_recommendations_view(request):
    """
    POST API Endpoint returning weighted personalized place recommendations
    using tourism.services.recommendation.get_recommendations.
    """
    try:
        data = request.data if isinstance(request.data, dict) else json.loads(request.body.decode('utf-8'))
    except Exception:
        data = {}

    starting_loc = (data.get('starting_location') or '').strip()
    destination = (data.get('destination') or '').strip()
    if not starting_loc or not destination:
        return Response({
            'success': False,
            'message': 'Please select both a Starting State and a Destination State.'
        }, status=400)

    preferences = {
        'starting_location': normalize_state_name(starting_loc),
        'destination': normalize_state_name(destination),
        'num_days': int(data.get('num_days', 3)),
        'budget': float(data.get('budget', 15000)),
        'travel_type': data.get('travel_type', 'Friends'),
        'travel_pace': data.get('travel_pace', 'Balanced'),
        'interests': data.get('interests', []),
        'prefer_hidden_gems': bool(data.get('prefer_hidden_gems', True)),
    }

    recs = get_recommendations(preferences, limit=12)
    enable_hidden_gems = getattr(settings, 'FEATURE_FLAGS', {}).get('ENABLE_HIDDEN_GEMS', True)
    results = []
    for item in recs:
        p = item['place']
        results.append({
            'id': p.id,
            'name': p.name,
            'state': p.state,
            'city': p.city,
            'category': p.category,
            'description': p.description,
            'short_description': p.short_description,
            'best_time': p.best_time,
            'estimated_cost': p.estimated_cost,
            'recommended_duration': p.recommended_duration,
            'latitude': p.latitude,
            'longitude': p.longitude,
            'rating': p.rating,
            'image_url': p.image_url,
            'tags': p.tag_list,
            'is_hidden_gem': p.is_hidden_gem if enable_hidden_gems else False,
            'sustainability_score': p.sustainability_score,
            'match_score': item['score'],
            'match_percentage': item['score'],
            'rationales': item['reasons'],
        })

    return Response({
        'success': True,
        'starting_point': get_state_coordinates(preferences['starting_location']),
        'recommendations': results,
    })


@api_view(['POST'])
def api_generate_itinerary_view(request):
    """
    POST API Endpoint generating a personalized day-wise itinerary via Gemini AI
    (with smart fallback) and itemized budget analysis for the React SPA.
    """
    try:
        data = request.data if isinstance(request.data, dict) else json.loads(request.body.decode('utf-8'))
    except Exception:
        data = {}

    preferences = data.get('preferences') or {}
    place_ids = data.get('place_ids') or []
    starting_loc = normalize_state_name((preferences.get('starting_location') or '').strip())
    dest = normalize_state_name((preferences.get('destination') or 'India').strip())
    preferences = {
        **preferences,
        'starting_location': starting_loc or 'India',
        'destination': dest or 'India',
    }

    if place_ids:
        places_map = get_active_places_queryset().in_bulk(place_ids)
        places = [places_map[pid] for pid in place_ids if pid in places_map]
    else:
        recs = get_recommendations(preferences, limit=6)
        places = [r['place'] for r in recs]

    itinerary_data = generate_ai_itinerary(preferences, places)
    budget_info = calculate_trip_budget(preferences, places)

    # Normalize day slots into list format expected by React ItineraryView
    formatted_days = []
    for day_obj in itinerary_data.get('days', []):
        slots = []
        for time_key, label in [('morning', 'Morning'), ('afternoon', 'Afternoon'), ('evening', 'Evening')]:
            slot = day_obj.get(time_key)
            if isinstance(slot, dict):
                dur_val = slot.get('duration', 3)
                if isinstance(dur_val, str):
                    try:
                        dur_val = float(dur_val.split()[0])
                    except Exception:
                        dur_val = 3
                slots.append({
                    'time_of_day': label,
                    'place_name': slot.get('place_name', ''),
                    'activity': slot.get('activity', ''),
                    'estimated_cost': float(slot.get('estimated_cost', 500) or 500),
                    'duration': dur_val,
                    'latitude': float(slot.get('lat', 0) or 0),
                    'longitude': float(slot.get('lng', 0) or 0),
                })
        formatted_days.append({
            'day': day_obj.get('day_number', len(formatted_days) + 1),
            'title': day_obj.get('title', ''),
            'slots': slots,
        })

    num_days = int(preferences.get('num_days', 3))
    selected_places_serialized = [
        {
            'id': p.id,
            'name': p.name,
            'state': p.state,
            'city': p.city,
            'category': p.category,
            'description': p.description,
            'short_description': p.short_description,
            'best_time': p.best_time,
            'estimated_cost': p.estimated_cost,
            'recommended_duration': p.recommended_duration,
            'latitude': p.latitude,
            'longitude': p.longitude,
            'rating': p.rating,
            'image_url': p.image_url,
            'tags': p.tag_list,
            'is_hidden_gem': p.is_hidden_gem,
            'sustainability_score': p.sustainability_score,
            'match_score': 90,
            'match_percentage': 90,
            'rationales': [],
        }
        for p in places
    ]

    return Response({
        'success': True,
        'trip_name': f"{num_days}-Day {dest} Experience",
        'starting_location': preferences['starting_location'],
        'starting_point': get_state_coordinates(preferences['starting_location']),
        'destination': dest,
        'num_days': num_days,
        'total_budget': float(preferences.get('budget', 15000)),
        'total_estimated_cost': budget_info.get('total_estimated', 0),
        'budget_status': budget_info.get('status_message', 'Well Within Budget'),
        'budget_suggestions': budget_info.get('suggestions') or [
            'Book early for discounts',
            'Utilize public transport or local shared autos',
        ],
        'source': itinerary_data.get('source', 'Gemini AI'),
        'days': formatted_days,
        'selected_places': selected_places_serialized,
    })


@api_view(['GET'])
def api_states_list_view(request):
    """Returns canonical list of all 28 Indian States and 8 Union Territories."""
    return Response({'states': INDIAN_STATES_AND_UTS})


@api_view(['GET'])
def api_places_discover_view(request):
    """
    GET API Endpoint for dynamically discovering Indian tourist places by state,
    search query, or category using Geoapify / Google Places / OpenStreetMap.
    """
    state = request.GET.get('state', '').strip()
    query = request.GET.get('q', '').strip()
    category = request.GET.get('category', '').strip()
    try:
        limit = min(30, max(4, int(request.GET.get('limit', 16))))
    except (ValueError, TypeError):
        limit = 16

    if state and state.lower() != 'all':
        places = discover_places_for_state(state, query=query, category=category, limit=limit)
    else:
        qs = get_active_places_queryset()
        if query:
            qs = qs.filter(
                Q(name__icontains=query) |
                Q(city__icontains=query) |
                Q(state__icontains=query) |
                Q(description__icontains=query) |
                Q(tags__icontains=query)
            )
        if category and category.lower() != 'all':
            qs = qs.filter(category__iexact=category)
        places = list(qs[:limit])

    enable_hidden_gems = getattr(settings, 'FEATURE_FLAGS', {}).get('ENABLE_HIDDEN_GEMS', True)
    serialized = [
        {
            'id': p.id,
            'name': p.name,
            'state': p.state,
            'city': p.city,
            'category': p.category,
            'description': p.description,
            'short_description': p.short_description,
            'best_time': p.best_time,
            'estimated_cost': p.estimated_cost,
            'recommended_duration': p.recommended_duration,
            'latitude': p.latitude,
            'longitude': p.longitude,
            'rating': p.rating,
            'image_url': p.image_url,
            'tags': p.tag_list,
            'is_hidden_gem': p.is_hidden_gem if enable_hidden_gems else False,
            'sustainability_score': p.sustainability_score,
        }
        for p in places
    ]
    return Response({'success': True, 'places': serialized, 'count': len(serialized)})


@api_view(['POST'])
def api_narration_view(request):
    """
    POST API Endpoint returning a 100% pure target-language audio narration script
    split into smooth speakable sentences so frontend TTS never switches to English mid-speech.
    """
    try:
        data = request.data if isinstance(request.data, dict) else json.loads(request.body.decode('utf-8'))
    except Exception:
        data = {}

    place_id = data.get('place_id')
    place_name = (data.get('place_name') or '').strip()
    city = (data.get('city') or '').strip()
    state = (data.get('state') or '').strip()
    category = (data.get('category') or 'Destination').strip()
    description = (data.get('description') or '').strip()
    best_time = (data.get('best_time') or '').strip()
    lang_key = (data.get('language') or 'en').strip().lower()

    if place_id and not description:
        try:
            p = TouristPlace.objects.get(pk=place_id)
            place_name = place_name or p.name
            city = city or p.city
            state = state or p.state
            category = p.category or category
            description = p.description or p.short_description
            best_time = best_time or p.best_time
        except TouristPlace.DoesNotExist:
            pass

    if not place_name:
        return Response({'success': False, 'message': 'place_name is required.'}, status=400)

    from .services.narration_service import generate_native_narration
    payload = generate_native_narration(
        place_name=place_name,
        city=city,
        state=state,
        category=category,
        description=description,
        best_time=best_time,
        lang_key=lang_key,
    )
    return Response(payload)


def api_narration_audio_view(request):
    """
    GET API Endpoint returning native-language MP3 audio for an individual sentence chunk.
    Ensures all supported languages (Hindi, Gujarati, Marathi, Telugu, Malayalam, Bhojpuri, English)
    speak exclusively in the requested language on every OS/browser without English fallback.
    """
    lang_key = (request.GET.get('lang') or '').strip().lower()
    text = (request.GET.get('text') or '').strip()

    if not lang_key or not text:
        return JsonResponse({'success': False, 'message': 'Both lang and text parameters are required.'}, status=400)

    from .services.narration_service import synthesize_narration_audio
    audio_bytes, err_msg = synthesize_narration_audio(text, lang_key)
    if not audio_bytes:
        return JsonResponse({'success': False, 'message': err_msg or 'Audio unavailable.'}, status=503)

    response = HttpResponse(audio_bytes, content_type='audio/mpeg')
    response['Cache-Control'] = 'public, max-age=86400'
    return response


def api_place_photo_proxy_view(request):
    """
    Server-side proxy for Google Places Photo API so GOOGLE_PLACES_API_KEY
    is never exposed to frontend HTML or JavaScript.
    """
    import os
    import requests as http_requests

    photo_ref = request.GET.get('ref', '').strip()
    google_key = getattr(settings, 'GOOGLE_PLACES_API_KEY', '') or os.getenv('GOOGLE_PLACES_API_KEY', '')
    if not photo_ref or not google_key:
        return HttpResponse(status=404)

    try:
        r = http_requests.get(
            'https://maps.googleapis.com/maps/api/place/photo',
            params={'maxwidth': 800, 'photo_reference': photo_ref, 'key': google_key},
            timeout=8,
        )
        if r.status_code == 200 and r.content:
            return HttpResponse(r.content, content_type=r.headers.get('Content-Type', 'image/jpeg'))
    except Exception:
        pass
    return HttpResponse(status=404)





