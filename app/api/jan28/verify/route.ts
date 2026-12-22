import { NextResponse } from 'next/server';
import Stripe from 'stripe';
import { STRIPE_ACCOUNT_ID } from '@/lib/jan28/config';

export const dynamic = 'force-dynamic';

/**
 * Confirms a Checkout Session was paid on acct_1TOWINLibar2Zpvv.
 * Missing key, wrong account, missing session, or unpaid status all fail closed.
 * This reads a session. It does not create products, prices, or payment links.
 */
export async function GET(req: Request) {
  const sessionId = new URL(req.url).searchParams.get('session_id')?.trim() ?? '';
  if (!/^cs_(test|live)_[A-Za-z0-9]+$/.test(sessionId)) {
    return NextResponse.json({ verified: false }, { status: 400 });
  }

  const key = process.env.STRIPE_SECRET_KEY ?? '';
  if (!key) {
    return NextResponse.json({ verified: false }, { status: 503 });
  }

  try {
    const stripe = new Stripe(key, { apiVersion: '2024-04-10' });
    const account = await stripe.accounts.retrieve();
    if (account.id !== STRIPE_ACCOUNT_ID) {
      return NextResponse.json({ verified: false }, { status: 403 });
    }
    const session = await stripe.checkout.sessions.retrieve(sessionId);
    if (session.payment_status !== 'paid') {
      return NextResponse.json({ verified: false });
    }
    const amount = typeof session.amount_total === 'number' ? session.amount_total / 100 : null;
    return NextResponse.json({
      verified: true,
      value: amount,
      currency: (session.currency || 'usd').toUpperCase(),
    });
  } catch {
    return NextResponse.json({ verified: false }, { status: 502 });
  }
}
