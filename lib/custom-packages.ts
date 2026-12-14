// Custom package builder: single source of truth for the /build page and the
// server-side quote check. Every price here is PROPOSED and waiting on approval.
// Change prices here only; the page and the API both read this file.

export type Billing = 'monthly' | 'one-time';

export interface MenuOption {
  id: string;
  label: string; // short, shown on the chip
  price: number; // USD, whole dollars
}

export interface MenuItem {
  id: string;
  group: 'core' | 'standalone' | 'upgrade';
  name: string;
  billing: Billing;
  unit: string; // shown next to the price
  price: number; // base price (or price of the first option)
  includes: string; // one plain line
  standalone: boolean; // can be bought without a core monthly plan
  /** Pick one of these instead of a single price (e.g. half day / full day). */
  options?: MenuOption[];
  /** Quantity stepper (creators, blocks, packs). */
  qty?: { min: number; max: number; label: string };
  /** Percentage upgrades are priced off the monthly content subtotal. */
  percentOfMonthly?: number;
  minPrice?: number;
}

export const PRICING_STATUS = 'PROPOSED' as const;

export const RULES = {
  /** Lowest monthly plan that can check out. */
  monthlyFloor: 2500,
  /** Minimum term for monthly plans, in months. */
  minTermMonths: 3,
  /** Nothing on the site is priced under this. */
  priceAnchorMin: 450,
  /** Bundle discount on the monthly subtotal (core + monthly upgrades). Highest tier wins. */
  bundleDiscounts: [
    { minCoreServices: 3, percent: 10 },
    { minCoreServices: 2, percent: 5 },
  ],
  refundWindowDays: 7,
};

export const CHECKOUT_TERMS = [
  'Bookings are paid 100% upfront at checkout.',
  'No refunds within 7 days of your booked date.',
  'Monthly plans bill each month in advance, 3-month minimum, then month to month with 30 days notice.',
];

export const MENU: MenuItem[] = [
  // ── Core monthly services ──
  {
    id: 'ambassador', group: 'core', name: 'Brand Ambassadors', billing: 'monthly', unit: 'per creator / mo',
    price: 1750, standalone: true, qty: { min: 1, max: 10, label: 'Creators' },
    includes: 'A dedicated creator: 2 reels, 1 collab post and 6 story frames a month.',
  },
  {
    id: 'campaign', group: 'core', name: 'Creator Campaign', billing: 'monthly', unit: 'per month',
    price: 2500, standalone: true,
    includes: '3 creators launch together each month: 1 reel and stories each.',
  },
  {
    id: 'content', group: 'core', name: 'Monthly Content & Reels', billing: 'monthly', unit: 'per month',
    price: 1950, standalone: true,
    includes: 'One half-day content shoot a month: 4 edited reels for your page plus raw clips.',
  },
  {
    id: 'ugc-monthly', group: 'core', name: 'UGC for Ads', billing: 'monthly', unit: 'per 4 videos / mo',
    price: 950, standalone: true, qty: { min: 1, max: 10, label: 'Blocks of 4' },
    includes: '4 ad-ready creator videos a month for your site and organic social.',
  },
  {
    id: 'social', group: 'core', name: 'Social Management', billing: 'monthly', unit: 'per month',
    price: 1500, standalone: true,
    includes: 'Calendar, captions, posting and replies on Instagram and TikTok, 12 posts a month.',
  },
  {
    id: 'venue', group: 'core', name: 'Venue & Event Promotion', billing: 'monthly', unit: 'per month',
    price: 2500, standalone: true,
    includes: '2 creators at your venue 4 nights a month, posting stories each night.',
  },

  // ── Standalone or add-on (one-time) ──
  {
    id: 'event-staffing', group: 'standalone', name: 'Event Staffing & Appearances', billing: 'one-time', unit: 'per event',
    price: 760, standalone: true,
    options: [
      { id: '2', label: '2 creators', price: 760 },
      { id: '3', label: '3 creators', price: 1140 },
      { id: '5', label: '5 creators', price: 1900 },
    ],
    includes: 'Styled creators at your event for 4 hours.',
  },
  {
    id: 'event-activation', group: 'standalone', name: 'Event Activation', billing: 'one-time', unit: 'per event',
    price: 2500, standalone: true,
    includes: '3 ambassadors host for 3 hours, plus a same-night recap reel and stories.',
  },
  {
    id: 'music-video', group: 'standalone', name: 'Music Video Models', billing: 'one-time', unit: 'per shoot',
    price: 450, standalone: true,
    options: [
      { id: 'featured', label: 'Featured', price: 450 },
      { id: 'lead', label: 'Lead', price: 950 },
      { id: 'ensemble', label: 'Ensemble', price: 1950 },
    ],
    includes: 'Featured: 1 model, half day. Lead: full day. Ensemble: 3 models, full day.',
  },
  {
    id: 'shoot', group: 'standalone', name: 'Photo or Commercial Shoot', billing: 'one-time', unit: 'per model',
    price: 600, standalone: true,
    options: [
      { id: 'half', label: 'Half day', price: 600 },
      { id: 'full', label: 'Full day', price: 1200 },
      { id: 'actor-half', label: 'Actor half day', price: 750 },
    ],
    qty: { min: 1, max: 10, label: 'Models' },
    includes: 'Camera-ready talent on set, with web and social usage included.',
  },
  {
    id: 'crew', group: 'standalone', name: 'Photo + Video Crew', billing: 'one-time', unit: 'per session',
    price: 450, standalone: true,
    options: [
      { id: '2hr', label: '2 hours', price: 450 },
      { id: '4hr', label: '4 hours', price: 850 },
    ],
    includes: 'Photographer and videographer, edited photos and video delivered.',
  },
  {
    id: 'ugc-pack', group: 'standalone', name: 'UGC 3-Pack', billing: 'one-time', unit: 'per pack',
    price: 750, standalone: true, qty: { min: 1, max: 10, label: 'Packs' },
    includes: '3 creator videos with different hooks, 2 revisions each.',
  },

  // ── Upgrades on a monthly plan ──
  {
    id: 'extra-reel', group: 'upgrade', name: 'Extra Reels', billing: 'monthly', unit: 'per reel / mo',
    price: 750, standalone: false, qty: { min: 1, max: 10, label: 'Reels' },
    includes: 'More reels each month from your creators.',
  },
  {
    id: 'extra-creator', group: 'upgrade', name: 'Extra Campaign Creator', billing: 'monthly', unit: 'per creator / mo',
    price: 750, standalone: false, qty: { min: 1, max: 10, label: 'Creators' },
    includes: 'Add a creator to your monthly campaign: 1 reel and stories.',
  },
  {
    id: 'ad-usage', group: 'upgrade', name: 'Paid Ad Usage Rights', billing: 'monthly', unit: '+25% / 30 days',
    price: 0, percentOfMonthly: 25, minPrice: 450, standalone: false,
    includes: 'Run your creator content as paid ads, renewed every 30 days.',
  },
  {
    id: 'exclusivity', group: 'upgrade', name: 'Category Exclusivity', billing: 'monthly', unit: '+20% / mo',
    price: 0, percentOfMonthly: 20, minPrice: 450, standalone: false,
    includes: 'Your creators do not promote a competing business in your area.',
  },
];

