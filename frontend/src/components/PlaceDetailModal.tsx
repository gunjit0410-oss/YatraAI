import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  Star,
  MapPin,
  Clock,
  IndianRupee,
  ExternalLink,
  Calendar,
  Leaf,
  Volume2,
  Square,
  Pause,
  Play,
  Globe,
  Sparkles,
} from 'lucide-react';
import type { Place } from './PlaceCard';
import { getPlaceImage, buildPlaceFallbackImage } from '../utils/imageMapper';
import { FEATURES } from '../config/features';
import {
  narrationManager,
  SUPPORTED_NARRATION_LANGUAGES,
  type NarrationState,
} from '../utils/narrationEngine';

interface PlaceDetailModalProps {
  place: Place | null;
  onClose: () => void;
}

export const PlaceDetailModal: React.FC<PlaceDetailModalProps> = ({ place, onClose }) => {
  const [narState, setNarState] = useState<NarrationState>(() => narrationManager.getState());

  useEffect(() => {
    return narrationManager.subscribe(setNarState);
  }, []);

  if (!place) return null;

  const isHere = narState.activePlaceId === place.id;
  const isPlaying = isHere && narState.status === 'playing';
  const isPaused = isHere && narState.status === 'paused';
  const isLoading = isHere && narState.status === 'loading';
  const isError = isHere && narState.status === 'error';

  const handleCloseModal = () => {
    if (isHere) narrationManager.stop();
    onClose();
  };

  const displayImg = getPlaceImage(place.name, place.image_url, place.city, place.state, place.category);
  const googleMapsUrl =
    place.latitude && place.longitude
      ? `https://www.google.com/maps/search/?api=1&query=${place.latitude},${place.longitude}`
      : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${place.name} ${place.state}`)}`;

  return (
    <AnimatePresence>
      <div
        data-lenis-prevent
        onWheel={(e) => e.stopPropagation()}
        onTouchMove={(e) => e.stopPropagation()}
        className="fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-md overflow-y-auto overscroll-contain"
        style={{ backgroundColor: 'var(--yt-modal-backdrop)' }}
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 20 }}
          className="bg-[var(--yt-bg-card)] max-w-2xl w-full rounded-3xl overflow-hidden border border-[var(--yt-border)] shadow-2xl relative flex flex-col my-8 text-left"
        >
          {/* Header Image (Dark gradient scrim for white typography contrast) */}
          <div className="relative h-64 w-full bg-[#111815]">
            <img
              src={displayImg}
              alt={place.name}
              className="w-full h-full object-cover"
              onError={(e) => {
                const img = e.target as HTMLImageElement;
                if (!img.dataset.fallbackApplied) {
                  img.dataset.fallbackApplied = '1';
                  img.src = buildPlaceFallbackImage(place.name, place.city, place.state, place.category);
                }
              }}
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/35 to-transparent" />

            <button
              onClick={handleCloseModal}
              aria-label="Close details"
              className="absolute top-4 right-4 w-9 h-9 rounded-full bg-[var(--yt-bg-card)]/95 border border-[var(--yt-border)] text-[var(--yt-text-primary)] hover:border-[var(--yt-accent)] flex items-center justify-center shadow-md transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="absolute bottom-4 left-6 right-6 flex justify-between items-end">
              <div>
                <span className="bg-[var(--yt-accent)] text-[var(--yt-text-on-accent)] font-extrabold text-[11px] px-3 py-1 rounded-full uppercase tracking-wider">
                  {place.category}
                </span>
                <h2 className="font-display text-3xl font-bold text-white mt-2 leading-tight">
                  {place.name}
                </h2>
                <p className="text-xs text-white/85 font-semibold flex items-center gap-1 mt-1">
                  <MapPin className="w-3.5 h-3.5 text-[var(--yt-accent-hover)]" /> {place.city}, {place.state}
                </p>
              </div>

              <div className="bg-black/75 border border-white/25 text-[#FDE68A] font-black text-sm px-3 py-1.5 rounded-xl flex items-center gap-1 shadow-md">
                <Star className="w-4 h-4 fill-[#FBBF24] text-[#FBBF24]" /> {place.rating}
              </div>
            </div>
          </div>

          {/* Modal Body */}
          <div className="p-6 flex flex-col gap-5">
            {FEATURES.ENABLE_VOICE_NARRATION && (
              <div className="flex flex-col gap-3 bg-[var(--yt-bg-surface)] border border-[var(--yt-border)] p-4 rounded-2xl">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Globe className="w-4 h-4 text-[var(--yt-accent)]" />
                    <span className="text-xs font-bold text-[var(--yt-text-primary)]">Audio Guide Language:</span>
                    <select
                      value={narState.selectedLang.langKey}
                      onChange={(e) => {
                        const lang = SUPPORTED_NARRATION_LANGUAGES.find(
                          (item) => item.langKey === e.target.value
                        );
                        if (lang) narrationManager.setLanguage(lang, isHere ? place : null);
                      }}
                      className="bg-[var(--yt-bg-card)] border border-[var(--yt-border)] rounded-lg text-xs font-bold text-[var(--yt-text-primary)] px-2.5 py-1.5 focus:outline-none focus:border-[var(--yt-accent)]"
                    >
                      {SUPPORTED_NARRATION_LANGUAGES.map((lang) => (
                        <option key={lang.label} value={lang.langKey}>
                          {lang.name} ({lang.label})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => {
                        if (isLoading) return;
                        if (isPlaying) narrationManager.pause();
                        else if (isPaused) narrationManager.resume();
                        else narrationManager.startNarration(place);
                      }}
                      disabled={isLoading}
                      className={`text-xs font-extrabold px-4 py-2 rounded-xl flex items-center gap-1.5 shadow-sm transition-all cursor-pointer ${
                        isPlaying
                          ? 'bg-[#D4B779] text-[#080B0A]'
                          : isPaused
                          ? 'bg-[var(--yt-accent-deep)] text-white'
                          : 'bg-[var(--yt-accent)] hover:bg-[var(--yt-accent-hover)] text-[var(--yt-text-on-accent)]'
                      }`}
                    >
                      {isLoading ? (
                        <>
                          <Sparkles className="w-4 h-4 animate-spin" /> Translating...
                        </>
                      ) : isPlaying ? (
                        <>
                          <Pause className="w-3.5 h-3.5 fill-current" /> Pause
                        </>
                      ) : isPaused ? (
                        <>
                          <Play className="w-3.5 h-3.5 fill-current" /> Resume
                        </>
                      ) : (
                        <>
                          <Volume2 className="w-4 h-4" /> Play Narration
                        </>
                      )}
                    </button>

                    {(isPlaying || isPaused) && (
                      <button
                        onClick={() => narrationManager.stop()}
                        className="text-xs font-extrabold px-3 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white flex items-center gap-1 cursor-pointer"
                      >
                        <Square className="w-3 h-3 fill-white" /> Stop
                      </button>
                    )}
                  </div>
                </div>

                {(isPlaying || isPaused || isError) && (
                  <div className="bg-[var(--yt-bg-card)] p-3 rounded-xl border border-[var(--yt-border)] text-xs">
                    {isError && narState.errorMessage ? (
                      <p className="text-[var(--yt-accent)] font-bold mb-1.5">{narState.errorMessage}</p>
                    ) : (
                      <p className="text-[var(--yt-accent)] font-bold mb-1">
                        Speaking exclusively in {narState.selectedLang.name} (Sentence {narState.currentSegmentIndex + 1}/{Math.max(1, narState.totalSegments)})
                      </p>
                    )}
                    {narState.transcriptText && (
                      <p className="text-[var(--yt-text-primary)] leading-relaxed font-medium">
                        {narState.transcriptText}
                      </p>
                    )}
                  </div>
                )}
              </div>
            )}

            <div>
              <h4 className="text-xs font-bold text-[var(--yt-gold)] uppercase tracking-wider mb-1">
                About Destination
              </h4>
              <p className="text-sm text-[var(--yt-text-secondary)] leading-relaxed font-medium">
                {place.description || place.short_description}
              </p>
            </div>

            <div
              className={`grid grid-cols-2 ${
                FEATURES.ENABLE_HIDDEN_GEMS ? 'sm:grid-cols-4' : 'sm:grid-cols-3'
              } gap-3 bg-[var(--yt-bg-surface)] p-4 rounded-2xl border border-[var(--yt-border)]`}
            >
              <div className="flex flex-col">
                <span className="text-[10px] text-[var(--yt-text-secondary)] font-bold uppercase flex items-center gap-1">
                  <IndianRupee className="w-3 h-3 text-[var(--yt-accent)]" /> Est. Entry
                </span>
                <span className="text-sm font-black text-[var(--yt-text-primary)] mt-0.5">
                  ₹{Math.round(place.estimated_cost)}
                </span>
              </div>

              <div className="flex flex-col">
                <span className="text-[10px] text-[var(--yt-text-secondary)] font-bold uppercase flex items-center gap-1">
                  <Clock className="w-3 h-3 text-[var(--yt-gold)]" /> Duration
                </span>
                <span className="text-sm font-black text-[var(--yt-text-primary)] mt-0.5">
                  {place.recommended_duration} Hours
                </span>
              </div>

              <div className="flex flex-col">
                <span className="text-[10px] text-[var(--yt-text-secondary)] font-bold uppercase flex items-center gap-1">
                  <Calendar className="w-3 h-3 text-[var(--yt-accent)]" /> Best Time
                </span>
                <span className="text-xs font-bold text-[var(--yt-text-primary)] mt-0.5">
                  {place.best_time || 'October to March'}
                </span>
              </div>

              {FEATURES.ENABLE_HIDDEN_GEMS && (
                <div className="flex flex-col">
                  <span className="text-[10px] text-[var(--yt-text-secondary)] font-bold uppercase flex items-center gap-1">
                    <Leaf className="w-3 h-3 text-[var(--yt-accent)]" /> Eco Score
                  </span>
                  <span className="text-sm font-black text-[var(--yt-accent)] mt-0.5">
                    {place.sustainability_score}/10
                  </span>
                </div>
              )}
            </div>

            {place.tags && place.tags.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {place.tags.map((t, i) => (
                  <span
                    key={i}
                    className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-[var(--yt-accent-soft)] border border-[var(--yt-border)] text-[var(--yt-text-secondary)]"
                  >
                    {t}
                  </span>
                ))}
              </div>
            )}

            <div className="flex items-center justify-end gap-3 pt-2 border-t border-[var(--yt-border)]">
              <a
                href={googleMapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2 bg-[var(--yt-accent)] hover:bg-[var(--yt-accent-hover)] text-[var(--yt-text-on-accent)] font-black text-xs px-5 py-2.5 rounded-xl transition-all"
              >
                Open in Google Maps <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
