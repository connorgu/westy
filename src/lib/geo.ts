import type { LatLng } from "../types";

const R_MILES = 3958.8;
const toRad = (d: number) => (d * Math.PI) / 180;

/** Great-circle distance in miles between two points. */
export function distanceMiles(a: LatLng, b: LatLng): number {
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * R_MILES * Math.asin(Math.min(1, Math.sqrt(h)));
}

export const formatDistance = (mi: number): string =>
  mi < 0.1 ? "nearby" : `${mi.toFixed(1)} mi`;

/** Minutes since local midnight. */
export const minuteOfDayNow = (): number => {
  const d = new Date();
  return d.getHours() * 60 + d.getMinutes();
};

/** Stable string hash → uint32 (no Math.random; keeps quotes deterministic). */
export function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Deterministic 0..1 from a seed string. */
export const rand01 = (s: string): number => hash(s) / 0xffffffff;
