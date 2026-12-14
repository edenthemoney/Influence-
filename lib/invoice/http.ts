import { NextResponse } from 'next/server';
import { InvoiceRequestError } from './errors';

export function invoiceJson(body: unknown, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: {
      'Cache-Control': 'no-store',
      'X-Robots-Tag': 'noindex, nofollow',
    },
  });
}

export function invoiceError(error: unknown) {
  if (error instanceof InvoiceRequestError) {
    return invoiceJson({ error: error.message }, error.status);
  }
  console.error('Invoice request failed');
  return invoiceJson({ error: 'Something went wrong. Try again.' }, 500);
}

export function siteOrigin(req: { headers: { get(name: string): string | null } }): string {
  const host = req.headers.get('x-forwarded-host') || req.headers.get('host');
  const proto = req.headers.get('x-forwarded-proto') || 'https';
  if (host) return `${proto}://${host}`;
  return process.env.NEXT_PUBLIC_BASE_URL || 'https://influencecreators.marketing';
}
