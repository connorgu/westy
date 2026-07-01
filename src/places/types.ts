import type { LatLng, Restaurant } from "../types";

export interface DiscoveryOpts {
  query?: string;
  limit?: number;
}

/**
 * Restaurant discovery source. SeededProvider serves the synthetic catalog
 * offline; GoogleProvider serves REAL nearby restaurants at request time when a
 * licensed API key is present. Swapping one for the other requires no UI change.
 */
export interface PlacesProvider {
  readonly id: string;
  readonly label: string;
  readonly isLive: boolean;
  nearby(loc: LatLng, opts?: DiscoveryOpts): Promise<Restaurant[]>;
}
