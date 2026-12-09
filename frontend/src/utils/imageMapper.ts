// Verified local landmark photographs stored directly in /static/images/places/
export const LOCAL_LANDMARK_IMAGE_MAP: Record<string, string> = {
  'kanha': '/static/images/places/kanha.jpg',
  'mehrangarh': '/static/images/places/mehrangarh.jpg',
  'kashi': '/static/images/places/kashi.jpg',
  'ajanta': '/static/images/places/ajanta.jpg',
  'kedarnath': '/static/images/places/kedarnath.jpg',
  'dal lake': '/static/images/places/dallake.jpg',
  'cherrapunji': '/static/images/places/cherrapunji.jpg',
  'gandikota': '/static/images/places/gandikota.jpg',
  'dhanushkodi': '/static/images/places/dhanushkodi.jpg',
  'kumbhalgarh': '/static/images/places/kumbhalgarh.jpg',
};

function escapeXml(str: string): string {
  return (str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/**
 * Generates a clean SVG fallback image displaying the exact place name and location
 * instead of ever displaying an unrelated monument's photograph.
 */
export function buildPlaceFallbackImage(
  name: string,
  city?: string,
  state?: string,
  category?: string
): string {
  const safeName = escapeXml((name || 'Tourist Destination').slice(0, 46));
  const locText = [city, state].filter(Boolean).join(', ');
  const safeLoc = escapeXml((locText || 'Incredible India').slice(0, 48));
  const safeCat = escapeXml((category || 'Destination').toUpperCase());

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="500" viewBox="0 0 800 500">
    <defs>
      <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#0f172a"/>
        <stop offset="60%" stop-color="#1e293b"/>
        <stop offset="100%" stop-color="#78350f"/>
      </linearGradient>
    </defs>
    <rect width="800" height="500" fill="url(#bg)"/>
    <circle cx="680" cy="110" r="140" fill="#f59e0b" fill-opacity="0.12"/>
    <circle cx="120" cy="410" r="120" fill="#ea580c" fill-opacity="0.10"/>
    <rect x="60" y="155" width="160" height="28" rx="14" fill="#f59e0b" fill-opacity="0.2" stroke="#f59e0b" stroke-opacity="0.5"/>
    <text x="140" y="174" text-anchor="middle" font-family="Plus Jakarta Sans, Arial, sans-serif" font-size="13" font-weight="700" fill="#fcd34d">${safeCat}</text>
    <text x="60" y="245" font-family="Plus Jakarta Sans, Arial, sans-serif" font-size="34" font-weight="800" fill="#ffffff">${safeName}</text>
    <text x="60" y="290" font-family="Plus Jakarta Sans, Arial, sans-serif" font-size="19" font-weight="600" fill="#cbd5e1">${safeLoc}</text>
    <text x="60" y="445" font-family="Plus Jakarta Sans, Arial, sans-serif" font-size="13" font-weight="600" fill="#94a3b8">YatraAI • Verified Destination Card</text>
  </svg>`;

  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}

export function getPlaceImage(
  name: string,
  rawUrl?: string | null,
  city?: string,
  state?: string,
  category?: string
): string {
  const lower = (name || '').toLowerCase();
  for (const [key, val] of Object.entries(LOCAL_LANDMARK_IMAGE_MAP)) {
    if (lower.includes(key)) {
      return val;
    }
  }

  if (
    rawUrl &&
    (rawUrl.startsWith('/static/') ||
      rawUrl.startsWith('/api/place-photo/') ||
      rawUrl.startsWith('https://upload.wikimedia.org') ||
      rawUrl.startsWith('https://thumb.wikimedia.org') ||
      (rawUrl.startsWith('http') && !rawUrl.includes('unsplash.com')))
  ) {
    return rawUrl;
  }

  return buildPlaceFallbackImage(name, city, state, category);
}
