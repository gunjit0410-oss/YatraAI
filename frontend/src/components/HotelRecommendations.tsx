import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { Hotel, Star, MapPin, ExternalLink, Navigation, Sparkles } from 'lucide-react';

interface HotelItem {
  name: string;
  category: string;
  type_badge: string;
  budget_tier?: string;
  price_per_night: number | null;
  price_display: string;
  distance_km: number;
  distance_display: string;
  rating: number | null;
  reviews?: number | null;
  description?: string;
  image_url?: string;
  amenities: string[];
  booking_link: string;
  maps_url?: string;
  directions_url?: string;
  source?: string;
}

interface HotelRecommendationsProps {
  spotName: string;
  latitude: number;
  longitude: number;
  maxBudget?: number;
}

export const HotelRecommendations: React.FC<HotelRecommendationsProps> = ({
  spotName,
  latitude,
  longitude,
  maxBudget,
}) => {
  const [hotels, setHotels] = useState<HotelItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [sortBy, setSortBy] = useState<string>('relevance');
  const [radiusKm, setRadiusKm] = useState<number>(5);
  const [isOpen, setIsOpen] = useState<boolean>(false);

  useEffect(() => {
    if (!isOpen) return;

    let cancelled = false;
    const fetchHotels = async () => {
      setLoading(true);
      setErrorMsg('');
      try {
        const res = await axios.get('/api/nearby-hotels/', {
          params: {
            latitude,
            longitude,
            place_name: spotName,
            sort_by: sortBy,
            radius: radiusKm,
            ...(maxBudget ? { max_budget: maxBudget } : {}),
          },
        });
        if (!cancelled && res.data && Array.isArray(res.data.hotels)) {
          setHotels(res.data.hotels);
        }
      } catch (err) {
        console.error('Failed to load nearby hotels:', err);
        if (!cancelled) {
          setErrorMsg('Unable to load nearby stays right now. Please try again later.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    fetchHotels();
    return () => {
      cancelled = true;
    };
  }, [isOpen, latitude, longitude, spotName, sortBy, radiusKm, maxBudget]);

  return (
    <div className="mt-3 border-t border-[#26362E] pt-3 text-left">
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="w-full flex items-center justify-between bg-[#202D26] hover:bg-[#19251F] text-[#F5F5F0] px-4 py-2.5 rounded-2xl border border-[#26362E] hover:border-[#10B981] text-xs font-bold transition-all cursor-pointer"
      >
        <span className="flex items-center gap-2">
          <Hotel className="w-4 h-4 text-[#D4B779]" />
          Nearby Economic Stays &amp; Hostels (Near {spotName})
        </span>
        <span className="text-[11px] font-extrabold text-[#34D399]">
          {isOpen ? '▲ Hide Stays' : '▼ View Stays'}
        </span>
      </button>

      {isOpen && (
        <div className="mt-3 bg-[#111815] p-4 rounded-2xl border border-[#26362E] flex flex-col gap-3">
          <div className="flex flex-wrap justify-between items-center gap-2 text-xs">
            <span className="text-[#F5F5F0] font-bold flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-[#10B981]" />
              Real Nearby Stays Within {radiusKm} km
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={radiusKm}
                onChange={(e) => setRadiusKm(Number(e.target.value))}
                aria-label="Search Radius"
                className="bg-[#202D26] text-[#F5F5F0] border border-[#26362E] rounded-lg px-2 py-1 text-[11px] font-bold focus:outline-none focus:border-[#10B981]"
              >
                <option value={3}>Within 3 km</option>
                <option value={5}>Within 5 km</option>
                <option value={10}>Within 10 km</option>
              </select>

              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                aria-label="Sort Stays By"
                className="bg-[#202D26] text-[#F5F5F0] border border-[#26362E] rounded-lg px-2 py-1 text-[11px] font-bold focus:outline-none focus:border-[#10B981]"
              >
                <option value="relevance">Best Value + Near</option>
                <option value="distance">Nearest</option>
                <option value="price">Budget Tier</option>
                <option value="rating">Top Rated</option>
              </select>
            </div>
          </div>

          {loading ? (
            <div className="py-6 text-center text-[#A1A9A3] text-xs font-semibold animate-pulse">
              Finding nearby stays near {spotName}...
            </div>
          ) : errorMsg ? (
            <div className="py-4 text-center text-rose-300 text-xs font-semibold">
              {errorMsg}
            </div>
          ) : hotels.length === 0 ? (
            <div className="py-5 text-center text-[#A1A9A3] text-xs font-semibold flex flex-col items-center gap-2">
              <p>
                No verified budget stays were mapped within {radiusKm} km of {spotName}.
              </p>
              {radiusKm < 10 && (
                <button
                  type="button"
                  onClick={() => setRadiusKm(10)}
                  className="px-4 py-1.5 rounded-xl bg-[#10B981] text-[#080B0A] font-black text-[11px] cursor-pointer"
                >
                  Expand Search Radius to 10 km
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {hotels.map((h, i) => (
                <div
                  key={i}
                  className="bg-[#19251F] p-3.5 rounded-xl border border-[#26362E] flex flex-col justify-between text-left gap-2 hover:border-[#10B981] transition-colors"
                >
                  <div>
                    <div className="flex justify-between items-start gap-1">
                      <span className="text-[10px] font-extrabold bg-[#202D26] text-[#34D399] px-2 py-0.5 rounded-full border border-[#10B981]/30">
                        {h.type_badge || h.category}
                      </span>
                      {h.rating ? (
                        <span className="text-[11px] font-black text-[#D4B779] flex items-center gap-0.5">
                          <Star className="w-3 h-3 fill-[#D4B779]" /> {h.rating}
                          {h.reviews ? ` (${h.reviews})` : ''}
                        </span>
                      ) : (
                        <span className="text-[10px] font-bold text-[#A1A9A3]">
                          {h.source || 'Mapped'}
                        </span>
                      )}
                    </div>

                    <h4 className="text-xs font-black text-[#F5F5F0] mt-2 leading-snug line-clamp-2">
                      {h.name}
                    </h4>

                    <p className="text-[11px] text-[#A1A9A3] flex items-center gap-1 mt-1 font-semibold">
                      <MapPin className="w-3 h-3 text-[#10B981] flex-shrink-0" />
                      <span className="truncate">{h.distance_display || `${h.distance_km} km`}</span>
                    </p>

                    {h.amenities && h.amenities.length > 0 && (
                      <div className="flex flex-wrap gap-1 mt-2">
                        {h.amenities.slice(0, 3).map((a, idx) => (
                          <span
                            key={idx}
                            className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-[#111815] text-[#A1A9A3] border border-[#26362E]"
                          >
                            {a}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center justify-between border-t border-[#26362E] pt-2.5 mt-1 gap-1.5">
                    <span className="text-[11px] font-bold text-[#D4B779] truncate">
                      {h.price_per_night ? `₹${h.price_per_night}/night` : h.price_display}
                    </span>

                    <div className="flex items-center gap-1.5 flex-shrink-0">
                      {h.directions_url && (
                        <a
                          href={h.directions_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          title="Directions from tourist spot"
                          className="p-1.5 rounded-lg bg-[#202D26] hover:bg-[#047857] text-[#34D399] border border-[#26362E]"
                        >
                          <Navigation className="w-3 h-3" />
                        </a>
                      )}
                      <a
                        href={h.booking_link || h.maps_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[11px] font-black bg-[#10B981] hover:bg-[#34D399] text-[#080B0A] px-2.5 py-1 rounded-lg flex items-center gap-1 transition-colors"
                      >
                        <span>Map</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
