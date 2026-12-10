import React, { useState } from 'react';
import { motion } from 'framer-motion';
import {
  Sparkles,
  MapPin,
  Compass,
  ArrowRight,
  Landmark,
  TreePine,
  Mountain,
  Waves,
  Landmark as Temple,
  Sunset,
  Palmtree,
  Star,
  Calendar,
} from 'lucide-react';
import { buildPlaceFallbackImage, getPlaceImage } from '../utils/imageMapper';
import type { Place } from './PlaceCard';
import { Earth3D } from './Earth3D';

interface HeroProps {
  onPlanTripClick: () => void;
  onExploreClick: (category?: string) => void;
  places?: Place[];
}

const CATEGORY_CHIPS = [
  { name: 'Heritage', icon: Landmark },
  { name: 'Nature', icon: TreePine },
  { name: 'Spiritual', icon: Temple },
  { name: 'Adventure', icon: Mountain },
  { name: 'Beach', icon: Waves },
  { name: 'Hill Station', icon: Sunset },
  { name: 'Wildlife', icon: Palmtree },
];

const VERIFIED_INITIAL_STREAM = [
  { name: 'Dal Lake', location: 'Srinagar, Jammu and Kashmir', tag: 'Scenic', rating: '4.9', bestTime: 'April to October', image: '/static/images/places/dallake.jpg' },
  { name: 'Kedarnath', location: 'Kedarnath, Uttarakhand', tag: 'Spiritual', rating: '4.9', bestTime: 'May to June & Sep to Oct', image: '/static/images/places/kedarnath.jpg' },
  { name: 'Mehrangarh Fort', location: 'Jodhpur, Rajasthan', tag: 'Heritage', rating: '4.9', bestTime: 'October to March', image: '/static/images/places/mehrangarh.jpg' },
  { name: 'Kashi Vishwanath', location: 'Varanasi, Uttar Pradesh', tag: 'Sacred', rating: '4.9', bestTime: 'October to March', image: '/static/images/places/kashi.jpg' },
  { name: 'Ajanta Caves', location: 'Aurangabad, Maharashtra', tag: 'Ancient', rating: '4.9', bestTime: 'October to March', image: '/static/images/places/ajanta.jpg' },
  { name: 'Cherrapunji', location: 'East Khasi Hills, Meghalaya', tag: 'Nature', rating: '4.9', bestTime: 'March to June & Oct to Dec', image: '/static/images/places/cherrapunji.jpg' },
  { name: 'Kanha Tiger Reserve', location: 'Mandla, Madhya Pradesh', tag: 'Wildlife', rating: '4.9', bestTime: 'November to May', image: '/static/images/places/kanha.jpg' },
  { name: 'Gandikota Canyon', location: 'Kadapa, Andhra Pradesh', tag: 'Adventure', rating: '4.9', bestTime: 'November to February', image: '/static/images/places/gandikota.jpg' },
];

