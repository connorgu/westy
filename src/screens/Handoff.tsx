import { motion } from "framer-motion";
import { Bell, Check, CreditCard, ExternalLink, Lock, MapPin, PartyPopper } from "lucide-react";
import { useState } from "react";
import { Logo, pressable } from "../components/ui";
import { buildComparison } from "../engine/compare";
import { quoteCart } from "../engine/quote";
import { minuteOfDayNow } from "../lib/geo";
import { format } from "../lib/money";
import { haptic } from "../lib/ui";
import { findRestaurant } from "../mock-data/restaurants";
import { ALL_PLATFORMS, brandOf } from "../platform-adapters/brands";
import { FEE_SCHEDULES } from "../platform-adapters/feeSchedules";
import { partnerCheckoutLink } from "../platform-adapters/partner";
import { newOrderId, useStore } from "../store/store";
import type { CartLine, PlatformId, PlatformQuote, QuoteContext } from "../types";

const DOMAIN: Record<PlatformId, string> = {
  doordash: "doordash.com",
  ubereats: "ubereats.com",
  grubhub: "grubhub.com",
  postmates: "postmates.com",
};

/**
 * COMPLIANT default checkout: a deep-link / universal-link hand-off. We open the
 * chosen platform's OWN cart/checkout — the user logs in and pays THERE. Westy
 * never automates clicks or places the order. This is the only path that yields
 * the platform's real tracking notification (Step 7).
 */
