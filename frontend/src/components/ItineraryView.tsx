import React, { useEffect } from 'react';
import confetti from 'canvas-confetti';
import { motion } from 'framer-motion';
import {
  Sparkles,
  Calendar,
  Sun,
  Sunset,
  Moon,
  MapPin,
  IndianRupee,
  Clock,
  Bookmark,
  Printer,
  CheckCircle,
  AlertCircle,
  ExternalLink,
  Navigation,
  ArrowLeft,
} from 'lucide-react';
import type { RecommendedPlace } from './Recommendations';
import { RouteMap } from './RouteMap';
import { HotelRecommendations } from './HotelRecommendations';
import { FEATURES } from '../config/features';
import { useTheme } from '../context/ThemeContext';

interface ItinerarySlot {
  time_of_day: string;
  place_name: string;
  activity: string;
  estimated_cost: number;
  duration: number;
  latitude: number;
  longitude: number;
}

interface DayPlan {
  day: number;
  title: string;
  slots: ItinerarySlot[];
}

export interface AIItineraryResponse {
  trip_name: string;
  starting_location?: string;
  starting_point?: { name: string; lat: number; lng: number } | null;
  destination: string;
  num_days: number;
  total_budget: number;
  total_estimated_cost: number;
  budget_status: string;
  budget_suggestions: string[];
  days: DayPlan[];
  selected_places: RecommendedPlace[];
}

interface ItineraryViewProps {
  itinerary: AIItineraryResponse;
  onSaveTrip?: () => void;
  onBack?: () => void;
}

