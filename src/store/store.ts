import { create } from "zustand";
import { distanceMiles, minuteOfDayNow } from "../lib/geo";
import { localRepo } from "../lib/persist";
import type { DataMode } from "../places";
import { ALL_PLATFORMS } from "../platform-adapters/brands";
import { createRegistry } from "../platform-adapters/registry";
import type { PlatformAdapter } from "../platform-adapters/types";
import type {
  Address,
  Cart,
  CartLine,
  LatLng,
  MenuItem,
  OrderRecord,
  PlatformId,
  PriceAlert,
  QuoteContext,
} from "../types";

export type ScreenName =
  | "onboarding"
  | "connect"
  | "home"
  | "searchResults"
  | "restaurant"
  | "compare"
  | "dishCompare"
  | "handoff"
  | "checkout"
  | "orders"
  | "savings"
  | "alerts"
  | "profile";

export interface Route {
  name: ScreenName;
  params?: Record<string, unknown>;
}

export type ThemePref = "light" | "dark" | "system";

const DEFAULT_ADDRESSES: Address[] = [
  {
    id: "addr_home",
    label: "Home",
    line1: "123 Market St, San Francisco",
    location: { lat: 37.7936, lng: -122.3965 },
    isDefault: true,
  },
  {
    id: "addr_work",
    label: "Work",
    line1: "350 Mission St, San Francisco",
    location: { lat: 37.7903, lng: -122.3961 },
    isDefault: false,
  },
];

interface PersistedSlice {
  signedIn: boolean;
  isGuest: boolean;
  userName: string;
  connections: Record<PlatformId, boolean>;
  /** Whether the user has a paid membership detected on each platform. */
  memberships: Record<PlatformId, boolean>;
  /** Whether they've logged in via the in-app browser before (skip login next time). */
  browserLinked: Record<PlatformId, boolean>;
  addresses: Address[];
  activeAddressId: string;
  orders: OrderRecord[];
  priceAlerts: PriceAlert[];
  theme: ThemePref;
  tipCents: number;
  notifications: boolean;
  dietary: string[];
  recentSearches: string[];
  /** Saved/favorited restaurant ids. */
  favorites: string[];
  dataMode: DataMode;
  /** Experimental in-app auto-checkout (WebView automation). Off → compliant deep-link handoff. */
  webviewDemo: boolean;
  /** User's preferred ordering app for the one-tap checkout CTA. */
  preferredPlatform: PlatformId | null;
}

interface State extends PersistedSlice {
  stack: Route[];
  registry: Record<PlatformId, PlatformAdapter>;
  cart: Cart | null;
  lastQuery: string;
  isPeak: boolean;

  // nav
  navigate: (name: ScreenName, params?: Record<string, unknown>) => void;
  replace: (name: ScreenName, params?: Record<string, unknown>) => void;
  back: () => void;
  resetTo: (name: ScreenName) => void;

  signIn: (guest: boolean) => void;
  signOut: () => void;

  setConnection: (id: PlatformId, v: boolean) => void;
  connectedCount: () => number;

  // memberships + in-app-browser session
  setMembership: (id: PlatformId, v: boolean) => void;
  setBrowserLinked: (id: PlatformId, v: boolean) => void;
  memberOfMap: () => Partial<Record<PlatformId, boolean>>;

  startCart: (restaurantId: string, restaurantName: string) => void;
  addToCart: (item: MenuItem) => void;
  decrement: (itemId: string) => void;
  cartCount: () => number;
  clearCart: () => void;

  addRecentSearch: (q: string) => void;
  setLastQuery: (q: string) => void;

  recordOrder: (o: OrderRecord) => void;
  reorder: (o: OrderRecord) => void;

  toggleFavorite: (id: string) => void;
  isFavorite: (id: string) => boolean;

  // addresses
  activeAddress: () => Address;
  setActiveAddress: (id: string) => void;
  addAddress: (a: Address) => void;
  removeAddress: (id: string) => void;
  setCurrentLocation: (loc: LatLng) => void;
  setCity: (name: string, loc: LatLng) => void;
  setSearchedAddress: (label: string, line1: string, loc: LatLng) => void;
  setPreferredPlatform: (id: PlatformId | null) => void;

  // quote context
  distanceToMiles: (loc: LatLng) => number;
  quoteContext: (loc: LatLng) => QuoteContext;

  // price alerts
  addPriceAlert: (a: PriceAlert) => void;
  removePriceAlert: (id: string) => void;

  setDataMode: (m: DataMode) => void;
  setWebviewDemo: (v: boolean) => void;
  setTheme: (t: ThemePref) => void;
  setTip: (cents: number) => void;
  setPeak: (v: boolean) => void;
  toggleNotifications: () => void;
  toggleDietary: (tag: string) => void;
}

const persisted = localRepo.load<PersistedSlice>() ?? {};

