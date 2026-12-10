from django.urls import path
from . import views

urlpatterns = [
    path('', views.home_view, name='home'),
    path('explore/', views.explore_view, name='explore'),
    path('place/<int:pk>/', views.place_detail_view, name='place_detail'),
    path('plan/', views.plan_trip_view, name='plan_trip'),
    path('recommendations/', views.recommendations_view, name='recommendations'),
    path('itinerary/', views.itinerary_view, name='itinerary'),
    path('save-trip/', views.save_trip_view, name='save_trip'),
    path('my-trips/', views.my_trips_view, name='my_trips'),
    path('saved-trip/<int:pk>/', views.saved_trip_detail_view, name='saved_trip_detail'),
    path('delete-trip/<int:pk>/', views.delete_trip_view, name='delete_trip'),
    path('hidden-gems/', views.hidden_gems_view, name='hidden_gems'),
    path('category/<str:category_slug>/', views.category_detail_view, name='category_detail'),
    path('toggle-favourite/<int:place_id>/', views.toggle_favourite_view, name='toggle_favourite'),

    # Auth
    path('login/', views.login_view, name='login'),
    path('register/', views.register_view, name='register'),
    path('logout/', views.logout_view, name='logout'),

    # REST API
    path('api/auth/status/', views.api_auth_status, name='api_auth_status'),
    path('api/auth/login/', views.api_login_view, name='api_auth_login'),
    path('api/auth/register/', views.api_register_view, name='api_auth_register'),
    path('api/auth/logout/', views.api_logout_view, name='api_auth_logout'),
    path('api/destinations/', views.api_destinations_list, name='api_destinations_list'),
    path('api/states/', views.api_states_list_view, name='api_states_list'),
    path('api/places/', views.api_places_list, name='api_places_list'),
    path('api/places/discover/', views.api_places_discover_view, name='api_places_discover'),
    path('api/narration/', views.api_narration_view, name='api_narration'),
    path('api/narration/audio/', views.api_narration_audio_view, name='api_narration_audio'),
    path('api/place-photo/', views.api_place_photo_proxy_view, name='api_place_photo_proxy'),
    path('api/chat/', views.api_chat_view, name='api_chat'),
    path('api/feedback/', views.api_feedback_view, name='api_feedback'),
    path('api/nearby-hotels/', views.api_nearby_hotels_view, name='api_nearby_hotels'),
    path('api/save-trip/', views.api_save_trip_view, name='api_save_trip'),
    path('api/my-trips/', views.api_my_trips_view, name='api_my_trips'),
    path('api/delete-trip/<int:pk>/', views.api_delete_trip_view, name='api_delete_trip'),
    path('api/favourites/', views.api_favourites_list_view, name='api_favourites_list'),
    path('api/toggle-favourite/<int:place_id>/', views.api_toggle_favourite_view, name='api_toggle_favourite'),
    path('api/recommendations/', views.api_recommendations_view, name='api_recommendations'),
    path('api/generate-itinerary/', views.api_generate_itinerary_view, name='api_generate_itinerary'),
]


