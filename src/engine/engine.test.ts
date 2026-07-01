import { describe, expect, it } from "vitest";
import { dollars, money } from "../lib/money";
import { FEE_SCHEDULES } from "../platform-adapters/feeSchedules";
import { findRestaurant } from "../mock-data/restaurants";
import type { Cart } from "../types";
import { buildComparison } from "./compare";
import { computePromo, quoteCart, unavailableQuote } from "./quote";

const restaurant = findRestaurant("char-and-co")!;
const classic = restaurant.categories[0].items[0]; // The Classic $11.50

function cartOf(qty: number): Cart {
  return {
    restaurantId: restaurant.id,
    restaurantName: restaurant.name,
    lines: [{ item: classic, qty }],
  };
}

describe("computePromo", () => {
  it("applies a fixed promo only above the minimum subtotal", () => {
    const promo = { kind: "fixed" as const, label: "$5 off $20+", amountCents: 500, minSubtotalCents: 2000 };
    expect(computePromo(promo, dollars(15), dollars(3)).discount.cents).toBe(0);
    expect(computePromo(promo, dollars(25), dollars(3)).discount.cents).toBe(500);
  });

  it("caps a percentage promo at its max discount", () => {
    const promo = { kind: "percent" as const, label: "20% off", fraction: 0.2, maxDiscountCents: 800, minSubtotalCents: 0 };
    expect(computePromo(promo, dollars(20), dollars(3)).discount.cents).toBe(400);
    expect(computePromo(promo, dollars(100), dollars(3)).discount.cents).toBe(800); // capped
  });

  it("free delivery promo discounts exactly the delivery fee", () => {
    const promo = { kind: "free_delivery" as const, label: "Free delivery over $25", minSubtotalCents: 2500 };
    expect(computePromo(promo, dollars(30), dollars(2.99)).discount.cents).toBe(299);
    expect(computePromo(promo, dollars(10), dollars(2.99)).discount.cents).toBe(0);
  });
});

const CTX = { isPeak: false, tipCents: 300, distanceMiles: 2, minuteOfDay: 180 };

describe("quoteCart", () => {
  it("produces an itemized total in integer cents that equals the sum of its parts", () => {
    const q = quoteCart("doordash", restaurant, cartOf(2), FEE_SCHEDULES.doordash, CTX);
    expect(q.available).toBe(true);
    expect(Number.isInteger(q.grandTotal.cents)).toBe(true);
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
  });

  it("charges more delivery for a farther address", () => {
    const near = quoteCart("doordash", restaurant, cartOf(1), FEE_SCHEDULES.doordash, { ...CTX, distanceMiles: 1 });
    const far = quoteCart("doordash", restaurant, cartOf(1), FEE_SCHEDULES.doordash, { ...CTX, distanceMiles: 6 });
    expect(far.deliveryFee.cents).toBeGreaterThan(near.deliveryFee.cents);
    expect(far.etaMinutes).toBeGreaterThan(near.etaMinutes);
  });

  it("the manual peak toggle increases surge and total", () => {
    const base = quoteCart("ubereats", restaurant, cartOf(1), FEE_SCHEDULES.ubereats, { ...CTX, isPeak: false });
    const peak = quoteCart("ubereats", restaurant, cartOf(1), FEE_SCHEDULES.ubereats, { ...CTX, isPeak: true });
    expect(peak.surgeAdjustment.cents).toBeGreaterThan(base.surgeAdjustment.cents);
    expect(peak.grandTotal.cents).toBeGreaterThan(base.grandTotal.cents);
  });

  it("membership lowers the total (free delivery + cheaper service) and is labeled", () => {
    // A cart above the free-delivery minimum so the benefit applies.
    const big = { restaurantId: restaurant.id, restaurantName: restaurant.name, lines: [{ item: classic, qty: 3 }] };
    const guest = quoteCart("doordash", restaurant, big, FEE_SCHEDULES.doordash, { ...CTX, memberOf: {} });
    const member = quoteCart("doordash", restaurant, big, FEE_SCHEDULES.doordash, { ...CTX, memberOf: { doordash: true } });
    expect(member.memberApplied).toBe("DashPass");
    expect(member.deliveryFee.cents).toBe(0);
    expect(member.serviceFee.cents).toBeLessThan(guest.serviceFee.cents);
    expect(member.grandTotal.cents).toBeLessThan(guest.grandTotal.cents);
    expect(guest.membershipAvailable).toBe("DashPass");
  });
});

describe("buildComparison", () => {
  it("ranks cheapest first and computes savings", () => {
    const quotes = [
      { ...quoteCart("doordash", restaurant, cartOf(1), FEE_SCHEDULES.doordash, CTX), grandTotal: money(3000) },
      { ...quoteCart("ubereats", restaurant, cartOf(1), FEE_SCHEDULES.ubereats, CTX), grandTotal: money(2500) },
      { ...quoteCart("grubhub", restaurant, cartOf(1), FEE_SCHEDULES.grubhub, CTX), grandTotal: money(2800) },
    ];
    const cmp = buildComparison(quotes);
    expect(cmp.winner?.grandTotal.cents).toBe(2500);
    expect(cmp.quotes[0].grandTotal.cents).toBe(2500);
    expect(cmp.savingsVsWorst.cents).toBe(500); // 3000 - 2500
  });

  it("keeps unavailable platforms at the end and never lets them win", () => {
    const quotes = [
      unavailableQuote("postmates", "Not available"),
      { ...quoteCart("doordash", restaurant, cartOf(1), FEE_SCHEDULES.doordash, CTX), grandTotal: money(2000) },
    ];
    const cmp = buildComparison(quotes);
    expect(cmp.winner?.platformId).toBe("doordash");
    expect(cmp.quotes[cmp.quotes.length - 1].available).toBe(false);
  });
});
