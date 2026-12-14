import { NextRequest, NextResponse } from 'next/server';
import { buildQuote, MENU, type Selection } from '@/lib/custom-packages';
import { CHECKOUT_LIVE } from '@/lib/custom-packages-flags';

// Validates the lead and re-prices the package on the server from lib/custom-packages.ts.
// While CHECKOUT_LIVE is false this sends nothing, stores nothing and creates no Stripe session.
export async function POST(req: NextRequest) {
  let body: any;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Bad request' }, { status: 400 });
  }
  const selections: Selection[] = Array.isArray(body?.selections)
    ? body.selections
        .filter((s: any) => s && MENU.some((m) => m.id === s.id))
        .map((s: any) => ({ id: String(s.id), qty: Number(s.qty) || undefined, option: s.option ? String(s.option) : undefined }))
    : [];
  const lead = body?.lead || {};
  const name = String(lead.name || '').trim();
  const email = String(lead.email || '').trim();
  const phone = String(lead.phone || '').replace(/\D/g, '');
  const business = String(lead.business || '').trim();

  if (!selections.length) return NextResponse.json({ error: 'Pick at least one service.' }, { status: 400 });
  if (!name || !/.+@.+\..+/.test(email) || phone.length < 10 || !business) {
    return NextResponse.json({ error: 'Please fill in your name, email, phone and business or Instagram.' }, { status: 400 });
  }

  const quote = buildQuote(selections);
  if (quote.upgradesWithoutPlan.length) {
    return NextResponse.json({ error: 'Plan upgrades need a monthly service.' }, { status: 400 });
  }
  if (quote.belowFloor) {
    return NextResponse.json({ error: 'Monthly plans have a minimum. Add a service to continue.' }, { status: 400 });
  }

  if (!CHECKOUT_LIVE) {
    return NextResponse.json({ ok: true, preview: true, monthlyTotal: quote.monthlyTotal, oneTimeTotal: quote.oneTimeTotal });
  }

  // Wiring after approval is documented in docs/custom-package-builder.md.
  return NextResponse.json({ error: 'Checkout is not available yet.' }, { status: 503 });
}