const blankConnections: Record<PlatformId, boolean> = {
  doordash: false,
  ubereats: false,
  grubhub: false,
  postmates: false,
};

export const useStore = create<State>((set, get) => ({
  // ---- persisted (with fallbacks) ----
  signedIn: persisted.signedIn ?? false,
  isGuest: persisted.isGuest ?? false,
  userName: persisted.userName ?? "there",
  connections: { ...blankConnections, ...(persisted.connections ?? {}) },
  memberships: { ...blankConnections, ...(persisted.memberships ?? {}) },
  browserLinked: { ...blankConnections, ...(persisted.browserLinked ?? {}) },
  addresses: persisted.addresses ?? DEFAULT_ADDRESSES,
  activeAddressId: persisted.activeAddressId ?? "addr_home",
  orders: persisted.orders ?? [],
  priceAlerts: persisted.priceAlerts ?? [],
  theme: persisted.theme ?? "system",
  tipCents: persisted.tipCents ?? 300,
  notifications: persisted.notifications ?? true,
  dietary: persisted.dietary ?? [],
  recentSearches: persisted.recentSearches ?? ["Burgers", "Sushi", "Butter chicken"],
  favorites: persisted.favorites ?? [],
  dataMode: persisted.dataMode ?? "demo",
  webviewDemo: persisted.webviewDemo ?? false,
  preferredPlatform: persisted.preferredPlatform ?? null,

  // ---- ephemeral ----
  stack: [{ name: persisted.signedIn ? "home" : "onboarding" }],
  registry: createRegistry(
    (id) => get().connections[id],
    (id, v) => get().setConnection(id, v),
  ),
  cart: null,
  lastQuery: "",
  isPeak: false,

  navigate: (name, params) => set((s) => ({ stack: [...s.stack, { name, params }] })),
  replace: (name, params) => set((s) => ({ stack: [...s.stack.slice(0, -1), { name, params }] })),
  back: () => set((s) => ({ stack: s.stack.length > 1 ? s.stack.slice(0, -1) : s.stack })),
  resetTo: (name) => set({ stack: [{ name }] }),

  signIn: (guest) => set({ signedIn: true, isGuest: guest, stack: [{ name: "connect" }] }),
  signOut: () =>
    set({
      signedIn: false,
      isGuest: false,
      connections: { ...blankConnections },
      memberships: { ...blankConnections },
      browserLinked: { ...blankConnections },
      cart: null,
      orders: [],
      priceAlerts: [],
      favorites: [],
      stack: [{ name: "onboarding" }],
    }),

  setConnection: (id, v) => set((s) => ({ connections: { ...s.connections, [id]: v } })),
  connectedCount: () => ALL_PLATFORMS.filter((id) => get().connections[id]).length,

  setMembership: (id, v) => set((s) => ({ memberships: { ...s.memberships, [id]: v } })),
  setBrowserLinked: (id, v) => set((s) => ({ browserLinked: { ...s.browserLinked, [id]: v } })),
  memberOfMap: () => {
    const m = get().memberships;
    return ALL_PLATFORMS.reduce((acc, id) => ({ ...acc, [id]: m[id] }), {} as Partial<Record<PlatformId, boolean>>);
  },

  startCart: (restaurantId, restaurantName) =>
    set((s) => {
      if (s.cart && s.cart.restaurantId === restaurantId) return s;
      return { cart: { restaurantId, restaurantName, lines: [] } };
    }),
  addToCart: (item) =>
    set((s) => {
      if (!s.cart) return s;
      const lines = [...s.cart.lines];
      const idx = lines.findIndex((l) => l.item.id === item.id);
      if (idx >= 0) lines[idx] = { ...lines[idx], qty: lines[idx].qty + 1 };
      else lines.push({ item, qty: 1 });
      return { cart: { ...s.cart, lines } };
    }),
  decrement: (itemId) =>
    set((s) => {
      if (!s.cart) return s;
      const lines: CartLine[] = [];
      for (const l of s.cart.lines) {
        if (l.item.id === itemId) {
          if (l.qty > 1) lines.push({ ...l, qty: l.qty - 1 });
        } else lines.push(l);
      }
      return { cart: { ...s.cart, lines } };
    }),
  cartCount: () => get().cart?.lines.reduce((n, l) => n + l.qty, 0) ?? 0,
  clearCart: () => set({ cart: null }),

  addRecentSearch: (q) =>
    set((s) => {
      const t = q.trim();
      if (!t) return s;
      return { recentSearches: [t, ...s.recentSearches.filter((x) => x !== t)].slice(0, 6) };
    }),
  setLastQuery: (q) => set({ lastQuery: q }),

  recordOrder: (o) => set((s) => ({ orders: [o, ...s.orders] })),
  reorder: (o) =>
    set((s) => ({
      cart: { restaurantId: o.restaurantId, restaurantName: o.restaurantName, lines: o.lines },
      stack: [...s.stack, { name: "compare" }],
    })),

  toggleFavorite: (id) =>
    set((s) => ({
      favorites: s.favorites.includes(id) ? s.favorites.filter((x) => x !== id) : [id, ...s.favorites],
    })),
  isFavorite: (id) => get().favorites.includes(id),

  activeAddress: () => {
    const s = get();
    return s.addresses.find((a) => a.id === s.activeAddressId) ?? s.addresses[0];
  },
  setActiveAddress: (id) => set({ activeAddressId: id }),
  addAddress: (a) =>
    set((s) => ({ addresses: [...s.addresses, a], activeAddressId: a.id })),
  removeAddress: (id) =>
    set((s) => {
      const addresses = s.addresses.filter((a) => a.id !== id);
      const activeAddressId =
        s.activeAddressId === id ? addresses[0]?.id ?? "" : s.activeAddressId;
      return { addresses, activeAddressId };
    }),
  setCurrentLocation: (loc) =>
    set((s) => {
      const existing = s.addresses.find((a) => a.id === "addr_current");
      const current: Address = {
        id: "addr_current",
        label: "Current location",
        line1: "Near you",
        location: loc,
        isDefault: false,
      };
      const addresses = existing
        ? s.addresses.map((a) => (a.id === "addr_current" ? current : a))
        : [current, ...s.addresses];
      return { addresses, activeAddressId: "addr_current" };
    }),

  setCity: (name, loc) =>
    set((s) => {
      const addr: Address = { id: "addr_city", label: name, line1: `Downtown ${name}`, location: loc, isDefault: false };
      const exists = s.addresses.some((a) => a.id === "addr_city");
      const addresses = exists
        ? s.addresses.map((a) => (a.id === "addr_city" ? addr : a))
        : [addr, ...s.addresses];
      return { addresses, activeAddressId: "addr_city" };
    }),

  setSearchedAddress: (label, line1, loc) =>
    set((s) => {
      const addr: Address = { id: "addr_search", label, line1, location: loc, isDefault: false };
      const exists = s.addresses.some((a) => a.id === "addr_search");
      const addresses = exists
        ? s.addresses.map((a) => (a.id === "addr_search" ? addr : a))
        : [addr, ...s.addresses];
      return { addresses, activeAddressId: "addr_search" };
    }),
  setPreferredPlatform: (id) => set({ preferredPlatform: id }),

  distanceToMiles: (loc) => distanceMiles(get().activeAddress().location, loc),
  quoteContext: (loc) => ({
    isPeak: get().isPeak,
    tipCents: get().tipCents,
    distanceMiles: distanceMiles(get().activeAddress().location, loc),
    minuteOfDay: minuteOfDayNow(),
    memberOf: get().memberOfMap(),
  }),

  addPriceAlert: (a) => set((s) => ({ priceAlerts: [a, ...s.priceAlerts] })),
  removePriceAlert: (id) =>
    set((s) => ({ priceAlerts: s.priceAlerts.filter((a) => a.id !== id) })),

  setDataMode: (m) => set({ dataMode: m }),
  setWebviewDemo: (v) => set({ webviewDemo: v }),
  setTheme: (t) => set({ theme: t }),
  setTip: (cents) => set({ tipCents: cents }),
  setPeak: (v) => set({ isPeak: v }),
  toggleNotifications: () => set((s) => ({ notifications: !s.notifications })),
  toggleDietary: (tag) =>
    set((s) => ({
      dietary: s.dietary.includes(tag)
        ? s.dietary.filter((d) => d !== tag)
        : [...s.dietary, tag],
    })),
}));

// ---- persistence: write a stable slice on every relevant change ----
useStore.subscribe((s) => {
  const slice: PersistedSlice = {
    signedIn: s.signedIn,
    isGuest: s.isGuest,
    userName: s.userName,
    connections: s.connections,
    memberships: s.memberships,
    browserLinked: s.browserLinked,
    addresses: s.addresses,
    activeAddressId: s.activeAddressId,
    orders: s.orders,
    priceAlerts: s.priceAlerts,
    theme: s.theme,
    tipCents: s.tipCents,
    notifications: s.notifications,
    dietary: s.dietary,
    recentSearches: s.recentSearches,
    favorites: s.favorites,
    dataMode: s.dataMode,
    webviewDemo: s.webviewDemo,
    preferredPlatform: s.preferredPlatform,
  };
  localRepo.save(slice);
});

export const currentRoute = (s: State): Route => s.stack[s.stack.length - 1];
export const newOrderId = () => `order_${Date.now()}_${Math.floor(Math.random() * 1e4)}`;
export const newId = (p: string) => `${p}_${Date.now()}_${Math.floor(Math.random() * 1e4)}`;
