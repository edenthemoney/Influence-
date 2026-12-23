import type Stripe from 'stripe';

type OrderStatus = 'paid' | 'no_payment_required';

export type Order = {
  id: string;
  amount: number;
  customerEmail: string;
  customerName: string;
  status: OrderStatus;
  createdAt: string;
  brand: string;
  metadata: Stripe.Metadata | null;
  promotionType: string;
  instructions: string;
  songTitle: string;
  songLink: string;
  packageTier: string;
  influencerId: string;
};

type OrderSession = Pick<Stripe.Checkout.Session,
  'id' | 'amount_total' | 'payment_status' | 'created' | 'customer_email' | 'customer_details' | 'metadata'>;

export function paidOrderFromSession(session: OrderSession): Order | null {
  const { payment_status: status, metadata } = session;
  if (status !== 'paid' && status !== 'no_payment_required') return null;

  return {
    id: session.id,
    amount: (session.amount_total ?? 0) / 100,
    customerEmail: session.customer_email || session.customer_details?.email || metadata?.clientEmail || 'no-email',
    customerName: session.customer_details?.name || metadata?.clientName || 'N/A',
    status,
    createdAt: new Date(session.created * 1000).toISOString(),
    brand: metadata?.brand || 'influence',
    metadata,
    promotionType: metadata?.promotionType || (metadata?.packageTier ? 'business' : ''),
    instructions: metadata?.instructions || '',
    songTitle: metadata?.songTitle || '',
    songLink: metadata?.songLink || '',
    packageTier: metadata?.packageTier || metadata?.packageName || '',
    influencerId: metadata?.influencerId || '',
  };
}
