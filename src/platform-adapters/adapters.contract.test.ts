import { describe, expect, it } from "vitest";
import { findRestaurant } from "../mock-data/restaurants";
import type { Cart, PlatformId } from "../types";
import { ALL_PLATFORMS } from "./brands";
import { createRegistry } from "./registry";

/**
 * Contract test: every PlatformAdapter must satisfy the same interface, so a real
 * adapter can replace a mock one with zero UI/engine changes. This suite runs
 * against the mock adapters today; point createRegistry at real adapters later and
 * it still applies.
 */
function freshRegistry() {
  const state: Record<PlatformId, boolean> = {
    doordash: false,
    ubereats: false,
    grubhub: false,
    postmates: false,
  };
  return createRegistry(
    (id) => state[id],
    (id, v) => {
      state[id] = v;
    },
  );
}

const restaurant = findRestaurant("char-and-co")!;
const cart: Cart = {
  restaurantId: restaurant.id,
  restaurantName: restaurant.name,
  lines: [{ item: restaurant.categories[0].items[0], qty: 2 }],
};
const ctx = { isPeak: false, tipCents: 300, distanceMiles: 2, minuteOfDay: 600 };

describe("PlatformAdapter contract", () => {
  for (const id of ALL_PLATFORMS) {
    describe(id, () => {
      it("exposes id + brand", () => {
        const a = freshRegistry()[id];
        expect(a.id).toBe(id);
        expect(a.brand.displayName.length).toBeGreaterThan(0);
        expect(a.brand.color).toMatch(/^#/);
      });

      it("connect() flips isConnected, disconnect() reverts", async () => {
        const a = freshRegistry()[id];
        expect(a.isConnected()).toBe(false);
        const res = await a.connect();
        expect(res.ok).toBe(true);
        expect(a.isConnected()).toBe(true);
        a.disconnect();
        expect(a.isConnected()).toBe(false);
      });

      it("buildHandoffDeepLink returns a url string", () => {
        const link = freshRegistry()[id].buildHandoffDeepLink(cart);
        expect(typeof link).toBe("string");
        expect(link).toMatch(/^https?:\/\//);
      });

      it("quoteCart returns a coherent, integer-cents quote", async () => {
        const q = await freshRegistry()[id].quoteCart(cart, ctx);
        if (!q.available) {
          // Allowed: temporarily unavailable or not on this platform.
          expect(typeof q.unavailableReason).toBe("string");
          return;
        }
        expect(Number.isInteger(q.grandTotal.cents)).toBe(true);
        expect(q.grandTotal.cents).toBeGreaterThan(0);
        const sum =
          q.itemSubtotal.cents +
          q.deliveryFee.cents +
          q.serviceFee.cents +
          q.smallOrderFee.cents +
          q.surgeAdjustment.cents -
          q.promoDiscount.cents +
          q.tax.cents +
          q.tip.cents;
        expect(q.grandTotal.cents).toBe(sum);
        expect(q.etaMinutes).toBeGreaterThan(0);
      });
    });
  }
});
