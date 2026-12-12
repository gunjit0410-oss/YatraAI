import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { PlaceCard } from './PlaceCard';
import type { Place } from './PlaceCard';
import { Search, Gem, Compass, ChevronDown, ChevronUp } from 'lucide-react';
import { FEATURES } from '../config/features';
import { INDIAN_STATES_AND_UTS } from '../utils/statesData';

const CATEGORIES = [
  'All',
  'Heritage',
  'Nature',
  'Adventure',
  'Spiritual',
  'Wildlife',
  'Beach',
  'Hill Station',
  'Culture',
];

function canonicalState(raw: string): string {
  const s = (raw || '').trim().toLowerCase().replace('&', 'and');
  if (s === 'j&k' || s === 'jammu & kashmir' || s === 'jammu and kashmir') return 'jammu and kashmir';
  if (s === 'orissa' || s === 'odisha') return 'odisha';
  if (s === 'pondicherry' || s === 'puducherry') return 'puducherry';
  if (s === 'new delhi' || s === 'nct of delhi' || s === 'delhi') return 'delhi';
  if (s === 'uttaranchal' || s === 'uttarakhand') return 'uttarakhand';
  return s;
}

export const ExploreGrid: React.FC<{
  onSelectPlace?: (place: Place) => void;
  limit?: number;
  homeCollapsible?: boolean;
  onExploreClick?: () => void;
  initialCategory?: string;
  initialState?: string;
  favouriteIds?: number[];
  onToggleFavourite?: (id: number) => void;
}> = ({
  onSelectPlace,
  limit,
  homeCollapsible = false,
  onExploreClick,
  initialCategory = 'All',
  initialState = 'All',
  favouriteIds = [],
  onToggleFavourite,
}) => {
  const [places, setPlaces] = useState<Place[]>([]);
  const [search, setSearch] = useState('');
  const [selectedState, setSelectedState] = useState(initialState || 'All');
  const [selectedCategory, setSelectedCategory] = useState(initialCategory);
  const [onlyHiddenGems, setOnlyHiddenGems] = useState(false);
  const [loading, setLoading] = useState(true);
  const [discovering, setDiscovering] = useState(false);

  const initialHomeCount = limit || 6;
  const maxHomeExpanded = 18;
  const [visibleHomeCount, setVisibleHomeCount] = useState<number>(initialHomeCount);

  useEffect(() => {
    setSelectedCategory(initialCategory || 'All');
    setVisibleHomeCount(initialHomeCount);
  }, [initialCategory, initialHomeCount]);

  useEffect(() => {
    if (initialState) setSelectedState(initialState);
  }, [initialState]);

  useEffect(() => {
    const fetchPlaces = async () => {
      try {
        const res = await axios.get('/api/places/');
        const placesData = Array.isArray(res.data) ? res.data : res.data.places || [];
        if (Array.isArray(placesData)) {
          // Deduplicate by id safely
          const uniqueMap = new Map<number, Place>();
          placesData.forEach((p: Place) => uniqueMap.set(p.id, p));
          setPlaces(Array.from(uniqueMap.values()));
        }
      } catch (err) {
        console.error('Failed to fetch places:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchPlaces();
  }, []);

  useEffect(() => {
    if (!selectedState || selectedState === 'All') return;
    let cancelled = false;

    const discoverStatePlaces = async () => {
      setDiscovering(true);
      try {
        const res = await axios.get('/api/places/discover/', {
          params: { state: selectedState, limit: 20 },
        });
        const discovered: Place[] = res.data?.places || [];
        if (!cancelled && discovered.length > 0) {
          setPlaces((prev) => {
            const byId = new Map<number, Place>();
            prev.forEach((p) => byId.set(p.id, p));
            discovered.forEach((p) => byId.set(p.id, p));
            return Array.from(byId.values());
          });
        }
      } catch (err) {
        console.error('Dynamic Places API discovery failed:', err);
      } finally {
        if (!cancelled) setDiscovering(false);
      }
    };

    discoverStatePlaces();
    return () => {
      cancelled = true;
    };
  }, [selectedState]);

  const filteredPlaces = places.filter((p) => {
    const matchesSearch =
      !search.trim() ||
      p.name.toLowerCase().includes(search.toLowerCase()) ||
      p.city.toLowerCase().includes(search.toLowerCase()) ||
      p.state.toLowerCase().includes(search.toLowerCase());
    const matchesState =
      selectedState === 'All' || canonicalState(p.state) === canonicalState(selectedState);
    const matchesCategory = selectedCategory === 'All' || p.category === selectedCategory;
    const matchesGem = !FEATURES.ENABLE_HIDDEN_GEMS || !onlyHiddenGems || p.is_hidden_gem;
    return matchesSearch && matchesState && matchesCategory && matchesGem;
  });

  const maxCapForHome = Math.min(filteredPlaces.length, maxHomeExpanded);
  const displayedPlaces = homeCollapsible
    ? filteredPlaces.slice(0, visibleHomeCount)
    : limit
    ? filteredPlaces.slice(0, limit)
    : filteredPlaces;

  const isExpandedAllHome = visibleHomeCount >= maxCapForHome;

  const handleToggleShowMore = () => {
    if (isExpandedAllHome) {
      setVisibleHomeCount(initialHomeCount);
    } else {
      setVisibleHomeCount((prev) => Math.min(maxCapForHome, prev + 6));
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 lg:px-8 py-8 flex flex-col gap-8 text-left">
      {/* Header Panel */}
      <div className="glass-panel p-6 sm:p-8 rounded-3xl flex flex-col gap-6">
        <div>
          <div className="inline-flex items-center gap-1.5 bg-[var(--yt-accent-soft)] text-[var(--yt-gold)] text-xs font-bold px-3 py-1 rounded-full border border-[var(--yt-gold)]/30 mb-2">
            <Compass className="w-3.5 h-3.5 text-[var(--yt-accent)]" /> Verified India Catalog
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-[var(--yt-text-primary)]">
            {homeCollapsible ? 'Curated Indian Destinations' : 'Top Tourist Destinations'}
          </h1>
          <p className="text-xs text-[var(--yt-text-secondary)] font-semibold mt-1">
            Showing {displayedPlaces.length} of {filteredPlaces.length} verified destinations
            {selectedState !== 'All' ? ` strictly inside ${selectedState}` : ' across India'}.
          </p>
        </div>

        {/* Search, State Selector & Gem Toggle */}
        <div className="flex flex-col sm:flex-row items-center gap-4">
          <div className="relative w-full sm:flex-grow">
            <Search className="w-4 h-4 text-[var(--yt-text-secondary)] absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by monument, city, or state (e.g. Chitrakote, Jaipur)..."
              className="w-full bg-[var(--yt-bg-surface)] border border-[var(--yt-border)] rounded-2xl pl-11 pr-4 py-3 text-[var(--yt-text-primary)] placeholder-[var(--yt-text-secondary)]/60 text-xs font-semibold focus:outline-none focus:border-[var(--yt-accent)]"
            />
          </div>

          {!limit && (
            <select
              value={selectedState}
              onChange={(e) => setSelectedState(e.target.value)}
              aria-label="Filter by Indian State or Union Territory"
              className="w-full sm:w-60 bg-[var(--yt-bg-surface)] border border-[var(--yt-border)] rounded-2xl px-4 py-3 text-[var(--yt-text-primary)] text-xs font-bold focus:outline-none focus:border-[var(--yt-accent)] cursor-pointer"
            >
              <option value="All">All States &amp; UTs (India)</option>
              {INDIAN_STATES_AND_UTS.map((st) => (
                <option key={st.name} value={st.name}>
                  {st.name}
                </option>
              ))}
            </select>
          )}

          {FEATURES.ENABLE_HIDDEN_GEMS && (
            <button
              onClick={() => setOnlyHiddenGems(!onlyHiddenGems)}
              className={`w-full sm:w-auto flex items-center justify-center gap-2 px-5 py-3 rounded-2xl border text-xs font-extrabold transition-colors cursor-pointer ${
                onlyHiddenGems
                  ? 'bg-[var(--yt-accent)] text-[var(--yt-text-on-accent)] border-[var(--yt-accent)]'
                  : 'bg-[var(--yt-bg-surface)] text-[var(--yt-text-secondary)] border-[var(--yt-border)] hover:border-[var(--yt-accent)]/50 hover:text-[var(--yt-text-primary)]'
              }`}
            >
              <Gem className="w-4 h-4" />
              Hidden Gems Only
            </button>
          )}
        </div>

        {/* Category Chips */}
        <div className="flex flex-wrap gap-2 pt-3 border-t border-[var(--yt-border)]">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`text-xs px-4 py-2 rounded-full font-bold transition-colors border cursor-pointer ${
                selectedCategory === cat
                  ? 'bg-[var(--yt-accent)] text-[var(--yt-text-on-accent)] border-[var(--yt-accent)]'
                  : 'bg-[var(--yt-bg-surface)] text-[var(--yt-text-secondary)] border-[var(--yt-border)] hover:text-[var(--yt-text-primary)] hover:border-[var(--yt-accent)]/50'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Results Grid (Fixed-row consistent sizing) */}
      {loading || discovering ? (
        <div className="py-20 text-center text-[var(--yt-text-secondary)] text-sm font-semibold">
          {discovering
            ? `Discovering verified attractions in ${selectedState} via Places API...`
            : 'Loading destination catalog...'}
        </div>
      ) : displayedPlaces.length === 0 ? (
        <div className="glass-panel p-12 rounded-3xl text-center text-[var(--yt-text-secondary)] text-sm font-semibold">
          No verified destinations matched your filter criteria in {selectedState === 'All' ? 'India' : selectedState}.
        </div>
      ) : (
        <div className="flex flex-col gap-8">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 items-stretch">
            {displayedPlaces.map((p) => (
              <div key={p.id} className="h-full">
                <PlaceCard
                  place={p}
                  onSelect={onSelectPlace}
                  isFavourite={favouriteIds.includes(p.id)}
                  onToggleFavourite={onToggleFavourite}
                />
              </div>
            ))}
          </div>

          {/* Show More / Show Less In-Place Homepage Control */}
          {homeCollapsible && filteredPlaces.length > initialHomeCount && (
            <div className="flex flex-wrap items-center justify-center gap-4 pt-2">
              <button
                type="button"
                onClick={handleToggleShowMore}
                className="inline-flex items-center gap-2 bg-[var(--yt-accent)] hover:bg-[var(--yt-accent-hover)] text-[var(--yt-text-on-accent)] font-black px-8 py-3.5 rounded-2xl shadow-lg text-sm transition-colors cursor-pointer"
              >
                {isExpandedAllHome ? (
                  <>
                    Show Less <ChevronUp className="w-4 h-4" />
                  </>
                ) : (
                  <>
                    Show More <ChevronDown className="w-4 h-4" />
                  </>
                )}
              </button>

              {onExploreClick && (
                <button
                  type="button"
                  onClick={onExploreClick}
                  className="inline-flex items-center gap-2 bg-[var(--yt-bg-card)] hover:bg-[var(--yt-accent-soft)] text-[var(--yt-text-primary)] border border-[var(--yt-border)] hover:border-[var(--yt-accent)] font-bold px-6 py-3.5 rounded-2xl text-sm transition-colors cursor-pointer"
                >
                  Open Full Catalog ({filteredPlaces.length}) →
                </button>
              )}
            </div>
          )}

          {!homeCollapsible && limit && filteredPlaces.length > limit && onExploreClick && (
            <div className="flex justify-center pt-4">
              <button
                onClick={onExploreClick}
                className="bg-[var(--yt-accent)] hover:bg-[var(--yt-accent-hover)] text-[var(--yt-text-on-accent)] font-black px-8 py-3.5 rounded-2xl shadow-lg text-sm transition-colors cursor-pointer"
              >
                Explore All {filteredPlaces.length} Destinations →
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
