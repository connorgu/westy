import { AnimatePresence, motion } from "framer-motion";
import { Check, CreditCard, Lock, MapPin, PartyPopper, ScanFace, Sparkles } from "lucide-react";
import { useEffect, useState } from "react";
import { Logo, pressable } from "../components/ui";
import { buildComparison } from "../engine/compare";
import { quoteCart } from "../engine/quote";
import { minuteOfDayNow } from "../lib/geo";
import { format } from "../lib/money";
import { haptic } from "../lib/ui";
import { findRestaurant } from "../mock-data/restaurants";
import { ALL_PLATFORMS, brandOf } from "../platform-adapters/brands";
import { FEE_SCHEDULES } from "../platform-adapters/feeSchedules";
import { newOrderId, useStore } from "../store/store";
import type { PlatformId, PlatformQuote, QuoteContext } from "../types";

type Phase = "login" | "member" | "injecting" | "checkout" | "placing" | "done";

const DOMAIN: Record<PlatformId, string> = {
  doordash: "doordash.com",
  ubereats: "ubereats.com",
  grubhub: "grubhub.com",
  postmates: "postmates.com",
};

export function Checkout({ platformId }: { platformId: PlatformId }) {
  const cart = useStore((s) => s.cart);
  const resetTo = useStore((s) => s.resetTo);
  const tipCents = useStore((s) => s.tipCents);
  const isPeak = useStore((s) => s.isPeak);
  const distanceToMiles = useStore((s) => s.distanceToMiles);
  const activeAddress = useStore((s) => s.activeAddress());
  const memberships = useStore((s) => s.memberships);
  const browserLinked = useStore((s) => s.browserLinked);
  const setMembership = useStore((s) => s.setMembership);
  const setBrowserLinked = useStore((s) => s.setBrowserLinked);
  const recordOrder = useStore((s) => s.recordOrder);
  const clearCart = useStore((s) => s.clearCart);

  const brand = brandOf(platformId);
  const schedule = FEE_SCHEDULES[platformId];
  const hasMembership = !!schedule.membership;
  const needsLogin = !browserLinked[platformId];

  // Guest vs member quotes — computed ONCE at mount so they survive the cart
  // being cleared after the order is placed (engine is pure).
  const [{ guest, member, savedCents, restId, restName, lines }] = useState(() => {
    const restaurant = cart ? findRestaurant(cart.restaurantId) : undefined;
    if (!cart || !restaurant)
      return { guest: null as PlatformQuote | null, member: null as PlatformQuote | null, savedCents: 0, restId: "", restName: "", lines: cart?.lines ?? [] };
    const base = {
      isPeak,
      tipCents,
      distanceMiles: distanceToMiles(restaurant.location),
      minuteOfDay: minuteOfDayNow(),
    };
    const guestCtx: QuoteContext = { ...base, memberOf: {} };
    const memberCtx: QuoteContext = { ...base, memberOf: { [platformId]: hasMembership } };
    const guestQ = quoteCart(platformId, restaurant, cart, schedule, guestCtx);
    const memberQ = quoteCart(platformId, restaurant, cart, schedule, memberCtx);
    const all = ALL_PLATFORMS.filter((id) => restaurant.platforms.includes(id)).map((id) =>
      quoteCart(id, restaurant, cart, FEE_SCHEDULES[id], { ...base, memberOf: { ...memberships, [platformId]: hasMembership } }),
    );
    const cmp = buildComparison(all);
    return {
      guest: guestQ as PlatformQuote | null,
      member: memberQ as PlatformQuote | null,
      savedCents: Math.max(0, cmp.savingsVsWorst.cents),
      restId: cart.restaurantId,
      restName: cart.restaurantName,
      lines: cart.lines,
    };
  });

  const [phase, setPhase] = useState<Phase>(needsLogin ? "login" : "injecting");
  const [injected, setInjected] = useState(0);
  const [memberActive, setMemberActive] = useState(!needsLogin && hasMembership);

  // Drive the phase machine with timers.
  useEffect(() => {
    if (phase === "done") return;
    let t: ReturnType<typeof setTimeout>;
    if (phase === "login") {
      t = setTimeout(() => {
        setBrowserLinked(platformId, true);
        if (hasMembership) setMembership(platformId, true);
        haptic([8, 30, 8]);
        setPhase(hasMembership ? "member" : "injecting");
      }, 1700);
    } else if (phase === "member") {
      setMemberActive(true);
      haptic(20);
      t = setTimeout(() => setPhase("injecting"), 1500);
    } else if (phase === "injecting") {
      setMemberActive(hasMembership && (memberships[platformId] || true));
      t = setTimeout(() => setPhase("checkout"), 1900);
    } else if (phase === "placing") {
      t = setTimeout(() => {
        const finalQ = (memberActive ? member : guest) ?? member ?? guest;
        if (finalQ) {
          recordOrder({
            id: newOrderId(),
            restaurantId: restId,
            restaurantName: restName,
            platformId,
            totalCents: finalQ.grandTotal.cents,
            savedCents,
            placedAt: Date.now(),
            itemCount: lines.reduce((n, l) => n + l.qty, 0),
            lines,
          });
        }
        clearCart();
        haptic([10, 50, 10, 50, 20]);
        setPhase("done");
      }, 1500);
    }
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  // Animate item injection ticks.
  useEffect(() => {
    if (phase !== "injecting") return;
    setInjected(0);
    const total = lines.length;
    const id = setInterval(() => setInjected((n) => (n >= total ? n : n + 1)), 1900 / (total + 1));
    return () => clearInterval(id);
  }, [phase, lines.length]);

  const shown = (memberActive ? member : guest) ?? member ?? guest;

  if (phase === "done" && shown)
    return <Success brand={brand} restaurantName={restName} chosen={shown} savedCents={savedCents} onView={() => resetTo("orders")} onHome={() => resetTo("home")} />;

  if (!guest || !member || !shown) {
    return (
      <div className="screen" style={{ alignItems: "center", justifyContent: "center" }}>
        <div className="dim">Nothing to check out.</div>
      </div>
    );
  }

  return (
    <div className="screen" style={{ background: "var(--surface-2)" }}>
      {/* Faux in-app browser chrome */}
      <div style={{ background: brand.color, padding: "10px 14px 12px", color: "#fff", flex: "0 0 auto" }}>
        <div className="row between" style={{ marginBottom: 8 }}>
          <button className="label" style={{ color: "#fff", opacity: 0.9 }} onClick={() => resetTo("home")}>✕ Cancel</button>
          <span className="caption" style={{ color: "rgba(255,255,255,0.85)" }}>In-app · secure</span>
        </div>
        <div className="row gap2" style={{ background: "rgba(255,255,255,0.18)", borderRadius: 10, padding: "8px 12px", alignItems: "center" }}>
          <Lock size={13} />
          <span className="label" style={{ color: "#fff" }}>{DOMAIN[platformId]}</span>
        </div>
      </div>

      <div className="screen-pad" style={{ flex: 1, display: "flex", flexDirection: "column", paddingTop: 16 }}>
        <AnimatePresence mode="wait">
          {phase === "login" && (
            <Centered key="login">
              <Logo brand={brand} size={72} />
              <div className="h2" style={{ marginTop: 16 }}>Sign in to {brand.displayName}</div>
              <div className="body dim" style={{ textAlign: "center", maxWidth: 280 }}>
                You log in directly with {brand.displayName} — Westy never sees your password.
              </div>
              <motion.div className="row gap2 badge badge-success" style={{ marginTop: 18, height: 36 }} animate={{ scale: [1, 1.05, 1] }} transition={{ repeat: Infinity, duration: 1.2 }}>
                <ScanFace size={16} /> Authenticating with Face ID…
              </motion.div>
            </Centered>
          )}

          {phase === "member" && (
            <Centered key="member">
              <motion.div initial={{ scale: 0.7 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 260, damping: 16 }}>
                <Sparkles size={56} color="var(--primary)" />
              </motion.div>
              <div className="h2" style={{ marginTop: 12 }}>{member.memberApplied ?? "Membership"} detected</div>
              <div className="body dim" style={{ textAlign: "center" }}>Applying your member pricing…</div>
              <div className="row gap3" style={{ marginTop: 20, alignItems: "center" }}>
                <span className="h2 dim" style={{ textDecoration: "line-through" }}>{format(guest.grandTotal)}</span>
                <motion.span className="display" style={{ color: "var(--success)", fontSize: 30 }} initial={{ scale: 1.3, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}>
                  {format(member.grandTotal)}
                </motion.span>
              </div>
            </Centered>
          )}

          {phase === "injecting" && (
            <Centered key="injecting">
              <motion.div animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 1, ease: "linear" }}>
                <Sparkles size={40} color="var(--primary)" />
              </motion.div>
              <div className="h2" style={{ marginTop: 14 }}>Optimizing your cart…</div>
              <div className="col gap2" style={{ marginTop: 16, width: "100%", maxWidth: 300 }}>
                {lines.map((l, i) => (
                  <motion.div key={l.item.id} className="row gap2 card" style={{ padding: "10px 14px", alignItems: "center", opacity: i < injected ? 1 : 0.4 }} animate={{ opacity: i < injected ? 1 : 0.4 }}>
                    <span style={{ fontSize: 20 }}>{l.item.emoji}</span>
                    <span className="label grow">{l.qty}× {l.item.name}</span>
                    {i < injected && <Check size={18} color="var(--success)" />}
                  </motion.div>
                ))}
              </div>
            </Centered>
          )}

          {(phase === "checkout" || phase === "placing") && (
            <motion.div key="checkout" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="col grow">
              <div className="h1">Review &amp; pay</div>
              <div className="caption" style={{ marginBottom: 14 }}>{restName} · via {brand.displayName}</div>

              <div className="card col" style={{ padding: 14, marginBottom: 12 }}>
                {lines.map((l) => (
                  <div key={l.item.id} className="row between" style={{ padding: "4px 0" }}>
                    <span className="label">{l.qty}× {l.item.name}</span>
                    <span className="dim">{format({ cents: l.item.basePriceCents * l.qty, currency: "USD" })}</span>
                  </div>
                ))}
              </div>

              {memberActive && member.memberApplied && member.memberSavings && member.memberSavings.cents > 0 && (
                <div className="badge badge-success" style={{ alignSelf: "flex-start", height: 30, marginBottom: 12 }}>
                  ✓ {member.memberApplied} · saving {format(member.memberSavings)}
                </div>
              )}

              <div className="card col" style={{ padding: 14, marginBottom: 12 }}>
                {shown.lines.map((line, i) => (
                  <div key={i} className="row between" style={{ padding: "4px 0", fontSize: 14 }}>
                    <span className={line.kind === "total" ? "strong" : "dim"}>{line.label}{line.note ? ` · ${line.note}` : ""}</span>
                    <span style={{ color: line.kind === "discount" ? "var(--success)" : "var(--text)", fontWeight: line.kind === "total" ? 700 : 500 }}>
                      {line.kind === "discount" ? "−" : ""}{format(line.amount)}
                    </span>
                  </div>
                ))}
              </div>

              <div className="card col gap3" style={{ padding: 14, marginBottom: 16 }}>
                <div className="row gap2"><CreditCard size={16} color="var(--text-dim)" /><span className="label">Visa •••• 4242</span><span className="caption" style={{ marginLeft: "auto" }}>saved</span></div>
                <div className="divider" />
                <div className="row gap2"><MapPin size={16} color="var(--text-dim)" /><span className="label">{activeAddress.line1}</span></div>
              </div>

              <div className="grow" />
              <motion.button
                {...pressable}
                className="btn btn-block"
                style={{ background: brand.color, color: "#fff", height: 56 }}
                disabled={phase === "placing"}
                onClick={() => { haptic(); setPhase("placing"); }}
              >
                {phase === "placing" ? "Placing your order…" : `Place order · ${format(shown.grandTotal)}`}
              </motion.button>
              <div className="caption" style={{ textAlign: "center", marginTop: 10 }}>
                Demo · simulated {brand.displayName} checkout. Estimated total; you confirm the real order.
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

function Centered({ children }: { children: React.ReactNode }) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="col grow"
      style={{ alignItems: "center", justifyContent: "center", gap: 6, textAlign: "center" }}
    >
      {children}
    </motion.div>
  );
}

function Success({
  brand,
  restaurantName,
  chosen,
  savedCents,
  onView,
  onHome,
}: {
  brand: ReturnType<typeof brandOf>;
  restaurantName: string;
  chosen: PlatformQuote;
  savedCents: number;
  onView: () => void;
  onHome: () => void;
}) {
  return (
    <div className="screen" style={{ position: "relative", overflow: "hidden" }}>
      <div className="col screen-pad" style={{ flex: 1, justifyContent: "center", alignItems: "center", gap: 16, textAlign: "center" }}>
        <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 260, damping: 16 }} style={{ width: 96, height: 96, borderRadius: 99, background: "var(--success-tint)", display: "grid", placeItems: "center" }}>
          <Check size={48} color="var(--success)" />
        </motion.div>
        <div className="display">Order placed!</div>
        <div className="body dim">Your order from <span className="strong" style={{ color: "var(--text)" }}>{restaurantName}</span> is on its way via {brand.displayName}.</div>
        {savedCents > 0 && (
          <div className="card row gap2" style={{ padding: "14px 18px", alignItems: "center", borderColor: "var(--success)" }}>
            <PartyPopper size={22} color="var(--success)" />
            <span className="h2" style={{ color: "var(--success)" }}>You saved {format({ cents: savedCents, currency: "USD" })}</span>
          </div>
        )}
        <div className="caption">Total charged: {format(chosen.grandTotal)} · ETA {chosen.etaMinutes} min</div>
      </div>
      <div className="screen-pad col gap2">
        <motion.button {...pressable} className="btn btn-primary btn-block" onClick={onView}>View order</motion.button>
        <button className="btn btn-ghost btn-block dim" onClick={onHome}>Back to search</button>
      </div>
    </div>
  );
}