export const Hero: React.FC<HeroProps> = ({ onPlanTripClick, onExploreClick, places = [] }) => {
  const [parallax, setParallax] = useState({ x: 0, y: 0 });

  const dynamicStream = places
    .filter((p) => p.image_url && !p.image_url.includes('unsplash.com'))
    .slice(0, 12)
    .map((p) => ({
      name: p.name,
      location: `${p.city}, ${p.state}`,
      tag: p.category,
      rating: String(p.rating),
      bestTime: p.best_time || 'October to March',
      image: getPlaceImage(p.name, p.image_url, p.city, p.state, p.category),
    }));

  const row1Base = dynamicStream.length >= 6 ? dynamicStream.slice(0, 6) : VERIFIED_INITIAL_STREAM.slice(0, 4);
  const row1Items = [...row1Base, ...row1Base, ...row1Base];

  const handleMouseMove = (e: React.MouseEvent<HTMLElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const dx = ((e.clientX - rect.left) / rect.width - 0.5) * 16;
    const dy = ((e.clientY - rect.top) / rect.height - 0.5) * 12;
    setParallax({ x: dx, y: dy });
  };

  return (
    <section
      onMouseMove={handleMouseMove}
      onMouseLeave={() => setParallax({ x: 0, y: 0 })}
      className="relative py-16 lg:py-24 overflow-hidden bg-[#080B0A] border-b border-[#26362E] text-[#F5F5F0] min-h-[82vh] flex flex-col justify-center"
    >
      {/* Subtle 3D Parallax Backdrop Photograph + Obsidian Vignette */}
      <div
        className="absolute inset-0 pointer-events-none transition-transform duration-300 ease-out"
        style={{
          transform: `translate3d(${-parallax.x * 0.55}px, ${-parallax.y * 0.55}px, 0) scale(1.06)`,
        }}
      >
        <img
          src="/static/images/places/mehrangarh.jpg"
          alt="Mehrangarh Fort, Jodhpur — Incredible India"
          className="w-full h-full object-cover object-center opacity-35"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(180deg, rgba(8,11,10,0.88) 0%, rgba(8,11,10,0.58) 45%, rgba(8,11,10,0.96) 100%)',
          }}
        />
      </div>

      {/* Central Hero Content + 3D Rotating India Globe */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6 relative z-10 w-full">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="glass-panel p-7 sm:p-11 rounded-3xl flex flex-col gap-6"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-8 text-center lg:text-left flex flex-col items-center lg:items-start gap-5">
              <div className="inline-flex items-center gap-2 bg-[#202D26] border border-[#D4B779]/35 text-[#D4B779] px-4 py-1.5 rounded-full text-xs font-extrabold tracking-widest uppercase">
                <Sparkles className="w-3.5 h-3.5 text-[#D4B779]" />
                <span>Curated Indian Expeditions • Obsidian Edition</span>
              </div>

              <h1 className="font-display text-4xl sm:text-6xl font-bold tracking-tight text-[#F5F5F0] leading-[1.06]">
                Discover the Soul of <br />
                <span className="text-gradient-emerald italic">Incredible India</span>
              </h1>

              <p className="text-sm sm:text-base text-[#A1A9A3] font-medium max-w-2xl leading-relaxed">
                State-verified destinations, place-authentic photography, seasonal timing guides, day-wise AI itineraries, and nearby economical stays tailored to your departure state.
              </p>

              {/* Action CTAs */}
              <div className="flex flex-wrap items-center justify-center lg:justify-start gap-4 pt-1">
                <button
                  onClick={onPlanTripClick}
                  className="flex items-center gap-3 bg-[#10B981] hover:bg-[#34D399] text-[#080B0A] font-black px-8 py-4 rounded-2xl shadow-xl shadow-[#10B981]/25 text-sm sm:text-base transition-all hover:scale-[1.03] active:scale-95 cursor-pointer"
                >
                  <Sparkles className="w-5 h-5 stroke-[2.3]" />
                  Plan My Trip Now
                  <ArrowRight className="w-5 h-5 stroke-[2.3]" />
                </button>

                <button
                  onClick={() => onExploreClick()}
                  className="flex items-center gap-2 bg-[#202D26] hover:bg-[#19251F] text-[#F5F5F0] border border-[#26362E] hover:border-[#10B981] px-7 py-4 rounded-2xl font-bold text-sm sm:text-base transition-all cursor-pointer"
                >
                  <Compass className="w-5 h-5 text-[#D4B779]" />
                  Explore Destinations
                </button>
              </div>
            </div>

            {/* Interactive 3D Rotating Globe Column */}
            <div className="lg:col-span-4 flex flex-col items-center justify-center gap-3">
              <Earth3D />
              <div className="inline-flex items-center gap-2 bg-[#111815] border border-[#26362E] px-3 py-1.5 rounded-full text-[11px] font-bold text-[#A1A9A3]">
                <MapPin className="w-3.5 h-3.5 text-[#10B981]" />
                Interactive Route &amp; Seasonal Matrix
              </div>
            </div>
          </div>

          {/* Category Quick Filter Chips */}
          <div className="flex flex-wrap items-center justify-center lg:justify-start gap-2 pt-4 border-t border-[#26362E] w-full">
            {CATEGORY_CHIPS.map((chip) => {
              const Icon = chip.icon;
              return (
                <button
                  key={chip.name}
                  onClick={() => onExploreClick(chip.name)}
                  className="inline-flex items-center gap-1.5 bg-[#080B0A]/65 hover:bg-[#202D26] text-[#A1A9A3] hover:text-[#34D399] border border-[#26362E] hover:border-[#10B981]/50 px-3.5 py-2 rounded-full text-xs font-bold transition-all cursor-pointer"
                >
                  <Icon className="w-3.5 h-3.5 text-[#D4B779]" />
                  {chip.name}
                </button>
              );
            })}
          </div>
        </motion.div>
      </div>

      {/* Verified Destination Strip with Best Months */}
      <div className="relative z-10 mt-10 overflow-hidden">
        <div className="flex w-max">
          <motion.div
            animate={{ x: ['0%', '-33.333%'] }}
            transition={{ repeat: Infinity, ease: 'linear', duration: 42 }}
            className="flex gap-4 px-4"
          >
            {row1Items.map((item, idx) => (
              <div
                key={`hero-strip-${idx}`}
                className="w-64 h-40 rounded-2xl overflow-hidden relative group border border-[#26362E] hover:border-[#10B981] bg-[#19251F] flex-shrink-0 transition-colors"
              >
                <img
                  src={item.image}
                  alt={item.name}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  onError={(e) => {
                    const img = e.target as HTMLImageElement;
                    if (!img.dataset.fallbackApplied) {
                      img.dataset.fallbackApplied = '1';
                      img.src = buildPlaceFallbackImage(item.name, item.location, '', item.tag);
                    }
                  }}
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#080B0A] via-[#080B0A]/35 to-transparent" />
                <div className="absolute bottom-2.5 left-3 right-3 text-left">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-black text-[#10B981] uppercase tracking-wider">
                      {item.tag}
                    </span>
                    <span className="text-[10px] bg-[#202D26]/90 text-[#D4B779] border border-[#D4B779]/30 font-black px-1.5 py-0.5 rounded flex items-center gap-0.5">
                      <Star className="w-2.5 h-2.5 fill-[#D4B779]" /> {item.rating}
                    </span>
                  </div>
                  <h4 className="text-xs font-extrabold text-[#F5F5F0] truncate mt-0.5">
                    {item.name}
                  </h4>
                  <p className="text-[10px] text-[#A1A9A3] flex items-center gap-1 truncate">
                    <MapPin className="w-2.5 h-2.5 text-[#10B981] flex-shrink-0" /> {item.location}
                  </p>
                  <p className="text-[10px] text-[#D4B779] font-bold flex items-center gap-1 truncate mt-0.5">
                    <Calendar className="w-2.5 h-2.5 flex-shrink-0" /> Best Time: {item.bestTime}
                  </p>
                </div>
              </div>
            ))}
          </motion.div>
        </div>
      </div>
    </section>
  );
};
