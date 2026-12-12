import { useState, useEffect } from 'react';
import axios from 'axios';
import { motion, AnimatePresence } from 'framer-motion';
import { Navbar } from './components/Navbar';
import { Hero } from './components/Hero';
import { IndiaMapSection } from './components/IndiaMapSection';
import { FeaturedSlider } from './components/FeaturedSlider';
import { HiddenGemsSlider } from './components/HiddenGemsSlider';
import { PlannerForm } from './components/PlannerForm';
import type { TravelPreferences } from './components/PlannerForm';
import { Recommendations } from './components/Recommendations';
import type { RecommendedPlace } from './components/Recommendations';
import { ItineraryView } from './components/ItineraryView';
import type { AIItineraryResponse } from './components/ItineraryView';
import { ExploreGrid } from './components/ExploreGrid';
import { SavedTrips } from './components/SavedTrips';
import { AIChatbot } from './components/AIChatbot';
import { PlaceDetailModal } from './components/PlaceDetailModal';
import { AuthModal } from './components/AuthModal';
import { Footer } from './components/Footer';
import type { Place } from './components/PlaceCard';
import { useSmoothScroll } from './hooks/useSmoothScroll';
import { AmbientBackground } from './components/AmbientBackground';
import { FEATURES } from './config/features';
import { findStateCoordinates } from './utils/statesData';

const PENDING_TRIP_KEY = 'yatra_pending_trip_prefs';

function canonicalState(raw: string): string {
  const s = (raw || '').trim().toLowerCase().replace('&', 'and');
  if (s === 'j&k' || s === 'jammu & kashmir' || s === 'jammu and kashmir') return 'jammu and kashmir';
  if (s === 'orissa' || s === 'odisha') return 'odisha';
  if (s === 'pondicherry' || s === 'puducherry') return 'puducherry';
  if (s === 'new delhi' || s === 'nct of delhi' || s === 'delhi') return 'delhi';
  if (s === 'uttaranchal' || s === 'uttarakhand') return 'uttarakhand';
  return s;
}

