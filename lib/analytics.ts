// GA4 (Google Analytics 4) config + tiny event helpers.
// Leave GA4_MEASUREMENT_ID empty ('') to turn GA4 off: every helper below no-ops.
// NEXT_PUBLIC_GA4_ID (build-time env) overrides the constant if ever set.
export const GA4_MEASUREMENT_ID: string = process.env.NEXT_PUBLIC_GA4_ID || 'G-4TZDM682NV';

const PRODUCTION_HOSTS = new Set([
  'influence.management',
  'www.influence.management',
  'influencecreators.marketing',
  'www.influencecreators.marketing',
  'influencemodels.agency',
  'www.influencemodels.agency',
]);

declare global {
  interface Window { gtag?: (...args: any[]) => void; }
}

/** GA4 only on the live hosts. Previews and localhost stay out of the property. */
export function ga4Allowed(): boolean {
  if (typeof window === 'undefined') return false;
  return PRODUCTION_HOSTS.has(window.location.hostname);
}

export function trackEvent(name: string, params: Record<string, unknown> = {}) {
  try {
    if (!GA4_MEASUREMENT_ID || !ga4Allowed() || typeof window.gtag !== 'function') return;
    window.gtag('event', name, { ...params, send_to: GA4_MEASUREMENT_ID });
  } catch {}
}

/** Successful client lead/contact/booking form submit. `source` is the form's save-lead source. */
export function trackLead(source: string, extra: Record<string, unknown> = {}) {
  trackEvent('generate_lead', { lead_source: source, ...extra });
}
