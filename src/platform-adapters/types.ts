import type {
  Cart,
  PlatformBrand,
  PlatformId,
  PlatformQuote,
  QuoteContext,
  Restaurant,
} from "../types";

export interface SearchQuery {
  text: string;
}

export interface RestaurantResult {
  restaurant: Restaurant;
}

export interface DishResult {
  restaurantId: string;
  restaurantName: string;
  itemId: string;
  name: string;
  emoji: string;
  basePriceCents: number;
}

export interface ConnectResult {
  ok: boolean;
}

/**
 * Every delivery platform implements this. Swapping a mock adapter for a real
 * one (official API or deep-link handoff) requires ZERO UI/engine changes.
 */
export interface PlatformAdapter {
  readonly id: PlatformId;
  readonly brand: PlatformBrand;

  isConnected(): boolean;
  connect(): Promise<ConnectResult>;
  disconnect(): void;

  searchRestaurants(q: SearchQuery): Promise<RestaurantResult[]>;
  searchDishes(q: SearchQuery): Promise<DishResult[]>;
  getMenu(restaurantId: string): Promise<Restaurant | undefined>;
  quoteCart(cart: Cart, ctx: QuoteContext): Promise<PlatformQuote>;
  buildHandoffDeepLink(cart: Cart): string;
}
