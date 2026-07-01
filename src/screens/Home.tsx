import { AnimatePresence, motion } from "framer-motion";
import { Bell, Check, Crosshair, Heart, MapPin, Search, SlidersHorizontal, Star, Tag } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Logo, pressable, Skeleton } from "../components/ui";
import { distanceMiles, formatDistance } from "../lib/geo";
import { CITIES, nearestCity } from "../mock-data/catalog";
import { findRestaurant } from "../mock-data/restaurants";
import { getProvider } from "../places";
import { searchAddress, type GeoResult } from "../places/geocode";
import { brandOf } from "../platform-adapters/brands";
import { haptic, useToast } from "../lib/ui";
import { useStore } from "../store/store";
import type { Restaurant } from "../types";

const CUISINES = [
  { label: "Burgers", emoji: "🍔" },
  { label: "Pizza", emoji: "🍕" },
  { label: "Sushi", emoji: "🍣" },
  { label: "Mexican", emoji: "🌮" },
  { label: "Indian", emoji: "🍛" },
  { label: "Chinese", emoji: "🥡" },
  { label: "Thai", emoji: "🍤" },
  { label: "Dessert", emoji: "🍰" },
  { label: "BBQ", emoji: "🍖" },
  { label: "Vegan", emoji: "🌱" },
];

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

