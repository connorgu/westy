import {
  isTemporarilyUnavailable,
  quoteCart as enginePriceQuote,
  unavailableQuote,
} from "../engine/quote";
import { CURATED, curatedMenuItems, findRestaurant } from "../mock-data/restaurants";
import type {
  Cart,
  PlatformId,
  PlatformQuote,
  QuoteContext,
} from "../types";
import { brandOf } from "./brands";
import { FEE_SCHEDULES } from "./feeSchedules";
import type {
  ConnectResult,
  DishResult,
  PlatformAdapter,
  RestaurantResult,
  SearchQuery,
} from "./types";

const delay = (ms: number) => new Promise((res) => setTimeout(res, ms));

/** Deterministic pseudo-latency so loading states are visible but stable. */
function latencyFor(platformId: PlatformId): number {
  const base: Record<PlatformId, number> = {
    doordash: 480,
    ubereats: 620,
    grubhub: 540,
    postmates: 700,
  };
  return base[platformId];
}

/**
 * A single generic mock adapter, configured per platform. Connection state is
 * injected so the registry/store owns the source of truth.
 */
export class MockAdapter implements PlatformAdapter {
  readonly id: PlatformId;
  readonly brand;

  constructor(
    id: PlatformId,
    private readonly getConnected: () => boolean,
    private readonly setConnected: (v: boolean) => void,
  ) {
    this.id = id;
    this.brand = brandOf(id);
  }

  isConnected(): boolean {
    return this.getConnected();
  }

  async connect(): Promise<ConnectResult> {
    await delay(900); // simulated OAuth round-trip
    this.setConnected(true);
    return { ok: true };
  }

  disconnect(): void {
    this.setConnected(false);
  }

  async searchRestaurants(q: SearchQuery): Promise<RestaurantResult[]> {
    await delay(latencyFor(this.id) * 0.6);
    const text = q.text.trim().toLowerCase();
    return CURATED.filter((r) => r.platforms.includes(this.id))
      .filter(
        (r) =>
          !text ||
          r.name.toLowerCase().includes(text) ||
          r.cuisine.toLowerCase().includes(text) ||
          r.categories.some((c) =>
            c.items.some((i) => i.name.toLowerCase().includes(text)),
          ),
      )
      .map((restaurant) => ({ restaurant }));
  }

  async searchDishes(q: SearchQuery): Promise<DishResult[]> {
    await delay(latencyFor(this.id) * 0.6);
    const text = q.text.trim().toLowerCase();
    return curatedMenuItems()
      .filter(({ restaurant }) => restaurant.platforms.includes(this.id))
      .filter(({ item }) => !text || item.name.toLowerCase().includes(text))
      .map(({ item, restaurant }) => ({
        restaurantId: restaurant.id,
        restaurantName: restaurant.name,
        itemId: item.id,
        name: item.name,
        emoji: item.emoji,
        basePriceCents: item.basePriceCents,
      }));
  }

  async getMenu(restaurantId: string) {
    await delay(latencyFor(this.id) * 0.5);
    return findRestaurant(restaurantId);
  }

  async quoteCart(cart: Cart, ctx: QuoteContext): Promise<PlatformQuote> {
    await delay(latencyFor(this.id));
    const restaurant = findRestaurant(cart.restaurantId);
    if (!restaurant || !restaurant.platforms.includes(this.id)) {
      return unavailableQuote(this.id, `Not on ${this.brand.displayName} here`);
    }
    if (isTemporarilyUnavailable(this.id, restaurant.id, ctx.minuteOfDay)) {
      return unavailableQuote(this.id, "Temporarily unavailable");
    }
    return enginePriceQuote(
      this.id,
      restaurant,
      cart,
      FEE_SCHEDULES[this.id],
      ctx,
    );
  }

  /**
   * Real universal link to the chosen platform, opening the app/site to this
   * restaurant (search-by-name — the compliant, generic deep link any third party
   * can use). True item-level cart pre-fill requires an official partner/ordering
   * API; a partner adapter would override this with a store-specific deep link.
   */
  buildHandoffDeepLink(cart: Cart): string {
    const r = findRestaurant(cart.restaurantId);
    const q = encodeURIComponent([r?.name, r?.area].filter(Boolean).join(" "));
    switch (this.id) {
      case "doordash":
        return `https://www.doordash.com/search/store/${q}/`;
      case "ubereats":
      case "postmates": // Postmates orders now run on Uber Eats
        return `https://www.ubereats.com/search?q=${q}`;
      case "grubhub":
        return `https://www.grubhub.com/search?queryText=${q}`;
      default:
        return `https://www.google.com/search?q=${q}`;
    }
  }
}
