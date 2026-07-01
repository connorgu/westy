import type { Money } from "./lib/money";

export type PlatformId = "doordash" | "ubereats" | "grubhub" | "postmates";

export interface PlatformBrand {
  id: PlatformId;
  displayName: string;
  color: string;
  short: string; // monogram for the logo chip
}

export interface MenuItem {
  id: string;
  name: string;
  description: string;
  emoji: string;
  /** Base price in cents (platform adapters apply their own markup). */
  basePriceCents: number;
  tags: string[]; // e.g. "vegetarian", "spicy", "popular"
}

export interface MenuCategory {
  id: string;
  name: string;
  items: MenuItem[];
}

export interface LatLng {
  lat: number;
  lng: number;
}

export interface Restaurant {
  id: string;
  name: string;
  cuisine: string;
  emoji: string;
  rating: number;
  reviews: number;
  /** Neighborhood label, e.g. "Mission". */
  area: string;
  /** Geo location, used for real distance-based fees & ETAs. */
  location: LatLng;
  priceTier: 1 | 2 | 3; // $, $$, $$$
  /** Real photo URL (from a licensed places API); falls back to gradient+emoji. */
  photoUrl?: string;
  /** Platforms this restaurant is listed on. */
  platforms: PlatformId[];
  categories: MenuCategory[];
}

export interface CartLine {
  item: MenuItem;
  qty: number;
}

export interface Cart {
  restaurantId: string;
  restaurantName: string;
  lines: CartLine[];
}

export interface QuoteContext {
  /** Manual "busy now" override that forces surge on. */
  isPeak: boolean;
  tipCents: number;
  /** Delivery distance in miles (restaurant → delivery address). */
  distanceMiles: number;
  /** Minutes since local midnight — drives time-of-day surge + rotating promos. */
  minuteOfDay: number;
  /** Which platforms the user holds a paid membership on (DashPass / Uber One …). */
  memberOf?: Partial<Record<PlatformId, boolean>>;
}

export interface QuoteLine {
  label: string;
  amount: Money;
  kind: "charge" | "discount" | "subtotal" | "total";
  note?: string;
}

export interface PlatformQuote {
  platformId: PlatformId;
  available: boolean;
  unavailableReason?: string;
  itemSubtotal: Money;
  deliveryFee: Money;
  serviceFee: Money;
  smallOrderFee: Money;
  surgeAdjustment: Money;
  promoDiscount: Money;
  promoLabel?: string;
  tax: Money;
  tip: Money;
  grandTotal: Money;
  etaMinutes: number;
  rating: number;
  /** Set when member pricing was applied (e.g. "Uber One"). */
  memberApplied?: string;
  /** Amount saved by membership vs the non-member total. */
  memberSavings?: Money;
  /** Membership program available but the user isn't a member yet. */
  membershipAvailable?: string;
  lines: QuoteLine[];
}

export interface Comparison {
  quotes: PlatformQuote[]; // ranked, cheapest first; unavailable at the end
  winner?: PlatformQuote;
  savingsVsWorst: Money;
  savingsVsAverage: Money;
}

export interface ConnectedAccount {
  platformId: PlatformId;
  connected: boolean;
}

export interface OrderRecord {
  id: string;
  restaurantId: string;
  restaurantName: string;
  platformId: PlatformId;
  totalCents: number;
  savedCents: number;
  placedAt: number;
  itemCount: number;
  /** Cart snapshot so the order can be rebuilt with one tap (reorder). */
  lines: CartLine[];
}

export interface Address {
  id: string;
  label: string; // "Home", "Work"
  line1: string;
  location: LatLng;
  isDefault: boolean;
}

export interface PriceAlert {
  id: string;
  restaurantId: string;
  restaurantName: string;
  emoji: string;
  /** Snapshot of the cart at alert-creation. */
  lines: CartLine[];
  targetCents: number;
  /** Best total at creation, for reference. */
  baselineCents: number;
  createdAt: number;
  triggered?: { platformId: PlatformId; totalCents: number; at: number };
}
