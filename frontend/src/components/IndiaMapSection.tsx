import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import axios from 'axios';
import { Compass, MapPin, Star, ArrowRight, Sparkles, AlertTriangle } from 'lucide-react';
import { INDIAN_STATES_AND_UTS } from '../utils/statesData';
import type { Place } from './PlaceCard';
import { buildPlaceFallbackImage, getPlaceImage } from '../utils/imageMapper';
import { useTheme } from '../context/ThemeContext';

interface IndiaMapSectionProps {
  onSelectPlace?: (place: Place) => void;
  onExploreState?: (stateName: string) => void;
}

const HIGHLIGHTED_MAP_STATES = [
  'Rajasthan',
  'Chhattisgarh',
  'Kerala',
  'Madhya Pradesh',
  'Maharashtra',
  'Himachal Pradesh',
  'Sikkim',
  'Bihar',
  'Assam',
  'Odisha',
  'Telangana',
  'Ladakh',
];

export const IndiaMapSection: React.FC<IndiaMapSectionProps> = ({
  onSelectPlace,
  onExploreState,
}) => {
  const [selectedState, setSelectedState] = useState<string>('Rajasthan');
  const [statePlaces, setStatePlaces] = useState<Place[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [tileWarning, setTileWarning] = useState<boolean>(false);
  const mapRef = useRef<L.Map | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const { isLight } = useTheme();

  useEffect(() => {
    const container = L.DomUtil.get('india-explorer-map');
    if (container != null) {
      (container as any)._leaflet_id = null;
    }

    const map = L.map('india-explorer-map', {
      center: [22.5, 79.5],
      zoom: 4,
      minZoom: 3,
      maxZoom: 12,
      scrollWheelZoom: false,
    });

    const primaryLayer = L.tileLayer(
      'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}',
      {
        attribution: 'Tiles &copy; Esri &mdash; Source: Esri, HERE, Garmin, OpenStreetMap contributors',
        maxZoom: 18,
      }
    );

    let switchedToFallback = false;
    let errorCount = 0;

    primaryLayer.on('tileerror', () => {
      errorCount += 1;
      if (!switchedToFallback && errorCount >= 3) {
        switchedToFallback = true;
        map.removeLayer(primaryLayer);
        const fallbackOsm = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
          attribution: '&copy; OpenStreetMap contributors',
          maxZoom: 19,
        });
        fallbackOsm.on('tileerror', () => {
          setTileWarning(true);
        });
        fallbackOsm.on('tileload', () => {
          setTileWarning(false);
        });
        fallbackOsm.addTo(map);
      }
    });

    primaryLayer.on('tileload', () => {
      setTileWarning(false);
    });

    primaryLayer.addTo(map);

    const layerGroup = L.layerGroup().addTo(map);
    mapRef.current = map;
    markersLayerRef.current = layerGroup;

    setTimeout(() => map.invalidateSize(), 250);

    return () => {
      map.remove();
      mapRef.current = null;
      markersLayerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const layer = markersLayerRef.current;
    if (!layer) return;
    layer.clearLayers();

    const activePinColor = isLight ? '#F97316' : '#10B981';
    const inactivePinColor = isLight ? '#EA580C' : '#D4B779';
    const pinBorder = isLight ? '#FFFFFF' : '#080B0A';

    INDIAN_STATES_AND_UTS.forEach((st) => {
      const isSelected = st.name === selectedState;
      const icon = L.divIcon({
        className: 'india-state-pin',
        html: `<div style="
          width:${isSelected ? 18 : 11}px;
          height:${isSelected ? 18 : 11}px;
          border-radius:9999px;
          background:${isSelected ? activePinColor : inactivePinColor};
          border:2px solid ${pinBorder};
          box-shadow:0 0 ${isSelected ? `16px ${activePinColor}` : '6px rgba(0,0,0,0.28)'};
          transition:all 0.2s ease;
        "></div>`,
        iconSize: [isSelected ? 18 : 11, isSelected ? 18 : 11],
        iconAnchor: [isSelected ? 9 : 5, isSelected ? 9 : 5],
      });

      const marker = L.marker([st.lat, st.lng], { icon })
        .bindTooltip(`${st.name} (${st.type})`, { direction: 'top' })
        .on('click', () => setSelectedState(st.name));
      marker.addTo(layer);
    });
  }, [selectedState, isLight]);

  useEffect(() => {
    let cancelled = false;
    const loadStatePlaces = async () => {
      setLoading(true);
      try {
        const res = await axios.get('/api/places/discover/', {
          params: { state: selectedState, limit: 6 },
        });
        if (!cancelled && res.data && Array.isArray(res.data.places)) {
          setStatePlaces(res.data.places);
        }
      } catch (err) {
        console.error('India map discovery error:', err);
        if (!cancelled) setStatePlaces([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    loadStatePlaces();
    return () => {
      cancelled = true;
    };
  }, [selectedState]);

  return (
    <section className="max-w-7xl mx-auto px-4 lg:px-8 my-14 text-left">
      <div className="glass-panel rounded-3xl p-6 sm:p-8 flex flex-col gap-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 bg-[var(--yt-accent-soft)] text-[var(--yt-gold)] text-xs font-extrabold px-3 py-1 rounded-full border border-[var(--yt-gold)]/30 mb-2">
              <Compass className="w-3.5 h-3.5 text-[var(--yt-accent)]" /> Interactive India Atlas
            </div>
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-[var(--yt-text-primary)]">
              Explore India State by State
            </h2>
            <p className="text-xs text-[var(--yt-text-secondary)] font-medium mt-1">
              Click any State or Union Territory pin to highlight the region and inspect verified local attractions.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <select
              value={selectedState}
              onChange={(e) => setSelectedState(e.target.value)}
              aria-label="Select State on Interactive India Map"
              className="bg-[var(--yt-bg-surface)] border border-[var(--yt-border)] focus:border-[var(--yt-accent)] text-[var(--yt-text-primary)] text-xs font-bold px-4 py-2.5 rounded-xl focus:outline-none cursor-pointer"
            >
              {INDIAN_STATES_AND_UTS.map((s) => (
                <option key={s.name} value={s.name}>
                  {s.name}
                </option>
              ))}
            </select>

            {onExploreState && (
              <button
                onClick={() => onExploreState(selectedState)}
                className="flex items-center gap-1.5 bg-[var(--yt-accent)] hover:bg-[var(--yt-accent-hover)] text-[var(--yt-text-on-accent)] font-black text-xs px-4 py-2.5 rounded-xl transition-all cursor-pointer"
              >
                Explore All <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Quick State Chips */}
        <div className="flex flex-wrap gap-2">
          {HIGHLIGHTED_MAP_STATES.map((st) => {
            const active = st === selectedState;
            return (
              <button
                key={st}
                onClick={() => setSelectedState(st)}
                className={`text-xs font-bold px-3.5 py-1.5 rounded-full border transition-all cursor-pointer ${
                  active
                    ? 'bg-[var(--yt-accent)] text-[var(--yt-text-on-accent)] border-[var(--yt-accent)]'
                    : 'bg-[var(--yt-bg-surface)] text-[var(--yt-text-secondary)] border-[var(--yt-border)] hover:text-[var(--yt-text-primary)] hover:border-[var(--yt-accent)]/50'
                }`}
              >
                {st}
              </button>
            );
          })}
        </div>

        {/* Map + State Highlights Split */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <div className="lg:col-span-6 rounded-2xl overflow-hidden border border-[var(--yt-border)] bg-[var(--yt-bg-secondary)] min-h-[360px] relative obsidian-map">
            <div id="india-explorer-map" className="w-full h-full min-h-[360px]" />
            {tileWarning && (
              <div className="absolute bottom-3 left-3 right-3 z-[400] bg-[var(--yt-bg-card)]/95 border border-[var(--yt-gold)]/40 text-[var(--yt-gold)] px-3 py-2 rounded-xl text-[11px] font-bold flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 flex-shrink-0" />
                <span>Map base tiles are temporarily unavailable offline — interactive state markers remain active.</span>
              </div>
            )}
          </div>

          <div className="lg:col-span-6 flex flex-col gap-3">
            <div className="flex items-center justify-between pb-2 border-b border-[var(--yt-border)]">
              <h3 className="text-sm font-extrabold text-[var(--yt-text-primary)] flex items-center gap-2">
                <MapPin className="w-4 h-4 text-[var(--yt-accent)]" />
                Verified Attractions in <span className="text-[var(--yt-accent)]">{selectedState}</span>
              </h3>
              <span className="text-[11px] font-bold text-[var(--yt-gold)]">
                {loading ? 'Discovering...' : `${statePlaces.length} spots loaded`}
              </span>
            </div>

            {loading ? (
              <div className="flex-grow flex items-center justify-center py-12 text-xs font-bold text-[var(--yt-text-secondary)] gap-2">
                <Sparkles className="w-4 h-4 text-[var(--yt-accent)] animate-spin" />
                Discovering verified {selectedState} destinations...
              </div>
            ) : statePlaces.length === 0 ? (
              <div className="flex-grow flex items-center justify-center py-12 text-xs font-semibold text-[var(--yt-text-secondary)]">
                No attractions returned right now for {selectedState}. Try selecting another region.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {statePlaces.slice(0, 4).map((pl) => {
                  const img = getPlaceImage(pl.name, pl.image_url, pl.city, pl.state, pl.category);
                  return (
                    <button
                      key={pl.id}
                      type="button"
                      onClick={() => onSelectPlace && onSelectPlace(pl)}
                      className="text-left bg-[var(--yt-bg-surface)] hover:bg-[var(--yt-accent-soft)] border border-[var(--yt-border)] hover:border-[var(--yt-accent)] rounded-2xl p-3 flex gap-3 items-center transition-all group cursor-pointer"
                    >
                      <img
                        src={img}
                        alt={pl.name}
                        className="w-16 h-16 rounded-xl object-cover flex-shrink-0 border border-[var(--yt-border)]"
                        onError={(e) => {
                          const target = e.target as HTMLImageElement;
                          if (!target.dataset.fallbackApplied) {
                            target.dataset.fallbackApplied = '1';
                            target.src = buildPlaceFallbackImage(pl.name, pl.city, pl.state, pl.category);
                          }
                        }}
                      />
                      <div className="min-w-0 flex-1">
                        <span className="text-[10px] font-bold text-[var(--yt-accent)] uppercase tracking-wider">
                          {pl.category}
                        </span>
                        <h4 className="text-xs font-extrabold text-[var(--yt-text-primary)] truncate group-hover:text-[var(--yt-accent)]">
                          {pl.name}
                        </h4>
                        <div className="flex items-center justify-between text-[11px] text-[var(--yt-text-secondary)] mt-1">
                          <span className="truncate">{pl.city}</span>
                          <span className="text-[var(--yt-gold)] font-bold flex items-center gap-0.5 flex-shrink-0">
                            <Star className="w-3 h-3 fill-current" /> {pl.rating}
                          </span>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
