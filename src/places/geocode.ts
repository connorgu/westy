import type { LatLng } from "../types";

export interface GeoResult {
  label: string; // full display name
  short: string; // first 2 components
  location: LatLng;
}

/**
 * FREE address autocomplete / geocoding via OpenStreetMap Nominatim (no key).
 * Note: Nominatim's usage policy limits heavy use (≈1 req/sec) — fine for a demo;
 * for production, swap to Google/Mapbox Geocoding behind a server proxy. The
 * GeoResult shape is provider-agnostic so that swap needs no UI changes.
 */
export async function searchAddress(query: string, signal?: AbortSignal): Promise<GeoResult[]> {
  const q = query.trim();
  if (q.length < 3) return [];
  const url =
    "https://nominatim.openstreetmap.org/search?format=json&limit=5&addressdetails=0&q=" +
    encodeURIComponent(q);
  const res = await fetch(url, { headers: { Accept: "application/json" }, signal });
  if (!res.ok) throw new Error(`geocode ${res.status}`);
  const json = (await res.json()) as { display_name: string; lat: string; lon: string }[];
  return json.map((r) => ({
    label: r.display_name,
    short: r.display_name.split(",").slice(0, 2).join(",").trim(),
    location: { lat: parseFloat(r.lat), lng: parseFloat(r.lon) },
  }));
}
