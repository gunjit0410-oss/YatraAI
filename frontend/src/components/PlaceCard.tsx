import React, { useState, useEffect } from 'react';
import {
  Star,
  MapPin,
  Clock,
  IndianRupee,
  Heart,
  Sparkles,
  Gem,
  ArrowRight,
  Volume2,
  Square,
  Pause,
  Play,
  Globe,
  Calendar,
} from 'lucide-react';
import { getPlaceImage, buildPlaceFallbackImage } from '../utils/imageMapper';
import { FEATURES } from '../config/features';
import {
  narrationManager,
  SUPPORTED_NARRATION_LANGUAGES,
  type NarrationLanguage,
  type NarrationState,
} from '../utils/narrationEngine';

export interface Place {
  id: number;
  name: string;
  state: string;
  city: string;
  category: string;
  description: string;
  short_description: string;
  best_time: string;
  estimated_cost: number;
  recommended_duration: number;
  latitude: number;
  longitude: number;
  rating: number;
  image_url: string;
  tags: string[];
  is_hidden_gem: boolean;
  sustainability_score: number;
}

interface PlaceCardProps {
  place: Place;
  onSelect?: (place: Place) => void;
  isFavourite?: boolean;
  onToggleFavourite?: (id: number) => void;
}

export const PlaceCard: React.FC<PlaceCardProps> = ({
  place,
  onSelect,
  isFavourite = false,
  onToggleFavourite,
}) => {
  const [fav, setFav] = useState(isFavourite);
  const [showLangMenu, setShowLangMenu] = useState(false);
  const [narState, setNarState] = useState<NarrationState>(() => narrationManager.getState());

  useEffect(() => {
    setFav(isFavourite);
  }, [isFavourite]);

  useEffect(() => {
    return narrationManager.subscribe(setNarState);
  }, []);

  const isThisCardActive = narState.activePlaceId === place.id;
  const isPlayingHere = isThisCardActive && narState.status === 'playing';
  const isPausedHere = isThisCardActive && narState.status === 'paused';
  const isLoadingHere = isThisCardActive && narState.status === 'loading';
  const isErrorHere = isThisCardActive && narState.status === 'error';

  const toggleFav = (e: React.MouseEvent) => {
    e.stopPropagation();
    setFav(!fav);
    if (onToggleFavourite) onToggleFavourite(place.id);
  };

  const handlePrimaryNarrationClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (isLoadingHere) return;
    if (isPlayingHere) {
      narrationManager.pause();
    } else if (isPausedHere) {
      narrationManager.resume();
    } else {
      narrationManager.startNarration(place);
    }
  };

  const handleStopClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    narrationManager.stop();
  };

  const handleSelectLang = (e: React.MouseEvent, lang: NarrationLanguage) => {
    e.stopPropagation();
    setShowLangMenu(false);
    narrationManager.setLanguage(lang, isThisCardActive ? place : null);
  };

  const displayImage = getPlaceImage(place.name, place.image_url, place.city, place.state, place.category);

  return (
    <div
      onClick={() => onSelect && onSelect(place)}
      className="glass-card rounded-3xl overflow-hidden cursor-pointer flex flex-col h-full relative group select-none"
    >
      {/* Fixed-Aspect Image Header */}
      <div className="relative h-52 w-full flex-shrink-0 overflow-hidden bg-[var(--yt-bg-secondary)]">
        <img
          src={displayImage}
          alt={place.name}
          loading="lazy"
          className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
          onError={(e) => {
            const img = e.target as HTMLImageElement;
            if (!img.dataset.fallbackApplied) {
              img.dataset.fallbackApplied = '1';
              img.src = buildPlaceFallbackImage(place.name, place.city, place.state, place.category);
            }
          }}
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-transparent to-transparent pointer-events-none" />

        {/* Category Pill */}
        <span className="absolute top-3.5 left-3.5 bg-[var(--yt-bg-card)]/95 backdrop-blur-md text-[var(--yt-accent)] border border-[var(--yt-border)] text-[11px] font-black px-3 py-1 rounded-full uppercase tracking-wider shadow-md">
          {place.category}
        </span>

        {/* Hidden Gem Badge */}
        {FEATURES.ENABLE_HIDDEN_GEMS && place.is_hidden_gem && (
          <span className="absolute top-3.5 right-14 bg-[var(--yt-accent-deep)] text-white border border-white/25 font-black text-[10px] px-2.5 py-1 rounded-full flex items-center gap-1 shadow-md">
            <Gem className="w-3 h-3 text-[#FDE68A]" />
            Gem
          </span>
        )}

        {/* Favourite Button */}
        <button
          type="button"
          onClick={toggleFav}
          aria-label="Toggle Favourite"
          className="absolute top-3.5 right-3.5 w-9 h-9 rounded-full bg-[var(--yt-bg-card)]/95 backdrop-blur-md border border-[var(--yt-border)] flex items-center justify-center shadow-md hover:border-[var(--yt-accent)] active:scale-95 transition-colors z-10 cursor-pointer"
        >
          <Heart
            className={`w-4 h-4 transition-colors ${
              fav ? 'fill-[var(--yt-accent)] text-[var(--yt-accent)]' : 'text-[var(--yt-text-secondary)] hover:text-[var(--yt-accent)]'
            }`}
          />
        </button>

        {/* Rating Badge */}
        <div className="absolute bottom-3 left-3.5 flex items-center gap-1 bg-black/75 border border-white/20 px-2.5 py-1 rounded-full text-xs font-extrabold text-[#FDE68A]">
          <Star className="w-3.5 h-3.5 fill-[#FBBF24] text-[#FBBF24]" />
          <span>{place.rating}</span>
        </div>

        {/* Multi-Language Audio Narration Controls */}
        {FEATURES.ENABLE_VOICE_NARRATION && (
          <div className="absolute bottom-3 right-3 flex items-center gap-1.5 z-20">
            <div className="relative">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setShowLangMenu(!showLangMenu);
                }}
                aria-label="Select Narration Language"
                className="bg-[var(--yt-bg-card)]/95 hover:bg-[var(--yt-accent-soft)] text-[var(--yt-text-primary)] font-black text-[10px] px-2 py-1 rounded-lg flex items-center gap-1 border border-[var(--yt-border)] shadow-md transition-colors cursor-pointer"
              >
                <Globe className="w-3 h-3 text-[var(--yt-accent)]" />
                <span>{narState.selectedLang.label}</span>
              </button>

              {showLangMenu && (
                <div
                  data-lenis-prevent
                  onWheel={(e) => e.stopPropagation()}
                  onTouchMove={(e) => e.stopPropagation()}
                  onClick={(e) => e.stopPropagation()}
                  className="absolute bottom-full right-0 mb-1.5 w-32 max-h-44 overflow-y-auto overscroll-contain bg-[var(--yt-bg-card)] border border-[var(--yt-border)] rounded-xl shadow-2xl py-1 z-30"
                >
                  {SUPPORTED_NARRATION_LANGUAGES.map((lang) => (
                    <button
                      type="button"
                      key={lang.label}
                      onClick={(e) => handleSelectLang(e, lang)}
                      className={`w-full text-left px-3 py-1.5 text-[11px] font-bold flex items-center justify-between hover:bg-[var(--yt-accent-soft)] transition-colors cursor-pointer ${
                        narState.selectedLang.langKey === lang.langKey
                          ? 'text-[var(--yt-accent)] bg-[var(--yt-accent-soft)]'
                          : 'text-[var(--yt-text-primary)]'
                      }`}
                    >
                      <span>{lang.name}</span>
                      <span className="text-[9px] text-[var(--yt-text-secondary)]">{lang.label}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={handlePrimaryNarrationClick}
              className={`px-2.5 py-1 rounded-full text-[10px] font-extrabold flex items-center gap-1 shadow-md border transition-colors cursor-pointer ${
                isPlayingHere
                  ? 'bg-[#D4B779] text-[#080B0A] border-[#D4B779]'
                  : isPausedHere
                  ? 'bg-[var(--yt-accent-deep)] text-white border-[var(--yt-accent)]'
                  : 'bg-[var(--yt-accent)] hover:bg-[var(--yt-accent-hover)] text-[var(--yt-text-on-accent)] border-[var(--yt-accent)]'
              }`}
              title={`Audio guide in ${narState.selectedLang.name}`}
            >
              {isLoadingHere ? (
                <>
                  <Sparkles className="w-3 h-3 animate-spin" /> Loading
                </>
              ) : isPlayingHere ? (
                <>
                  <Pause className="w-2.5 h-2.5 fill-current" /> Pause
                </>
              ) : isPausedHere ? (
                <>
                  <Play className="w-2.5 h-2.5 fill-current" /> Resume
                </>
              ) : (
                <>
                  <Volume2 className="w-3 h-3" /> Listen
                </>
              )}
            </button>

            {(isPlayingHere || isPausedHere) && (
              <button
                type="button"
                onClick={handleStopClick}
                aria-label="Stop narration"
                className="p-1 rounded-full bg-rose-600 hover:bg-rose-700 text-white shadow-md cursor-pointer"
              >
                <Square className="w-2.5 h-2.5 fill-white" />
              </button>
            )}
          </div>
        )}

        {/* Fixed-position Error Banner Overlay */}
        {isErrorHere && narState.errorMessage && (
          <div
            onClick={(e) => e.stopPropagation()}
            className="absolute inset-x-3 top-14 bg-[var(--yt-bg-card)]/95 border border-[var(--yt-accent)]/50 text-[var(--yt-accent)] px-2.5 py-1.5 rounded-xl text-[10px] font-bold shadow-lg line-clamp-2 z-20"
          >
            {narState.errorMessage}
          </div>
        )}
      </div>

      {/* Consistent Card Content Body */}
      <div className="p-5 flex flex-col flex-grow justify-between gap-3 text-left">
        <div className="flex flex-col gap-2">
          <h3 className="text-base font-extrabold text-[var(--yt-text-primary)] group-hover:text-[var(--yt-accent)] transition-colors line-clamp-1">
            {place.name}
          </h3>
          <div className="flex items-center gap-1.5 text-xs text-[var(--yt-text-secondary)] font-semibold">
            <MapPin className="w-3.5 h-3.5 text-[var(--yt-accent)] flex-shrink-0" />
            <span className="truncate">
              {place.city}, {place.state}
            </span>
          </div>

          <div className="inline-flex items-center gap-1.5 bg-[var(--yt-accent-soft)] border border-[var(--yt-border)] px-2.5 py-1 rounded-xl text-[11px] font-bold text-[var(--yt-gold)] w-fit max-w-full">
            <Calendar className="w-3.5 h-3.5 text-[var(--yt-accent)] flex-shrink-0" />
            <span className="truncate">Best Time: {place.best_time || 'October to March'}</span>
          </div>

          <p className="text-xs text-[var(--yt-text-secondary)] line-clamp-2 h-9 leading-relaxed font-medium overflow-hidden">
            {place.short_description || place.description}
          </p>
        </div>

        {/* Metadata Footer */}
        <div className="pt-3 border-t border-[var(--yt-border)] flex items-center justify-between text-xs text-[var(--yt-text-secondary)] font-semibold mt-auto">
          <div className="flex items-center gap-3">
            <span className="flex items-center gap-1 text-[var(--yt-accent)] font-bold">
              <IndianRupee className="w-3.5 h-3.5" />
              {Math.round(place.estimated_cost)}
            </span>
            <span className="flex items-center gap-1 text-[var(--yt-gold)] font-bold">
              <Clock className="w-3.5 h-3.5" />
              {place.recommended_duration}h
            </span>
          </div>

          <div className="flex items-center gap-1 text-[var(--yt-accent)] font-extrabold">
            <span className="text-[11px]">Details</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </div>
        </div>
      </div>
    </div>
  );
};
