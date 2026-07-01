import type { Restaurant } from "../types";

/**
 * Live providers (Overpass/Google) return restaurants that aren't in the static
 * catalog. Remember them by id so findRestaurant() can resolve them later for the
 * cart / comparison / checkout screens.
 */
const cache = new Map<string, Restaurant>();

export function rememberRestaurants(list: Restaurant[]): void {
  for (const r of list) cache.set(r.id, r);
}

export const cachedRestaurant = (id: string): Restaurant | undefined => cache.get(id);
