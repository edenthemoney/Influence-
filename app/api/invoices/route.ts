import { NextRequest } from 'next/server';
import { assertSameOrigin, clientIp, rateLimit, sessionFromRequest } from '@/lib/invoice/access';
import { InvoiceRequestError } from '@/lib/invoice/errors';
import { invoiceError, invoiceJson, siteOrigin } from '@/lib/invoice/http';
import { createInvoice } from '@/lib/invoice/service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    assertSameOrigin(req);
    const tier = sessionFromRequest(req);
    if (!tier) throw new InvoiceRequestError('Enter your access code.', 401);
    rateLimit(`create:${clientIp(req)}`, 20, 60 * 60 * 1000);
    const raw = await req.text();
    if (raw.length > 80_000) throw new InvoiceRequestError('That invoice is too large.', 413);
    const body = JSON.parse(raw) as unknown;
    const created = await createInvoice(body, tier);
    const origin = siteOrigin(req);
    const url = `${origin}/invoice/v/${created.token}`;
    return invoiceJson({
      token: created.token,
      url,
      pdfUrl: `${origin}/api/invoices/${created.token}/pdf`,
      payUrl: created.view.payUrl,
      invoice: created.view,
    });
  } catch (error) {
    if (error instanceof SyntaxError) {
      return invoiceJson({ error: 'Check the invoice and try again.' }, 400);
    }
    return invoiceError(error);
  }
}
