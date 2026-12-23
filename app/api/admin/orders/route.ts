import { NextRequest, NextResponse } from 'next/server';
import { stripe } from '@/lib/stripe';
import { paidOrderFromSession } from '@/lib/orders/checkout';
import { listOrders } from '@/lib/orders/store';

export async function GET(req: NextRequest) {
  const token = process.env.ADMIN_TOKEN;
  if (!token || req.headers.get('authorization') !== `Bearer ${token}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const byId = new Map((await listOrders()).map((order) => [order.id, order]));
    try {
      const sessions = await stripe.checkout.sessions.list({ limit: 100 });
      for (const session of sessions.data) {
        if (session.payment_status === 'no_payment_required' && session.status !== 'complete') continue;
        const order = paidOrderFromSession(session);
        if (order && !byId.has(order.id)) byId.set(order.id, order);
      }
    } catch (error) {
      console.error('Admin Stripe orders fetch failed:', error);
    }
    const orders = Array.from(byId.values()).sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    return NextResponse.json({
      orders,
      count: orders.length,
      totalRevenue: orders.reduce((sum, o) => sum + o.amount, 0),
    });
  } catch (error) {
    console.error('Admin orders fetch error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch orders' },
      { status: 500 }
    );
  }
}
