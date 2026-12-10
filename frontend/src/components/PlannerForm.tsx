import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Sparkles,
  MapPin,
  Calendar,
  IndianRupee,
  Users,
  Gauge,
  Heart,
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
  ChevronDown,
  Search,
  AlertCircle,
  Plane,
} from 'lucide-react';
import { INDIAN_STATES_AND_UTS } from '../utils/statesData';
import { Earth3D } from './Earth3D';

export interface TravelPreferences {
  starting_location: string;
  destination: string;
  num_days: number;
  budget: number;
  travel_type: string;
  travel_pace: string;
  interests: string[];
}

interface PlannerFormProps {
  onSubmit: (prefs: TravelPreferences) => void;
  initialPreferences?: TravelPreferences | null;
  step?: number;
  onStepChange?: (step: number) => void;
  isLoading: boolean;
}

const TRAVEL_TYPES = ['Solo', 'Couple', 'Family', 'Friends'];
const PACES = ['Relaxed', 'Balanced', 'Fast-Paced'];
const INTEREST_OPTIONS = [
  'History',
  'Culture',
  'Architecture',
  'Nature',
  'Wildlife',
  'Spiritual',
  'Adventure',
  'Beach',
  'Food',
  'Hill Station',
];

interface SearchableStateDropdownProps {
  label: string;
  value: string;
  placeholder: string;
  onChange: (val: string) => void;
}

