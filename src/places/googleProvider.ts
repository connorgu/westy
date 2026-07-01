import { hash, rand01 } from "../lib/geo";
import { buildMenuFor, cuisineDefFromHint } from "../mock-data/catalog";
import type { PlatformId, Restaurant } from "../types";
import { rememberRestaurants } from "./liveCache";
import type { DiscoveryOpts, PlacesProvider } from "./types";

/**
 * REAL restaurant discovery via Google Places API (New). Returns live nearby
 * restaurants (name, geo, rating, price tier, cuisine) mapped into our Restaurant
 * type. Menus/prices are NOT available from places APIs, so a synthetic menu is
 * attached per cuisine (clearly labeled "estimated" in the UI).
 *
 * SECURITY: in production, do NOT ship the key in the client bundle — proxy this
 * request through a tiny serverless function and read the key server-side. The
 * VITE_PLACES_KEY path here is for local/dev only.
 *
 * Yelp Fusion / Foursquare are drop-in alternatives (same mapping shape).
 */
const KEY = import.meta.env.VITE_PLACES_KEY as string | undefined;
const ALL_PLATFORMS: PlatformId[] = ["doordash", "ubereats", "grubhub", "postmates"];

const cache = new Map<string, { at: number; data: Restaurant[] }>();
const CACHE_MS = 60_000; // brief, per-session only — never bulk-stored

function priceTierFromLevel(level?: string): 1 | 2 | 3 {
  switch (level) {
    case "PRICE_LEVEL_INEXPENSIVE":
      return 1;
    case "PRICE_LEVEL_EXPENSIVE":
    case "PRICE_LEVEL_VERY_EXPENSIVE":
      return 3;
    default:
      return 2;
  }
}

function platformsFor(id: string): PlatformId[] {
  const out = ALL_PLATFORMS.filter((p) => rand01(`${id}:plat:${p}`) > 0.4);
  return out.length ? out : [ALL_PLATFORMS[hash(id) % 4]];
}

export const googleProvider: PlacesProvider = {
  id: "google",
  label: "Live (Google Places)",
  isLive: true,
  async nearby(loc, opts: DiscoveryOpts = {}) {
    if (!KEY) throw new Error("No VITE_PLACES_KEY configured");
    const key = `${loc.lat.toFixed(3)},${loc.lng.toFixed(3)}:${opts.query ?? ""}`;
    const hit = cache.get(key);
    if (hit && Date.now() - hit.at < CACHE_MS) return hit.data;

    const res = await fetch("https://places.googleapis.com/v1/places:searchNearby", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Goog-Api-Key": KEY,
        "X-Goog-FieldMask":
          "places.id,places.displayName,places.location,places.rating,places.userRatingCount,places.priceLevel,places.primaryTypeDisplayName,places.types,places.formattedAddress",
      },
      body: JSON.stringify({
        includedTypes: ["restaurant"],
        maxResultCount: opts.limit ?? 20,
        locationRestriction: {
          circle: { center: { latitude: loc.lat, longitude: loc.lng }, radius: 8000 },
        },
      }),
    });
    if (!res.ok) throw new Error(`Places API ${res.status}`);
    const json = (await res.json()) as { places?: GooglePlace[] };

    const out: Restaurant[] = (json.places ?? []).map((p) => {
      const id = `gp_${p.id}`;
      const hint = p.primaryTypeDisplayName?.text || (p.types ?? []).join(" ") || p.displayName.text;
      const def = cuisineDefFromHint(hint);
      const priceTier = priceTierFromLevel(p.priceLevel);
      return {
        id,
        name: p.displayName.text,
        cuisine: def.cuisine,
        emoji: def.emoji,
        rating: p.rating ?? 4.4,
        reviews: p.userRatingCount ?? 0,
        area: p.formattedAddress?.split(",").slice(1, 3).join(",").trim() || "Nearby",
        location: { lat: p.location.latitude, lng: p.location.longitude },
        priceTier,
        platforms: platformsFor(id),
        categories: buildMenuFor(def, priceTier, 1.05, id),
      };
    });

    cache.set(key, { at: Date.now(), data: out });
    rememberRestaurants(out);
    return out;
  },
};

interface GooglePlace {
  id: string;
  displayName: { text: string };
  location: { latitude: number; longitude: number };
  rating?: number;
  userRatingCount?: number;
  priceLevel?: string;
  primaryTypeDisplayName?: { text: string };
  types?: string[];
  formattedAddress?: string;
}
