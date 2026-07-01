import { hash, rand01 } from "../lib/geo";
import { buildMenuFor, cuisineDefFromHint } from "../mock-data/catalog";
import type { PlatformId, Restaurant } from "../types";
import { rememberRestaurants } from "./liveCache";
import type { DiscoveryOpts, PlacesProvider } from "./types";

/**
 * FREE, no-key live restaurant data from OpenStreetMap via the Overpass API.
 * Returns REAL nearby restaurants (name, geo, cuisine). OSM has no menus/prices/
 * ratings, so we attach a synthetic menu per cuisine and synthesize a rating —
 * clearly "estimated" in the UI. Westy never scrapes delivery platforms.
 */
const ENDPOINT = "https://overpass-api.de/api/interpreter";
const ALL_PLATFORMS: PlatformId[] = ["doordash", "ubereats", "grubhub", "postmates"];
const cache = new Map<string, { at: number; data: Restaurant[] }>();
const CACHE_MS = 120_000;

interface OverpassEl {
  type: string;
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
}

function platformsFor(id: string): PlatformId[] {
  const out = ALL_PLATFORMS.filter((p) => rand01(`${id}:plat:${p}`) > 0.4);
  return out.length ? out : [ALL_PLATFORMS[hash(id) % 4]];
}

export const overpassProvider: PlacesProvider = {
  id: "overpass",
  label: "Live · OpenStreetMap (free)",
  isLive: true,
  async nearby(loc, opts: DiscoveryOpts = {}) {
    const key = `${loc.lat.toFixed(3)},${loc.lng.toFixed(3)}`;
    const hit = cache.get(key);
    let data = hit && Date.now() - hit.at < CACHE_MS ? hit.data : null;

    if (!data) {
      const radius = 5000; // meters (~3 mi)
      const query = `[out:json][timeout:25];(node["amenity"~"restaurant|fast_food|cafe"](around:${radius},${loc.lat},${loc.lng});way["amenity"~"restaurant|fast_food|cafe"](around:${radius},${loc.lat},${loc.lng}););out center 400;`;
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 18000);
      try {
        const res = await fetch(ENDPOINT, {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: "data=" + encodeURIComponent(query),
          signal: ctrl.signal,
        });
        if (!res.ok) throw new Error(`Overpass ${res.status}`);
        const json = (await res.json()) as { elements?: OverpassEl[] };
        data = (json.elements ?? [])
          .filter((el) => el.tags?.name)
          .map((el) => mapElement(el))
          .filter((r): r is Restaurant => r !== null);
        cache.set(key, { at: Date.now(), data });
      } finally {
        clearTimeout(timer);
      }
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

function mapElement(el: OverpassEl): Restaurant | null {
  const lat = el.lat ?? el.center?.lat;
  const lng = el.lon ?? el.center?.lon;
  if (lat == null || lng == null) return null;
  const tags = el.tags ?? {};
  const id = `osm_${el.type}_${el.id}`;
  const hint = (tags.cuisine || tags.amenity || tags.name || "").replace(/_/g, " ");
  const def = cuisineDefFromHint(hint);
  const priceTier = (Math.floor(rand01(`${id}:tier`) * 3) + 1) as 1 | 2 | 3;
  const rating = Math.round((3.9 + rand01(`${id}:rate`) * 1.0) * 10) / 10;
  const reviews = 60 + Math.floor(rand01(`${id}:rev`) * 1500);
  const area = tags["addr:suburb"] || tags["addr:city"] || tags["addr:neighbourhood"] || "Nearby";
  return {
    id,
    name: tags.name!,
    cuisine: def.cuisine,
    emoji: def.emoji,
    rating,
    reviews,
    area,
    location: { lat, lng },
    priceTier,
    platforms: platformsFor(id),
    categories: buildMenuFor(def, priceTier, 1.05, id),
  };
}
