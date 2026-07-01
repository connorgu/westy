import { motion } from "framer-motion";
import { Sparkles, TrendingDown } from "lucide-react";
import { useMemo } from "react";
import { EmptyState, Logo } from "../components/ui";
import { buildComparison } from "../engine/compare";
import { quoteCart } from "../engine/quote";
import { minuteOfDayNow } from "../lib/geo";
import { format } from "../lib/money";
import { findRestaurant } from "../mock-data/restaurants";
import { ALL_PLATFORMS, brandOf } from "../platform-adapters/brands";
import { FEE_SCHEDULES } from "../platform-adapters/feeSchedules";
import { useStore } from "../store/store";
import type { PlatformId } from "../types";

export function Savings() {
  const orders = useStore((s) => s.orders);
  const cart = useStore((s) => s.cart);
  const connections = useStore((s) => s.connections);
  const memberships = useStore((s) => s.memberships);
  const tipCents = useStore((s) => s.tipCents);
  const isPeak = useStore((s) => s.isPeak);
  const distanceToMiles = useStore((s) => s.distanceToMiles);
  const navigate = useStore((s) => s.navigate);

  const totalSaved = orders.reduce((s, o) => s + o.savedCents, 0);

  const month = useMemo(() => {
    const now = new Date();
    const m = orders.filter((o) => {
      const d = new Date(o.placedAt);
      return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
    });
    return { saved: m.reduce((s, o) => s + o.savedCents, 0), count: m.length };
  }, [orders]);

  // Live "right now" savings for the active cart, from the pure engine.
  const live = useMemo(() => {
    const restaurant = cart ? findRestaurant(cart.restaurantId) : undefined;
    const connected = ALL_PLATFORMS.filter((p) => connections[p]) as PlatformId[];
    if (!cart || !restaurant || connected.length < 2) return null;
    const onPlatforms = connected.filter((p) => restaurant.platforms.includes(p));
    if (onPlatforms.length < 2) return null;
    const ctx = {
      isPeak,
      tipCents,
      distanceMiles: distanceToMiles(restaurant.location),
      minuteOfDay: minuteOfDayNow(),
      memberOf: memberships,
    };
    const quotes = onPlatforms.map((p) => quoteCart(p, restaurant, cart, FEE_SCHEDULES[p], ctx));
    const cmp = buildComparison(quotes);
    return { cmp, restaurantName: cart.restaurantName };
  }, [cart, connections, memberships, tipCents, isPeak, distanceToMiles]);

  const winner = live?.cmp.winner;
  const benefits = winner
    ? winner.lines.filter((l) => l.kind === "discount" || (l.label === "Delivery fee" && l.amount.cents === 0))
    : [];

  return (
    <div className="screen">
      <div className="screen-pad" style={{ paddingTop: 12 }}>
        <div className="display" style={{ marginBottom: 18 }}>Savings</div>

        {/* Total saved hero */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="card col gap1"
          style={{ padding: 20, background: "var(--success-tint)", borderColor: "var(--success)" }}
        >
          <span className="caption row gap1" style={{ color: "var(--success)" }}>
            <TrendingDown size={14} /> Total saved with Westy
          </span>
          <span className="display" style={{ color: "var(--success)", fontSize: 40 }}>
            {format({ cents: totalSaved, currency: "USD" })}
          </span>
          <span className="caption">
            across {orders.length} order{orders.length === 1 ? "" : "s"} · {format({ cents: month.saved, currency: "USD" })} this month
          </span>
        </motion.div>

        {/* Live "right now" */}
        <div className="h2" style={{ margin: "24px 0 10px" }}>Right now</div>
        {winner && live ? (
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="card col gap3" style={{ padding: 16, borderColor: "var(--primary)" }}>
            <div className="row between" style={{ alignItems: "center" }}>
              <div className="row gap2" style={{ alignItems: "center" }}>
                <Logo brand={brandOf(winner.platformId)} size={36} />
                <div className="col">
                  <span className="label strong">{brandOf(winner.platformId).displayName} is cheapest</span>
                  <span className="caption">{live.restaurantName}</span>
                </div>
              </div>
              <div className="col" style={{ alignItems: "flex-end" }}>
                <span className="h2" style={{ color: "var(--success)" }}>save {format(live.cmp.savingsVsWorst)}</span>
                <span className="caption">vs the priciest app</span>
              </div>
            </div>
            {live.cmp.savingsVsAverage.cents > 0 && (
              <div className="caption">≈ {format(live.cmp.savingsVsAverage)} below the average of your connected apps.</div>
            )}
            {benefits.length > 0 && (
              <div className="col gap2">
                <div className="divider" />
                <span className="caption strong">Where your savings come from</span>
                {benefits.map((b, i) => (
                  <div key={i} className="row between caption">
                    <span className="row gap1" style={{ color: "var(--success)" }}><Sparkles size={12} /> {b.label}{b.note ? ` · ${b.note}` : ""}</span>
                    <span style={{ color: "var(--success)", fontWeight: 700 }}>−{format(b.amount)}</span>
                  </div>
                ))}
              </div>
            )}
            <button className="btn btn-primary btn-block btn-sm" onClick={() => navigate("compare")}>See the breakdown</button>
          </motion.div>
        ) : (
          <div className="card" style={{ padding: 4 }}>
            <EmptyState
              emoji="🧮"
              title="Build an order to see your savings"
              subtitle="Add items to a cart with at least 2 connected apps and Westy shows your live savings here."
              action={<button className="btn btn-primary btn-sm" onClick={() => navigate("home")}>Find food</button>}
            />
          </div>
        )}

        {/* History */}
        {orders.length > 0 && (
          <>
            <div className="h2" style={{ margin: "24px 0 10px" }}>Your savings history</div>
            <div className="col gap3">
              {orders.map((o, i) => {
                const brand = brandOf(o.platformId);
                return (
                  <motion.div
                    key={o.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: Math.min(i * 0.04, 0.3) }}
                    className="card row gap3"
                    style={{ padding: 14, alignItems: "center" }}
                  >
                    <Logo brand={brand} size={40} />
                    <div className="col grow gap1">
                      <span className="label strong">{o.restaurantName}</span>
                      <span className="caption">
                        {brand.displayName} · {new Date(o.placedAt).toLocaleDateString(undefined, { month: "short", day: "numeric" })}
                      </span>
                    </div>
                    <div className="col" style={{ alignItems: "flex-end" }}>
                      {o.savedCents > 0 ? (
                        <span className="label strong" style={{ color: "var(--success)" }}>+{format({ cents: o.savedCents, currency: "USD" })}</span>
                      ) : (
                        <span className="caption">no saving</span>
                      )}
                      <span className="caption">{format({ cents: o.totalCents, currency: "USD" })} total</span>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          </>
        )}

        <div className="caption" style={{ textAlign: "center", marginTop: 20, maxWidth: 280, marginInline: "auto" }}>
          Savings are estimated from compared totals. Final prices are confirmed at each app’s checkout.
        </div>
      </div>
    </div>
  );
}
