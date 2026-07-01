import type { PlatformId } from "../types";

export type Promo =
  | { kind: "none" }
  | { kind: "fixed"; label: string; amountCents: number; minSubtotalCents: number }
  | { kind: "percent"; label: string; fraction: number; maxDiscountCents: number; minSubtotalCents: number }
  | { kind: "free_delivery"; label: string; minSubtotalCents: number };

export interface Membership {
  /** Program name, e.g. "DashPass", "Uber One". */
  name: string;
  /** Free delivery when item subtotal ≥ this. */
  freeDeliveryMinCents: number;
  /** Service fee is multiplied by this for members (e.g. 0.5 = half off). */
  serviceFeeMultiplier: number;
}

export interface FeeSchedule {
  /** Multiplier applied to each item's base price (platform markup). */
  itemMarkup: number;
  /** Delivery fee = base + perMile * distanceMiles. */
  deliveryBaseCents: number;
  deliveryPerMileCents: number;
  serviceFeeRate: number; // fraction of item subtotal
  smallOrderThresholdCents: number;
  smallOrderFeeCents: number;
  /** Peak intensity: surge can scale delivery+service up to this multiplier. */
  maxSurgeMultiplier: number;
  /** Rotating promos — one is active per (platform, day) bucket. */
  promos: Promo[];
  taxRate: number;
  basePrepMinutes: number;
  minutesPerMile: number;
  /** Optional paid membership (DashPass / Uber One / Grubhub+). */
  membership?: Membership;
}

/**
 * Each platform has a distinct, believable personality so the cheapest option
 * genuinely varies by cart, distance and time of day.
 */
export const FEE_SCHEDULES: Record<PlatformId, FeeSchedule> = {
  // Low item prices + cheap base delivery, but a heavier service fee and a
  // small-order penalty. Aggressive surge.
  doordash: {
    itemMarkup: 1.0,
    deliveryBaseCents: 99,
    deliveryPerMileCents: 65,
    serviceFeeRate: 0.15,
    smallOrderThresholdCents: 1200,
    smallOrderFeeCents: 200,
    maxSurgeMultiplier: 1.9,
    promos: [
      { kind: "none" },
      { kind: "fixed", label: "$3 off $15+", amountCents: 300, minSubtotalCents: 1500 },
      { kind: "free_delivery", label: "$0 delivery over $20", minSubtotalCents: 2000 },
    ],
    taxRate: 0.0863,
    basePrepMinutes: 16,
    minutesPerMile: 3.4,
    membership: { name: "DashPass", freeDeliveryMinCents: 1200, serviceFeeMultiplier: 0.5 },
  },
  // Slightly higher items + frequent, steep surge, but strong percentage promos.
  ubereats: {
    itemMarkup: 1.08,
    deliveryBaseCents: 49,
    deliveryPerMileCents: 80,
    serviceFeeRate: 0.1,
    smallOrderThresholdCents: 1000,
    smallOrderFeeCents: 150,
    maxSurgeMultiplier: 2.2,
    promos: [
      { kind: "percent", label: "20% off items", fraction: 0.2, maxDiscountCents: 800, minSubtotalCents: 0 },
      { kind: "percent", label: "15% off (max $6)", fraction: 0.15, maxDiscountCents: 600, minSubtotalCents: 0 },
      { kind: "none" },
    ],
    taxRate: 0.0863,
    basePrepMinutes: 14,
    minutesPerMile: 3.1,
    membership: { name: "Uber One", freeDeliveryMinCents: 1500, serviceFeeMultiplier: 0.6 },
  },
  // Mid item prices, low service fee, free delivery once you cross $25. Gentle surge.
  grubhub: {
    itemMarkup: 1.05,
    deliveryBaseCents: 199,
    deliveryPerMileCents: 70,
    serviceFeeRate: 0.08,
    smallOrderThresholdCents: 1500,
    smallOrderFeeCents: 250,
    maxSurgeMultiplier: 1.5,
    promos: [
      { kind: "free_delivery", label: "Free delivery over $25", minSubtotalCents: 2500 },
      { kind: "free_delivery", label: "Free delivery over $30", minSubtotalCents: 3000 },
      { kind: "fixed", label: "$5 off $35+", amountCents: 500, minSubtotalCents: 3500 },
    ],
    taxRate: 0.0863,
    basePrepMinutes: 19,
    minutesPerMile: 3.6,
    membership: { name: "Grubhub+", freeDeliveryMinCents: 1200, serviceFeeMultiplier: 0.85 },
  },
  // Higher base delivery fee, gentle surge, flat coupons.
  postmates: {
    itemMarkup: 1.04,
    deliveryBaseCents: 149,
    deliveryPerMileCents: 78,
    serviceFeeRate: 0.09,
    smallOrderThresholdCents: 1200,
    smallOrderFeeCents: 200,
    maxSurgeMultiplier: 1.7,
    promos: [
      { kind: "fixed", label: "$5 off $20+", amountCents: 500, minSubtotalCents: 2000 },
      { kind: "fixed", label: "$7 off $30+", amountCents: 700, minSubtotalCents: 3000 },
      { kind: "none" },
    ],
    taxRate: 0.0863,
    basePrepMinutes: 17,
    minutesPerMile: 3.3,
  },
};

/**
 * Time-of-day "busyness" in 0..1 with lunch (12–13) and dinner (18–20.5) peaks.
 * Pure function of minutes-since-midnight.
 */
export function busynessAt(minuteOfDay: number): number {
  const peak = (centerMin: number, widthMin: number, height: number) => {
    const d = (minuteOfDay - centerMin) / widthMin;
    return height * Math.exp(-(d * d));
  };
  const lunch = peak(12 * 60 + 30, 55, 0.7);
  const dinner = peak(19 * 60, 80, 1.0);
  const base = 0.12;
  return Math.max(0, Math.min(1, base + lunch + dinner));
}