const SearchableStateDropdown: React.FC<SearchableStateDropdownProps> = ({
  label,
  value,
  placeholder,
  onChange,
}) => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const filteredStates = INDIAN_STATES_AND_UTS.filter((item) =>
    item.name.toLowerCase().includes(query.trim().toLowerCase())
  );

  return (
    <div ref={containerRef} className="relative">
      <label className="block text-xs font-bold text-[#A1A9A3] uppercase tracking-wider mb-2">
        {label}
      </label>

      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="w-full bg-[#202D26] border border-[#26362E] rounded-2xl px-4 py-3.5 text-left text-sm font-semibold flex items-center justify-between focus:outline-none focus:border-[#10B981] hover:border-[#10B981]/60 transition-colors cursor-pointer"
      >
        <span className={value ? 'text-[#F5F5F0]' : 'text-[#A1A9A3]/70'}>
          {value || placeholder}
        </span>
        <ChevronDown
          className={`w-4 h-4 text-[#10B981] transition-transform ${open ? 'rotate-180' : ''}`}
        />
      </button>

      {open && (
        <div className="absolute left-0 right-0 mt-2 bg-[#19251F] border border-[#26362E] rounded-2xl shadow-2xl z-50 overflow-hidden">
          <div className="p-2.5 border-b border-[#26362E] bg-[#111815] flex items-center gap-2">
            <Search className="w-4 h-4 text-[#10B981] flex-shrink-0" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search state or union territory..."
              autoFocus
              className="w-full bg-transparent text-xs font-semibold text-[#F5F5F0] placeholder-[#A1A9A3]/60 focus:outline-none"
            />
          </div>

          <div
            data-lenis-prevent
            onWheel={(e) => e.stopPropagation()}
            onTouchMove={(e) => e.stopPropagation()}
            className="max-h-56 overflow-y-auto overscroll-contain py-1"
          >
            {filteredStates.length === 0 ? (
              <div className="px-4 py-3 text-xs text-[#A1A9A3] font-semibold text-center">
                No matching state or UT found
              </div>
            ) : (
              filteredStates.map((item) => {
                const isSelected = value === item.name;
                return (
                  <button
                    key={item.name}
                    type="button"
                    onClick={() => {
                      onChange(item.name);
                      setOpen(false);
                      setQuery('');
                    }}
                    className={`w-full px-4 py-2.5 text-left text-xs font-bold flex items-center justify-between transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#047857] text-[#F5F5F0]'
                        : 'text-[#F5F5F0] hover:bg-[#202D26]'
                    }`}
                  >
                    <span>{item.name}</span>
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#111815] text-[#D4B779] border border-[#26362E]">
                      {item.type}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export const PlannerForm: React.FC<PlannerFormProps> = ({
  onSubmit,
  initialPreferences,
  step: controlledStep,
  onStepChange,
  isLoading,
}) => {
  const [internalStep, setInternalStep] = useState(controlledStep || 1);
  const step = controlledStep !== undefined ? controlledStep : internalStep;
  const setStep = (s: number) => {
    if (onStepChange) onStepChange(s);
    else setInternalStep(s);
  };

  const [validationError, setValidationError] = useState('');
  const [prefs, setPrefs] = useState<TravelPreferences>(
    initialPreferences || {
      starting_location: '',
      destination: '',
      num_days: 4,
      budget: 15000,
      travel_type: 'Friends',
      travel_pace: 'Balanced',
      interests: ['History', 'Culture', 'Food'],
    }
  );

  useEffect(() => {
    if (initialPreferences) {
      setPrefs(initialPreferences);
    }
  }, [initialPreferences]);

  const toggleInterest = (interest: string) => {
    if (prefs.interests.includes(interest)) {
      setPrefs({ ...prefs, interests: prefs.interests.filter((i) => i !== interest) });
    } else {
      setPrefs({ ...prefs, interests: [...prefs.interests, interest] });
    }
  };

  const handleNext = () => {
    setValidationError('');
    if (step === 1) {
      if (!prefs.starting_location.trim() || !prefs.destination.trim()) {
        setValidationError('Please select both a Starting State and a Destination State.');
        return;
      }
    }
    if (step < 3) {
      setStep(step + 1);
    } else {
      if (!prefs.starting_location.trim() || !prefs.destination.trim()) {
        setStep(1);
        setValidationError('Please select both a Starting State and a Destination State.');
        return;
      }
      if (prefs.interests.length === 0) {
        setValidationError('Please select at least one travel interest.');
        return;
      }
      onSubmit(prefs);
    }
  };

  const handlePrev = () => {
    setValidationError('');
    if (step > 1) setStep(step - 1);
  };

  return (
    <div style={{ perspective: '1200px' }} className="max-w-3xl mx-auto">
      <div className="glass-panel p-6 sm:p-10 rounded-3xl relative text-left shadow-2xl border border-[#26362E]">
        {/* Floating 3D Planner Accent */}
        <div className="hidden sm:flex items-center justify-between gap-4 bg-[#111815] border border-[#26362E] rounded-2xl p-4 mb-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#202D26] border border-[#D4B779]/40 flex items-center justify-center">
              <Plane className="w-5 h-5 text-[#D4B779]" />
            </div>
            <div>
              <p className="text-xs font-extrabold text-[#F5F5F0]">
                3D Route &amp; Preference Matrix Studio
              </p>
              <p className="text-[11px] text-[#A1A9A3] font-medium">
                Configure starting state, destination state, budget &amp; personal interests
              </p>
            </div>
          </div>
          <div className="scale-75 -my-4">
            <Earth3D compact />
          </div>
        </div>

        {/* Step Indicators */}
      <div className="flex items-center justify-between mb-8 pb-5 border-b border-[#26362E]">
        {[1, 2, 3].map((s) => (
          <div key={s} className="flex items-center gap-2">
            <div
              className={`w-9 h-9 rounded-full flex items-center justify-center font-black text-sm transition-all ${
                s === step
                  ? 'bg-[#10B981] text-[#080B0A] shadow-lg shadow-[#10B981]/25 scale-110'
                  : s < step
                  ? 'bg-[#047857] text-[#F5F5F0] border border-[#10B981]/40'
                  : 'bg-[#202D26] text-[#A1A9A3] border border-[#26362E]'
              }`}
            >
              {s < step ? <CheckCircle2 className="w-5 h-5 stroke-[2.5]" /> : s}
            </div>
            <span
              className={`text-xs font-extrabold hidden sm:inline ${
                s === step ? 'text-[#34D399]' : 'text-[#A1A9A3]'
              }`}
            >
              {s === 1 ? 'Route & Duration' : s === 2 ? 'Budget & Group' : 'Interest Selection'}
            </span>
          </div>
        ))}
      </div>

      {validationError && (
        <div className="mb-5 p-3.5 rounded-2xl bg-rose-950/60 border border-rose-500/40 text-rose-200 text-xs font-bold flex items-center gap-2">
          <AlertCircle className="w-4 h-4 flex-shrink-0 text-rose-400" />
          <span>{validationError}</span>
        </div>
      )}

      <AnimatePresence mode="wait">
        {step === 1 && (
          <motion.div
            key="step1"
            initial={{ opacity: 0, x: 16 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -16 }}
            className="flex flex-col gap-6"
          >
            <div>
              <h2 className="font-display text-3xl font-bold text-[#F5F5F0] flex items-center gap-2">
                <MapPin className="w-6 h-6 text-[#D4B779]" />
                Where are you travelling?
              </h2>
              <p className="text-xs text-[#A1A9A3] font-semibold mt-1">
                Select your departure state and destination state across India (intra-state exploration supported)
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <SearchableStateDropdown
                label="Select Starting State"
                value={prefs.starting_location}
                placeholder="Search starting state / UT..."
                onChange={(val) => {
                  setValidationError('');
                  setPrefs({ ...prefs, starting_location: val });
                }}
              />

              <SearchableStateDropdown
                label="Select Destination State"
                value={prefs.destination}
                placeholder="Search destination state / UT..."
                onChange={(val) => {
                  setValidationError('');
                  setPrefs({ ...prefs, destination: val });
                }}
              />
            </div>

            <div>
              <div className="flex justify-between items-center mb-2">
                <label className="text-xs font-bold text-[#A1A9A3] uppercase tracking-wider flex items-center gap-1.5">
                  <Calendar className="w-4 h-4 text-[#D4B779]" />
                  Trip Duration (Days)
                </label>
                <span className="text-[#10B981] font-black text-sm">{prefs.num_days} Days</span>
              </div>
              <input
                type="range"
                min={1}
                max={15}
                value={prefs.num_days}
                onChange={(e) => setPrefs({ ...prefs, num_days: parseInt(e.target.value) })}
                className="w-full accent-[#10B981] cursor-pointer h-2 bg-[#202D26] rounded-lg"
              />
            </div>
          </motion.div>
        )}

        {step === 2 && (
          <motion.div
            key="step2"
            initial={{ opacity: 0, x: 16 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -16 }}
            className="flex flex-col gap-6"
          >
            <div>
              <h2 className="font-display text-3xl font-bold text-[#F5F5F0] flex items-center gap-2">
                <IndianRupee className="w-6 h-6 text-[#10B981]" />
                Budget &amp; Travel Companion Style
              </h2>
              <p className="text-xs text-[#A1A9A3] font-semibold mt-1">
                Set your total target budget &amp; travel dynamic
              </p>
            </div>

            <div className="bg-[#111815] p-5 rounded-2xl border border-[#26362E]">
              <div className="flex justify-between items-center mb-3">
                <span className="text-xs font-bold text-[#A1A9A3] uppercase tracking-wider">
                  Total Estimated Budget
                </span>
                <span className="text-[#10B981] font-black text-xl">
                  ₹{prefs.budget.toLocaleString('en-IN')}
                </span>
              </div>
              <input
                type="range"
                min={2000}
                max={100000}
                step={1000}
                value={prefs.budget}
                onChange={(e) => setPrefs({ ...prefs, budget: parseInt(e.target.value) })}
                className="w-full accent-[#10B981] cursor-pointer h-2 bg-[#202D26] rounded-lg"
              />
              <div className="flex justify-between text-[11px] text-[#A1A9A3] mt-2 font-bold">
                <span>Budget (₹2,000)</span>
                <span>Standard (₹25,000)</span>
                <span>Luxury (₹100,000)</span>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#A1A9A3] uppercase tracking-wider mb-3 flex items-center gap-1.5">
                <Users className="w-4 h-4 text-[#D4B779]" />
                Who are you travelling with?
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {TRAVEL_TYPES.map((type) => (
                  <button
                    key={type}
                    type="button"
                    onClick={() => setPrefs({ ...prefs, travel_type: type })}
                    className={`py-3 px-4 rounded-2xl font-bold text-xs transition-all border cursor-pointer ${
                      prefs.travel_type === type
                        ? 'bg-[#10B981] text-[#080B0A] border-[#10B981] shadow-md shadow-[#10B981]/20'
                        : 'bg-[#202D26] text-[#F5F5F0] border-[#26362E] hover:border-[#10B981]/50'
                    }`}
                  >
                    {type}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#A1A9A3] uppercase tracking-wider mb-3 flex items-center gap-1.5">
                <Gauge className="w-4 h-4 text-[#D4B779]" />
                Preferred Pace
              </label>
              <div className="grid grid-cols-3 gap-3">
                {PACES.map((pace) => (
                  <button
                    key={pace}
                    type="button"
                    onClick={() => setPrefs({ ...prefs, travel_pace: pace })}
                    className={`py-3 px-3 rounded-2xl font-bold text-xs transition-all border cursor-pointer ${
                      prefs.travel_pace === pace
                        ? 'bg-[#10B981] text-[#080B0A] border-[#10B981] shadow-md shadow-[#10B981]/20'
                        : 'bg-[#202D26] text-[#F5F5F0] border-[#26362E] hover:border-[#10B981]/50'
                    }`}
                  >
                    {pace}
                  </button>
                ))}
              </div>
            </div>
          </motion.div>
        )}

        {step === 3 && (
          <motion.div
            key="step3"
            initial={{ opacity: 0, x: 16 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -16 }}
            className="flex flex-col gap-6"
          >
            <div>
              <h2 className="font-display text-3xl font-bold text-[#F5F5F0] flex items-center gap-2">
                <Heart className="w-6 h-6 text-[#D4B779]" />
                Select Your Travel Interests
              </h2>
              <p className="text-xs text-[#A1A9A3] font-semibold mt-1">
                Our weighted 3D intelligence ranks verified destinations tailored to your selected tastes
              </p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {INTEREST_OPTIONS.map((interest) => {
                const isSelected = prefs.interests.includes(interest);
                return (
                  <button
                    key={interest}
                    type="button"
                    onClick={() => toggleInterest(interest)}
                    className={`py-3.5 px-4 rounded-2xl font-bold text-xs flex items-center justify-between border transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-[#047857] text-[#F5F5F0] border-[#10B981] shadow-sm shadow-[#10B981]/20'
                        : 'bg-[#202D26] text-[#A1A9A3] border-[#26362E] hover:text-[#F5F5F0] hover:border-[#10B981]/50'
                    }`}
                  >
                    <span>{interest}</span>
                    {isSelected && <CheckCircle2 className="w-4 h-4 text-[#34D399] stroke-[2.5]" />}
                  </button>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Navigation Footer */}
      <div className="flex items-center justify-between mt-8 pt-6 border-t border-[#26362E]">
        {step > 1 ? (
          <button
            type="button"
            onClick={handlePrev}
            className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#202D26] hover:bg-[#19251F] border border-[#26362E] text-[#F5F5F0] font-bold text-xs transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4 text-[#D4B779]" /> Back
          </button>
        ) : (
          <div />
        )}

        <button
          type="button"
          onClick={handleNext}
          disabled={isLoading}
          className="relative flex items-center gap-2 px-8 py-4 rounded-2xl bg-gradient-to-r from-[#047857] via-[#10B981] to-[#34D399] hover:brightness-110 disabled:opacity-60 text-[#080B0A] font-black text-sm shadow-[0_10px_28px_-4px_rgba(16,185,129,0.45)] border border-[#34D399]/60 transition-all hover:-translate-y-0.5 hover:scale-[1.03] cursor-pointer"
        >
          {isLoading ? (
            <span className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 animate-spin" /> Discovering the best destinations...
            </span>
          ) : step < 3 ? (
            <span>
              Next Step <ArrowRight className="w-4 h-4 inline ms-1" />
            </span>
          ) : (
            <span>
              <Sparkles className="w-4 h-4 inline me-1.5" /> Generate 3D Trip Matrix
            </span>
          )}
        </button>
      </div>
    </div>
    </div>
  );
};
