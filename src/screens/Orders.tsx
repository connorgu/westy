import { motion } from "framer-motion";
import { RotateCcw } from "lucide-react";
import { EmptyState, Logo } from "../components/ui";
import { format } from "../lib/money";
import { haptic } from "../lib/ui";
import { brandOf } from "../platform-adapters/brands";
import { useStore } from "../store/store";

export function Orders() {
  const orders = useStore((s) => s.orders);
  const navigate = useStore((s) => s.navigate);
  const reorder = useStore((s) => s.reorder);

  const totalSaved = orders.reduce((s, o) => s + o.savedCents, 0);

  return (
    <div className="screen">
      <div className="screen-pad" style={{ paddingTop: 12 }}>
        <div className="display" style={{ marginBottom: 16 }}>Your orders</div>

        {orders.length === 0 ? (
          <EmptyState
            emoji="🧾"
            title="No orders yet"
            subtitle="When you order through Westy, your savings show up here."
            action={
              <button className="btn btn-primary btn-sm" onClick={() => navigate("home")}>
                Find food
              </button>
            }
          />
        ) : (
          <>
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="card col gap1"
              style={{ padding: 18, marginBottom: 20, background: "var(--success-tint)", borderColor: "var(--success)" }}
            >
              <span className="caption" style={{ color: "var(--success)" }}>Total saved with Westy</span>
              <span className="display" style={{ color: "var(--success)" }}>{format({ cents: totalSaved, currency: "USD" })}</span>
              <span className="caption">across {orders.length} order{orders.length > 1 ? "s" : ""}</span>
            </motion.div>

            <div className="col gap3">
              {orders.map((o, i) => {
                const brand = brandOf(o.platformId);
                return (
                  <motion.div
                    key={o.id}
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: i * 0.05 }}
                    className="card col gap3"
                    style={{ padding: 14 }}
                  >
                    <div className="row gap3" style={{ alignItems: "center" }}>
                      <Logo brand={brand} size={44} />
                      <div className="col grow gap1">
                        <div className="label strong">{o.restaurantName}</div>
                        <div className="caption">
                          {brand.displayName} · {o.itemCount} item{o.itemCount > 1 ? "s" : ""} ·{" "}
                          {new Date(o.placedAt).toLocaleDateString(undefined, { month: "short", day: "numeric" })}
                        </div>
                      </div>
                      <div className="col" style={{ alignItems: "flex-end" }}>
                        <div className="label strong">{format({ cents: o.totalCents, currency: "USD" })}</div>
                        {o.savedCents > 0 && (
                          <div className="caption" style={{ color: "var(--success)", fontWeight: 700 }}>
                            saved {format({ cents: o.savedCents, currency: "USD" })}
                          </div>
                        )}
                      </div>
                    </div>
                    {o.lines.length > 0 && (
                      <button className="btn btn-secondary btn-block btn-sm" onClick={() => { haptic(); reorder(o); }}>
                        <RotateCcw size={15} /> Reorder &amp; re-aggregate
                      </button>
                    )}
                  </motion.div>
                );
              })}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
