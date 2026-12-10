import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { Bookmark, Calendar, IndianRupee, MapPin, Trash2, ArrowRight, Heart } from 'lucide-react';
import type { AIItineraryResponse } from './ItineraryView';
import { PlaceCard } from './PlaceCard';
import type { Place } from './PlaceCard';

interface SavedTripItem {
  id: number;
  trip_name: string;
  destination: string;
  num_days: number;
  budget: number;
  created_at: string;
  itinerary_json: AIItineraryResponse;
}

interface SavedTripsProps {
  onLoadItinerary: (itinerary: AIItineraryResponse) => void;
  onSelectPlace?: (place: Place) => void;
  favouriteIds?: number[];
  onToggleFavourite?: (id: number) => void;
}

export const SavedTrips: React.FC<SavedTripsProps> = ({
  onLoadItinerary,
  onSelectPlace,
  favouriteIds = [],
  onToggleFavourite,
}) => {
  const [trips, setTrips] = useState<SavedTripItem[]>([]);
  const [favourites, setFavourites] = useState<Place[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchSavedData = async () => {
    try {
      const [tripsRes, favsRes] = await Promise.all([
        axios.get('/api/my-trips/'),
        axios.get('/api/favourites/'),
      ]);
      if (tripsRes.data && Array.isArray(tripsRes.data.trips)) {
        setTrips(tripsRes.data.trips);
      }
      if (favsRes.data && Array.isArray(favsRes.data.favourites)) {
        setFavourites(favsRes.data.favourites);
      }
    } catch (err) {
      console.error('Failed to load saved trips:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSavedData();
  }, [favouriteIds]);

  const deleteTrip = async (id: number) => {
    try {
      await axios.delete(`/api/delete-trip/${id}/`);
      setTrips(trips.filter((t) => t.id !== id));
    } catch (err) {
      console.error('Failed to delete trip:', err);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 lg:px-8 py-8 flex flex-col gap-8 text-left">
      <div className="glass-panel p-6 sm:p-8 rounded-3xl">
        <div className="inline-flex items-center gap-1.5 bg-[#202D26] text-[#D4B779] text-xs font-bold px-3 py-1 rounded-full border border-[#D4B779]/30 mb-2">
          <Bookmark className="w-3.5 h-3.5 text-[#10B981]" /> Your Saved Itineraries
        </div>
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#F5F5F0]">
          My Saved Trips
        </h1>
        <p className="text-xs text-[#A1A9A3] font-semibold mt-1">
          Re-open your saved itineraries and manage favourite destinations
        </p>
      </div>

      {loading ? (
        <div className="py-20 text-center text-[#A1A9A3] text-sm font-semibold animate-pulse">
          Fetching saved itineraries...
        </div>
      ) : trips.length === 0 ? (
        <div className="glass-panel p-12 rounded-3xl text-center flex flex-col items-center gap-3">
          <Bookmark className="w-12 h-12 text-[#D4B779]" />
          <h3 className="text-lg font-bold text-[#F5F5F0]">No Saved Trips Yet</h3>
          <p className="text-xs text-[#A1A9A3] font-semibold">
            Generate an AI trip itinerary and click &quot;Save Trip&quot; to bookmark it here.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {trips.map((t) => (
            <div
              key={t.id}
              className="glass-card p-6 rounded-3xl flex flex-col justify-between gap-4"
            >
              <div>
                <div className="flex justify-between items-start gap-2">
                  <h3 className="text-lg font-black text-[#F5F5F0]">{t.trip_name}</h3>
                  <button
                    onClick={() => deleteTrip(t.id)}
                    aria-label="Delete saved trip"
                    className="p-2 text-[#A1A9A3] hover:text-rose-400 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <p className="text-xs text-[#A1A9A3] font-bold flex items-center gap-1 mt-1">
                  <MapPin className="w-3.5 h-3.5 text-[#10B981]" /> {t.destination}
                </p>

                <div className="grid grid-cols-2 gap-2 bg-[#111815] p-3 rounded-2xl border border-[#26362E] mt-4 text-xs font-bold">
                  <div className="flex items-center gap-1.5 text-[#F5F5F0]">
                    <Calendar className="w-4 h-4 text-[#D4B779]" /> {t.num_days} Days
                  </div>
                  <div className="flex items-center gap-1.5 text-[#10B981]">
                    <IndianRupee className="w-4 h-4" /> ₹{t.budget.toLocaleString('en-IN')}
                  </div>
                </div>
              </div>

              <button
                onClick={() => t.itinerary_json && onLoadItinerary(t.itinerary_json)}
                className="w-full flex items-center justify-center gap-2 py-3 rounded-2xl bg-[#10B981] hover:bg-[#34D399] text-[#080B0A] font-black text-xs shadow-md shadow-[#10B981]/20 transition-all cursor-pointer"
              >
                View Itinerary <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      )}

      {favourites.length > 0 && (
        <div className="flex flex-col gap-5 pt-6 border-t border-[#26362E]">
          <div className="flex items-center gap-2">
            <Heart className="w-5 h-5 text-[#10B981] fill-[#10B981]" />
            <h2 className="font-display text-3xl font-bold text-[#F5F5F0]">
              Favourite Destinations
            </h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {favourites.map((place) => (
              <PlaceCard
                key={place.id}
                place={place}
                onSelect={onSelectPlace}
                isFavourite={true}
                onToggleFavourite={onToggleFavourite}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
