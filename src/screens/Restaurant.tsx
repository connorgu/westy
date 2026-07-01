import { AnimatePresence, motion } from "framer-motion";
import { ChevronLeft, Clock, Heart, Minus, Plus, Star } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { EmptyState, Logo, pressable } from "../components/ui";
import { formatDistance } from "../lib/geo";
import { format } from "../lib/money";
import { haptic } from "../lib/ui";
import { findRestaurant } from "../mock-data/restaurants";
import { brandOf } from "../platform-adapters/brands";
import { useStore } from "../store/store";
import type { MenuItem } from "../types";

const HERO_GRADIENTS = [
  "linear-gradient(135deg,#ffd9c2,#ffb38a)",
  "linear-gradient(135deg,#cfe8d8,#a7d7bd)",
  "linear-gradient(135deg,#ffe0e0,#ffbcbc)",
  "linear-gradient(135deg,#e2e0ff,#c3bdff)",
  "linear-gradient(135deg,#fff1c2,#ffe08a)",
  "linear-gradient(135deg,#d2eefe,#a9defc)",
];
const heroFor = (id: string) =>
  HERO_GRADIENTS[[...id].reduce((a, c) => a + c.charCodeAt(0), 0) % HERO_GRADIENTS.length];

export function Restaurant({ id, highlight }: { id: string; highlight?: string }) {
  const back = useStore((s) => s.back);
  const navigate = useStore((s) => s.navigate);
  const startCart = useStore((s) => s.startCart);
  const cart = useStore((s) => s.cart);
  const addToCart = useStore((s) => s.addToCart);
  const cartCount = useStore((s) => s.cartCount());
  const distanceToMiles = useStore((s) => s.distanceToMiles);
  const favorites = useStore((s) => s.favorites);
  const toggleFavorite = useStore((s) => s.toggleFavorite);

  const r = findRestaurant(id);
  const [activeCat, setActiveCat] = useState(0);
  const [sheetItem, setSheetItem] = useState<MenuItem | null>(null);
  const catRefs = useRef<(HTMLDivElement | null)[]>([]);

  useEffect(() => {
    if (r) startCart(r.id, r.name);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  if (!r) {
    return (
      <div className="screen screen-pad">
        <EmptyState emoji="😕" title="Restaurant not found" />
      </div>
    );
  }

  const miles = distanceToMiles(r.location);
  const eta = 16 + Math.round(miles * 3.3);
  const subtotalCents = cart?.lines.reduce((s, l) => s + l.item.basePriceCents * l.qty, 0) ?? 0;

  const scrollToCat = (i: number) => {
    setActiveCat(i);
    catRefs.current[i]?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <div className="screen">
      {/* Hero */}
      <div style={{ position: "relative", flex: "0 0 auto" }}>
        <div className="store-hero" style={{ height: 200, background: heroFor(r.id), display: "grid", placeItems: "center", fontSize: 92, overflow: "hidden" }}>
          {r.photoUrl ? (
            <img src={r.photoUrl} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
          ) : (
            r.emoji
          )}
        </div>
        <button className="iconbtn" style={{ position: "absolute", top: 12, left: 16 }} onClick={back} aria-label="Back">
          <ChevronLeft size={20} />
        </button>
        <button
          className="iconbtn"
          style={{ position: "absolute", top: 12, right: 16 }}
          aria-label={favorites.includes(r.id) ? "Remove from favorites" : "Save to favorites"}
          aria-pressed={favorites.includes(r.id)}
          onClick={() => { haptic(); toggleFavorite(r.id); }}
        >
          <Heart size={18} fill={favorites.includes(r.id) ? "var(--primary)" : "none"} color={favorites.includes(r.id) ? "var(--primary)" : "currentColor"} />
        </button>
      </div>

      <div style={{ padding: "16px 16px 8px", flex: "0 0 auto" }}>
        <div className="h1">{r.name}</div>
        <div className="row gap2" style={{ marginTop: 6, flexWrap: "wrap", alignItems: "center" }}>
          <span className="rating-pill"><Star size={12} fill="var(--text)" color="var(--text)" /> {r.rating.toFixed(1)}</span>
          <span className="caption">({r.reviews.toLocaleString()})</span>
          <span className="caption">· {"$".repeat(r.priceTier)} · {r.cuisine}</span>
          <span className="caption row gap1">· <Clock size={12} /> {eta} min · {formatDistance(miles)}</span>
        </div>
        <div className="row gap2" style={{ marginTop: 10 }}>
          {r.platforms.map((p) => (
            <span key={p} className="row gap1 chip" style={{ height: 28 }}>
              <Logo brand={brandOf(p)} size={16} /> {brandOf(p).displayName}
            </span>
          ))}
        </div>
        <div className="caption" style={{ marginTop: 8 }}>
          Compare {r.platforms.length} app{r.platforms.length > 1 ? "s" : ""} at checkout · prices estimated
        </div>
      </div>

      {/* Sticky category tabs */}
      <div className="cat-tabs">
        {r.categories.map((c, i) => (
          <button key={c.id} className={`cat-tab ${activeCat === i ? "active" : ""}`} onClick={() => scrollToCat(i)}>
            {c.name}
          </button>
        ))}
      </div>

      {/* Menu */}
      <div className="screen-pad" style={{ paddingTop: 8, paddingBottom: cartCount ? 96 : 24 }}>
        {r.categories.map((cat, ci) => (
          <div key={cat.id} ref={(el) => (catRefs.current[ci] = el)} style={{ scrollMarginTop: 56 }}>
            <div className="h2" style={{ margin: "18px 0 10px" }}>{cat.name}</div>
            <div className="col gap3">
              {cat.items.map((item) => (
                <MenuRow key={item.id} item={item} highlighted={item.id === highlight} onTap={() => { haptic(); setSheetItem(item); }} />
              ))}
            </div>
          </div>
        ))}
      </div>

      {/* Sticky cart bar */}
      <AnimatePresence>
        {cartCount > 0 && (
          <motion.div className="cartbar" initial={{ y: 90, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 90, opacity: 0 }} transition={{ type: "spring", stiffness: 360, damping: 32 }}>
            <motion.button {...pressable} className="btn btn-primary btn-block" style={{ height: 60, justifyContent: "space-between", boxShadow: "var(--shadow-lg)" }} onClick={() => navigate("compare")}>
              <span className="row gap2" style={{ alignItems: "center" }}>
                <span style={{ background: "rgba(255,255,255,0.25)", borderRadius: 8, padding: "2px 9px", fontWeight: 800 }}>{cartCount}</span>
                <span className="col" style={{ alignItems: "flex-start", lineHeight: 1.1 }}>
                  <span style={{ fontWeight: 700 }}>Aggregate</span>
                  <span style={{ fontSize: 11, opacity: 0.85, fontWeight: 500 }}>Compare prices across your apps</span>
                </span>
              </span>
              <span className="strong">{format({ cents: subtotalCents, currency: "USD" })}</span>
            </motion.button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Modifiers bottom-sheet */}
      <AnimatePresence>
        {sheetItem && (
          <ModifierSheet
            key={sheetItem.id}
            item={sheetItem}
            onClose={() => setSheetItem(null)}
            onAdd={(composed, qty) => {
              for (let n = 0; n < qty; n++) addToCart(composed);
              haptic([8, 20, 8]);
              setSheetItem(null);
            }}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

function MenuRow({ item, highlighted, onTap }: { item: MenuItem; highlighted?: boolean; onTap: () => void }) {
  return (
    <motion.button
      {...pressable}
      animate={highlighted ? { boxShadow: "0 0 0 2px var(--primary)" } : {}}
      className="card row gap3"
      style={{ padding: 12, alignItems: "stretch", textAlign: "left" }}
      onClick={onTap}
    >
      <div className="col grow gap1">
        <div className="row gap2" style={{ alignItems: "center", flexWrap: "wrap" }}>
          <span className="label strong">{item.name}</span>
          {item.tags.includes("popular") && <span className="chip-tag" style={{ color: "var(--primary)", background: "var(--primary-tint)" }}>Popular</span>}
          {item.tags.includes("spicy") && <span className="chip-tag">🌶️</span>}
          {item.tags.includes("vegetarian") && <span className="chip-tag">🌱</span>}
        </div>
        <div className="caption" style={{ lineHeight: 1.35 }}>{item.description}</div>
        <div className="label strong" style={{ marginTop: "auto" }}>{format({ cents: item.basePriceCents, currency: "USD" })}</div>
      </div>
      <div style={{ position: "relative", flex: "0 0 auto" }}>
        <div style={{ width: 84, height: 84, borderRadius: 12, background: "var(--surface-2)", display: "grid", placeItems: "center", fontSize: 40 }}>{item.emoji}</div>
        <span className="iconbtn" style={{ position: "absolute", right: -6, bottom: -6, width: 30, height: 30, background: "var(--surface)", color: "var(--primary)", borderColor: "var(--primary)" }}>
          <Plus size={16} />
        </span>
      </div>
    </motion.button>
  );
}

interface ModOption { id: string; label: string; delta: number }
interface ModGroup { id: string; name: string; type: "single" | "multi"; options: ModOption[] }

function modifierGroups(item: MenuItem): ModGroup[] {
  const groups: ModGroup[] = [];
  if (item.tags.includes("spicy")) {
    groups.push({ id: "spice", name: "Spice level", type: "single", options: [
      { id: "mild", label: "Mild", delta: 0 }, { id: "med", label: "Medium", delta: 0 }, { id: "hot", label: "Hot 🔥", delta: 0 },
    ] });
  }
  groups.push({ id: "extras", name: "Add extras", type: "multi", options: [
    { id: "cheese", label: "Extra cheese", delta: 150 },
    { id: "sauce", label: "Extra sauce", delta: 75 },
    { id: "guac", label: "Add guacamole", delta: 200 },
  ] });
  groups.push({ id: "combo", name: "Make it a meal", type: "single", options: [
    { id: "no", label: "No thanks", delta: 0 }, { id: "yes", label: "Add fries & drink", delta: 350 },
  ] });
  return groups;
}

function ModifierSheet({ item, onClose, onAdd }: { item: MenuItem; onClose: () => void; onAdd: (composed: MenuItem, qty: number) => void }) {
  const groups = useMemo(() => modifierGroups(item), [item]);
  const [single, setSingle] = useState<Record<string, string>>(() =>
    Object.fromEntries(groups.filter((g) => g.type === "single").map((g) => [g.id, g.options[0].id])),
  );
  const [multi, setMulti] = useState<Set<string>>(new Set());
  const [qty, setQty] = useState(1);

  const chosen: ModOption[] = groups.flatMap((g) =>
    g.type === "single"
      ? g.options.filter((o) => o.id === single[g.id] && o.delta > 0)
      : g.options.filter((o) => multi.has(`${g.id}:${o.id}`)),
  );
  const deltaCents = chosen.reduce((s, o) => s + o.delta, 0);
  const unit = item.basePriceCents + deltaCents;

  const composed: MenuItem = {
    ...item,
    id: `${item.id}::${[...Object.values(single), ...[...multi]].join("|")}`,
    name: chosen.length ? `${item.name} · ${chosen.map((c) => c.label).join(", ")}` : item.name,
    basePriceCents: unit,
  };

  return (
    <>
      <motion.div className="sheet-scrim" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
      <motion.div
        className="sheet"
        initial={{ y: "100%" }}
        animate={{ y: 0 }}
        exit={{ y: "100%" }}
        transition={{ type: "spring", stiffness: 360, damping: 36 }}
      >
        <div className="sheet-grab" />
        <div style={{ fontSize: 52, textAlign: "center", margin: "4px 0 8px" }}>{item.emoji}</div>
        <div className="h2">{item.name}</div>
        <div className="caption" style={{ marginBottom: 8 }}>{item.description}</div>

        <div className="col gap3" style={{ overflowY: "auto", flex: 1, paddingBottom: 8 }}>
          {groups.map((g) => (
            <div key={g.id} className="col gap2">
              <div className="label strong">{g.name}</div>
              {g.options.map((o) => {
                const key = `${g.id}:${o.id}`;
                const on = g.type === "single" ? single[g.id] === o.id : multi.has(key);
                return (
                  <button
                    key={o.id}
                    className="row between"
                    style={{ padding: "10px 12px", borderRadius: 10, background: on ? "var(--primary-tint)" : "var(--surface-2)", textAlign: "left" }}
                    onClick={() => {
                      if (g.type === "single") setSingle((s) => ({ ...s, [g.id]: o.id }));
                      else setMulti((s) => { const n = new Set(s); n.has(key) ? n.delete(key) : n.add(key); return n; });
                    }}
                  >
                    <span className="label">{o.label}</span>
                    <span className="row gap2" style={{ alignItems: "center" }}>
                      {o.delta > 0 && <span className="caption">+{format({ cents: o.delta, currency: "USD" })}</span>}
                      <span style={{ width: 20, height: 20, borderRadius: g.type === "single" ? "50%" : 6, border: `2px solid ${on ? "var(--primary)" : "var(--border-strong)"}`, background: on ? "var(--primary)" : "transparent" }} />
                    </span>
                  </button>
                );
              })}
            </div>
          ))}
        </div>

        <div className="row gap3" style={{ alignItems: "center", marginTop: 8 }}>
          <div className="row gap2" style={{ alignItems: "center" }}>
            <button className="iconbtn" onClick={() => setQty((q) => Math.max(1, q - 1))} aria-label="Decrease"><Minus size={16} /></button>
            <span className="label strong" style={{ minWidth: 16, textAlign: "center" }}>{qty}</span>
            <button className="iconbtn" style={{ background: "var(--primary)", color: "#fff", borderColor: "var(--primary)" }} onClick={() => setQty((q) => q + 1)} aria-label="Increase"><Plus size={16} /></button>
          </div>
          <motion.button {...pressable} className="btn btn-primary grow" onClick={() => onAdd(composed, qty)}>
            Add {qty} · {format({ cents: unit * qty, currency: "USD" })}
          </motion.button>
        </div>
      </motion.div>
    </>
  );
}
