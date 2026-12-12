import React from 'react';
import { Swiper, SwiperSlide } from 'swiper/react';
import { Autoplay, Pagination, Navigation } from 'swiper/modules';
import 'swiper/css';
import 'swiper/css/pagination';
import 'swiper/css/navigation';

import { PlaceCard } from './PlaceCard';
import type { Place } from './PlaceCard';
import { Sparkles, ChevronLeft, ChevronRight } from 'lucide-react';

interface FeaturedSliderProps {
  places: Place[];
  onSelectPlace?: (place: Place) => void;
  favouriteIds?: number[];
  onToggleFavourite?: (id: number) => void;
}

export const FeaturedSlider: React.FC<FeaturedSliderProps> = ({
  places,
  onSelectPlace,
  favouriteIds = [],
  onToggleFavourite,
}) => {
  if (!places || places.length === 0) return null;

  return (
    <div className="max-w-7xl mx-auto px-4 lg:px-8 my-12 text-left relative">
      <div className="flex items-end justify-between mb-6">
        <div>
          <div className="inline-flex items-center gap-1.5 bg-[var(--yt-accent-soft)] text-[var(--yt-gold)] text-xs font-bold px-3 py-1 rounded-full border border-[var(--yt-gold)]/30 mb-2">
            <Sparkles className="w-3.5 h-3.5 text-[var(--yt-accent)]" /> Featured Hotspots
          </div>
          <h2 className="font-display text-3xl sm:text-4xl font-bold text-[var(--yt-text-primary)]">
            Trending Destinations Across India
          </h2>
          <p className="text-xs text-[var(--yt-text-secondary)] font-semibold mt-1">
            Swipe or navigate to explore top-rated circuits and heritage icons
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            id="featured-prev"
            className="w-10 h-10 rounded-full bg-[var(--yt-bg-card)] hover:bg-[var(--yt-accent-soft)] text-[var(--yt-text-primary)] hover:text-[var(--yt-accent)] border border-[var(--yt-border)] hover:border-[var(--yt-accent)] flex items-center justify-center shadow-md transition-all cursor-pointer z-10"
            aria-label="Previous Slide"
          >
            <ChevronLeft className="w-5 h-5 stroke-[2.5]" />
          </button>
          <button
            id="featured-next"
            className="w-10 h-10 rounded-full bg-[var(--yt-bg-card)] hover:bg-[var(--yt-accent-soft)] text-[var(--yt-text-primary)] hover:text-[var(--yt-accent)] border border-[var(--yt-border)] hover:border-[var(--yt-accent)] flex items-center justify-center shadow-md transition-all cursor-pointer z-10"
            aria-label="Next Slide"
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
        navigation={{ prevEl: '#featured-prev', nextEl: '#featured-next' }}
        autoplay={{ delay: 4200, disableOnInteraction: false }}
        pagination={{ clickable: true }}
        breakpoints={{
          640: { slidesPerView: 2, spaceBetween: 24 },
          1024: { slidesPerView: 3, spaceBetween: 24 },
          1280: { slidesPerView: 4, spaceBetween: 24 },
        }}
        className="pb-12 !px-1"
      >
        {places.map((place) => (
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