export function App() {
  useSmoothScroll();

  const [activeTab, setActiveTabState] = useState(() => {
    const hash = window.location.hash.replace('#/', '');
    return hash || 'home';
  });

  const [user, setUser] = useState<{ isAuthenticated: boolean; username: string | null }>({
    isAuthenticated: false,
    username: null,
  });

  const [allPlaces, setAllPlaces] = useState<Place[]>([]);
  const [featuredPlaces, setFeaturedPlaces] = useState<Place[]>([]);
  const [favouriteIds, setFavouriteIds] = useState<number[]>([]);
  const [exploreCategory, setExploreCategory] = useState<string>('All');
  const [exploreState, setExploreState] = useState<string>('All');

  // Controlled step for PlannerForm so Back from Recommended Spots goes directly to Step 3 (Interest Selection)
  const [plannerStep, setPlannerStep] = useState<number>(1);

  const [preferences, setPreferences] = useState<TravelPreferences | null>(() => {
    try {
      const saved = sessionStorage.getItem(PENDING_TRIP_KEY);
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [recommendations, setRecommendations] = useState<RecommendedPlace[]>([]);
  const [selectedPlaces, setSelectedPlaces] = useState<RecommendedPlace[]>([]);
  const [itinerary, setItinerary] = useState<AIItineraryResponse | null>(null);
  const [selectedPlaceDetail, setSelectedPlaceDetail] = useState<Place | null>(null);

  const [loadingRecommendations, setLoadingRecommendations] = useState(false);
  const [generatingItinerary, setGeneratingItinerary] = useState(false);
  const [chatbotOpen, setChatbotOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authGateTriggered, setAuthGateTriggered] = useState(false);
  const [pendingMatrixAfterAuth, setPendingMatrixAfterAuth] = useState(false);

  const fetchFavourites = async () => {
    try {
      const res = await axios.get('/api/favourites/');
      if (res.data && Array.isArray(res.data.favourite_ids)) {
        setFavouriteIds(res.data.favourite_ids);
      }
    } catch {
      setFavouriteIds([]);
    }
  };

  const checkAuthStatus = async () => {
    try {
      const res = await axios.get('/api/auth/status/');
      if (res.data && res.data.is_authenticated) {
        setUser({ isAuthenticated: true, username: res.data.username });
        fetchFavourites();
      } else {
        setUser({ isAuthenticated: false, username: null });
        setFavouriteIds([]);
      }
    } catch (err) {
      console.error('Failed to check auth status:', err);
    }
  };

  useEffect(() => {
    checkAuthStatus();

    const fetchFeatured = async () => {
      try {
        const res = await axios.get('/api/places/');
        const placesData = Array.isArray(res.data) ? res.data : res.data.places || [];
        if (Array.isArray(placesData)) {
          setAllPlaces(placesData);
          setFeaturedPlaces(placesData.slice(0, 12));
        }
      } catch (err) {
        console.error('Failed to fetch featured places:', err);
      }
    };

    fetchFeatured();
  }, []);

  const setActiveTab = (tab: string) => {
    setActiveTabState(tab);
    window.location.hash = `/${tab}`;
  };

  useEffect(() => {
    const handleHashChange = () => {
      const hash = window.location.hash.replace('#/', '');
      setActiveTabState(hash || 'home');
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  const handleLogout = async () => {
    try {
      await axios.post('/api/auth/logout/');
      setUser({ isAuthenticated: false, username: null });
      setFavouriteIds([]);
    } catch (err) {
      console.error('Logout error:', err);
    }
  };

  const handleToggleFavourite = async (placeId: number) => {
    if (!user.isAuthenticated) {
      setAuthModalOpen(true);
      return;
    }
    try {
      const res = await axios.post(`/api/toggle-favourite/${placeId}/`);
      if (res.data && res.data.success) {
        if (res.data.is_favourite) {
          setFavouriteIds((prev) => (prev.includes(placeId) ? prev : [...prev, placeId]));
        } else {
          setFavouriteIds((prev) => prev.filter((id) => id !== placeId));
        }
      }
    } catch (err) {
      console.error('Failed to toggle favourite:', err);
    }
  };

  const executeGenerateTripMatrix = async (prefs: TravelPreferences) => {
    setPreferences(prefs);
    setLoadingRecommendations(true);

    try {
      const apiRes = await axios.post('/api/recommendations/', prefs);
      if (apiRes.data && apiRes.data.success && Array.isArray(apiRes.data.recommendations)) {
        const recs: RecommendedPlace[] = apiRes.data.recommendations;
        setRecommendations(recs);
        setSelectedPlaces(recs.slice(0, 5));
        setActiveTab('recommendations');
        return;
      }

      // Strict state-verified fallback
      const res = await axios.get('/api/places/');
      let matchedPlaces: RecommendedPlace[] = [];
      const placesData = Array.isArray(res.data) ? res.data : res.data.places || [];

      if (Array.isArray(placesData)) {
        const targetStateCanon = canonicalState(prefs.destination);
        const destFiltered = placesData.filter(
          (p: any) => canonicalState(p.state) === targetStateCanon
        );

        matchedPlaces = destFiltered.map((p: any) => {
          let score = 70;
          const rationales: string[] = [`Located in ${p.city}, ${p.state}`];

          const tagsList = Array.isArray(p.tags) ? p.tags : (p.tags || '').split('|');
          const matchedInterests = prefs.interests.filter(
            (i) =>
              p.category.toLowerCase().includes(i.toLowerCase()) ||
              tagsList.some((t: string) => t.toLowerCase().includes(i.toLowerCase()))
          );

          if (matchedInterests.length > 0) {
            score += Math.min(20, matchedInterests.length * 10);
            rationales.push(`Matches ${matchedInterests.slice(0, 2).join(', ')}`);
          }

          if (p.is_hidden_gem) {
            score += 6;
            rationales.push('Hidden Gem');
          }

          const matchPct = Math.min(99, Math.max(65, score));
          return {
            ...p,
            match_score: score,
            match_percentage: matchPct,
            rationales,
          };
        });
      }

      matchedPlaces.sort((a, b) => b.match_percentage - a.match_percentage);
      const topRecommendations = matchedPlaces.slice(0, 9);
      setRecommendations(topRecommendations);
      setSelectedPlaces(topRecommendations.slice(0, 5));
      setActiveTab('recommendations');
    } catch (err) {
      console.error('Error computing recommendations:', err);
    } finally {
      setLoadingRecommendations(false);
    }
  };

  // Enforce authentication ONLY after clicking Generate 3D Trip Matrix
  const handleFormSubmit = async (prefs: TravelPreferences) => {
    setPreferences(prefs);
    try {
      sessionStorage.setItem(PENDING_TRIP_KEY, JSON.stringify(prefs));
    } catch {
      // ignore quota
    }

    if (!user.isAuthenticated) {
      setAuthGateTriggered(true);
      setPendingMatrixAfterAuth(true);
      setAuthModalOpen(true);
      return;
    }

    await executeGenerateTripMatrix(prefs);
  };

  const handleToggleSelectSpot = (spot: RecommendedPlace) => {
    if (selectedPlaces.some((p) => p.id === spot.id)) {
      setSelectedPlaces(selectedPlaces.filter((p) => p.id !== spot.id));
    } else {
      setSelectedPlaces([...selectedPlaces, spot]);
    }
  };

  const handleGenerateItinerary = async () => {
    if (!preferences || selectedPlaces.length === 0) return;
    setGeneratingItinerary(true);

    try {
      const apiRes = await axios.post('/api/generate-itinerary/', {
        preferences,
        place_ids: selectedPlaces.map((p) => p.id),
      });

      if (apiRes.data && apiRes.data.success && Array.isArray(apiRes.data.days) && apiRes.data.days.length > 0) {
        setItinerary(apiRes.data);
        setActiveTab('itinerary');
        return;
      }

      const numDays = preferences.num_days || 3;
      const days = [];
      const slotsPerDay = 3;
      let spotIdx = 0;
      for (let d = 1; d <= numDays; d++) {
        const daySlots = [];
        const times = ['Morning', 'Afternoon', 'Evening'];
        for (let t = 0; t < slotsPerDay; t++) {
          const currentSpot = selectedPlaces[spotIdx % selectedPlaces.length];
          spotIdx++;
          daySlots.push({
            time_of_day: times[t],
            place_name: currentSpot.name,
            activity: `Explore ${currentSpot.name} (${currentSpot.category}) in ${currentSpot.city}, ${currentSpot.state}.`,
            estimated_cost: currentSpot.estimated_cost,
            duration: currentSpot.recommended_duration,
            latitude: currentSpot.latitude,
            longitude: currentSpot.longitude,
          });
        }
        days.push({ day: d, title: `${preferences.destination} Circuit - Day ${d}`, slots: daySlots });
      }

      const startCoords = findStateCoordinates(preferences.starting_location);
      const computedItinerary: AIItineraryResponse = {
        trip_name: `${preferences.num_days}-Day ${preferences.destination} Experience`,
        starting_location: preferences.starting_location,
        starting_point: startCoords ? { name: startCoords.name, lat: startCoords.lat, lng: startCoords.lng } : null,
        destination: preferences.destination,
        num_days: preferences.num_days,
        total_budget: preferences.budget,
        total_estimated_cost: Math.min(preferences.budget, preferences.num_days * 3200),
        budget_status: 'Well Within Budget',
        budget_suggestions: ['Book trains/buses early', 'Prefer local verified stays near sights'],
        days,
        selected_places: selectedPlaces,
      };
      setItinerary(computedItinerary);
      setActiveTab('itinerary');
    } catch (err) {
      console.error('Failed to generate itinerary:', err);
    } finally {
      setGeneratingItinerary(false);
    }
  };

  const handleSaveTrip = async () => {
    if (!itinerary || !preferences) return;
    if (!user.isAuthenticated) {
      setAuthModalOpen(true);
      return;
    }
    try {
      const res = await axios.post('/api/save-trip/', {
        trip_name: itinerary.trip_name,
        starting_location: preferences.starting_location,
        destination: preferences.destination,
        num_days: preferences.num_days,
        budget: preferences.budget,
        total_estimated_cost: itinerary.total_estimated_cost,
        travel_type: preferences.travel_type,
        travel_pace: preferences.travel_pace,
        interests: preferences.interests,
        itinerary_json: itinerary,
      });
      if (res.data && res.data.success) {
        alert('Trip saved successfully to My Saved Trips!');
      } else {
        alert(res.data?.message || 'Could not save trip.');
      }
    } catch (err) {
      console.error('Save trip error:', err);
      alert('Failed to save trip. Please make sure you are signed in.');
    }
  };

  return (
    <div className="min-h-screen bg-[var(--yt-bg-main)] text-[var(--yt-text-primary)] flex flex-col font-sans selection:bg-[var(--yt-accent)] selection:text-[var(--yt-text-on-accent)] relative transition-colors duration-250">
      <AmbientBackground />

      <Navbar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        toggleChatbot={() => setChatbotOpen(!chatbotOpen)}
        user={user}
        onOpenAuth={() => setAuthModalOpen(true)}
        onLogout={handleLogout}
        showAuthButton={activeTab !== 'planner' || authGateTriggered}
      />

      <main className="flex-grow relative z-10">
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.3, ease: 'easeOut' }}
          >
            {activeTab === 'home' && (
              <>
                <Hero
                  places={allPlaces}
                  onPlanTripClick={() => {
                    setPlannerStep(1);
                    setActiveTab('planner');
                  }}
                  onExploreClick={(category) => {
                    setExploreState('All');
                    setExploreCategory(category || 'All');
                    setActiveTab('explore');
                  }}
                />

                <IndiaMapSection
                  onSelectPlace={(place) => setSelectedPlaceDetail(place)}
                  onExploreState={(st) => {
                    setExploreState(st);
                    setExploreCategory('All');
                    setActiveTab('explore');
                  }}
                />

                <FeaturedSlider
                  places={featuredPlaces}
                  onSelectPlace={(place) => setSelectedPlaceDetail(place)}
                  favouriteIds={favouriteIds}
                  onToggleFavourite={handleToggleFavourite}
                />

                {FEATURES.ENABLE_HIDDEN_GEMS && (
                  <HiddenGemsSlider
                    places={allPlaces}
                    onSelectPlace={(place) => setSelectedPlaceDetail(place)}
                    favouriteIds={favouriteIds}
                    onToggleFavourite={handleToggleFavourite}
                  />
                )}

                <div className="my-8">
                  <ExploreGrid
                    limit={6}
                    homeCollapsible={true}
                    onSelectPlace={(place) => setSelectedPlaceDetail(place)}
                    onExploreClick={() => {
                      setExploreState('All');
                      setExploreCategory('All');
                      setActiveTab('explore');
                    }}
                    favouriteIds={favouriteIds}
                    onToggleFavourite={handleToggleFavourite}
                  />
                </div>
              </>
            )}

            {activeTab === 'explore' && (
              <ExploreGrid
                initialCategory={exploreCategory}
                initialState={exploreState}
                onSelectPlace={(place) => setSelectedPlaceDetail(place)}
                favouriteIds={favouriteIds}
                onToggleFavourite={handleToggleFavourite}
              />
            )}

            {activeTab === 'planner' && (
              <div className="py-12 px-4">
                <PlannerForm
                  onSubmit={handleFormSubmit}
                  initialPreferences={preferences}
                  step={plannerStep}
                  onStepChange={setPlannerStep}
                  isLoading={loadingRecommendations}
                />
                {!user.isAuthenticated && authGateTriggered && (
                  <div className="max-w-3xl mx-auto mt-6 p-4 rounded-2xl bg-[var(--yt-bg-card)] border border-[var(--yt-accent)]/40 flex flex-col sm:flex-row items-center justify-between gap-3 shadow-md">
                    <p className="text-xs font-bold text-[var(--yt-text-primary)] mb-0">
                      Sign in or register to view your generated 3D Trip Matrix — all selected states and interests are preserved.
                    </p>
                    <button
                      type="button"
                      onClick={() => setAuthModalOpen(true)}
                      className="bg-[var(--yt-accent)] hover:bg-[var(--yt-accent-hover)] text-[var(--yt-text-on-accent)] font-black px-5 py-2 rounded-xl text-xs cursor-pointer flex-shrink-0"
                    >
                      Login / Register
                    </button>
                  </div>
                )}
              </div>
            )}

            {activeTab === 'recommendations' && (
              <Recommendations
                recommendations={recommendations}
                selectedPlaces={selectedPlaces}
                onToggleSelect={handleToggleSelectSpot}
                onGenerateItinerary={handleGenerateItinerary}
                onBack={() => {
                  setPlannerStep(3);
                  setActiveTab('planner');
                }}
                isGenerating={generatingItinerary}
              />
            )}

            {activeTab === 'itinerary' && itinerary && (
              <ItineraryView
                itinerary={itinerary}
                onSaveTrip={handleSaveTrip}
                onBack={() =>
                  setActiveTab(recommendations.length > 0 ? 'recommendations' : 'planner')
                }
              />
            )}

            {activeTab === 'saved' && (
              <SavedTrips
                onLoadItinerary={(saved) => {
                  setItinerary(saved);
                  setActiveTab('itinerary');
                }}
                onSelectPlace={(place) => setSelectedPlaceDetail(place)}
                favouriteIds={favouriteIds}
                onToggleFavourite={handleToggleFavourite}
              />
            )}
          </motion.div>
        </AnimatePresence>
      </main>

      {FEATURES.ENABLE_CHATBOT && (
        <AIChatbot
          isOpen={chatbotOpen}
          onOpen={() => setChatbotOpen(true)}
          onClose={() => setChatbotOpen(false)}
        />
      )}

      <PlaceDetailModal
        place={selectedPlaceDetail}
        onClose={() => setSelectedPlaceDetail(null)}
      />

      <AuthModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        promptMessage={
          pendingMatrixAfterAuth
            ? 'Sign in or register to generate your 3D Trip Matrix — your selected states and preferences are saved!'
            : undefined
        }
        onAuthSuccess={(username) => {
          setUser({ isAuthenticated: true, username });
          fetchFavourites();
          if (pendingMatrixAfterAuth) {
            setPendingMatrixAfterAuth(false);
            let restoredPrefs = preferences;
            if (!restoredPrefs) {
              try {
                const raw = sessionStorage.getItem(PENDING_TRIP_KEY);
                if (raw) restoredPrefs = JSON.parse(raw);
              } catch {
                restoredPrefs = null;
              }
            }
            if (restoredPrefs) {
              executeGenerateTripMatrix(restoredPrefs);
            }
          }
        }}
      />

      <Footer />
    </div>
  );
}

export default App;
