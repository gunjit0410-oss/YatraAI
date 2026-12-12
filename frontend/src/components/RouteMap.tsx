import React, { useEffect, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { AlertTriangle } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';

interface MapSpot {
  id: number;
  name: string;
  latitude: number;
  longitude: number;
  city: string;
}

interface StartingPoint {
  name: string;
  lat: number;
  lng: number;
}

interface RouteMapProps {
  spots: MapSpot[];
  startingPoint?: StartingPoint | null;
}

export const RouteMap: React.FC<RouteMapProps> = ({ spots, startingPoint }) => {
  const [tileWarning, setTileWarning] = useState(false);
  const { isLight } = useTheme();

  useEffect(() => {
    if (!spots || spots.length === 0) return;

    const firstLat = spots[0].latitude || 26.9124;
    const firstLng = spots[0].longitude || 75.7873;

    const container = L.DomUtil.get('leaflet-route-map-container');
    if (container != null) {
      (container as any)._leaflet_id = null;
    }

    const map = L.map('leaflet-route-map-container', {
      center: [firstLat, firstLng],
      zoom: 8,
      zoomControl: true,
    });

    const primaryOsm = L.tileLayer(
      'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}',
      {
        attribution: 'Tiles &copy; Esri &mdash; Source: Esri, HERE, Garmin, OpenStreetMap contributors',
        maxZoom: 18,
        minZoom: 3,
      }
    );

    let switched = false;
    let errs = 0;
    primaryOsm.on('tileerror', () => {
      errs += 1;
      if (!switched && errs >= 3) {
        switched = true;
        map.removeLayer(primaryOsm);
        const mirror = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
          attribution: '&copy; OpenStreetMap contributors',
          maxZoom: 19,
          minZoom: 3,
        });
        mirror.on('tileerror', () => setTileWarning(true));
        mirror.on('tileload', () => setTileWarning(false));
        mirror.addTo(map);
      }
    });
    primaryOsm.on('tileload', () => setTileWarning(false));
    primaryOsm.addTo(map);

    const accentColor = isLight ? '#F97316' : '#10B981';
    const startColor = isLight ? '#EA580C' : '#D4B779';
    const pinTextColor = isLight ? '#FFFFFF' : '#080B0A';
    const popupTitleColor = isLight ? '#F97316' : '#34D399';
    const popupSubColor = isLight ? '#6B7280' : '#A1A9A3';
    const popupMainColor = isLight ? '#1F2937' : '#F5F5F0';

    const points: L.LatLngExpression[] = [];

    if (startingPoint && startingPoint.lat && startingPoint.lng) {
      points.push([startingPoint.lat, startingPoint.lng]);
      const startIcon = L.divIcon({
        className: 'custom-start-pin',
        html: `<div style="background:${startColor}; color:${pinTextColor}; padding:4px 10px; border-radius:9999px; display:flex; align-items:center; justify-content:center; font-weight:900; font-size:11px; border:2px solid #FFFFFF; box-shadow:0 4px 14px rgba(0,0,0,0.3); white-space:nowrap;">START</div>`,
        iconSize: [56, 26],
        iconAnchor: [28, 13],
      });
      L.marker([startingPoint.lat, startingPoint.lng], { icon: startIcon })
        .addTo(map)
        .bindPopup(`
          <div style="font-family: sans-serif; padding: 4px;">
            <strong style="color: ${popupMainColor}; font-size: 13px;">Starting Point: ${startingPoint.name}</strong>
            <div style="color: ${popupSubColor}; font-size: 11px; font-weight: 600; margin-top: 2px;">Origin State / UT</div>
          </div>
        `);
    }

    spots.forEach((spot, idx) => {
      const lat = spot.latitude;
      const lng = spot.longitude;
      if (lat && lng) {
        points.push([lat, lng]);

        const customIcon = L.divIcon({
          className: 'custom-map-pin',
          html: `<div style="background:${accentColor}; color:${pinTextColor}; width:32px; height:32px; border-radius:50%; display:flex; align-items:center; justify-content:center; font-weight:900; font-size:13px; border:2px solid #FFFFFF; box-shadow:0 0 14px rgba(0,0,0,0.35);">${idx + 1}</div>`,
          iconSize: [32, 32],
          iconAnchor: [16, 16],
        });

        L.marker([lat, lng], { icon: customIcon })
          .addTo(map)
          .bindPopup(`
            <div style="font-family: sans-serif; padding: 4px;">
              <strong style="color: ${popupTitleColor}; font-size: 13px;">Stop ${idx + 1}: ${spot.name}</strong>
              <div style="color: ${popupSubColor}; font-size: 11px; font-weight: 600; margin-top: 2px;">${spot.city}</div>
            </div>
          `);
      }
    });

    if (points.length > 1) {
      const polyline = L.polyline(points, {
        color: accentColor,
        weight: 4,
        opacity: 0.9,
        dashArray: '8, 8',
        lineCap: 'round',
      }).addTo(map);

      map.fitBounds(polyline.getBounds(), { padding: [50, 50] });
    }

    setTimeout(() => {
      map.invalidateSize();
    }, 250);

    return () => {
      map.remove();
    };
  }, [spots, startingPoint, isLight]);

  return (
    <div className="w-full h-[420px] rounded-3xl overflow-hidden border border-[var(--yt-border)] shadow-xl relative z-0 bg-[var(--yt-bg-secondary)] obsidian-map">
      <div id="leaflet-route-map-container" className="w-full h-full" />
      {tileWarning && (
        <div className="absolute bottom-3 left-3 right-3 z-[400] bg-[var(--yt-bg-card)]/95 border border-[var(--yt-gold)]/40 text-[var(--yt-gold)] px-3 py-2 rounded-xl text-[11px] font-bold flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 flex-shrink-0" />
          <span>Map tiles offline — route polyline and stop coordinates remain interactive.</span>
        </div>
      )}
    </div>
  );
};
