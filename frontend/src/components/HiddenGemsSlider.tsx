import React from 'react';
import { Swiper, SwiperSlide } from 'swiper/react';
import { Autoplay, Pagination, Navigation } from 'swiper/modules';
import 'swiper/css';
import 'swiper/css/pagination';
import 'swiper/css/navigation';

import { PlaceCard } from './PlaceCard';
import type { Place } from './PlaceCard';
import { Gem, ChevronLeft, ChevronRight } from 'lucide-react';

interface HiddenGemsSliderProps {
  places: Place[];
  onSelectPlace?: (place: Place) => void;
  favouriteIds?: number[];
  onToggleFavourite?: (id: number) => void;
}

export const HiddenGemsSlider: React.FC<HiddenGemsSliderProps> = ({
  places,
  onSelectPlace,
  favouriteIds = [],
  onToggleFavourite,
}) => {
  const hiddenGems = places.filter((p) => p.is_hidden_gem);
  const displayPlaces = hiddenGems.length > 0 ? hiddenGems : places.slice(5, 15);

  if (!displayPlaces || displayPlaces.length === 0) return null;

  return (
    <div className="max-w-7xl mx-auto px-4 lg:px-8 my-14 text-left relative">
      <div className="flex items-end justify-between mb-6">
        <div>
          <div className="inline-flex items-center gap-1.5 bg-[var(--yt-accent-soft)] text-[var(--yt-accent)] text-xs font-bold px-3 py-1 rounded-full border border-[var(--yt-accent)]/30 mb-2">
            <Gem className="w-3.5 h-3.5 text-[var(--yt-gold)]" /> Off-the-Beaten-Track
          </div>
          <h2 className="font-display text-3xl sm:text-4xl font-bold text-[var(--yt-text-primary)]">
            Hidden Gems of India
          </h2>
          <p className="text-xs text-[var(--yt-text-secondary)] font-semibold mt-1">
            Unexplored paradises, tranquil valleys, and lesser-known heritage sanctuaries
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            id="gems-prev"
            className="w-10 h-10 rounded-full bg-[var(--yt-bg-card)] hover:bg-[var(--yt-accent-soft)] text-[var(--yt-text-primary)] hover:text-[var(--yt-accent)] border border-[var(--yt-border)] hover:border-[var(--yt-accent)] flex items-center justify-center shadow-md transition-all cursor-pointer z-10"
            aria-label="Previous Hidden Gem"
          >
            <ChevronLeft className="w-5 h-5 stroke-[2.5]" />
          </button>
          <button
            id="gems-next"
            className="w-10 h-10 rounded-full bg-[var(--yt-bg-card)] hover:bg-[var(--yt-accent-soft)] text-[var(--yt-text-primary)] hover:text-[var(--yt-accent)] border border-[var(--yt-border)] hover:border-[var(--yt-accent)] flex items-center justify-center shadow-md transition-all cursor-pointer z-10"
            aria-label="Next Hidden Gem"
          >
            <ChevronRight className="w-5 h-5 stroke-[2.5]" />
          </button>
        </div>
      </div>

      <Swiper
        modules={[Autoplay, Pagination, Navigation]}
        grabCursor={true}
        slidesPerView={1}
        spaceBetween={20}
        navigation={{ prevEl: '#gems-prev', nextEl: '#gems-next' }}
        autoplay={{ delay: 4600, disableOnInteraction: false }}
        pagination={{ clickable: true }}
        breakpoints={{
          640: { slidesPerView: 2, spaceBetween: 24 },
          1024: { slidesPerView: 3, spaceBetween: 24 },
          1280: { slidesPerView: 4, spaceBetween: 24 },
        }}
        className="pb-12 !px-1"
      >
        {displayPlaces.map((place) => (
          <SwiperSlide key={place.id} className="h-auto">
            <PlaceCard
              place={place}
              onSelect={onSelectPlace}
              isFavourite={favouriteIds.includes(place.id)}
              onToggleFavourite={onToggleFavourite}
            />
          </SwiperSlide>
        ))}
      </Swiper>
    </div>
  );
};
