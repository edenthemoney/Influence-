import { NextRequest } from 'next/server';
import {
  accessAvailability,
  assertSameOrigin,
  authenticateCode,
  clearSessionCookie,
  clientIp,
  cookieSecure,
  rateLimit,
  sessionFromRequest,
  setSessionCookie,
} from '@/lib/invoice/access';
import { invoiceError, invoiceJson } from '@/lib/invoice/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const tier = sessionFromRequest(req);
  const availability = accessAvailability();
  return invoiceJson({
    authenticated: Boolean(tier),
    tier,
    configured: availability.configured,
  });
}

export async function POST(req: NextRequest) {
  try {
    assertSameOrigin(req);
    rateLimit(`login:${clientIp(req)}`, 8, 15 * 60 * 1000);
    const body = await req.json().catch(() => ({}));
    const code = typeof body.code === 'string' ? body.code : '';
    const availability = accessAvailability();
    if (!availability.configured) {
      return invoiceJson({ error: 'Invoices are not enabled on this site yet.' }, 503);
    }
    const tier = authenticateCode(code);
    if (!tier) return invoiceJson({ error: 'That code is not valid.' }, 401);
    const res = invoiceJson({ ok: true, tier });
    setSessionCookie(res, tier, cookieSecure(req));
    return res;
  } catch (error) {
    return invoiceError(error);
  }
}

export async function DELETE(req: NextRequest) {
  try {
    assertSameOrigin(req);
    const res = invoiceJson({ ok: true });
    clearSessionCookie(res, cookieSecure(req));
    return res;
  } catch (error) {
    return invoiceError(error);
  }
}
