import { NextRequest, NextResponse } from 'next/server';
import { clientIp, rateLimit } from '@/lib/invoice/access';
import { InvoiceRequestError } from '@/lib/invoice/errors';
import { renderInvoicePdf } from '@/lib/invoice/pdf';
import { readInvoice } from '@/lib/invoice/service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest, { params }: { params: { token: string } }) {
  try {
    rateLimit(`pdf:${clientIp(req)}`, 60, 10 * 60 * 1000);
    const invoice = await readInvoice(params.token);
    const pdf = await renderInvoicePdf(invoice);
    const filename = `Influence-${invoice.number.replace(/[^A-Za-z0-9-]/g, '') || 'Invoice'}.pdf`;
    return new NextResponse(Buffer.from(pdf), {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="${filename}"`,
        'Cache-Control': 'private, no-store',
        'X-Robots-Tag': 'noindex, nofollow',
      },
    });
  } catch (error) {
    const status = error instanceof InvoiceRequestError ? error.status : 500;
    const message = error instanceof InvoiceRequestError ? error.message : 'Could not build the PDF.';
    return NextResponse.json({ error: message }, { status, headers: { 'X-Robots-Tag': 'noindex' } });
  }
}
