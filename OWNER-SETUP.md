# Westy → Production: what the owner must provide

The app ships today on **free/no-key** sources (OpenStreetMap for live restaurants + address
geocoding, synthetic menus/estimates, compliant deep-link handoff). To reach full production v1,
you (the owner) must supply the accounts/keys and apply to the programs below. Everything is
**stubbed behind config** — the app degrades gracefully without them and upgrades automatically once
set. **Nothing is faked or scraped.**

## 1. API keys (set in environment; never commit)
Copy `.env.example` → `.env.local` (dev) / set in hosting (prod):

| Var | Purpose | Free tier? | Status in code |
|-----|---------|-----------|----------------|
| `VITE_PLACES_KEY` | Google Places (New): real restaurants **+ real photos** | Generous monthly free, then pay-per-call | `GoogleProvider` ready; falls back to free OSM/Overpass |
| `VITE_MAPS_KEY` | Address autocomplete + static map thumbnails (Google/Mapbox) | Yes | Currently uses **free Nominatim**; swap to keyed provider for scale |
| `AUTH_SECRET`, OAuth client IDs | Auth.js (magic link / Google / Apple / passkeys) | Yes | Pending backend (slice D/E) |
| `DATABASE_URL`, `REDIS_URL` | Postgres + Redis (persistence, quote cache) | Yes (managed free tiers) | Pending backend |
| `STRIPE_*` | Westy+ subscription (test mode until launch) | Yes | Stub |
| `RESEND_API_KEY` | Transactional email | Yes | Stub |
| `POSTHOG_KEY`, `SENTRY_DSN` | Analytics/flags + error tracking | Yes | Stub |
| `BUTTON_*` / partner keys | Affiliate deep-links + order attribution | — | Stub (`PartnerAdapter` seam) |

## 2. Hosting (provision accounts)
- **Web:** Vercel. **API:** Render or Fly.io. **DB:** managed Postgres (Neon/Supabase/Render).
  **Cache:** managed Redis (Upstash). Three envs: dev / staging / prod with separate secrets.

## 3. The "one-tap, pre-filled cart → just confirm" checkout (business step, not code)
True pre-filled checkout is **only** available through official integrations. Apply to:
- **Button** (usebutton.com) — compliant native deep-links + attribution + affiliate revenue into
  DoorDash/Uber Eats. Fastest real step; still opens the restaurant (not full pre-fill) but monetized.
- **Uber Eats** and **DoorDash** partner/ordering programs — for store-specific, cart-bearing links.
- **Aggregators** (Olo, Chowly, Deliverect) — hold these integrations for restaurant brands.

Once any deal is signed, implement a `PartnerAdapter` that conforms to the existing `PlatformAdapter`
interface and returns a cart-bearing deep link (or places the order via the partner API). It drops in
with **zero UI/engine changes**; until then the app uses the compliant deep-link handoff.

## 4. Legal (before launch)
- Privacy Policy + Terms of Service (review by counsel).
- Cookie consent; GDPR/CCPA data export + delete (wired with the backend).
- Keep the "estimated prices / prices may vary / not affiliated" disclaimers (already in the UI).
- Validate the experimental in-app WebView auto-checkout's ToS posture before ever enabling it.

## What works WITHOUT any of the above (today)
Real restaurants + addresses near any location (OpenStreetMap, free), the comparison engine,
distance-based fees/ETAs, member pricing, price alerts, preferred-app one-tap, and the compliant
deep-link handoff to the native ordering app. Add the keys/partnerships above to light up real
photos, accounts, payments, analytics, and true pre-filled checkout.
