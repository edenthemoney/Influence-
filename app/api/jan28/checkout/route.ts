import { NextResponse } from 'next/server';
import Stripe from 'stripe';
import { ticketBaseUrl } from '@/lib/dec16/influence-connect';
import { STRIPE_ACCOUNT_ID, vipPriceConfigured, vipPriceDollars } from '@/lib/jan28/config';
import { generalTierAmount, priceState, type GeneralTierId } from '@/lib/jan28/pricing';

export const dynamic = 'force-dynamic';

const TIERS = new Set(['early', 'mid', 'door', 'vip']);

/**
 * Test-mode Checkout only. Refuses a live secret and any account other than
 * acct_1TOWINLibar2Zpvv. Does not create a Payment Link. Does not touch the Dec 16 link.
 * With no test key, the page keeps the buttons disabled and this route is unused.
 */
export async function POST(req: Request) {
  const key = process.env.STRIPE_SECRET_KEY ?? '';
  if (!key.startsWith('sk_test_')) {
    return NextResponse.json({ error: 'Test checkout is not available.' }, { status: 403 });
  }

  let tier = '';
  try {
    const body = await req.json();
    tier = typeof body?.tier === 'string' ? body.tier : '';
  } catch {
    tier = '';
  }
  if (!TIERS.has(tier)) {
    return NextResponse.json({ error: 'Unknown ticket.' }, { status: 400 });
  }

  const now = priceState(new Date());
  if (now.status === 'ended') {
    return NextResponse.json({ error: 'Ticket sales have ended.' }, { status: 400 });
  }
  if (tier !== 'vip' && tier !== now.tier) {
    return NextResponse.json({ error: 'That price is not the current price.' }, { status: 400 });
  }
  if (tier === 'vip' && !vipPriceConfigured()) {
    return NextResponse.json({ error: 'VIP checkout is not available.' }, { status: 400 });
  }

  const stripe = new Stripe(key, { apiVersion: '2024-04-10' });
  try {
    const account = await stripe.accounts.retrieve();
    if (account.id !== STRIPE_ACCOUNT_ID) {
      return NextResponse.json({ error: 'Test checkout is not available.' }, { status: 403 });
    }

    const product =
      tier === 'vip'
        ? {
            cents: vipPriceDollars() * 100,
            name: 'Influence Connect · Jan 28 · VIP',
          }
        : generalTierAmount(tier as GeneralTierId);

    const base = ticketBaseUrl(req.headers, new URL(req.url).origin);
    const session = await stripe.checkout.sessions.create({
      mode: 'payment',
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: 'usd',
            unit_amount: product.cents,
            product_data: {
              name: product.name,
              metadata: { event: 'influence-connect-jan28', tier },
            },
          },
        },
      ],
      success_url: `${base}/jan28/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${base}/jan28`,
      metadata: { event: 'influence-connect-jan28', tier, account: STRIPE_ACCOUNT_ID },
    });

    if (!session.url) {
      return NextResponse.json({ error: 'Checkout could not start.' }, { status: 502 });
    }
    return NextResponse.json({ url: session.url });
  } catch {
    return NextResponse.json({ error: 'Checkout could not start.' }, { status: 502 });
  }
}
