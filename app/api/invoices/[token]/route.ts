import { NextRequest } from 'next/server';
import { clientIp, rateLimit } from '@/lib/invoice/access';
import { invoiceError, invoiceJson } from '@/lib/invoice/http';
import { readInvoice } from '@/lib/invoice/service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest, { params }: { params: { token: string } }) {
  try {
    rateLimit(`read:${clientIp(req)}`, 120, 10 * 60 * 1000);
    const invoice = await readInvoice(params.token);
    return invoiceJson({ invoice });
  } catch (error) {
    return invoiceError(error);
  }
}
