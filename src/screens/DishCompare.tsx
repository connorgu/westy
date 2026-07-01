import { motion } from "framer-motion";
import { Clock } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { EmptyState, Logo, pressable, Skeleton, Stars } from "../components/ui";
import { quoteCart } from "../engine/quote";
import { formatDistance, minuteOfDayNow } from "../lib/geo";
import { format } from "../lib/money";
import { getProvider } from "../places";
import { brandOf } from "../platform-adapters/brands";
import { FEE_SCHEDULES } from "../platform-adapters/feeSchedules";
import { useStore } from "../store/store";
import type { MenuItem, PlatformId, Restaurant } from "../types";

interface Row {
  restaurant: Restaurant;
  item: MenuItem;
  platformId: PlatformId;
  totalCents: number;
  etaMinutes: number;
  miles: number;
}

export function DishCompare({ name, emoji }: { name: string; emoji?: string }) {
  const back = useStore((s) => s.back);
  const navigate = useStore((s) => s.navigate);
  const tipCents = useStore((s) => s.tipCents);
  const isPeak = useStore((s) => s.isPeak);
  const distanceToMiles = useStore((s) => s.distanceToMiles);
  const connections = useStore((s) => s.connections);
  const loc = useStore((s) => s.activeAddress().location);
  const dataMode = useStore((s) => s.dataMode);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [places, setPlaces] = useState<Restaurant[]>([]);

  // Find spots that carry this dish via the active provider.
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(false);
    getProvider(dataMode)
      .nearby(loc, { query: name, limit: 80 })
      .then((list) => { if (!cancelled) { setPlaces(list); setLoading(false); } })
      .catch(() => { if (!cancelled) { setError(true); setLoading(false); } });
    return () => { cancelled = true; };
  }, [name, loc, dataMode]);

  const rows: Row[] = useMemo(() => {
    const needle = name.toLowerCase();
    const enabled = (Object.keys(connections) as PlatformId[]).filter((p) => connections[p]);
    const minuteOfDay = minuteOfDayNow();
    const out: Row[] = [];
    for (const r of places) {
      if (distanceToMiles(r.location) >= 40) continue; // scope to the user's city
      const item = r.categories.flatMap((c) => c.items).find((i) => i.name.toLowerCase() === needle);
      if (!item) continue;
      const platforms = (enabled.length ? r.platforms.filter((p) => enabled.includes(p)) : r.platforms);
      if (platforms.length === 0) continue;
      const miles = distanceToMiles(r.location);
      const ctx = { isPeak, tipCents, distanceMiles: miles, minuteOfDay };
      let best: { p: PlatformId; total: number; eta: number } | null = null;
      for (const p of platforms) {
        const q = quoteCart(p, r, { restaurantId: r.id, restaurantName: r.name, lines: [{ item, qty: 1 }] }, FEE_SCHEDULES[p], ctx);
        if (!best || q.grandTotal.cents < best.total) best = { p, total: q.grandTotal.cents, eta: q.etaMinutes };
      }
      if (best) out.push({ restaurant: r, item, platformId: best.p, totalCents: best.total, etaMinutes: best.eta, miles });
    }
    out.sort((a, b) => a.totalCents - b.totalCents);
    return out;
  }, [places, name, isPeak, tipCents, connections, distanceToMiles]);

  const cheapest = rows[0]?.totalCents;

  return (
    <div className="screen">
      <div className="appbar">
        <button className="iconbtn" onClick={back}>←</button>
        <div className="col grow">
          <div className="h2 row gap2"><span>{emoji}</span> {name}</div>
          <div className="caption">cheapest delivered total, all spots & apps</div>
        </div>
      </div>

      <div className="screen-pad" style={{ paddingBottom: 32 }}>
        {error ? (
          <EmptyState emoji="⚠️" title="Couldn’t load" subtitle="Something went wrong finding this dish nearby. Try again." />
        ) : loading ? (
          <div className="col gap3">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="card row gap3" style={{ padding: 14 }}>
                <Skeleton w={44} h={44} r={12} />
                <div className="col gap2 grow"><Skeleton w="55%" h={15} /><Skeleton w="35%" h={11} /></div>
                <Skeleton w={60} h={20} />
              </div>
            ))}
          </div>
        ) : rows.length === 0 ? (
          <EmptyState emoji="🍽️" title="No spots found" subtitle={`We couldn't find "${name}" on your connected apps.`} />
        ) : (
          <div className="col gap3">
            {rows.map((row, i) => {
              const brand = brandOf(row.platformId);
              const isBest = row.totalCents === cheapest;
              return (
                <motion.button
                  key={row.restaurant.id}
                  {...pressable}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: Math.min(i * 0.04, 0.4) }}
                  className="card row gap3"
                  style={{ padding: 14, textAlign: "left", alignItems: "center", borderColor: isBest ? "var(--primary)" : "var(--border)" }}
                  onClick={() => navigate("restaurant", { id: row.restaurant.id, highlight: row.item.id })}
                >
                  <div style={{ fontSize: 28, width: 40, textAlign: "center" }}>{row.restaurant.emoji}</div>
                  <div className="col grow gap1">
                    <div className="row gap2" style={{ alignItems: "center" }}>
                      <span className="label strong">{row.restaurant.name}</span>
                      {isBest && <span className="chip-tag" style={{ color: "var(--primary)", background: "var(--primary-tint)" }}>Cheapest</span>}
                    </div>
                    <div className="caption row gap2" style={{ alignItems: "center" }}>
                      <Logo brand={brand} size={16} /> {brand.displayName}
                      <span className="row gap1"><Clock size={11} /> {row.etaMinutes}m</span>
                      <span>· {formatDistance(row.miles)}</span>
                    </div>
                  </div>
                  <div className="col" style={{ alignItems: "flex-end" }}>
                    <div className="h2">{format({ cents: row.totalCents, currency: "USD" })}</div>
                    <Stars rating={row.restaurant.rating} />
                  </div>
                </motion.button>
              );
            })}
            <div className="caption" style={{ textAlign: "center", marginTop: 10 }}>
              Estimated totals incl. fees & taxes · prices may vary at checkout.
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