export function Home() {
  const navigate = useStore((s) => s.navigate);
  const connectedCount = useStore((s) => s.connectedCount());
  const activeAddress = useStore((s) => s.activeAddress());
  const dataMode = useStore((s) => s.dataMode);
  const setCity = useStore((s) => s.setCity);
  const setCurrentLocation = useStore((s) => s.setCurrentLocation);
  const setSearchedAddress = useStore((s) => s.setSearchedAddress);
  const orders = useStore((s) => s.orders);
  const favorites = useStore((s) => s.favorites);
  const toast = useToast((s) => s.show);

  // Recent unique restaurants you've ordered from + your saved favorites.
  const orderAgain = useMemo(() => {
    const seen = new Set<string>();
    const out: Restaurant[] = [];
    for (const o of orders) {
      if (seen.has(o.restaurantId)) continue;
      seen.add(o.restaurantId);
      const r = findRestaurant(o.restaurantId);
      if (r) out.push(r);
      if (out.length >= 8) break;
    }
    return out;
  }, [orders]);
  const favRestaurants = useMemo(
    () => favorites.map((id) => findRestaurant(id)).filter((r): r is Restaurant => !!r).slice(0, 10),
    [favorites],
  );
  const [q, setQ] = useState("");
  const [feed, setFeed] = useState<{ r: Restaurant; d: number }[]>([]);
  const [loading, setLoading] = useState(true);
  const [cityPicker, setCityPicker] = useState(false);
  const [addr, setAddr] = useState("");
  const [addrResults, setAddrResults] = useState<GeoResult[]>([]);
  const [addrSearching, setAddrSearching] = useState(false);

  // Debounced real address autocomplete (free OSM/Nominatim geocoding).
  useEffect(() => {
    if (addr.trim().length < 3) { setAddrResults([]); return; }
    const ctrl = new AbortController();
    setAddrSearching(true);
    const t = setTimeout(() => {
      searchAddress(addr, ctrl.signal)
        .then((r) => setAddrResults(r))
        .catch(() => setAddrResults([]))
        .finally(() => setAddrSearching(false));
    }, 350);
    return () => { ctrl.abort(); clearTimeout(t); };
  }, [addr]);

  const cityName = nearestCity(activeAddress.location).name;
  const go = (text: string) => navigate("searchResults", { q: text.trim() });

  const useMyLocation = () => {
    haptic();
    if (!navigator.geolocation) { toast("Geolocation not available"); return; }
    navigator.geolocation.getCurrentPosition(
      (pos) => { setCurrentLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude }); setCityPicker(false); toast("Using your current location"); },
      () => toast("Couldn’t get your location"),
      { enableHighAccuracy: false, timeout: 8000 },
    );
  };

  // Discover restaurants via the active provider (seeded resolves instantly;
  // Google Places resolves live when a key is configured).
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    const loc = activeAddress.location;
    getProvider(dataMode)
      .nearby(loc, { limit: 60 })
      .then((list) => {
        if (cancelled) return;
        setFeed(list.map((r) => ({ r, d: distanceMiles(loc, r.location) })).sort((a, b) => a.d - b.d));
        setLoading(false);
      })
      .catch(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [activeAddress.location, dataMode]);

  return (
    <div className="screen">
      <div className="screen-pad" style={{ paddingTop: 8 }}>
        {/* Address + actions */}
        <div className="row between" style={{ marginBottom: 14 }}>
          <button className="col" style={{ textAlign: "left" }} onClick={() => setCityPicker(true)}>
            <span className="caption">Deliver now to</span>
            <span className="label strong row gap1" style={{ alignItems: "center" }}>
              📍 {cityName} ⌄
            </span>
          </button>
          <div className="row gap2">
            <button className="iconbtn" onClick={() => navigate("alerts")} aria-label="Price alerts">
              <Bell size={18} />
            </button>
            <button className="iconbtn" onClick={() => navigate("profile")} aria-label="Settings">
              <SlidersHorizontal size={18} />
            </button>
          </div>
        </div>

        {/* Search */}
        <form className="searchbar" onSubmit={(e) => { e.preventDefault(); go(q); }}>
          <Search size={18} color="var(--text-faint)" />
          <input
            placeholder="Search Westy"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            aria-label="Search restaurants and dishes"
          />
        </form>

        {/* Promo banner */}
        <motion.div className="promo" style={{ marginTop: 16 }} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
          <div className="big">Order the same food{"\n"}for less, every time.</div>
          <div className="body" style={{ opacity: 0.92, marginTop: 6 }}>
            Westy compares {connectedCount || 4} apps and finds your cheapest checkout.
          </div>
          <div className="row gap1" style={{ marginTop: 10, opacity: 0.95 }}>
            <Tag size={14} /> <span className="label" style={{ color: "#fff" }}>Member prices auto-applied</span>
          </div>
        </motion.div>

        {/* Category circles */}
        <div className="cat-row" style={{ marginTop: 22 }}>
          {CUISINES.map((c) => (
            <motion.button key={c.label} {...pressable} className="cat" onClick={() => go(c.label)}>
              <span className="ring">{c.emoji}</span>
              <span>{c.label}</span>
            </motion.button>
          ))}
        </div>

        {/* Order again */}
        {orderAgain.length > 0 && (
          <QuickRow title="Order again" items={orderAgain} onPick={(r) => navigate("restaurant", { id: r.id })} />
        )}

        {/* Favorites */}
        {favRestaurants.length > 0 && (
          <QuickRow title="Your favorites" items={favRestaurants} onPick={(r) => navigate("restaurant", { id: r.id })} />
        )}

        {/* Storefront feed */}
        <div className="row between" style={{ marginTop: 26, marginBottom: 12 }}>
          <div className="h2">Featured in {cityName}</div>
          <span className="caption">{loading ? "…" : `${feed.length}+ nearby`}</span>
        </div>

        <div className="col" style={{ gap: 18 }}>
          {loading
            ? [0, 1, 2].map((i) => (
                <div key={i} className="store">
                  <Skeleton h={150} r={0} />
                  <div className="meta col gap2">
                    <Skeleton w="55%" h={16} />
                    <Skeleton w="70%" h={12} />
                  </div>
                </div>
              ))
            : feed.slice(0, 12).map(({ r, d }, i) => (
                <StoreCard key={r.id} r={r} miles={d} i={i} onClick={() => navigate("restaurant", { id: r.id })} />
              ))}
        </div>
      </div>

      {/* City picker */}
      <AnimatePresence>
        {cityPicker && (
          <>
            <motion.div className="sheet-scrim" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setCityPicker(false)} />
            <motion.div className="sheet" initial={{ y: "100%" }} animate={{ y: 0 }} exit={{ y: "100%" }} transition={{ type: "spring", stiffness: 360, damping: 36 }}>
              <div className="sheet-grab" />
              <div className="h2">Set your delivery address</div>

              <div className="searchbar" style={{ marginTop: 10 }}>
                <Search size={16} color="var(--text-faint)" />
                <input
                  autoFocus
                  value={addr}
                  placeholder="Enter your address"
                  aria-label="Search delivery address"
                  onChange={(e) => setAddr(e.target.value)}
                />
              </div>

              <button className="row gap2 chip" style={{ alignSelf: "flex-start", margin: "10px 0", height: 38 }} onClick={useMyLocation}>
                <Crosshair size={15} color="var(--primary)" /> Use my location
              </button>

              {/* Address search results */}
              {addr.trim().length >= 3 && (
                <div className="col" style={{ gap: 2, marginBottom: 6 }}>
                  {addrSearching && <div className="caption" style={{ padding: "8px 4px" }}>Searching…</div>}
                  {!addrSearching && addrResults.length === 0 && (
                    <div className="caption" style={{ padding: "8px 4px" }}>No matches — try a fuller address.</div>
                  )}
                  {addrResults.map((res, i) => (
                    <button
                      key={i}
                      className="row gap2"
                      style={{ padding: "10px 8px", textAlign: "left", alignItems: "flex-start" }}
                      onClick={() => { haptic(); setSearchedAddress(res.short, res.short, res.location); setCityPicker(false); setAddr(""); toast("Delivering to " + res.short.split(",")[0]); }}
                    >
                      <MapPin size={16} color="var(--primary)" style={{ flexShrink: 0, marginTop: 1 }} />
                      <span className="label" style={{ lineHeight: 1.3 }}>{res.label}</span>
                    </button>
                  ))}
                </div>
              )}

              {addr.trim().length < 3 && <div className="caption" style={{ marginBottom: 6 }}>Or jump to a city</div>}
              <div className="col" style={{ overflowY: "auto", flex: 1, gap: 2 }}>
                {CITIES.map((c) => {
                  const active = c.name === cityName;
                  return (
                    <button
                      key={c.name}
                      className="row between"
                      style={{ padding: "12px 8px", textAlign: "left", alignItems: "center" }}
                      onClick={() => { haptic(); setCity(c.name, { lat: c.lat, lng: c.lng }); setCityPicker(false); }}
                    >
                      <span className="row gap2" style={{ alignItems: "center" }}>
                        <MapPin size={16} color={active ? "var(--primary)" : "var(--text-faint)"} />
                        <span className="label strong">{c.name}</span>
                      </span>
                      {active && <Check size={18} color="var(--primary)" />}
                    </button>
                  );
                })}
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}

function StoreCard({ r, miles, i, onClick }: { r: Restaurant; miles: number; i: number; onClick: () => void }) {
  const eta = 16 + Math.round(miles * 3.3);
  const freeDelivery = r.platforms.includes("grubhub") || r.platforms.includes("doordash");
  const isFav = useStore((s) => s.favorites.includes(r.id));
  const toggleFavorite = useStore((s) => s.toggleFavorite);
  return (
    <motion.button
      {...pressable}
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: Math.min(i * 0.04, 0.4) }}
      className="store"
      onClick={onClick}
    >
      <div className="hero" style={{ background: heroFor(r.id) }}>
        {r.photoUrl ? (
          <img src={r.photoUrl} alt="" loading="lazy" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }} />
        ) : (
          r.emoji
        )}
        <span
          className="heart"
          role="button"
          aria-label={isFav ? "Remove from favorites" : "Save to favorites"}
          onClick={(e) => { e.stopPropagation(); haptic(); toggleFavorite(r.id); }}
        >
          <Heart size={17} fill={isFav ? "var(--primary)" : "none"} color={isFav ? "var(--primary)" : "currentColor"} />
        </span>
        <span className="fee-pill">
          {freeDelivery ? (
            <span style={{ color: "var(--success)" }}>$0 delivery fee</span>
          ) : (
            <>⏱ {eta} min</>
          )}
        </span>
      </div>
      <div className="meta">
        <div className="row between" style={{ alignItems: "center" }}>
          <span className="label strong" style={{ fontSize: 16 }}>{r.name}</span>
          <span className="rating-pill"><Star size={12} fill="var(--text)" color="var(--text)" /> {r.rating.toFixed(1)}</span>
        </div>
        <div className="caption" style={{ marginTop: 3 }}>
          {"$".repeat(r.priceTier)} · {r.cuisine} · {r.area} · {eta} min · {formatDistance(miles)}
        </div>
        <div className="row gap1" style={{ marginTop: 10, alignItems: "center" }}>
          {r.platforms.map((p) => (
            <Logo key={p} brand={brandOf(p)} size={20} />
          ))}
          <span className="caption" style={{ marginLeft: 6 }}>
            on {r.platforms.length} app{r.platforms.length > 1 ? "s" : ""}
          </span>
        </div>
      </div>
    </motion.button>
  );
}

