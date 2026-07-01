import { foursquareProvider } from "./foursquareProvider";
import { overpassProvider } from "./overpassProvider";
import { seededProvider } from "./seededProvider";
import type { PlacesProvider } from "./types";

export type DataMode = "demo" | "live";

/** True when a places API key (Foursquare/Google) is configured. */
export const hasPlacesKey = !!import.meta.env.VITE_PLACES_KEY;

/** Live data is ALWAYS available — Overpass (OpenStreetMap) needs no key. */
export const liveAvailable = true;

/** Human label for the active live source. */
export const liveLabel = hasPlacesKey ? "Live · Foursquare (real photos)" : "Live · OpenStreetMap (free)";

/** Live uses Foursquare (real photos + ratings) when a key exists, else free Overpass. */
export function getProvider(mode: DataMode): PlacesProvider {
  if (mode !== "live") return seededProvider;
  return hasPlacesKey ? foursquareProvider : overpassProvider;
}

export { seededProvider, overpassProvider, foursquareProvider };
export type { PlacesProvider };
