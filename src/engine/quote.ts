import { rand01 } from "../lib/geo";
import {
  add,
  clampDiscount,
  money,
  mul,
  pct,
  type Money,
} from "../lib/money";
import { busynessAt, type FeeSchedule, type Promo } from "../platform-adapters/feeSchedules";
import type {
  Cart,
  PlatformId,
  PlatformQuote,
  QuoteContext,
  QuoteLine,
  Restaurant,
} from "../types";

const ZERO = money(0);

export function computePromo(promo: Promo, subtotal: Money, deliveryFee: Money): {
  discount: Money;
  label?: string;
} {
  switch (promo.kind) {
    case "none":
      return { discount: ZERO };
    case "fixed":
      if (subtotal.cents < promo.minSubtotalCents) return { discount: ZERO };
      return { discount: clampDiscount(money(promo.amountCents), subtotal), label: promo.label };
    case "percent": {
      if (subtotal.cents < promo.minSubtotalCents) return { discount: ZERO };
      const raw = pct(subtotal, promo.fraction);
      const capped = money(Math.min(raw.cents, promo.maxDiscountCents));
      return { discount: capped, label: promo.label };
    }
    case "free_delivery":
      if (subtotal.cents < promo.minSubtotalCents) return { discount: ZERO };
      return { discount: deliveryFee, label: promo.label };
  }
}

/** Which rotating promo is active for this platform/restaurant right now. */
export function activePromo(
  platformId: PlatformId,
  restaurantId: string,
  schedule: FeeSchedule,
  minuteOfDay: number,
): Promo {
  const bucket = Math.floor(minuteOfDay / 180); // rotates every 3h
  const idx = Math.floor(rand01(`${platformId}:${restaurantId}:promo:${bucket}`) * schedule.promos.length);
  return schedule.promos[Math.min(idx, schedule.promos.length - 1)];
}

/**
 * Pure, deterministic. Produces a fully itemized, distance- and time-aware quote
 * for one platform.
 */
