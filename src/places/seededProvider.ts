import { distanceMiles } from "../lib/geo";
import { localRestaurants } from "../mock-data/restaurants";
import type { DiscoveryOpts, PlacesProvider } from "./types";

/** Offline / demo source: the curated SF set + ~3,000 synthetic restaurants. */
export const seededProvider: PlacesProvider = {
  id: "seeded",
  label: "Demo (synthetic)",
  isLive: false,
  async nearby(loc, opts: DiscoveryOpts = {}) {
    const q = opts.query?.trim().toLowerCase();
    const limit = opts.limit ?? 60;
    return localRestaurants(loc)
      .map((r) => ({ r, d: distanceMiles(loc, r.location) }))
      .filter((x) => x.d < 40)
      .filter(
        (x) =>
          !q ||
          x.r.name.toLowerCase().includes(q) ||
          x.r.cuisine.toLowerCase().includes(q) ||
          x.r.categories.some((c) => c.items.some((i) => i.name.toLowerCase().includes(q))),
      )
      .sort((a, b) => a.d - b.d)
      .slice(0, limit)
      .map((x) => x.r);
  },
};
