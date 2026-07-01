import type { Cart, PlatformId } from "../types";

/**
 * Set when an OFFICIAL partner integration is configured (Uber Eats / DoorDash
 * ordering API, or an aggregator like Olo / Chowly / Deliverect). Without it,
 * true cart pre-fill is not possible and the app uses the compliant deep-link
 * hand-off. See OWNER-SETUP.md for how to apply + required credentials.
 */
export const partnerEnabled = !!import.meta.env.VITE_PARTNER_KEY;

/**
 * Returns a STORE-SPECIFIC, CART-BEARING checkout link for the platform when a
 * partner integration is configured — i.e. the user lands in the platform's
 * checkout with their exact items + modifiers ALREADY in the cart ("just
 * confirm"). Returns null without a partnership → caller falls back to the
 * deep-link hand-off (open the restaurant; user adds items there).
 *
 * A real partner build implements this server-to-server: stage the cart via the
 * partner/ordering API for the user's linked account, then return that order's
 * checkout deep link. This is intentionally a stub until a partnership is signed
 * — it drops into the existing Handoff with ZERO UI/engine changes.
 */
export function partnerCheckoutLink(_cart: Cart, _platformId: PlatformId): string | null {
  if (!partnerEnabled) return null;
  // TODO(partner): POST the cart (items + modifiers + address) to the configured
  // ordering API for the user's linked account; return the resulting checkout
  // deep link. Requires a signed partnership — see OWNER-SETUP.md.
  return null;
}
