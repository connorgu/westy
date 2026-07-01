import { AnimatePresence, motion } from "framer-motion";
import { Bell, ChevronDown, Clock, MapPin, RefreshCw, Sparkles, Star, Zap } from "lucide-react";
import { Fragment, useEffect, useMemo, useState } from "react";
import { EmptyState, Logo, pressable } from "../components/ui";
import { buildComparison } from "../engine/compare";
import { unavailableQuote } from "../engine/quote";
import { minuteOfDayNow } from "../lib/geo";
import { format } from "../lib/money";
import { haptic, useToast } from "../lib/ui";
import { findRestaurant } from "../mock-data/restaurants";
import { brandOf } from "../platform-adapters/brands";
import { connectedAdapters } from "../platform-adapters/registry";
import { newId, useStore } from "../store/store";
import type { Comparison, PlatformQuote, QuoteContext } from "../types";

const TIPS = [0, 200, 300, 500];

export function Compare() {
  const back = useStore((s) => s.back);
  const navigate = useStore((s) => s.navigate);
  const cart = useStore((s) => s.cart);
  const registry = useStore((s) => s.registry);
  const tipCents = useStore((s) => s.tipCents);
  const isPeak = useStore((s) => s.isPeak);
  const setTip = useStore((s) => s.setTip);
  const setPeak = useStore((s) => s.setPeak);
  const distanceToMiles = useStore((s) => s.distanceToMiles);
  const activeAddress = useStore((s) => s.activeAddress());
  const memberships = useStore((s) => s.memberships);
  const webviewDemo = useStore((s) => s.webviewDemo);
  const preferredPlatform = useStore((s) => s.preferredPlatform);
  const checkoutRoute = webviewDemo ? "checkout" : "handoff";
  const addPriceAlert = useStore((s) => s.addPriceAlert);
  const toast = useToast((s) => s.show);

  const [loading, setLoading] = useState(true);
  const [comparison, setComparison] = useState<Comparison | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [nonce, setNonce] = useState(0);

  // Compare ONLY across the apps the user has connected (per the brief).
  const adapters = useMemo(() => connectedAdapters(registry), [registry, nonce]);

  useEffect(() => {
    if (!cart) return;
    let cancelled = false;
    setLoading(true);
    (async () => {
      const restaurant = findRestaurant(cart.restaurantId);
      const ctx: QuoteContext = {
        isPeak,
        tipCents,
        distanceMiles: restaurant ? distanceToMiles(restaurant.location) : 2.5,
        minuteOfDay: minuteOfDayNow(),
        memberOf: memberships,
      };
      const quotes = await Promise.all(
        adapters.map(async (a): Promise<PlatformQuote> => {
          try {
            return await a.quoteCart(cart, ctx);
          } catch {
            // Failure isolation: one platform failing must not break the rest.
            return unavailableQuote(a.id, "Couldn’t fetch a price");
          }
        }),
      );
      if (cancelled) return;
      const cmp = buildComparison(quotes);
      setComparison(cmp);
      setOpen(cmp.winner?.platformId ?? null);
      setLoading(false);
      haptic([8, 40, 12]);
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cart, tipCents, isPeak, adapters, activeAddress.id, memberships]);

  if (!cart || cart.lines.length === 0) {
    return (
      <div className="screen">
        <div className="appbar">
          <button className="iconbtn" onClick={back}>←</button>
          <div className="h2">Compare</div>
        </div>
        <EmptyState emoji="🛒" title="Your cart is empty" subtitle="Add some items to compare prices across apps." />
      </div>
    );
  }

  const winner = comparison?.winner;

  return (
    <div className="screen">
      <div className="appbar">
        <button className="iconbtn" onClick={back}>←</button>
        <div className="col grow">
          <div className="h2">Best price for</div>
          <div className="caption">{cart.restaurantName} · {cart.lines.reduce((n, l) => n + l.qty, 0)} items</div>
        </div>
        <button className="iconbtn" onClick={() => { haptic(); setNonce((n) => n + 1); }}>
          <motion.span animate={loading ? { rotate: 360 } : {}} transition={{ repeat: loading ? Infinity : 0, duration: 0.8, ease: "linear" }}>
            <RefreshCw size={17} />
          </motion.span>
        </button>
      </div>

      <div className="screen-pad" style={{ paddingBottom: 110 }}>
        {/* Delivery address */}
        <button
          className="card row gap2 between"
          style={{ padding: "10px 14px", marginBottom: 12, width: "100%", textAlign: "left" }}
          onClick={() => navigate("profile")}
        >
          <span className="row gap2 label" style={{ alignItems: "center" }}>
            <MapPin size={15} color="var(--primary)" /> {activeAddress.label}
          </span>
          <span className="caption">Change</span>
        </button>

        {/* Controls */}
        <div className="card col gap3" style={{ padding: 14, marginBottom: 16 }}>
          <div className="row between">
            <span className="label strong row gap2"><Zap size={15} color="var(--warning)" /> Peak / busy pricing</span>
            <Toggle on={isPeak} onChange={() => setPeak(!isPeak)} />
          </div>
          <div className="divider" />
          <div className="col gap2">
            <span className="label strong">Tip</span>
            <div className="row gap2">
              {TIPS.map((t) => (
                <button
                  key={t}
                  className={`chip ${tipCents === t ? "active" : ""}`}
                  style={{ flex: 1, justifyContent: "center" }}
                  onClick={() => setTip(t)}
                >
                  {t === 0 ? "None" : format({ cents: t, currency: "USD" })}
                </button>
              ))}
            </div>
          </div>
        </div>

        {loading ? (
          <CompareSkeleton />
        ) : !comparison || !winner ? (
          <EmptyState
            emoji="🔗"
            title="Connect your apps to aggregate"
            subtitle="Connect at least 2 delivery apps (DoorDash, Uber Eats, Grubhub, Postmates) so Westy can compare their prices."
            action={<button className="btn btn-primary btn-sm" onClick={() => navigate("connect")}>Connect apps</button>}
          />
        ) : (
          <>
            {/* Side-by-side comparison matrix */}
            <MatrixTable cmp={comparison} />

            {/* Winner card */}
            <WinnerCard cmp={comparison} onOrder={() => navigate(checkoutRoute, { platformId: winner.platformId })} />

            {/* Preferred-app one-tap CTA (when set and not already the cheapest) */}
            {(() => {
              if (!preferredPlatform) return null;
              const pref = comparison.quotes.find((q) => q.platformId === preferredPlatform && q.available);
              if (!pref || pref.platformId === winner.platformId) return null;
              const b = brandOf(pref.platformId);
              return (
                <motion.button
                  {...pressable}
                  className="btn btn-secondary btn-block"
                  style={{ marginTop: 10 }}
                  onClick={() => navigate(checkoutRoute, { platformId: pref.platformId })}
                >
                  <Logo brand={b} size={18} /> Order on {b.displayName} (your app) · {format(pref.grandTotal)}
                </motion.button>
              );
            })()}

            {/* Other options */}
            <div className="h2" style={{ margin: "24px 0 12px" }}>All options</div>
            <div className="col gap3">
              {comparison.quotes.map((q, i) => (
                <QuoteCard
                  key={q.platformId}
                  q={q}
                  rank={i}
                  isWinner={q.platformId === winner.platformId}
                  cheapestCents={winner.grandTotal.cents}
                  expanded={open === q.platformId}
                  onToggle={() => setOpen(open === q.platformId ? null : q.platformId)}
                  onOrder={() => navigate(checkoutRoute, { platformId: q.platformId })}
                />
              ))}
            </div>

            {/* Price alert */}
            <button
              className="btn btn-secondary btn-block"
              style={{ marginTop: 16 }}
              onClick={() => {
                if (!cart) return;
                const target = Math.round(winner.grandTotal.cents * 0.92);
                const restaurant = findRestaurant(cart.restaurantId);
                addPriceAlert({
                  id: newId("alert"),
                  restaurantId: cart.restaurantId,
                  restaurantName: cart.restaurantName,
                  emoji: restaurant?.emoji ?? "🍽️",
                  lines: cart.lines,
                  targetCents: target,
                  baselineCents: winner.grandTotal.cents,
                  createdAt: Date.now(),
                });
                haptic([10, 30, 10]);
                toast(`Alert set — we’ll ping you under ${format({ cents: target, currency: "USD" })}`);
              }}
            >
              <Bell size={16} /> Alert me if it drops below {format({ cents: Math.round(winner.grandTotal.cents * 0.92), currency: "USD" })}
            </button>

            <div className="caption" style={{ textAlign: "center", marginTop: 16, lineHeight: 1.4 }}>
              Estimated totals · prices may vary at checkout. Westy is not affiliated with these apps.
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function MatrixTable({ cmp }: { cmp: Comparison }) {
  const cols = cmp.quotes.filter((q) => q.available);
  if (cols.length < 2) return null;
  const cheapest = cmp.winner?.grandTotal.cents ?? 0;
  const rows: { label: string; get: (q: PlatformQuote) => string }[] = [
    { label: "Food", get: (q) => format(q.itemSubtotal) },
    { label: "Fees, tax & delivery", get: (q) => format({ cents: q.grandTotal.cents - q.itemSubtotal.cents, currency: "USD" }) },
    { label: "Est. total", get: (q) => format(q.grandTotal) },
  ];
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className="card"
      style={{ padding: 12, marginBottom: 16, overflowX: "auto" }}
    >
      <div className="caption" style={{ marginBottom: 8 }}>Same order, side by side</div>
      <div style={{ display: "grid", gridTemplateColumns: `96px repeat(${cols.length}, minmax(82px, 1fr))`, gap: 0 }}>
        <div />
        {cols.map((q) => {
          const brand = brandOf(q.platformId);
          const best = q.grandTotal.cents === cheapest;
          return (
            <div key={q.platformId} className="col" style={{ alignItems: "center", gap: 4, padding: "0 4px 8px" }}>
              <Logo brand={brand} size={26} />
              <span className="caption" style={{ fontWeight: 700, color: best ? "var(--primary)" : "var(--text-dim)", textAlign: "center" }}>
                {best ? "Cheapest" : brand.short}
              </span>
            </div>
          );
        })}
        {rows.map((row) => (
          <Fragment key={row.label}>
            <div className="caption" style={{ padding: "8px 0", borderTop: "1px solid var(--border)" }}>{row.label}</div>
            {cols.map((q) => {
              const best = q.grandTotal.cents === cheapest;
              const isTotal = row.label === "Est. total";
              return (
                <div
                  key={q.platformId}
                  style={{
                    padding: "8px 4px",
                    textAlign: "center",
                    borderTop: "1px solid var(--border)",
                    fontWeight: isTotal ? 800 : 500,
                    fontSize: isTotal ? 15 : 13,
                    color: isTotal && best ? "var(--primary)" : "var(--text)",
                    background: best ? "var(--primary-tint)" : "transparent",
                  }}
                >
                  {row.get(q)}
                </div>
              );
            })}
          </Fragment>
        ))}
      </div>
    </motion.div>
  );
}

function WinnerCard({ cmp, onOrder }: { cmp: Comparison; onOrder: () => void }) {
  const w = cmp.winner!;
  const brand = brandOf(w.platformId);
  return (
    <motion.div
      initial={{ opacity: 0, y: 16, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ type: "spring", stiffness: 260, damping: 24 }}
      className="card col"
      style={{ overflow: "hidden", borderColor: "var(--primary)", boxShadow: "var(--shadow-md)" }}
    >
      <div className="row gap2" style={{ background: "var(--primary)", color: "#fff", padding: "8px 14px", fontWeight: 700, fontSize: 13 }}>
        <Sparkles size={15} /> Best value with Westy
      </div>
      <div className="col gap3" style={{ padding: 16 }}>
        <div className="row between" style={{ alignItems: "center" }}>
          <div className="row gap3" style={{ alignItems: "center" }}>
            <Logo brand={brand} size={48} />
            <div className="col">
              <div className="h2">{brand.displayName}</div>
              <div className="caption row gap2">
                <span className="row gap1"><Clock size={12} /> {w.etaMinutes} min</span>
                <span className="row gap1"><Star size={12} fill="var(--warning)" color="var(--warning)" /> {w.rating.toFixed(1)}</span>
              </div>
            </div>
          </div>
          <div className="col" style={{ alignItems: "flex-end" }}>
            <div className="display" style={{ fontSize: 28 }}>{format(w.grandTotal)}</div>
            <div className="caption">total</div>
          </div>
        </div>

        {cmp.savingsVsWorst.cents > 0 && (
          <div className="badge badge-success" style={{ alignSelf: "flex-start", height: 30, fontSize: 13 }}>
            🎉 You save {format(cmp.savingsVsWorst)} vs the priciest app
          </div>
        )}

        <motion.button {...pressable} className="btn btn-primary btn-block" onClick={onOrder}>
          Order on {brand.displayName} · {format(w.grandTotal)}
        </motion.button>
      </div>
    </motion.div>
  );
}

function QuoteCard({
  q,
  rank,
  isWinner,
  cheapestCents,
  expanded,
  onToggle,
  onOrder,
}: {
  q: PlatformQuote;
  rank: number;
  isWinner: boolean;
  cheapestCents: number;
  expanded: boolean;
  onToggle: () => void;
  onOrder: () => void;
}) {
  const brand = brandOf(q.platformId);
  const deltaCents = q.grandTotal.cents - cheapestCents;

  if (!q.available) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 0.7, y: 0 }}
        transition={{ delay: rank * 0.05 }}
        className="card row gap3"
        style={{ padding: 14, alignItems: "center" }}
      >
        <Logo brand={brand} size={40} />
        <div className="col grow">
          <div className="label strong">{brand.displayName}</div>
          <div className="caption">{q.unavailableReason ?? "Not available"}</div>
        </div>
        <span className="chip-tag">N/A</span>
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: rank * 0.05, type: "spring", stiffness: 300, damping: 28 }}
      className="card col"
      style={{ overflow: "hidden", borderColor: isWinner ? "var(--primary)" : "var(--border)" }}
    >
      <button className="row gap3" style={{ padding: 14, alignItems: "center", textAlign: "left" }} onClick={onToggle}>
        <Logo brand={brand} size={40} />
        <div className="col grow gap1">
          <div className="row gap2" style={{ alignItems: "center", flexWrap: "wrap" }}>
            <span className="label strong">{brand.displayName}</span>
            {isWinner && <span className="chip-tag" style={{ color: "var(--primary)", background: "var(--primary-tint)" }}>Cheapest</span>}
            {q.memberApplied && <span className="chip-tag" style={{ color: "var(--success)", background: "var(--success-tint)" }}>{q.memberApplied}</span>}
          </div>
          <div className="caption row gap2" style={{ alignItems: "center", flexWrap: "wrap" }}>
            <span className="rating-pill"><Star size={11} fill="var(--text)" color="var(--text)" /> {q.rating.toFixed(1)}</span>
            <span className="row gap1"><Clock size={12} /> {q.etaMinutes} min</span>
            {q.promoDiscount.cents > 0 && <span style={{ color: "var(--success)" }}>{q.promoLabel}</span>}
            {!q.memberApplied && q.membershipAvailable && (
              <span className="faint">· {q.membershipAvailable} at checkout</span>
            )}
          </div>
        </div>
        <div className="col" style={{ alignItems: "flex-end" }}>
          <div className="h2">{format(q.grandTotal)}</div>
          <span className="row gap1" style={{ alignItems: "center" }}>
            {deltaCents > 0 && (
              <span className="caption" style={{ color: "var(--text-dim)", fontWeight: 600 }}>
                +{format({ cents: deltaCents, currency: "USD" })}
              </span>
            )}
            <motion.span animate={{ rotate: expanded ? 180 : 0 }} className="dim" style={{ display: "inline-flex" }}>
              <ChevronDown size={16} />
            </motion.span>
          </span>
        </div>
      </button>

      <AnimatePresence initial={false}>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.22 }}
            style={{ overflow: "hidden" }}
          >
            <div className="divider" />
            <div className="col" style={{ padding: 14, gap: 9 }}>
              {q.lines.map((line, i) => (
                <div key={i} className="row between body" style={{ fontSize: 14 }}>
                  <span className={line.kind === "total" ? "strong" : "dim"}>
                    {line.label}
                    {line.note && <span className="faint"> · {line.note}</span>}
                  </span>
                  <span
                    className={line.kind === "total" ? "strong" : ""}
                    style={{
                      color:
                        line.kind === "discount"
                          ? "var(--success)"
                          : line.kind === "total"
                          ? "var(--text)"
                          : "var(--text-dim)",
                      fontWeight: line.kind === "total" ? 700 : 500,
                    }}
                  >
                    {line.kind === "discount" ? "−" : ""}
                    {format(line.amount)}
                  </span>
                </div>
              ))}
              <motion.button {...pressable} className="btn btn-secondary btn-block btn-sm" style={{ marginTop: 6 }} onClick={onOrder}>
                Order on {brand.displayName}
              </motion.button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

