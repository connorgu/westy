import { motion } from "framer-motion";
import { Bell, BellRing, Trash2 } from "lucide-react";
import { useMemo } from "react";
import { EmptyState, Logo } from "../components/ui";
import { buildComparison } from "../engine/compare";
import { quoteCart } from "../engine/quote";
import { minuteOfDayNow } from "../lib/geo";
import { format } from "../lib/money";
import { haptic } from "../lib/ui";
import { findRestaurant } from "../mock-data/restaurants";
import { brandOf } from "../platform-adapters/brands";
import { FEE_SCHEDULES } from "../platform-adapters/feeSchedules";
import { useStore } from "../store/store";
import type { PlatformId } from "../types";

export function Alerts() {
  const alerts = useStore((s) => s.priceAlerts);
  const removeAlert = useStore((s) => s.removePriceAlert);
  const navigate = useStore((s) => s.navigate);
  const tipCents = useStore((s) => s.tipCents);
  const isPeak = useStore((s) => s.isPeak);
  const connections = useStore((s) => s.connections);
  const distanceToMiles = useStore((s) => s.distanceToMiles);

  // Live "current best" per alert, computed deterministically for right now.
  const current = useMemo(() => {
    const minuteOfDay = minuteOfDayNow();
    const enabled = (Object.keys(connections) as PlatformId[]).filter((p) => connections[p]);
    return alerts.map((a) => {
      const r = findRestaurant(a.restaurantId);
      if (!r) return { id: a.id, bestCents: a.baselineCents, platformId: undefined as PlatformId | undefined };
      const platforms = enabled.length ? r.platforms.filter((p) => enabled.includes(p)) : r.platforms;
      const ctx = { isPeak, tipCents, distanceMiles: distanceToMiles(r.location), minuteOfDay };
      const quotes = platforms.map((p) =>
        quoteCart(p, r, { restaurantId: r.id, restaurantName: r.name, lines: a.lines }, FEE_SCHEDULES[p], ctx),
      );
      const cmp = buildComparison(quotes);
      return { id: a.id, bestCents: cmp.winner?.grandTotal.cents ?? a.baselineCents, platformId: cmp.winner?.platformId };
    });
  }, [alerts, isPeak, tipCents, connections, distanceToMiles]);

  return (
    <div className="screen">
      <div className="appbar">
        <button className="iconbtn" onClick={() => navigate("home")}>←</button>
        <div className="h2 grow">Price alerts</div>
      </div>

      <div className="screen-pad">
        {alerts.length === 0 ? (
          <EmptyState
            emoji="🔔"
            title="No price alerts yet"
            subtitle="On any comparison, tap “Alert me if it drops” and we’ll watch the price for you."
            action={<button className="btn btn-primary btn-sm" onClick={() => navigate("home")}>Find food</button>}
          />
        ) : (
          <div className="col gap3">
            {alerts.map((a, i) => {
              const live = current.find((c) => c.id === a.id);
              const best = live?.bestCents ?? a.baselineCents;
              const hit = best <= a.targetCents;
              const brand = live?.platformId ? brandOf(live.platformId) : undefined;
              return (
                <motion.div
                  key={a.id}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.05 }}
                  className="card col gap3"
                  style={{ padding: 14, borderColor: hit ? "var(--success)" : "var(--border)" }}
                >
                  <div className="row gap3" style={{ alignItems: "center" }}>
                    <div style={{ fontSize: 28, width: 40, textAlign: "center" }}>{a.emoji}</div>
                    <div className="col grow gap1">
                      <div className="label strong">{a.restaurantName}</div>
                      <div className="caption">
                        {a.lines.reduce((n, l) => n + l.qty, 0)} items · target {format({ cents: a.targetCents, currency: "USD" })}
                      </div>
                    </div>
                    <button className="iconbtn" style={{ width: 36, height: 36 }} onClick={() => { haptic(); removeAlert(a.id); }} aria-label="Delete alert">
                      <Trash2 size={16} />
                    </button>
                  </div>

                  <div className="divider" />

                  <div className="row between" style={{ alignItems: "center" }}>
                    <span className="row gap2 caption" style={{ alignItems: "center" }}>
                      {hit ? <BellRing size={15} color="var(--success)" /> : <Bell size={15} />}
                      {brand && <Logo brand={brand} size={18} />}
                      <span>currently</span>
                    </span>
                    <span className="row gap2" style={{ alignItems: "center" }}>
                      <span className="h2" style={{ color: hit ? "var(--success)" : "var(--text)" }}>
                        {format({ cents: best, currency: "USD" })}
                      </span>
                    </span>
                  </div>

                  {hit ? (
                    <button className="btn btn-primary btn-block btn-sm" onClick={() => navigate("restaurant", { id: a.restaurantId })}>
                      🎉 Below your target — order now
                    </button>
                  ) : (
                    <div className="caption" style={{ textAlign: "center" }}>
                      {format({ cents: best - a.targetCents, currency: "USD" })} above target · we’ll notify you when it drops
                    </div>
                  )}
                </motion.div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