function QuickRow({ title, items, onPick }: { title: string; items: Restaurant[]; onPick: (r: Restaurant) => void }) {
  return (
    <div className="col gap2" style={{ marginTop: 22 }}>
      <div className="h2">{title}</div>
      <div className="row gap3" style={{ overflowX: "auto", paddingBottom: 4 }}>
        {items.map((r) => (
          <motion.button
            key={r.id}
            {...pressable}
            className="card col"
            style={{ flex: "0 0 auto", width: 128, overflow: "hidden", padding: 0, textAlign: "left" }}
            onClick={() => onPick(r)}
          >
            <div className="hero" style={{ height: 80, background: heroFor(r.id), position: "relative", display: "grid", placeItems: "center", fontSize: 34 }}>
              {r.photoUrl ? (
                <img src={r.photoUrl} alt="" loading="lazy" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }} />
              ) : (
                r.emoji
              )}
            </div>
            <div className="col gap1" style={{ padding: "8px 10px 10px" }}>
              <span className="label strong" style={{ fontSize: 13, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{r.name}</span>
              <span className="caption row gap1"><Star size={11} fill="var(--text)" color="var(--text)" /> {r.rating.toFixed(1)} · {r.cuisine}</span>
            </div>
          </motion.button>
        ))}
      </div>
    </div>
  );
}