function Toggle({ on, onChange }: { on: boolean; onChange: () => void }) {
  return (
    <button
      onClick={onChange}
      style={{
        width: 48,
        height: 28,
        borderRadius: 99,
        background: on ? "var(--primary)" : "var(--surface-3)",
        padding: 3,
        transition: "background 0.2s ease",
      }}
    >
      <motion.div
        animate={{ x: on ? 20 : 0 }}
        transition={{ type: "spring", stiffness: 500, damping: 32 }}
        style={{ width: 22, height: 22, borderRadius: 99, background: "#fff", boxShadow: "var(--shadow-sm)" }}
      />
    </button>
  );
}

function CompareSkeleton() {
  return (
    <div className="col gap3">
      <div className="card col gap3" style={{ padding: 16 }}>
        <div className="row gap3">
          <div className="skel" style={{ width: 48, height: 48, borderRadius: 14 }} />
          <div className="col gap2 grow">
            <div className="skel" style={{ width: "50%", height: 18 }} />
            <div className="skel" style={{ width: "30%", height: 12 }} />
          </div>
          <div className="skel" style={{ width: 70, height: 28 }} />
        </div>
        <div className="skel" style={{ height: 52, borderRadius: 12 }} />
      </div>
      {[0, 1, 2].map((i) => (
        <div key={i} className="card row gap3" style={{ padding: 14 }}>
          <div className="skel" style={{ width: 40, height: 40, borderRadius: 12 }} />
          <div className="col gap2 grow">
            <div className="skel" style={{ width: "40%", height: 15 }} />
            <div className="skel" style={{ width: "25%", height: 11 }} />
          </div>
          <div className="skel" style={{ width: 60, height: 20 }} />
        </div>
      ))}
    </div>
  );
}
