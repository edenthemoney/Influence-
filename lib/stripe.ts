import Stripe from 'stripe';

function createClient() {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) {
    throw new Error('STRIPE_SECRET_KEY is not set in environment variables');
  }
  return new Stripe(key, {
    apiVersion: '2024-04-10',
    typescript: true,
  });
}

let client: Stripe | undefined;

// Construct on first use so `next build` can load route modules without a key.
// A request that actually calls Stripe still fails with the same error when the key is missing.
export const stripe: Stripe = new Proxy({} as Stripe, {
  get(_target, prop) {
    if (!client) client = createClient();
    const value = Reflect.get(client, prop, client);
    return typeof value === 'function' ? value.bind(client) : value;
  },
});

export const COMMISSION_RATE = 0.40;

export function calculateCommissionSplit(amount: number) {
  const agencyCommission = Math.round(amount * COMMISSION_RATE);
  const influencerPayout = amount - agencyCommission;
  
  return {
    total: amount,
    agencyCommission,
    influencerPayout,
    agencyPercentage: COMMISSION_RATE * 100,
    influencerPercentage: (1 - COMMISSION_RATE) * 100,
  };
}
