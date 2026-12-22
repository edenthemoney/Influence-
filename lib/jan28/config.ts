// Checkout URLs and the VIP price are config. Nothing here creates a Stripe product.
// Drop a live Payment Link in after Eden approves. Leave a value empty to keep that button off.
//
//   NEXT_PUBLIC_JAN28_CHECKOUT_EARLY_URL   $35  through Dec 27, 2026, 11:59 PM ET
//   NEXT_PUBLIC_JAN28_CHECKOUT_MID_URL     $49  Dec 28, 2026 through Jan 10, 2027, 11:59 PM ET
//   NEXT_PUBLIC_JAN28_CHECKOUT_DOOR_URL    $75  Jan 11 through Jan 28, 2027, 8:00 PM ET
//   NEXT_PUBLIC_JAN28_CHECKOUT_VIP_URL     VIP
//   NEXT_PUBLIC_JAN28_VIP_PRICE_DOLLARS    defaults to 150. Not final. Approved range is 125–150.
//
// Stripe account for any charge: acct_1TOWINLibar2Zpvv. Do not point these at another account.
// The Dec 16 Payment Link is not used here.

import type { CheckoutTier } from './pricing';
import { VIP_PRICE_DEFAULT_DOLLARS } from './event';

export const STRIPE_ACCOUNT_ID = 'acct_1TOWINLibar2Zpvv';

export type { CheckoutTier };

// Read each NEXT_PUBLIC_ value by its literal name so Next.js inlines it at build time.
// A dynamic lookup (process.env[name]) is not inlined and is empty at runtime on Netlify,
// which left every buy button on "Checkout not connected".
const CHECKOUT_URLS: Record<CheckoutTier, string | undefined> = {
  early: process.env.NEXT_PUBLIC_JAN28_CHECKOUT_EARLY_URL,
  mid: process.env.NEXT_PUBLIC_JAN28_CHECKOUT_MID_URL,
  door: process.env.NEXT_PUBLIC_JAN28_CHECKOUT_DOOR_URL,
  vip: process.env.NEXT_PUBLIC_JAN28_CHECKOUT_VIP_URL,
};

function httpsUrl(raw: string | undefined): string | null {
  const value = raw?.trim() ?? '';
  if (!value) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:') return null;
    return url.toString();
  } catch {
    return null;
  }
}

export function checkoutUrl(tier: CheckoutTier): string | null {
  return httpsUrl(CHECKOUT_URLS[tier]);
}

/** True only when the VIP price env var is a positive whole number of dollars. */
export function vipPriceConfigured(): boolean {
  const raw = process.env.NEXT_PUBLIC_JAN28_VIP_PRICE_DOLLARS?.trim();
  if (!raw) return false;
  const n = Number(raw);
  return Number.isInteger(n) && n > 0;
}

export function vipPriceDollars(): number {
  const raw = process.env.NEXT_PUBLIC_JAN28_VIP_PRICE_DOLLARS?.trim();
  if (!raw) return VIP_PRICE_DEFAULT_DOLLARS;
  const n = Number(raw);
  if (!Number.isInteger(n) || n <= 0) return VIP_PRICE_DEFAULT_DOLLARS;
  return n;
}

/** True only for a test secret. A live key must never open checkout from this page. */
export function testCheckoutAvailable(): boolean {
  return (process.env.STRIPE_SECRET_KEY ?? '').startsWith('sk_test_');
}
