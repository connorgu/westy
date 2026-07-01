# Westy autonomous build — progress

Loop protocol: one task per iteration, verify (tsc + vitest + build + preview screenshot), then continue.
Guardrails: no scraping; no third-party passwords; prices "estimated"; engine/adapters intact; original branding.

## Backlog
- [x] 1. Lazy per-city catalog generation — boot 207ms (was eager 10k); nearest city built on demand + memoized; consumers (seeded provider, search, dish-compare, profile, adapter) moved off the eager array. Verified: feed renders, no console errors, 10,020 still counted.
- [x] 2. City-aware "by location" — Home shows "Deliver now to {city}" + "Featured in {city}"; city-picker bottom-sheet (25 cities + "use my location" geolocation); `setCity` action. Verified: switching to New York changed header + feed to NYC restaurants, no console errors.
- [x] 3. Provider-backed Search + Dish-compare — both fetch via getProvider(dataMode).nearby() (debounced), with skeleton/empty/error states; restaurants + dishes derived from provider results. Verified: "Pizza" → 27 restaurants; "Margherita" dish → 27 spots ranked; no console errors. (Preview screenshot tool glitches on the larger DOM; DOM state verified directly.)
- [x] 4. Comparison-matrix visual pass — option cards now have ★ rating pills and a "+$X vs cheapest" delta; winner card + itemized breakdown + unavailable path intact. Verified screenshot: Uber Eats winner $24.58, Postmates +$3.12, Grubhub +$3.25, DoorDash N/A; no console errors.
- [~] 5. Real food photos — BLOCKED on user: chose "I'll provide a licensed key". Loop paused awaiting an image key (Google Places Photos via VITE_PLACES_KEY, or a licensed food-image CDN key). Resume Task 5 once provided.
- [x] 6. Deep-link handoff is now the DEFAULT checkout (compliant: opens platform's own site, real link only via live adapter; user signs in & pays there). Simulated WebView auto-checkout moved behind a Profile flag ("In-app auto-checkout", off by default). Step 7 shows platform sends real tracking. Also added: side-by-side Comparison Matrix table on Compare, and a "Campus Burrito Co." seed (Chicken Burrito Bowl + guac + chips). Verified full journey end-to-end; no console errors.
- [x] 7. Accessibility + PWA — added global :focus-visible keyboard outline + prefers-reduced-motion
       CSS (framer already skips animations under reduced-motion); PWA manifest + icon present
       (installable). Verified dark mode at 10k scale, no console errors.
- [x] 8. Tests + CI — added PlatformAdapter CONTRACT test (all 4 adapters: id/brand, connect cycle,
       deep-link, coherent integer-cents quote) + member-pricing engine test. 25 tests pass. Added
       .github/workflows/ci.yml (typecheck + vitest + build on push/PR). Playwright E2E deferred
       (needs browser deps in CI) — noted for a follow-up.
- [~] 9. Final QA — light/dark verified at 10k scale; deep-link block fixed (placeholder links no
       longer opened in preview). Remaining: full per-screen sweep + README refresh.

## Log
- LIVE DATA (free, no key): added OverpassProvider (OpenStreetMap) as the Live source — real nearby
  restaurants with zero signup/billing. Google Places used instead if VITE_PLACES_KEY is set. Live
  results cached so findRestaurant() resolves them in cart/compare/checkout. Profile "Live" toggle
  now always enabled. Verified: SF → real restaurants (Joyride Pizza, Coi, Tommaso's…); open → cart →
  compare works on a live restaurant. Menus/prices stay estimated; real price at platform checkout.

