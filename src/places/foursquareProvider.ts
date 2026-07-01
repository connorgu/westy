import { hash, rand01 } from "../lib/geo";
import { buildMenuFor, cuisineDefFromHint } from "../mock-data/catalog";
import type { PlatformId, Restaurant } from "../types";
import { rememberRestaurants } from "./liveCache";
import { overpassProvider } from "./overpassProvider";
import type { DiscoveryOpts, PlacesProvider } from "./types";

/**
 * REAL restaurant data + photos via Foursquare Places. Tries the current API
 * (places-api.foursquare.com, Bearer auth) first, falls back to the v3 API
 * (api.foursquare.com/v3, raw Authorization) for legacy keys. Menus/prices are
 * still synthetic estimates (no one licenses delivery menu prices).
 *
 * NOTE: Foursquare may not send CORS headers for browser calls — if so, this will
 * fail in-browser and must be proxied server-side. We surface that as an error.
 */
const KEY = import.meta.env.VITE_PLACES_KEY as string | undefined;
const ALL_PLATFORMS: PlatformId[] = ["doordash", "ubereats", "grubhub", "postmates"];
const FIELDS = "fsq_place_id,name,latitude,longitude,location,categories,rating,price,photos";
const cache = new Map<string, { at: number; data: Restaurant[] }>();
const CACHE_MS = 120_000;

interface FsqPhoto { prefix?: string; suffix?: string }
interface FsqPlace {
  fsq_id?: string;
  fsq_place_id?: string;
  name?: string;
  latitude?: number;
  longitude?: number;
  geocodes?: { main?: { latitude?: number; longitude?: number } };
  location?: { locality?: string; region?: string; formatted_address?: string };
  categories?: { name?: string }[];
  rating?: number; // 0–10
  price?: number; // 1–4
  photos?: FsqPhoto[];
}

function platformsFor(id: string): PlatformId[] {
  const out = ALL_PLATFORMS.filter((p) => rand01(`${id}:plat:${p}`) > 0.4);
  return out.length ? out : [ALL_PLATFORMS[hash(id) % 4]];
}

function mapPlace(p: FsqPlace): Restaurant | null {
  const lat = p.latitude ?? p.geocodes?.main?.latitude;
  const lng = p.longitude ?? p.geocodes?.main?.longitude;
  if (lat == null || lng == null || !p.name) return null;
  const id = `fsq_${p.fsq_id ?? p.fsq_place_id}`;
  const catName = p.categories?.[0]?.name ?? "";
  const def = cuisineDefFromHint(catName || p.name);
  const priceTier = (p.price ? Math.min(3, Math.max(1, p.price)) : Math.floor(rand01(`${id}:tier`) * 3) + 1) as 1 | 2 | 3;
  const rating = p.rating ? Math.round((p.rating / 2) * 10) / 10 : Math.round((3.9 + rand01(`${id}:r`) * 1) * 10) / 10;
  const photo = p.photos?.[0];
  const photoUrl = photo?.prefix && photo?.suffix ? `${photo.prefix}400x300${photo.suffix}` : undefined;
  return {
    id,
    name: p.name,
    cuisine: def.cuisine,
    emoji: def.emoji,
    rating,
    reviews: 50 + Math.floor(rand01(`${id}:rev`) * 1500),
    area: p.location?.locality || p.location?.region || "Nearby",
    location: { lat, lng },
    priceTier,
    photoUrl,
    platforms: platformsFor(id),
    categories: buildMenuFor(def, priceTier, 1.05, id),
  };
}

// Calls the dev-server proxy (/fsq → places-api.foursquare.com) so there's no
// browser CORS and the key stays server-side.
async function search(lat: number, lng: number): Promise<FsqPlace[]> {
  const url = `/fsq/places/search?ll=${lat},${lng}&radius=5000&limit=50&fields=${FIELDS}`;
  const res = await fetch(url, { headers: { Accept: "application/json" } });
  if (!res.ok) throw new Error(`fsq ${res.status}`);
  return ((await res.json()) as { results?: FsqPlace[] }).results ?? [];
}

export const foursquareProvider: PlacesProvider = {
  id: "foursquare",
  label: "Live · Foursquare",
  isLive: true,
  async nearby(loc, opts: DiscoveryOpts = {}) {
    if (!KEY) return overpassProvider.nearby(loc, opts);
    const key = `${loc.lat.toFixed(3)},${loc.lng.toFixed(3)}`;
    const hit = cache.get(key);
    let data = hit && Date.now() - hit.at < CACHE_MS ? hit.data : null;

    if (!data) {
      try {
        const raw = await search(loc.lat, loc.lng);
        data = raw.map(mapPlace).filter((r): r is Restaurant => r !== null);
      } catch (e) {
        // Foursquare unavailable (e.g. no credits / 429) → still show real
        // restaurants via free OpenStreetMap. Auto-upgrades to FSQ photos once
        // billing is enabled.
        console.warn("[westy] Foursquare unavailable, falling back to OpenStreetMap:", e);
        return overpassProvider.nearby(loc, opts);
      }
      cache.set(key, { at: Date.now(), data });
    }

    rememberRestaurants(data);
    const q = opts.query?.trim().toLowerCase();
    const limit = opts.limit ?? 60;
    return data
      .filter(
        (r) =>
          !q ||
          r.name.toLowerCase().includes(q) ||
          r.cuisine.toLowerCase().includes(q) ||
          r.categories.some((c) => c.items.some((i) => i.name.toLowerCase().includes(q))),
      )
      .slice(0, limit);
  },
};
