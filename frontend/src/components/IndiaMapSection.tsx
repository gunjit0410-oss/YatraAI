import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import axios from 'axios';
import { Compass, MapPin, Star, ArrowRight, Sparkles, AlertTriangle } from 'lucide-react';
import { INDIAN_STATES_AND_UTS } from '../utils/statesData';
import type { Place } from './PlaceCard';
import { buildPlaceFallbackImage, getPlaceImage } from '../utils/imageMapper';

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

    // Primary keyless ArcGIS/Esri World Street Map tiles (no Referer blocking, full India zoom 0-18)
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

    INDIAN_STATES_AND_UTS.forEach((st) => {
      const isSelected = st.name === selectedState;
      const icon = L.divIcon({
        className: 'india-state-pin',
        html: `<div style="
          width:${isSelected ? 18 : 11}px;
          height:${isSelected ? 18 : 11}px;
          border-radius:9999px;
          background:${isSelected ? '#10B981' : '#D4B779'};
          border:2px solid #080B0A;
          box-shadow:0 0 ${isSelected ? '16px rgba(16,185,129,0.95)' : '6px rgba(212,183,121,0.5)'};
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
  }, [selectedState]);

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
            <div className="inline-flex items-center gap-1.5 bg-[#202D26] text-[#D4B779] text-xs font-extrabold px-3 py-1 rounded-full border border-[#D4B779]/30 mb-2">
              <Compass className="w-3.5 h-3.5" /> Interactive India Atlas
            </div>
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#F5F5F0]">
              Explore India State by State
            </h2>
            <p className="text-xs text-[#A1A9A3] font-medium mt-1">
              Click any State or Union Territory pin to highlight the region and inspect verified local attractions.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <select
              value={selectedState}
              onChange={(e) => setSelectedState(e.target.value)}
              aria-label="Select State on Interactive India Map"
              className="bg-[#202D26] border border-[#26362E] focus:border-[#10B981] text-[#F5F5F0] text-xs font-bold px-4 py-2.5 rounded-xl focus:outline-none cursor-pointer"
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
                className="flex items-center gap-1.5 bg-[#10B981] hover:bg-[#34D399] text-[#080B0A] font-black text-xs px-4 py-2.5 rounded-xl transition-all cursor-pointer"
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
                    ? 'bg-[#10B981] text-[#080B0A] border-[#10B981]'
                    : 'bg-[#202D26] text-[#A1A9A3] border-[#26362E] hover:text-[#F5F5F0] hover:border-[#10B981]/50'
                }`}
              >
                {st}
              </button>
            );
          })}
        </div>

        {/* Map + State Highlights Split */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <div className="lg:col-span-6 rounded-2xl overflow-hidden border border-[#26362E] bg-[#080B0A] min-h-[360px] relative obsidian-map">
            <div id="india-explorer-map" className="w-full h-full min-h-[360px]" />
            {tileWarning && (
              <div className="absolute bottom-3 left-3 right-3 z-[400] bg-[#19251F]/95 border border-[#D4B779]/40 text-[#D4B779] px-3 py-2 rounded-xl text-[11px] font-bold flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 flex-shrink-0" />
                <span>Map base tiles are temporarily unavailable offline — interactive state markers remain active.</span>
              </div>
            )}
          </div>

          <div className="lg:col-span-6 flex flex-col gap-3">
            <div className="flex items-center justify-between pb-2 border-b border-[#26362E]">
              <h3 className="text-sm font-extrabold text-[#F5F5F0] flex items-center gap-2">
                <MapPin className="w-4 h-4 text-[#10B981]" />
                Verified Attractions in <span className="text-[#34D399]">{selectedState}</span>
              </h3>
              <span className="text-[11px] font-bold text-[#D4B779]">
                {loading ? 'Discovering...' : `${statePlaces.length} spots loaded`}
              </span>
            </div>

            {loading ? (
              <div className="flex-grow flex items-center justify-center py-12 text-xs font-bold text-[#A1A9A3] gap-2">
                <Sparkles className="w-4 h-4 text-[#10B981] animate-spin" />
                Discovering verified {selectedState} destinations...
              </div>
            ) : statePlaces.length === 0 ? (
              <div className="flex-grow flex items-center justify-center py-12 text-xs font-semibold text-[#A1A9A3]">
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
                      className="text-left bg-[#202D26]/70 hover:bg-[#202D26] border border-[#26362E] hover:border-[#10B981] rounded-2xl p-3 flex gap-3 items-center transition-all group cursor-pointer"
                    >
                      <img
                        src={img}
                        alt={pl.name}
                        className="w-16 h-16 rounded-xl object-cover flex-shrink-0 border border-[#26362E]"
                        onError={(e) => {
                          const target = e.target as HTMLImageElement;
                          if (!target.dataset.fallbackApplied) {
                            target.dataset.fallbackApplied = '1';
                            target.src = buildPlaceFallbackImage(pl.name, pl.city, pl.state, pl.category);
                          }
                        }}
                      />
                      <div className="min-w-0 flex-1">
                        <span className="text-[10px] font-bold text-[#10B981] uppercase tracking-wider">
                          {pl.category}
                        </span>
                        <h4 className="text-xs font-extrabold text-[#F5F5F0] truncate group-hover:text-[#34D399]">
                          {pl.name}
                        </h4>
                        <div className="flex items-center justify-between text-[11px] text-[#A1A9A3] mt-1">
                          <span className="truncate">{pl.city}</span>
                          <span className="text-[#D4B779] font-bold flex items-center gap-0.5 flex-shrink-0">
                            <Star className="w-3 h-3 fill-[#D4B779]" /> {pl.rating}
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
