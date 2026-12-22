'use client';

import { useEffect, useState } from 'react';
import { formatUsd } from '@/lib/invoice/money';
import type { InvoiceView } from '@/lib/invoice/types';
import InvoiceSheet from '../../InvoiceSheet';

async function fileFromPdf(pdfUrl: string, filename: string) {
  const response = await fetch(pdfUrl);
  if (!response.ok) throw new Error('pdf');
  const blob = await response.blob();
  return new File([blob], filename, { type: 'application/pdf' });
}

export default function ClientInvoice({ initial, token }: { initial: InvoiceView; token: string }) {
  const [invoice, setInvoice] = useState(initial);
  const [error, setError] = useState('');
  const pdfUrl = `/api/invoices/${token}/pdf`;
  const filename = `Influence-${invoice.number.replace(/[^A-Za-z0-9-]/g, '') || 'Invoice'}.pdf`;
  const payable = invoice.status === 'unpaid' && Boolean(invoice.payUrl);
  const amount = invoice.status === 'unpaid' ? invoice.amountDueCents : invoice.totalCents;

  useEffect(() => {
    if (invoice.mode !== 'stripe' || invoice.status === 'paid' || invoice.status === 'void') return;
    let stop = false;
    const refresh = async () => {
      try {
        const res = await fetch(`/api/invoices/${token}`, { cache: 'no-store' });
        if (!res.ok) return;
        const data = await res.json();
        if (!stop && data.invoice) setInvoice(data.invoice);
      } catch {
        // The page keeps the last confirmed invoice.
      }
    };
    const onVisible = () => {
      if (document.visibilityState === 'visible') refresh();
    };
    document.addEventListener('visibilitychange', onVisible);
    const timer = window.setInterval(refresh, 12000);
    return () => {
      stop = true;
      document.removeEventListener('visibilitychange', onVisible);
      window.clearInterval(timer);
    };
  }, [invoice.mode, invoice.status, token]);

  async function sharePdf() {
    setError('');
    try {
      const file = await fileFromPdf(pdfUrl, filename);
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: `Invoice ${invoice.number}` });
        return;
      }
      const href = URL.createObjectURL(file);
      const anchor = document.createElement('a');
      anchor.href = href;
      anchor.download = filename;
      anchor.click();
      URL.revokeObjectURL(href);
    } catch (shareError) {
      if (shareError instanceof DOMException && shareError.name === 'AbortError') return;
      setError('Could not share the PDF.');
    }
  }

  return (
    <main className="min-h-screen overflow-x-hidden bg-[#080808] px-4 py-6 pb-48 text-white md:px-8 md:pb-16">
      <div className="mx-auto w-full max-w-3xl">
        <InvoiceSheet invoice={invoice} />
        <div className="mt-4 hidden gap-3 md:grid md:grid-cols-2">
          <button type="button" onClick={sharePdf} className="min-h-14 border border-white/20 text-[16px] font-bold">Share PDF</button>
          <a href={pdfUrl} className="flex min-h-14 items-center justify-center border border-white/20 text-[16px] font-bold">Download PDF</a>
          {payable ? (
            <a href={invoice.payUrl || '#'} className="col-span-2 flex min-h-14 items-center justify-center bg-[#c9a96e] text-[18px] font-bold text-black">
              Pay now · {formatUsd(amount)}
            </a>
          ) : null}
        </div>
        {invoice.status === 'paid' ? <p className="mt-4 text-center text-[18px] font-bold text-[#c9a96e]">Paid. Thank you.</p> : null}
        {error ? <p className="mt-3 text-center text-[16px] text-[#ffb4b4]">{error}</p> : null}
        {payable ? <p className="mt-3 hidden text-center text-[15px] text-white/60 md:block">Payment opens a secure Stripe page. This invoice shows Paid after the payment completes.</p> : null}
      </div>

      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-white/10 bg-[#080808] px-4 pt-3 md:hidden" style={{ paddingBottom: 'max(12px, env(safe-area-inset-bottom))' }}>
        <div className="mb-3 grid grid-cols-2 gap-2">
          <button type="button" onClick={sharePdf} className="min-h-12 border border-white/20 text-[15px] font-bold">Share PDF</button>
          <a href={pdfUrl} className="flex min-h-12 items-center justify-center border border-white/20 text-[15px] font-bold">Download</a>
        </div>
        {payable ? (
          <a href={invoice.payUrl || '#'} className="flex min-h-14 w-full items-center justify-center bg-[#c9a96e] text-[18px] font-bold text-black">
            Pay now · {formatUsd(amount)}
          </a>
        ) : (
          <p className="py-3 text-center text-[16px] font-bold text-[#c9a96e]">{invoice.status === 'paid' ? 'Paid' : invoice.status === 'preview' ? 'Preview' : statusText(invoice)}</p>
        )}
      </div>
    </main>
  );
}

function statusText(invoice: InvoiceView) {
  if (invoice.status === 'void') return 'Void';
  if (invoice.status === 'uncollectible') return 'Closed';
  return 'Unpaid';
}
