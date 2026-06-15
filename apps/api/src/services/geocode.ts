// Simple Nominatim geocoder (OpenStreetMap, free, no API key).
// Results are cached in-process for the life of the server to avoid
// hammering the API (Nominatim ToS: max 1 req/sec, no bulk).

const _cache = new Map<string, { lat: number; lng: number } | null>();

export async function geocodeLocation(location: string): Promise<{ lat: number; lng: number } | null> {
  const key = location.toLowerCase().trim();
  if (_cache.has(key)) return _cache.get(key)!;

  try {
    const url =
      `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(location)}&countrycodes=in&format=json&limit=1`;
    const res = await fetch(url, {
      headers: { "User-Agent": "WorkistoIndia/1.0 (contact@workistoindia.com)" },
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) { _cache.set(key, null); return null; }
    const data = await res.json();
    if (data?.[0]?.lat && data?.[0]?.lon) {
      const result = { lat: parseFloat(data[0].lat), lng: parseFloat(data[0].lon) };
      _cache.set(key, result);
      return result;
    }
    _cache.set(key, null);
    return null;
  } catch {
    return null;
  }
}

export function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}
