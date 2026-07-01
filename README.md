# Westy 🥡

**Search once, order for less.** Westy compares the *total* cost of a food order across
DoorDash, Uber Eats, Grubhub and Postmates — items, delivery, service fees, surge, taxes
and promos — then surfaces the cheapest option and hands you off to check out.

This is a fully working, end-to-end **demoable MVP** running on realistic mock data. No
real delivery-platform API access is required (and none exists for consumer ordering — see
[Legal & architecture notes](#legal--architecture-notes)).

> Built as a **mobile-framed web app** (Vite + React + TypeScript) so it previews instantly
> in the browser. The architecture — a swappable `PlatformAdapter` interface, a pure
> comparison engine, integer-cents money, and a token-based design system — ports directly to
> React Native / Expo.

## Realism upgrade (v1)

The estimates feel alive instead of static:

- **Distance-based pricing** — every restaurant has real SF coordinates; delivery fees and ETAs
  scale with the great-circle distance from your delivery address (`src/lib/geo.ts`).
- **Time-of-day surge** — busyness ramps at lunch & dinner peaks and modulates delivery/service
  fees; a manual "peak" toggle forces it high (`busynessAt` in `feeSchedules.ts`).
- **Rotating promos & availability** — each platform's promo rotates over the day and a
  platform can be "temporarily unavailable" — all deterministic per (restaurant, platform,
  time-bucket), so results are stable short-term but evolve.
- **Address management + geolocation** — saved addresses (Home/Work) and "use my location"
  (browser Geolocation); the active address drives distance everywhere.
- **Dish mode** — compare a single dish's cheapest delivered total across every spot & app.
- **Real filters** — sort by best/top-rated/closest, plus free-delivery and dietary filters
  that actually filter.
- **Price alerts** — save a cart and get watched for a target price (live-recomputed).
- **In-app browser checkout** (`src/screens/Checkout.tsx`) — a faithful simulation of the
  WebView model: platform-branded in-app browser chrome → **one-time secure login** (Face ID;
  Westy never sees the password) → **membership auto-detection** (DashPass / Uber One / Grubhub+
  with member pricing applied + price-drop animation) → **automated cart injection** ("Optimizing
  your cart…") → a native-feeling checkout with saved card & address → **Place order** → success.
  Log in once; the session persists (`browserLinked`) so future orders skip login. The iOS
  reference (`WKWebView`) lives in `native/AggregatorCheckoutViewController.swift`.
  ⚠️ Automating a platform's session likely conflicts with its ToS — see that file's header.
- **Member pricing** — engine applies DashPass/Uber One/Grubhub+ benefits (free delivery over a
  min, reduced service fee) per platform; comparison shows member badges and "→ member price at
  checkout" hints.
- **Persistence** — accounts, connections, memberships, browser session, addresses, orders,
  alerts and prefs persist via a `PersistedRepo` interface (localStorage today; swap to the
  Westy API later — `src/lib/persist.ts`).
- **PWA** — installable web app manifest + icon; **disclaimers** ("estimated", "prices may vary
  at checkout", "not affiliated") on every comparison.
- **Expanded catalog** — 27 restaurants across 12 SF neighborhoods, geodistributed, many on
  multiple apps at different prices.

- **Checkout = compliant deep-link handoff (default)** — `src/screens/Handoff.tsx` opens the chosen
  platform's own checkout (you sign in & pay there; Westy never sees your password/card), then shows
  that the platform's native app sends the real confirmation + driver tracking. The simulated in-app
  WebView auto-checkout is **behind a Profile flag, off by default** (it would conflict with platform
  ToS). Only a live adapter's real universal link is actually opened; placeholder links never navigate.
- **Comparison Matrix** — a side-by-side table (Food / Fees, tax & delivery / Est. total per app,
  cheapest highlighted) sits atop the ranked option cards.
- **Quality** — `src/**/*.test.ts`: pure-engine unit tests + a PlatformAdapter **contract test** (all
  adapters), 25 tests total; `.github/workflows/ci.yml` runs typecheck + tests + build on push/PR.
  Keyboard `:focus-visible` outlines + `prefers-reduced-motion` support; installable PWA.

> Next phase (per the upgrade plan): real backend (Fastify + Postgres + Redis), Auth.js
> sessions, server-side quoting + caching, observability, Playwright E2E, and real food photos
> (awaiting a licensed image key). The persistence and data-provider interfaces above are already
> shaped for that swap.

## Quick start

```bash
npm install
npm run dev        # open the printed localhost URL
```

Other scripts:

```bash
npm run build      # typecheck + production build
npm run test       # vitest — comparison/promo engine unit tests
npm run typecheck  # tsc --noEmit
```

## Try the flow

1. **Get started** → send magic link (mocked) or **Continue as guest**.
2. **Connect** one or more delivery apps (simulated OAuth — no real credentials).
3. **Search** a dish / restaurant / cuisine, open a restaurant, build a cart.
4. **Compare** — see every connected app priced side-by-side, fully itemized, cheapest first.
5. **Order on [Platform]** → mocked handoff → order success with your savings.
6. **Orders** tracks total saved; **Profile** manages connections, theme (light/dark), and more.

## How it works

```
UI (screens)  ─►  Comparison engine (pure)  ─►  PlatformAdapter (per platform)
                         ▲                              │
                         └──────── Money (cents) ───────┘
```

- **`src/platform-adapters/`** — the `PlatformAdapter` interface + four `MockAdapter`s, each
  with a distinct fee schedule, promo rule and surge behaviour (`feeSchedules.ts`). An
  `AdapterRegistry` exposes only *connected* platforms.
- **`src/engine/`** — `quoteCart()` builds a fully itemized, integer-cents quote for one
  platform; `buildComparison()` ranks quotes (total → ETA → rating) and computes savings.
  Pure and deterministic — covered by `engine.test.ts`.
- **`src/mock-data/`** — 13 restaurants across cuisines, many listed on multiple platforms at
  different prices so the cheapest option genuinely varies by cart.
- **`src/design-system` + `src/index.css`** — centralized tokens (color, type scale, spacing,
  radius, shadow) with full light **and** dark palettes.
- **`src/store/`** — Zustand store for navigation, auth, connections, cart, orders, settings.

### Platform personalities (mock)

| Platform   | Item markup | Delivery | Service | Promo                  | Surge |
|------------|-------------|----------|---------|------------------------|-------|
| DoorDash   | lowest      | $1.99    | 15%     | —                      | 1.25× |
| Uber Eats  | +8%         | $1.49    | 10%     | 20% off items (≤$8)    | 1.60× |
| Grubhub    | +5%         | $2.99    | 8%      | Free delivery over $25 | 1.15× |
| Postmates  | +4%         | $3.49    | 9%      | $5 off $20+            | 1.20× |

## Swapping a mock adapter for a real one

Every platform implements `PlatformAdapter` (`src/platform-adapters/types.ts`). To go live for
a platform, implement that interface against an **official** API / deep link and register it in
`registry.ts`. **No UI or engine changes are required** — the comparison engine only sees
normalized `PlatformQuote`s. Checkout is a **deep-link handoff** (`buildHandoffDeepLink`), so
Westy never places the order itself or stores third-party credentials.

## Legal & architecture notes

- DoorDash, Uber Eats, Grubhub and Postmates do **not** offer public **consumer-ordering**
  APIs. Their developer programs are merchant/logistics-facing.
- Storing users' third-party logins (credential aggregation) **violates those platforms' Terms
  of Service** and is a serious security/legal liability. Westy deliberately does **not** do
  this — connections are simulated, and the design assumes official integrations + deep-link
  handoff for any real version.
- All prices here are simulated. Westy is an independent demo and is **not affiliated** with
  DoorDash, Uber Eats, Grubhub or Postmates.

## Tech

React 18 · TypeScript (strict) · Vite · Zustand · Framer Motion · Lucide icons · Vitest.
