import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Sparkles,
  Star,
  MapPin,
  Check,
  Plus,
  Clock,
  IndianRupee,
  ArrowRight,
  ArrowLeft,
} from 'lucide-react';
import type { Place } from './PlaceCard';
import { getPlaceImage, buildPlaceFallbackImage } from '../utils/imageMapper';

export interface RecommendedPlace extends Place {
  match_score: number;
  match_percentage: number;
  rationales: string[];
}

interface RecommendationsProps {
  recommendations: RecommendedPlace[];
  selectedPlaces: RecommendedPlace[];
  onToggleSelect: (place: RecommendedPlace) => void;
  onGenerateItinerary: () => void;
  onBack?: () => void;
  isGenerating: boolean;
}

const PROGRESS_STAGES = [
  'Analysing your travel preferences...',
  'Discovering the best destinations...',
  'Finding nearby hotels...',
  'Creating your personalized itinerary...',
  'Finalizing your travel plan...',
];

export const Recommendations: React.FC<RecommendationsProps> = ({
  recommendations,
  selectedPlaces,
  onToggleSelect,
  onGenerateItinerary,
  onBack,
  isGenerating,
}) => {
  const [stageIdx, setStageIdx] = useState(0);

  useEffect(() => {
    if (!isGenerating) {
      setStageIdx(0);
      return;
    }
    const timer = setInterval(() => {
      setStageIdx((prev) => (prev < PROGRESS_STAGES.length - 1 ? prev + 1 : prev));
    }, 1800);
    return () => clearInterval(timer);
  }, [isGenerating]);

  return (
    <div className="max-w-7xl mx-auto px-4 lg:px-8 py-8 flex flex-col gap-8 text-left relative">
      {/* Meaningful Progress Loading Modal Overlay */}
      {isGenerating && (
        <div className="fixed inset-0 z-50 bg-[#080B0A]/85 backdrop-blur-md flex items-center justify-center p-4">
          <div className="glass-panel max-w-md w-full p-8 rounded-3xl flex flex-col items-center text-center gap-5 border border-[#10B981]/40 glow-emerald">
            <div className="w-16 h-16 rounded-2xl bg-[#047857]/30 border border-[#10B981] flex items-center justify-center">
              <Sparkles className="w-8 h-8 text-[#34D399] animate-spin" />
            </div>
            <div>
              <h3 className="font-display text-2xl font-bold text-[#F5F5F0]">
                Crafting Your Journey
              </h3>
              <p className="text-sm text-[#34D399] font-bold mt-2">
                {PROGRESS_STAGES[stageIdx]}
              </p>
            </div>
            <div className="w-full flex flex-col gap-2 text-left bg-[#111815] p-4 rounded-2xl border border-[#26362E]">
              {PROGRESS_STAGES.map((msg, idx) => (
                <div
                  key={msg}
                  className={`flex items-center gap-2.5 text-xs font-semibold transition-colors ${
                    idx < stageIdx
                      ? 'text-[#10B981]'
                      : idx === stageIdx
                      ? 'text-[#F5F5F0]'
                      : 'text-[#A1A9A3]/45'
                  }`}
                >
                  <span
                    className={`w-2 h-2 rounded-full flex-shrink-0 ${
                      idx <= stageIdx ? 'bg-[#10B981]' : 'bg-[#26362E]'
                    }`}
                  />
                  <span>{msg}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Header Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 glass-panel p-6 rounded-3xl">
        <div>
          <div className="inline-flex items-center gap-1.5 bg-[#202D26] text-[#D4B779] text-xs font-extrabold px-3 py-1 rounded-full border border-[#D4B779]/30 mb-2">
            <Sparkles className="w-3.5 h-3.5 text-[#10B981]" /> 3D Preference Matching Matrix
          </div>
          <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#F5F5F0]">
            Recommended Tourist Spots
          </h2>
          <p className="text-xs text-[#A1A9A3] font-semibold mt-1">
            Select verified spots to include in your day-wise schedule, or go Back to adjust interests.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className="flex items-center justify-center gap-2 bg-[#202D26] hover:bg-[#19251F] text-[#F5F5F0] border border-[#26362E] hover:border-[#D4B779] font-bold px-5 py-3.5 rounded-2xl text-sm transition-all cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4 text-[#D4B779]" /> Back to Interests
            </button>
          )}

          <button
            onClick={onGenerateItinerary}
            disabled={selectedPlaces.length === 0 || isGenerating}
            className="flex items-center justify-center gap-2 bg-[#10B981] hover:bg-[#34D399] disabled:opacity-50 text-[#080B0A] font-black px-7 py-3.5 rounded-2xl shadow-lg shadow-[#10B981]/25 transition-all hover:scale-[1.03] cursor-pointer"
          >
            {isGenerating ? (
              <span className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 animate-spin" /> {PROGRESS_STAGES[stageIdx]}
              </span>
            ) : (
              <span>
                Generate AI Itinerary ({selectedPlaces.length} Spots) <ArrowRight className="w-4 h-4 inline ms-1" />
              </span>
            )}
          </button>
        </div>
      </div>

      {/* 3D Connected Matrix Constellation Preview */}
      {selectedPlaces.length > 0 && (
        <div className="glass-panel p-5 rounded-3xl border border-[#26362E] bg-[#111815]/90 overflow-x-auto">
          <div className="flex items-center justify-between mb-3">
            <span className="text-[11px] font-black uppercase tracking-wider text-[#D4B779] flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-[#10B981]" /> Active 3D Trip Matrix Sequence
            </span>
            <span className="text-[11px] font-bold text-[#34D399]">
              {selectedPlaces.length} Connected Nodes
            </span>
          </div>
          <div className="flex items-center gap-2 min-w-max">
            {selectedPlaces.map((node, nIdx) => (
              <React.Fragment key={node.id}>
                <div className="bg-[#19251F] border border-[#10B981]/45 px-3.5 py-2 rounded-2xl shadow-lg flex items-center gap-2">
                  <span className="w-5 h-5 rounded-full bg-[#10B981] text-[#080B0A] text-[10px] font-black flex items-center justify-center">
                    {nIdx + 1}
                  </span>
                  <div className="text-left">
                    <p className="text-xs font-extrabold text-[#F5F5F0] leading-none">{node.name}</p>
                    <p className="text-[10px] text-[#A1A9A3] font-semibold mt-0.5">{node.city}</p>
                  </div>
                </div>
                {nIdx < selectedPlaces.length - 1 && (
                  <div className="w-7 h-0.5 bg-gradient-to-r from-[#10B981] to-[#D4B779] rounded-full flex-shrink-0" />
                )}
              </React.Fragment>
            ))}
          </div>
        </div>
      )}

      {recommendations.length === 0 ? (
        <div className="glass-panel p-12 rounded-3xl text-center flex flex-col items-center gap-4">
          <MapPin className="w-10 h-10 text-[#10B981]" />
          <h3 className="font-display text-2xl font-bold text-[#F5F5F0]">No Matching Places Found</h3>
          <p className="text-xs text-[#A1A9A3] font-semibold max-w-md">
            Try modifying your selected travel interests or destination state and generate your trip matrix again.
          </p>
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className="flex items-center gap-2 bg-[#10B981] hover:bg-[#34D399] text-[#080B0A] font-black px-6 py-3 rounded-2xl text-sm shadow-md cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" /> Back to Interest Selection
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {recommendations.map((spot, idx) => {
            const isSelected = selectedPlaces.some((p) => p.id === spot.id);
            const displayImg = getPlaceImage(spot.name, spot.image_url, spot.city, spot.state, spot.category);

            return (
              <motion.div
                key={spot.id}
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.04 }}
                className={`glass-card rounded-3xl overflow-hidden flex flex-col justify-between ${
                  isSelected ? 'border-[#10B981] ring-2 ring-[#10B981]/30' : ''
                }`}
              >
                <div className="relative h-48 w-full overflow-hidden bg-[#111815]">
                  <img
                    src={displayImg}
                    alt={spot.name}
                    className="w-full h-full object-cover"
                    onError={(e) => {
                      const img = e.target as HTMLImageElement;
                      if (!img.dataset.fallbackApplied) {
                        img.dataset.fallbackApplied = '1';
                        img.src = buildPlaceFallbackImage(spot.name, spot.city, spot.state, spot.category);
                      }
                    }}
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#080B0A]/85 via-transparent to-transparent" />

                  <div className="absolute top-4 left-4 bg-[#111815]/90 border border-[#D4B779]/35 backdrop-blur-md px-3 py-1 rounded-full text-xs font-black text-[#D4B779] shadow-sm flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-[#10B981]" />
                    {Math.round(spot.match_percentage || 85)}% Match
                  </div>

                  <button
                    onClick={() => onToggleSelect(spot)}
                    aria-label={isSelected ? `Deselect ${spot.name}` : `Select ${spot.name}`}
                    className={`absolute top-4 right-4 w-9 h-9 rounded-full flex items-center justify-center font-bold transition-all shadow-md cursor-pointer ${
                      isSelected
                        ? 'bg-[#10B981] text-[#080B0A] scale-110'
                        : 'bg-[#111815]/90 text-[#F5F5F0] border border-[#26362E] hover:border-[#10B981]'
                    }`}
                  >
                    {isSelected ? <Check className="w-5 h-5 stroke-[3]" /> : <Plus className="w-5 h-5" />}
                  </button>
                </div>

                <div className="p-5 flex flex-col gap-3 flex-grow justify-between">
                  <div>
                    <div className="flex justify-between items-start gap-2">
                      <h3 className="text-base font-extrabold text-[#F5F5F0] line-clamp-1">
                        {spot.name}
                      </h3>
                      <span className="text-xs font-bold text-[#D4B779] flex items-center gap-1 bg-[#202D26] px-2 py-0.5 rounded-lg border border-[#D4B779]/30">
                        <Star className="w-3 h-3 fill-[#D4B779]" /> {spot.rating}
                      </span>
                    </div>

                    <p className="text-xs text-[#A1A9A3] font-bold flex items-center gap-1 mt-1">
                      <MapPin className="w-3.5 h-3.5 text-[#10B981]" /> {spot.city}, {spot.state}
                    </p>

                    <p className="text-xs text-[#A1A9A3] mt-2 line-clamp-2 leading-relaxed font-medium">
                      {spot.short_description || spot.description}
                    </p>

                    {spot.rationales && spot.rationales.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 mt-3">
                        {spot.rationales.map((rat, rIdx) => (
                          <span
                            key={rIdx}
                            className="text-[10px] font-bold bg-[#202D26] text-[#34D399] border border-[#10B981]/25 px-2 py-0.5 rounded-full"
                          >
                            ✓ {rat}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center justify-between pt-3 border-t border-[#26362E] text-xs font-semibold">
                    <span className="flex items-center gap-1 text-[#10B981] font-bold">
                      <IndianRupee className="w-3.5 h-3.5" /> ₹{Math.round(spot.estimated_cost)}
                    </span>
                    <span className="flex items-center gap-1 text-[#D4B779] font-bold">
                      <Clock className="w-3.5 h-3.5" /> {spot.recommended_duration} hrs
                    </span>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}
    </div>
  );
};