export const GROUPS: { id: MenuItem['group']; title: string; note: string }[] = [
  { id: 'core', title: 'Monthly services', note: 'Mix any of these into one monthly plan.' },
  { id: 'standalone', title: 'Book once', note: 'On their own or added to your plan.' },
  { id: 'upgrade', title: 'Plan upgrades', note: 'Added to a monthly plan.' },
];

export interface Selection {
  id: string;
  qty?: number;
  option?: string;
}

export interface QuoteLine {
  id: string;
  name: string;
  detail: string;
  billing: Billing;
  amount: number;
}

export interface Quote {
  lines: QuoteLine[];
  monthlySubtotal: number;
  discountPercent: number;
  discount: number;
  monthlyTotal: number;
  oneTimeTotal: number;
  coreCount: number;
  hasMonthly: boolean;
  belowFloor: boolean;
  upgradesWithoutPlan: string[];
}

const clampQty = (item: MenuItem, qty?: number) => {
  if (!item.qty) return 1;
  const n = Math.round(Number(qty) || item.qty.min);
  return Math.min(item.qty.max, Math.max(item.qty.min, n));
};

/** Round to the nearest $5 so totals read cleanly. */
const round5 = (n: number) => Math.round(n / 5) * 5;

/** Pure pricing math. Used by the page and re-run on the server, so client prices are never trusted. */
export function buildQuote(selections: Selection[]): Quote {
  const picked = selections
    .map((s) => ({ s, item: MENU.find((m) => m.id === s.id) }))
    .filter((x): x is { s: Selection; item: MenuItem } => !!x.item);

  const lines: QuoteLine[] = [];
  for (const { s, item } of picked) {
    if (item.percentOfMonthly) continue; // priced after the content subtotal
    const qty = clampQty(item, s.qty);
    const opt = item.options?.find((o) => o.id === s.option) || item.options?.[0];
    const unitPrice = opt ? opt.price : item.price;
    const parts = [opt?.label, item.qty ? qty + ' × ' + item.qty.label.toLowerCase() : ''].filter(Boolean);
    lines.push({ id: item.id, name: item.name, detail: parts.join(' · '), billing: item.billing, amount: unitPrice * qty });
  }

  const coreCount = picked.filter((x) => x.item.group === 'core').length;
  const contentMonthly = lines.filter((l) => l.billing === 'monthly').reduce((a, l) => a + l.amount, 0);

  for (const { item } of picked) {
    if (!item.percentOfMonthly) continue;
    const amount = Math.max(item.minPrice || 0, round5((contentMonthly * item.percentOfMonthly) / 100));
    lines.push({ id: item.id, name: item.name, detail: '+' + item.percentOfMonthly + '%', billing: 'monthly', amount });
  }

  const monthlySubtotal = lines.filter((l) => l.billing === 'monthly').reduce((a, l) => a + l.amount, 0);
  const tier = RULES.bundleDiscounts.find((d) => coreCount >= d.minCoreServices);
  const discountPercent = tier ? tier.percent : 0;
  const discount = round5((monthlySubtotal * discountPercent) / 100);
  const monthlyTotal = monthlySubtotal - discount;
  const oneTimeTotal = lines.filter((l) => l.billing === 'one-time').reduce((a, l) => a + l.amount, 0);
  const hasMonthly = coreCount > 0;
  const upgradesWithoutPlan = hasMonthly ? [] : picked.filter((x) => !x.item.standalone).map((x) => x.item.name);

  return {
    lines, monthlySubtotal, discountPercent, discount, monthlyTotal, oneTimeTotal, coreCount, hasMonthly,
    belowFloor: hasMonthly && monthlyTotal < RULES.monthlyFloor,
    upgradesWithoutPlan,
  };
}

export const usd = (n: number) => '$' + n.toLocaleString('en-US');