export const ItineraryView: React.FC<ItineraryViewProps> = ({
  itinerary,
  onSaveTrip,
  onBack,
}) => {
  const { isLight } = useTheme();
  useEffect(() => {
    confetti({
      particleCount: 70,
      spread: 65,
      origin: { y: 0.6 },
      colors: ['#10B981', '#F97316', '#D4B779'],
    });
  }, []);

  const budgetUsagePct = Math.min(
    100,
    Math.round((itinerary.total_estimated_cost / (itinerary.total_budget || 1)) * 100)
  );

  const selectedSpots = itinerary.selected_places || [];
  const originParam = encodeURIComponent(itinerary.starting_location || itinerary.destination);
  const fullCircuitUrl =
    selectedSpots.length > 0
      ? `https://www.google.com/maps/dir/${originParam}/${selectedSpots
          .map((s) => `${s.latitude},${s.longitude}`)
          .join('/')}`
      : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(itinerary.destination)}`;

  const seenHotelSpots = new Set<string>();

  return (
    <div className="max-w-7xl mx-auto px-4 lg:px-8 py-8 flex flex-col gap-8 text-left">
      {/* Header Banner */}
      <div className="glass-panel p-6 sm:p-8 rounded-3xl relative overflow-hidden">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 relative z-10">
          <div>
            <div className="inline-flex items-center gap-2 bg-[var(--yt-accent-soft)] text-[var(--yt-gold)] px-3.5 py-1 rounded-full border border-[var(--yt-gold)]/30 text-xs font-extrabold mb-3">
              <Sparkles className="w-3.5 h-3.5 text-[var(--yt-accent)]" />
              Personalized 3D AI Travel Blueprint
            </div>
            <h1 className="font-display text-3xl sm:text-5xl font-bold text-[var(--yt-text-primary)]">
              {itinerary.trip_name}
            </h1>
            <p className="text-sm text-[var(--yt-text-secondary)] font-semibold mt-1">
              {itinerary.starting_location && (
                <>
                  From <strong className="text-[var(--yt-text-primary)]">{itinerary.starting_location}</strong> →{' '}
                </>
              )}
              Destination: <strong className="text-[var(--yt-accent)]">{itinerary.destination}</strong> •{' '}
              {itinerary.num_days} Days
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {onBack && (
              <button
                type="button"
                onClick={onBack}
                className="flex items-center gap-2 bg-[var(--yt-bg-surface)] hover:bg-[var(--yt-accent-soft)] text-[var(--yt-text-primary)] border border-[var(--yt-border)] hover:border-[var(--yt-gold)] px-4 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4 text-[var(--yt-gold)]" /> Back
              </button>
            )}
            <a
              href={fullCircuitUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={`flex items-center gap-2 font-extrabold px-5 py-2.5 rounded-xl text-xs transition-all cursor-pointer border ${
                isLight
                  ? 'bg-[#111827] hover:bg-[#1F2937] text-white border-[#111827] shadow-sm'
                  : 'bg-[var(--yt-bg-secondary)] hover:bg-[var(--yt-accent-soft)] text-[var(--yt-text-primary)] border-[var(--yt-border)] hover:border-[var(--yt-accent)]'
              }`}
            >
              <Navigation className={`w-4 h-4 ${isLight ? 'text-[#F97316]' : 'text-[var(--yt-gold)]'}`} /> Full Circuit Map
            </a>

            <button
              onClick={() => window.print()}
              className="flex items-center gap-2 bg-[var(--yt-bg-surface)] hover:bg-[var(--yt-accent-soft)] text-[var(--yt-text-primary)] border border-[var(--yt-border)] px-4 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer"
            >
              <Printer className="w-4 h-4 text-[var(--yt-text-secondary)]" /> Print
            </button>

            {onSaveTrip && (
              <button
                onClick={onSaveTrip}
                className="flex items-center gap-2 bg-[var(--yt-accent)] hover:bg-[var(--yt-accent-hover)] text-[var(--yt-text-on-accent)] font-black px-6 py-2.5 rounded-xl text-xs shadow-lg transition-all hover:scale-[1.03] cursor-pointer"
              >
                <Bookmark className="w-4 h-4 stroke-[2.5]" /> Save Trip
              </button>
            )}
          </div>
        </div>

        {/* Budget Progress Meter */}
        <div className="mt-6 pt-6 border-t border-[var(--yt-border)] grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
          <div className="md:col-span-8 flex flex-col gap-2">
            <div className="flex justify-between items-center text-xs font-bold">
              <span className="text-[var(--yt-text-secondary)]">Estimated Total Cost vs Budget Limit</span>
              <span className="text-[var(--yt-accent)] font-black">
                ₹{itinerary.total_estimated_cost.toLocaleString('en-IN')} / ₹
                {(itinerary.total_budget || 15000).toLocaleString('en-IN')} ({budgetUsagePct}%)
              </span>
            </div>
            <div className="w-full bg-[var(--yt-bg-secondary)] rounded-full h-3 overflow-hidden border border-[var(--yt-border)] p-0.5">
              <div
                className={`h-full rounded-full transition-all duration-1000 ${
                  budgetUsagePct > 90
                    ? 'bg-rose-500'
                    : 'bg-gradient-to-r from-[var(--yt-accent-deep)] via-[var(--yt-accent)] to-[var(--yt-gold)]'
                }`}
                style={{ width: `${budgetUsagePct}%` }}
              />
            </div>
          </div>

          <div className="md:col-span-4 flex items-center justify-end">
            <span
              className="text-xs font-extrabold px-4 py-2 rounded-xl flex items-center gap-1.5 border"
              style={
                budgetUsagePct > 90
                  ? {
                      backgroundColor: 'var(--yt-error-bg)',
                      borderColor: 'var(--yt-error-border)',
                      color: 'var(--yt-error-text)',
                    }
                  : {
                      backgroundColor: 'var(--yt-accent-soft)',
                      borderColor: 'var(--yt-border)',
                      color: 'var(--yt-accent)',
                    }
              }
            >
              {budgetUsagePct > 90 ? (
                <AlertCircle className="w-4 h-4" />
              ) : (
                <CheckCircle className="w-4 h-4" />
              )}
              {itinerary.budget_status || 'Well Within Budget'}
            </span>
          </div>
        </div>
      </div>

      {/* Route & Waypoints Map */}
      <div>
        <div className="flex justify-between items-center mb-3">
          <h3 className="font-display text-2xl font-bold text-[var(--yt-text-primary)] flex items-center gap-2">
            <MapPin className="w-5 h-5 text-[var(--yt-accent)]" /> Interactive Route &amp; Waypoints Map
          </h3>
          <a
            href={fullCircuitUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs font-extrabold text-[var(--yt-gold)] hover:text-[var(--yt-accent)] flex items-center gap-1"
          >
            Google Maps Circuit <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
        <RouteMap
          spots={itinerary.selected_places || []}
          startingPoint={itinerary.starting_point}
        />
      </div>

      {/* Day Wise Itinerary Timeline */}
      <div className="flex flex-col gap-6">
        <h3 className="font-display text-3xl font-bold text-[var(--yt-text-primary)] flex items-center gap-2">
          <Calendar className="w-6 h-6 text-[var(--yt-gold)]" /> Day-by-Day Travel Timeline
        </h3>

        {itinerary.days &&
          itinerary.days.map((dayPlan) => (
            <motion.div
              key={dayPlan.day}
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              className="glass-panel p-6 rounded-3xl flex flex-col gap-4"
            >
              <div className="flex items-center gap-3 pb-3 border-b border-[var(--yt-border)]">
                <span className="w-10 h-10 rounded-2xl bg-[var(--yt-accent)] text-[var(--yt-text-on-accent)] font-black text-base flex items-center justify-center shadow-md">
                  D{dayPlan.day}
                </span>
                <div>
                  <h4 className="text-lg font-extrabold text-[var(--yt-text-primary)]">
                    Day {dayPlan.day}: {dayPlan.title}
                  </h4>
                  <p className="text-xs text-[var(--yt-text-secondary)] font-semibold">
                    Curated morning to evening sequence
                  </p>
                </div>
              </div>

              <div className="flex flex-col gap-4 pl-2 border-l-2 border-[var(--yt-accent)]/50">
                {dayPlan.slots &&
                  dayPlan.slots.map((slot, sIdx) => {
                    const Icon =
                      slot.time_of_day === 'Morning'
                        ? Sun
                        : slot.time_of_day === 'Afternoon'
                        ? Sunset
                        : Moon;

                    const spotKey = slot.place_name.toLowerCase().trim();
                    const showHotelsHere = !seenHotelSpots.has(spotKey);
                    if (spotKey) seenHotelSpots.add(spotKey);

                    const slotMapUrl =
                      slot.latitude && slot.longitude
                        ? `https://www.google.com/maps/search/?api=1&query=${slot.latitude},${slot.longitude}`
                        : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                            slot.place_name + ' ' + itinerary.destination
                          )}`;

                    return (
                      <div
                        key={sIdx}
                        className="bg-[var(--yt-bg-secondary)] p-4 rounded-2xl border border-[var(--yt-border)] flex flex-col gap-2.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="px-3 py-1 rounded-full text-xs font-black flex items-center gap-1.5 border bg-[var(--yt-accent-soft)] text-[var(--yt-gold)] border-[var(--yt-border)]">
                              <Icon className="w-3.5 h-3.5" /> {slot.time_of_day}
                            </span>
                            <h5 className="text-base font-bold text-[var(--yt-text-primary)]">
                              {slot.place_name}
                            </h5>
                          </div>

                          <div className="flex items-center gap-3 text-xs font-semibold">
                            <span className="flex items-center gap-1 text-[var(--yt-accent)] font-bold">
                              <IndianRupee className="w-3.5 h-3.5" /> ₹{slot.estimated_cost}
                            </span>
                            <span className="flex items-center gap-1 text-[var(--yt-gold)] font-bold">
                              <Clock className="w-3.5 h-3.5" /> {slot.duration} hrs
                            </span>

                            <a
                              href={slotMapUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="flex items-center gap-1 bg-[var(--yt-bg-card)] hover:bg-[var(--yt-accent-soft)] text-[var(--yt-text-primary)] border border-[var(--yt-border)] hover:border-[var(--yt-accent)] px-3 py-1 rounded-xl text-xs font-bold transition-colors"
                            >
                              <MapPin className="w-3 h-3 text-[var(--yt-accent)]" />
                              Google Maps <ExternalLink className="w-3 h-3 text-[var(--yt-text-secondary)]" />
                            </a>
                          </div>
                        </div>

                        <p className="text-xs text-[var(--yt-text-secondary)] font-medium leading-relaxed pl-1">
                          {slot.activity}
                        </p>

                        {FEATURES.ENABLE_HOTEL_RECOMMENDATIONS &&
                          showHotelsHere &&
                          slot.latitude !== 0 &&
                          slot.longitude !== 0 && (
                            <HotelRecommendations
                              spotName={slot.place_name}
                              latitude={slot.latitude}
                              longitude={slot.longitude}
                              maxBudget={itinerary.total_budget}
                            />
                          )}
                      </div>
                    );
                  })}
              </div>
            </motion.div>
          ))}
      </div>
    </div>
  );
};
