import { motion } from "framer-motion";
import { Search, SlidersHorizontal } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import {
  EmptyState,
  Logo,
  pressable,
  SegmentedControl,
  Skeleton,
  Stars,
} from "../components/ui";
import { formatDistance } from "../lib/geo";
import { format } from "../lib/money";
import { getProvider } from "../places";
import { brandOf } from "../platform-adapters/brands";
import { useStore } from "../store/store";
import type { Restaurant } from "../types";

type Mode = "restaurants" | "dishes";
type Sort = "best" | "rating" | "distance";
const DIET = ["vegetarian", "vegan", "spicy", "gluten-free"];

export function SearchResults({ q }: { q: string }) {
  const navigate = useStore((s) => s.navigate);
  const back = useStore((s) => s.back);
  const addRecent = useStore((s) => s.addRecentSearch);
  const setLastQuery = useStore((s) => s.setLastQuery);
  const distanceToMiles = useStore((s) => s.distanceToMiles);
  const loc = useStore((s) => s.activeAddress().location);
  const dataMode = useStore((s) => s.dataMode);
  const [query, setQuery] = useState(q);
  const [mode, setMode] = useState<Mode>("restaurants");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [places, setPlaces] = useState<Restaurant[]>([]);
  const [sort, setSort] = useState<Sort>("best");
  const [diet, setDiet] = useState<string[]>([]);
  const [freeOnly, setFreeOnly] = useState(false);

  const text = query.trim().toLowerCase();
  const toggleDiet = (d: string) =>
    setDiet((cur) => (cur.includes(d) ? cur.filter((x) => x !== d) : [...cur, d]));

  // Discover via the active PlacesProvider (debounced); works in demo + live.
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(false);
    if (text) addRecent(text);
    const t = setTimeout(() => {
      getProvider(dataMode)
        .nearby(loc, { query: text, limit: 80 })
        .then((list) => { if (!cancelled) { setPlaces(list); setLoading(false); } })
        .catch(() => { if (!cancelled) { setError(true); setLoading(false); } });
    }, 280);
    return () => { cancelled = true; clearTimeout(t); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text, loc, dataMode]);

  const restaurants: Restaurant[] = useMemo(() => {
    const matchesDiet = (r: Restaurant) =>
      diet.length === 0 ||
      diet.every((d) => r.categories.some((c) => c.items.some((i) => i.tags.includes(d))));
    const list = places.filter(
      (r) => matchesDiet(r) && (!freeOnly || r.platforms.includes("grubhub")),
    );
    const withDist = list.map((r) => ({ r, d: distanceToMiles(r.location) }));
    withDist.sort((a, b) => {
      if (sort === "rating") return b.r.rating - a.r.rating;
      if (sort === "distance") return a.d - b.d;
      return b.r.rating * 100 - b.d - (a.r.rating * 100 - a.d); // "best": rating, nudged by distance
    });
    return withDist.map((x) => x.r);
  }, [places, diet, freeOnly, sort, distanceToMiles]);

  const dishes = useMemo(
    () =>
      places
        .flatMap((r) => r.categories.flatMap((c) => c.items.map((item) => ({ item, restaurant: r }))))
        .filter(({ item }) => !text || item.name.toLowerCase().includes(text) || item.tags.includes(text))
        .filter(({ item }) => diet.length === 0 || diet.every((d) => item.tags.includes(d)))
        .slice(0, 30),
    [places, text, diet],
  );

  return (
    <div className="screen">
      <div className="appbar">
        <button className="iconbtn" onClick={back}>
          ←
        </button>
        <form
          className="searchbar grow"
          onSubmit={(e) => {
            e.preventDefault();
            setLastQuery(query);
          }}
        >
          <Search size={18} color="var(--text-faint)" />
          <input
            autoFocus
            value={query}
            placeholder="Search food"
            onChange={(e) => setQuery(e.target.value)}
          />
        </form>
      </div>

      <div className="screen-pad">
        <SegmentedControl<Mode>
          value={mode}
          onChange={setMode}
          options={[
            { value: "restaurants", label: `Restaurants${restaurants.length ? ` (${restaurants.length})` : ""}` },
            { value: "dishes", label: `Dishes${dishes.length ? ` (${dishes.length})` : ""}` },
          ]}
        />

        {/* Filters */}
        <div className="row gap2" style={{ overflowX: "auto", marginTop: 14, paddingBottom: 2 }}>
          <button
            className="chip"
            onClick={() => setSort(sort === "best" ? "rating" : sort === "rating" ? "distance" : "best")}
          >
            <SlidersHorizontal size={13} />
            {sort === "best" ? "Best match" : sort === "rating" ? "Top rated" : "Closest"}
          </button>
          <button className={`chip ${freeOnly ? "active" : ""}`} onClick={() => setFreeOnly((v) => !v)}>
            Free delivery
          </button>
          {DIET.map((d) => (
            <button key={d} className={`chip ${diet.includes(d) ? "active" : ""}`} style={{ textTransform: "capitalize" }} onClick={() => toggleDiet(d)}>
              {d}
            </button>
          ))}
        </div>

        <div style={{ marginTop: 16 }}>
          {error ? (
            <EmptyState
              emoji="⚠️"
              title="Couldn’t load nearby spots"
              subtitle="Something went wrong fetching restaurants. Check your connection and try again."
              action={<button className="btn btn-secondary btn-sm" onClick={() => setQuery((s) => s + " ")}>Retry</button>}
            />
          ) : loading ? (
            <SkeletonList />
          ) : mode === "restaurants" ? (
            restaurants.length === 0 ? (
              <EmptyState emoji="🔍" title="No restaurants found" subtitle={`Nothing matched “${query}” with these filters. Try clearing a filter.`} />
            ) : (
              <div className="col gap3">
                {restaurants.map((r, i) => (
                  <RestaurantRow key={r.id} r={r} i={i} miles={distanceToMiles(r.location)} onClick={() => navigate("restaurant", { id: r.id })} />
                ))}
              </div>
            )
          ) : dishes.length === 0 ? (
            <EmptyState emoji="🍽️" title="No dishes found" subtitle={`Nothing matched “${query}”.`} />
          ) : (
            <div className="col gap3">
              {dishes.map((d, i) => (
                <motion.button
                  key={d.restaurant.id + d.item.id}
                  {...pressable}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: Math.min(i * 0.03, 0.3) }}
                  className="card row gap3"
                  style={{ padding: 12, textAlign: "left", alignItems: "center" }}
                  onClick={() => navigate("dishCompare", { name: d.item.name, emoji: d.item.emoji })}
                >
                  <div style={{ fontSize: 30, width: 44, textAlign: "center" }}>{d.item.emoji}</div>
                  <div className="col grow gap1">
                    <div className="label strong">{d.item.name}</div>
                    <div className="caption">{d.restaurant.name} · from {format({ cents: d.item.basePriceCents, currency: "USD" })}</div>
                  </div>
                  <span className="chip-tag" style={{ color: "var(--primary)", background: "var(--primary-tint)" }}>
                    Compare
                  </span>
                </motion.button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function RestaurantRow({ r, i, miles, onClick }: { r: Restaurant; i: number; miles: number; onClick: () => void }) {
  return (
    <motion.button
      {...pressable}
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: Math.min(i * 0.04, 0.4) }}
      className="card col"
      style={{ overflow: "hidden", textAlign: "left", padding: 0 }}
      onClick={onClick}
    >
      <div
        style={{
          height: 96,
          background: "linear-gradient(135deg, var(--surface-2), var(--surface-3))",
          display: "grid",
          placeItems: "center",
          fontSize: 46,
          position: "relative",
        }}
      >
        {r.photoUrl ? (
          <img src={r.photoUrl} alt="" loading="lazy" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }} />
        ) : (
          r.emoji
        )}
        <div className="row gap1" style={{ position: "absolute", bottom: 8, right: 8 }}>
          {r.platforms.map((p) => (
            <Logo key={p} brand={brandOf(p)} size={22} />
          ))}
        </div>
      </div>
      <div className="col gap1" style={{ padding: 12 }}>
        <div className="row between">
          <div className="label strong">{r.name}</div>
          <Stars rating={r.rating} />
        </div>
        <div className="caption">
          {r.cuisine} · {r.area} · {formatDistance(miles)} · on {r.platforms.length} app{r.platforms.length > 1 ? "s" : ""}
        </div>
      </div>
    </motion.button>
  );
}

function SkeletonList() {
  return (
    <div className="col gap3">
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="card col" style={{ padding: 0, overflow: "hidden" }}>
          <Skeleton h={96} r={0} />
          <div className="col gap2" style={{ padding: 12 }}>
            <Skeleton w="60%" h={16} />
            <Skeleton w="40%" h={12} />
          </div>
        </div>
      ))}
    </div>
  );
}