export function Handoff({ platformId }: { platformId: PlatformId }) {
  const cart = useStore((s) => s.cart);
  const resetTo = useStore((s) => s.resetTo);
  const back = useStore((s) => s.back);
  const tipCents = useStore((s) => s.tipCents);
  const isPeak = useStore((s) => s.isPeak);
  const distanceToMiles = useStore((s) => s.distanceToMiles);
  const memberships = useStore((s) => s.memberships);
  const activeAddress = useStore((s) => s.activeAddress());
  const recordOrder = useStore((s) => s.recordOrder);
  const clearCart = useStore((s) => s.clearCart);
  const registry = useStore((s) => s.registry);

  const brand = brandOf(platformId);
  const [handed, setHanded] = useState(false);

  // Compute ONCE at mount so it survives the cart being cleared on hand-off.
  const [{ chosen, savedCents, restId, restName, lines, itemCount, deepLink, prefilled }] = useState(() => {
    const restaurant = cart ? findRestaurant(cart.restaurantId) : undefined;
    if (!cart || !restaurant)
      return { chosen: null as PlatformQuote | null, savedCents: 0, restId: "", restName: "", lines: [] as CartLine[], itemCount: 0, deepLink: "https://westy.app", prefilled: false };
    const base: QuoteContext = {
      isPeak,
      tipCents,
      distanceMiles: distanceToMiles(restaurant.location),
      minuteOfDay: minuteOfDayNow(),
      memberOf: memberships,
    };
    const all = ALL_PLATFORMS.filter((id) => restaurant.platforms.includes(id)).map((id) =>
      quoteCart(id, restaurant, cart, FEE_SCHEDULES[id], base),
    );
    const cmp = buildComparison(all);
    const mine = all.find((q) => q.platformId === platformId) ?? cmp.winner ?? null;
    const partnerLink = partnerCheckoutLink(cart, platformId);
    return {
      chosen: mine,
      savedCents: Math.max(0, cmp.savingsVsWorst.cents),
      restId: cart.restaurantId,
      restName: cart.restaurantName,
      lines: cart.lines,
      itemCount: cart.lines.reduce((n, l) => n + l.qty, 0),
      // Partner integration → cart-bearing link (items pre-filled). Else compliant deep-link.
      deepLink: partnerLink ?? registry[platformId].buildHandoffDeepLink(cart),
      prefilled: partnerLink !== null,
    };
  });

  if (!chosen) {
    return (
      <div className="screen" style={{ alignItems: "center", justifyContent: "center" }}>
        <div className="dim">Nothing to check out.</div>
      </div>
    );
  }

  const finish = () => {
    haptic([8, 30, 8]);
    // Open the platform's own checkout in a new tab. Only for REAL universal links
    // (a live adapter); the mock adapter returns a placeholder, so we skip opening
    // it in the demo to avoid navigating away — the hand-off success still shows.
    const isRealLink = !deepLink.includes("westy.app");
    if (isRealLink) {
      try { window.open(deepLink, "_blank", "noopener"); } catch { /* popup blocked — link still shown */ }
    }
    recordOrder({
      id: newOrderId(),
      restaurantId: restId,
      restaurantName: restName,
      platformId,
      totalCents: chosen.grandTotal.cents,
      savedCents,
      placedAt: Date.now(),
      itemCount,
      lines,
    });
    clearCart();
    setHanded(true);
  };

  if (handed) {
    return (
      <div className="screen" style={{ position: "relative", overflow: "hidden" }}>
        <div className="col screen-pad" style={{ flex: 1, justifyContent: "center", alignItems: "center", gap: 16, textAlign: "center" }}>
          <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 260, damping: 16 }} style={{ width: 92, height: 92, borderRadius: 99, background: "var(--success-tint)", display: "grid", placeItems: "center" }}>
            <Check size={46} color="var(--success)" />
          </motion.div>
          <div className="display">Opening {brand.displayName}</div>
          <div className="body dim">
            We sent you to <span className="strong" style={{ color: "var(--text)" }}>{restName}</span> on {brand.displayName}. Add your items there and check out with your saved payment &amp; membership.
          </div>
          {savedCents > 0 && (
            <div className="card row gap2" style={{ padding: "12px 16px", alignItems: "center", borderColor: "var(--success)" }}>
              <PartyPopper size={20} color="var(--success)" />
              <span className="h2" style={{ color: "var(--success)" }}>You’re saving {format({ cents: savedCents, currency: "USD" })}</span>
            </div>
          )}
          <div className="row gap2 caption" style={{ alignItems: "center", maxWidth: 300 }}>
            <Bell size={14} style={{ flexShrink: 0 }} />
            <span>{brand.displayName} will send your confirmation &amp; live driver tracking in their own app — exactly like normal.</span>
          </div>
        </div>
        <div className="screen-pad col gap2">
          <motion.button {...pressable} className="btn btn-primary btn-block" onClick={() => resetTo("orders")}>View order</motion.button>
          <button className="btn btn-ghost btn-block dim" onClick={() => resetTo("home")}>Back to search</button>
        </div>
      </div>
    );
  }

  return (
    <div className="screen">
      <div className="appbar">
        <button className="iconbtn" onClick={back} aria-label="Back">←</button>
        <div className="h2 grow">Checkout</div>
      </div>
      <div className="screen-pad col" style={{ flex: 1, paddingTop: 8 }}>
        <div className="card col gap3" style={{ padding: 16 }}>
          <div className="row gap3" style={{ alignItems: "center" }}>
            <Logo brand={brand} size={48} />
            <div className="col grow">
              <div className="h2">Continue on {brand.displayName}</div>
              <div className="caption">{restName} · {itemCount} item{itemCount > 1 ? "s" : ""}</div>
            </div>
            <div className="col" style={{ alignItems: "flex-end" }}>
              <div className="display" style={{ fontSize: 26 }}>{format(chosen.grandTotal)}</div>
              <div className="caption">est. total</div>
            </div>
          </div>
          {prefilled && (
            <div className="badge badge-success" style={{ alignSelf: "flex-start", height: 30 }}>
              🛒 Cart pre-filled — just confirm on {brand.displayName}
            </div>
          )}
          {chosen.memberApplied && chosen.memberSavings && chosen.memberSavings.cents > 0 && (
            <div className="badge badge-success" style={{ alignSelf: "flex-start", height: 30 }}>
              ✓ {chosen.memberApplied} member pricing applies on {brand.displayName}
            </div>
          )}
        </div>

        <div className="card col gap3" style={{ padding: 14, marginTop: 12 }}>
          <div className="row gap2"><Lock size={15} color="var(--success)" /><span className="label">You sign in &amp; pay on {brand.displayName} — Westy never sees your password or card.</span></div>
          <div className="divider" />
          <div className="row gap2"><CreditCard size={15} color="var(--text-dim)" /><span className="label dim">Your saved payment loads on {brand.displayName}</span></div>
          <div className="row gap2"><MapPin size={15} color="var(--text-dim)" /><span className="label dim">{activeAddress.line1}</span></div>
        </div>

        <div className="grow" />
        <motion.button {...pressable} className="btn btn-primary btn-block" style={{ height: 56 }} onClick={finish}>
          <ExternalLink size={18} /> Continue to {brand.displayName} · {format(chosen.grandTotal)}
        </motion.button>
        <div className="caption" style={{ textAlign: "center", marginTop: 10, lineHeight: 1.4 }}>
          Opens {DOMAIN[platformId]} to finish. Estimated total — final price shown at {brand.displayName} checkout. Westy is not affiliated with these apps.
        </div>
      </div>
    </div>
  );
}