export function quoteCart(
  platformId: PlatformId,
  restaurant: Restaurant,
  cart: Cart,
  schedule: FeeSchedule,
  ctx: QuoteContext,
): PlatformQuote {
  const dist = Math.max(0.3, ctx.distanceMiles);

  // Item subtotal with the platform's markup applied per line.
  const itemSubtotal = cart.lines.reduce(
    (acc, line) => add(acc, mul(money(line.item.basePriceCents * schedule.itemMarkup), line.qty)),
    ZERO,
  );

  // Distance-based delivery fee.
  const fullDelivery = money(schedule.deliveryBaseCents + schedule.deliveryPerMileCents * dist);
  const fullService = pct(itemSubtotal, schedule.serviceFeeRate);

  // Membership (DashPass / Uber One / Grubhub+): free delivery over a min + cheaper service.
  const isMember = !!(ctx.memberOf && ctx.memberOf[platformId]);
  const membership = schedule.membership;
  let deliveryFee = fullDelivery;
  let serviceFee = fullService;
  if (isMember && membership) {
    if (itemSubtotal.cents >= membership.freeDeliveryMinCents) deliveryFee = ZERO;
    serviceFee = money(fullService.cents * membership.serviceFeeMultiplier);
  }
  const memberSavings = money(
    fullDelivery.cents - deliveryFee.cents + (fullService.cents - serviceFee.cents),
  );

  const smallOrderFee =
    itemSubtotal.cents < schedule.smallOrderThresholdCents
      ? money(schedule.smallOrderFeeCents)
      : ZERO;

  // Surge from time-of-day busyness; the manual peak toggle forces it high.
  const busyness = ctx.isPeak
    ? Math.max(busynessAt(ctx.minuteOfDay), 0.85)
    : busynessAt(ctx.minuteOfDay);
  const surgeMult = 1 + (schedule.maxSurgeMultiplier - 1) * busyness;
  const surgeable = add(deliveryFee, serviceFee);
  const surgeAdjustment = money(surgeable.cents * (surgeMult - 1));

  const promo = activePromo(platformId, restaurant.id, schedule, ctx.minuteOfDay);
  const { discount: promoDiscount, label: promoLabel } = computePromo(
    promo,
    itemSubtotal,
    deliveryFee,
  );

  // Taxable base = items only (typical).
  const tax = pct(itemSubtotal, schedule.taxRate);
  const tip = money(ctx.tipCents);

  const grandTotal = money(
    itemSubtotal.cents +
      deliveryFee.cents +
      serviceFee.cents +
      smallOrderFee.cents +
      surgeAdjustment.cents -
      promoDiscount.cents +
      tax.cents +
      tip.cents,
  );

  // Distance + busyness drive ETA, with a small deterministic jitter.
  const jitter = Math.floor(rand01(`${platformId}:${restaurant.id}:eta`) * 7);
  const etaMinutes = Math.round(
    schedule.basePrepMinutes + dist * schedule.minutesPerMile + busyness * 12 + jitter,
  );
  const ratingSeed = rand01(`${platformId}:${restaurant.id}:rate`);
  const rating = clampRating(restaurant.rating + (ratingSeed - 0.5) * 0.4);

  const lines: QuoteLine[] = [
    { label: "Items", amount: itemSubtotal, kind: "subtotal" },
    {
      label: "Delivery fee",
      amount: deliveryFee,
      kind: "charge",
      note: isMember && membership && deliveryFee.cents === 0 ? `free · ${membership.name}` : `${dist.toFixed(1)} mi`,
    },
    {
      label: "Service fee",
      amount: serviceFee,
      kind: "charge",
      note: isMember && membership ? membership.name : undefined,
    },
  ];
  if (smallOrderFee.cents > 0)
    lines.push({ label: "Small order fee", amount: smallOrderFee, kind: "charge" });
  if (surgeAdjustment.cents > 0)
    lines.push({
      label: "Busy-area surge",
      amount: surgeAdjustment,
      kind: "charge",
      note: `${surgeMult.toFixed(2)}× busy`,
    });
  if (promoDiscount.cents > 0)
    lines.push({ label: promoLabel ?? "Promo", amount: promoDiscount, kind: "discount" });
  lines.push({ label: "Estimated tax", amount: tax, kind: "charge" });
  if (tip.cents > 0) lines.push({ label: "Tip", amount: tip, kind: "charge" });
  lines.push({ label: "Total", amount: grandTotal, kind: "total" });

  return {
    platformId,
    available: true,
    itemSubtotal,
    deliveryFee,
    serviceFee,
    smallOrderFee,
    surgeAdjustment,
    promoDiscount,
    promoLabel,
    tax,
    tip,
    grandTotal,
    etaMinutes,
    rating,
    memberApplied: isMember && membership ? membership.name : undefined,
    memberSavings: isMember && membership ? memberSavings : undefined,
    membershipAvailable: !isMember && membership ? membership.name : undefined,
    lines,
  };
}

export function unavailableQuote(platformId: PlatformId, reason: string): PlatformQuote {
  return {
    platformId,
    available: false,
    unavailableReason: reason,
    itemSubtotal: ZERO,
    deliveryFee: ZERO,
    serviceFee: ZERO,
    smallOrderFee: ZERO,
    surgeAdjustment: ZERO,
    promoDiscount: ZERO,
    tax: ZERO,
    tip: ZERO,
    grandTotal: ZERO,
    etaMinutes: 0,
    rating: 0,
    lines: [],
  };
}

/** Deterministic "temporarily unavailable" flip so the unavailable path is real. */
export function isTemporarilyUnavailable(
  platformId: PlatformId,
  restaurantId: string,
  minuteOfDay: number,
): boolean {
  const bucket = Math.floor(minuteOfDay / 30);
  return rand01(`${platformId}:${restaurantId}:avail:${bucket}`) < 0.08;
}

const clampRating = (r: number) => Math.max(3.6, Math.min(5, Math.round(r * 10) / 10));
