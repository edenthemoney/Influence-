'use client';

import { useEffect, useMemo, useState } from 'react';
import { BRAND, DEFAULT_TERMS } from '@/lib/invoice/brand';
import { addDaysIso, suggestInvoiceNumber, todayIsoET } from '@/lib/invoice/dates';
import { formatUsd, lineAmountCents, moneyToCents } from '@/lib/invoice/money';
import type { InvoiceLine, InvoiceView } from '@/lib/invoice/types';
import InvoiceSheet from './InvoiceSheet';

type LineDraft = { id: string; description: string; quantity: string; unitPrice: string };
type Tier = 'stripe' | 'preview';

type Created = {
  url: string;
  pdfUrl: string;
  payUrl: string | null;
  invoice: InvoiceView;
};

const field = 'mt-2 w-full min-w-0 border border-white/15 bg-[#101010] px-4 py-3.5 text-[16px] text-white outline-none focus:border-[#c9a96e]';
const label = 'block text-[13px] font-bold tracking-[0.14em] text-white/70';

function newLine(): LineDraft {
  return { id: crypto.randomUUID(), description: '', quantity: '1', unitPrice: '' };
}

function parseQty(value: string): number | null {
  if (!/^\d+(\.\d{0,2})?$/.test(value) || value.endsWith('.')) return null;
  const qty = Number(value);
  if (!Number.isFinite(qty) || qty <= 0 || qty > 9999) return null;
  return qty;
}

function parsePrice(value: string): number | null {
  const cleaned = value.replace(/[$,\s]/g, '');
  if (!/^\d+(\.\d{0,2})?$/.test(cleaned) || cleaned.endsWith('.')) return null;
  const price = Number(cleaned);
  if (!Number.isFinite(price) || price <= 0) return null;
  return price;
}

async function sharePdf(pdfUrl: string, filename: string, title: string) {
  const response = await fetch(pdfUrl);
  if (!response.ok) throw new Error('pdf');
  const blob = await response.blob();
  const file = new File([blob], filename, { type: 'application/pdf' });
  if (navigator.canShare?.({ files: [file] })) {
    await navigator.share({ files: [file], title });
    return;
  }
  const href = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = href;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(href);
}

export default function InvoiceStudio() {
  const today = useMemo(() => todayIsoET(), []);
  const [ready, setReady] = useState(false);
  const [configured, setConfigured] = useState(true);
  const [tier, setTier] = useState<Tier | null>(null);
  const [code, setCode] = useState('');
  const [gateError, setGateError] = useState('');
  const [gateBusy, setGateBusy] = useState(false);

  const [clientName, setClientName] = useState('');
  const [clientEmail, setClientEmail] = useState('');
  const [clientBusiness, setClientBusiness] = useState('');
  const [clientPhone, setClientPhone] = useState('');
  const [invoiceNumber, setInvoiceNumber] = useState('');
  const [issueDate, setIssueDate] = useState(today);
  const [dueDate, setDueDate] = useState(addDaysIso(today, 14));
  const [creatorName, setCreatorName] = useState('');
  const [notes, setNotes] = useState('');
  const [terms, setTerms] = useState(DEFAULT_TERMS);
  const [lines, setLines] = useState<LineDraft[]>([newLine()]);
  const [panel, setPanel] = useState<'form' | 'preview'>('form');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [created, setCreated] = useState<Created | null>(null);
  const [copied, setCopied] = useState(false);
  const [idempotencyKey, setIdempotencyKey] = useState(() => crypto.randomUUID());

  useEffect(() => {
    setInvoiceNumber(suggestInvoiceNumber());
    fetch('/api/invoices/session')
      .then((res) => res.json())
      .then((data) => {
        setConfigured(Boolean(data.configured));
        if (data.authenticated && (data.tier === 'stripe' || data.tier === 'preview')) setTier(data.tier);
      })
      .catch(() => setConfigured(true))
      .finally(() => setReady(true));
  }, []);

  const previewLines: InvoiceLine[] = [];
  for (const line of lines) {
    const quantity = parseQty(line.quantity);
    const price = parsePrice(line.unitPrice);
    if (!line.description.trim() || quantity == null || price == null) continue;
    try {
      const unitAmountCents = moneyToCents(price);
      previewLines.push({
        description: line.description.trim(),
        quantity,
        unitAmountCents,
        amountCents: lineAmountCents(quantity, unitAmountCents),
      });
    } catch {
      // Incomplete prices stay out of the running total.
    }
  }
  const totalCents = previewLines.reduce((sum, line) => sum + line.amountCents, 0);
  const preview: InvoiceView = {
    mode: 'preview',
    status: 'unpaid',
    number: invoiceNumber,
    issueDate,
    dueDate,
    creatorName,
    clientName,
    clientEmail,
    clientBusiness,
    clientPhone,
    lines: previewLines,
    totalCents,
    amountDueCents: totalCents,
    amountPaidCents: 0,
    notes,
    terms,
    payUrl: null,
  };

  async function unlock(event: React.FormEvent) {
    event.preventDefault();
    setGateError('');
    setGateBusy(true);
    try {
      const res = await fetch('/api/invoices/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code }),
      });
      const data = await res.json();
      if (!res.ok) {
        setGateError(data.error || 'That code is not valid.');
        return;
      }
      setTier(data.tier);
      setCode('');
    } catch {
      setGateError('Could not check the code. Try again.');
    } finally {
      setGateBusy(false);
    }
  }

  async function signOut() {
    await fetch('/api/invoices/session', { method: 'DELETE' });
    setTier(null);
    setCreated(null);
  }

  function updateLine(id: string, patch: Partial<LineDraft>) {
    setLines((current) => current.map((line) => (line.id === id ? { ...line, ...patch } : line)));
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res = await fetch('/api/invoices', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          clientName,
          clientEmail,
          clientBusiness,
          clientPhone,
          invoiceNumber,
          issueDate,
          dueDate,
          creatorName,
          notes,
          terms,
          idempotencyKey,
          lines: lines.map((line) => ({
            description: line.description,
            quantity: parseQty(line.quantity),
            unitPrice: parsePrice(line.unitPrice),
          })),
        }),
      });
      const data = await res.json();
      if (res.status === 401) {
        setTier(null);
        setGateError(data.error || 'Enter your access code.');
        return;
      }
      if (!res.ok) {
        setPanel('form');
        setError(data.error || 'Could not create the invoice.');
        return;
      }
      setCreated({
        url: data.url,
        pdfUrl: data.pdfUrl,
        payUrl: data.payUrl,
        invoice: data.invoice,
      });
      setPanel('form');
      window.scrollTo(0, 0);
    } catch {
      setError('Could not create the invoice. Try again.');
    } finally {
      setBusy(false);
    }
  }

  function another() {
    setCreated(null);
    setInvoiceNumber(suggestInvoiceNumber());
    setIdempotencyKey(crypto.randomUUID());
    setLines([newLine()]);
    setNotes('');
    setClientName('');
    setClientEmail('');
    setClientBusiness('');
    setClientPhone('');
    setError('');
    setPanel('form');
  }

  if (!ready) {
    return <main className="min-h-screen bg-[#080808]" />;
  }

  if (!tier) {
    return (
      <main className="min-h-screen bg-[#080808] px-5 py-16 text-white">
        <form onSubmit={unlock} className="mx-auto w-full max-w-md">
          <p className="text-[28px] font-bold tracking-[0.22em] text-[#c9a96e]">INFLUENCE</p>
          <h1 className="mt-8 text-[32px] font-bold leading-tight">Invoice</h1>
          {configured ? (
            <>
              <label className={`${label} mt-8`} htmlFor="access-code">Access code</label>
              <input
                id="access-code"
                value={code}
                onChange={(event) => setCode(event.target.value)}
                autoComplete="off"
                autoCapitalize="off"
                autoCorrect="off"
                spellCheck={false}
                className={field}
              />
              {gateError ? <p className="mt-4 text-[16px] text-[#ffb4b4]">{gateError}</p> : null}
              <button
                type="submit"
                disabled={gateBusy || !code.trim()}
                className="mt-6 min-h-14 w-full bg-[#c9a96e] px-6 text-[16px] font-bold text-black disabled:opacity-50"
              >
                {gateBusy ? 'Checking…' : 'Continue'}
              </button>
            </>
          ) : (
            <p className="mt-6 text-[18px] leading-relaxed text-white/80">Invoices are not enabled on this site yet.</p>
          )}
        </form>
      </main>
    );
  }

  const filename = `Influence-${(created?.invoice.number || invoiceNumber).replace(/[^A-Za-z0-9-]/g, '')}.pdf`;

  return (
    <main className="min-h-screen overflow-x-hidden bg-[#080808] text-white">
      <header className="flex items-center justify-between px-5 py-5 md:px-10">
        <p className="text-[18px] font-bold tracking-[0.22em] text-[#c9a96e]">INFLUENCE</p>
        <button type="button" onClick={signOut} className="min-h-11 px-2 text-[15px] font-semibold text-white/70">
          Sign out
        </button>
      </header>

      <div className="mx-auto grid w-full max-w-6xl gap-8 px-4 pb-48 md:grid-cols-2 md:px-8 md:pb-16">
        <div className={panel === 'preview' ? 'hidden md:block' : 'block'}>
          <h1 className="px-1 text-[32px] font-bold leading-tight">Invoice</h1>
          {tier === 'preview' ? (
            <p className="mt-3 px-1 text-[16px] leading-relaxed text-white/75">
              Preview only. These invoices are not billed through Stripe.
            </p>
          ) : null}

          {created ? (
            <section className="mt-6 border border-[#c9a96e]/50 bg-[#101010] p-5">
              <h2 className="text-[22px] font-bold">Invoice ready</h2>
              <p className="mt-2 text-[16px] leading-relaxed text-white/75">Send the client link, or share the PDF.</p>
              <div className="mt-4 grid grid-cols-2 gap-3">
                <button
                  type="button"
                  className="min-h-12 bg-[#c9a96e] px-3 text-[15px] font-bold text-black"
                  onClick={async () => {
                    await navigator.clipboard.writeText(created.url);
                    setCopied(true);
                  }}
                >
                  {copied ? 'Copied' : 'Copy link'}
                </button>
                <a href={created.url} className="flex min-h-12 items-center justify-center border border-white/20 px-3 text-center text-[15px] font-bold">
                  Open invoice
                </a>
                <button
                  type="button"
                  className="min-h-12 border border-white/20 px-3 text-[15px] font-bold"
                  onClick={() => sharePdf(created.pdfUrl, filename, `Invoice ${created.invoice.number}`).catch(() => setError('Could not share the PDF.'))}
                >
                  Share PDF
                </button>
                <a href={created.pdfUrl} className="flex min-h-12 items-center justify-center border border-white/20 px-3 text-[15px] font-bold">
                  Download PDF
                </a>
              </div>
              <button type="button" onClick={another} className="mt-4 min-h-12 w-full text-[16px] font-bold text-[#c9a96e]">
                New invoice
              </button>
            </section>
          ) : (
            <form onSubmit={submit} className="mt-6 space-y-5 px-1">
              <div>
                <label className={label} htmlFor="client-name">Client name</label>
                <input id="client-name" value={clientName} onChange={(e) => setClientName(e.target.value)} autoComplete="name" className={field} />
              </div>
              <div>
                <label className={label} htmlFor="client-email">Client email</label>
                <input id="client-email" type="email" inputMode="email" autoComplete="email" value={clientEmail} onChange={(e) => setClientEmail(e.target.value)} className={field} />
              </div>
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                <div>
                  <label className={label} htmlFor="client-business">Business <span className="font-semibold normal-case tracking-normal text-white/45">optional</span></label>
                  <input id="client-business" autoComplete="organization" value={clientBusiness} onChange={(e) => setClientBusiness(e.target.value)} className={field} />
                </div>
                <div>
                  <label className={label} htmlFor="client-phone">Phone <span className="font-semibold normal-case tracking-normal text-white/45">optional</span></label>
                  <input id="client-phone" type="tel" inputMode="tel" autoComplete="tel" value={clientPhone} onChange={(e) => setClientPhone(e.target.value)} className={field} />
                </div>
              </div>
              <div>
                <label className={label} htmlFor="invoice-number">Invoice number</label>
                <input id="invoice-number" value={invoiceNumber} onChange={(e) => setInvoiceNumber(e.target.value.toUpperCase())} autoCapitalize="characters" autoCorrect="off" spellCheck={false} className={field} />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className={label} htmlFor="issue-date">Issue date</label>
                  <input id="issue-date" type="date" value={issueDate} onChange={(e) => setIssueDate(e.target.value)} className={field} style={{ colorScheme: 'dark' }} />
                </div>
                <div>
                  <label className={label} htmlFor="due-date">Due date</label>
                  <input id="due-date" type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} className={field} style={{ colorScheme: 'dark' }} />
                </div>
              </div>
              <div>
                <label className={label} htmlFor="creator-name">Creator</label>
                <input id="creator-name" value={creatorName} onChange={(e) => setCreatorName(e.target.value)} autoComplete="name" className={field} />
              </div>

              <div className="space-y-4">
                {lines.map((line, index) => {
                  const quantity = parseQty(line.quantity);
                  const price = parsePrice(line.unitPrice);
                  let amount = '—';
                  if (quantity != null && price != null) {
                    try {
                      amount = formatUsd(lineAmountCents(quantity, moneyToCents(price)));
                    } catch {
                      amount = '—';
                    }
                  }
                  return (
                    <fieldset key={line.id} className="border border-white/10 p-4">
                      <legend className="px-1 text-[13px] font-bold tracking-[0.14em] text-white/55">LINE {index + 1}</legend>
                      <label className={label} htmlFor={`desc-${line.id}`}>Description</label>
                      <input id={`desc-${line.id}`} value={line.description} onChange={(e) => updateLine(line.id, { description: e.target.value })} className={field} />
                      <div className="mt-4 grid grid-cols-[1fr_1fr_auto] items-end gap-3">
                        <div>
                          <label className={label} htmlFor={`qty-${line.id}`}>Qty</label>
                          <input id={`qty-${line.id}`} inputMode="decimal" value={line.quantity} onChange={(e) => updateLine(line.id, { quantity: e.target.value })} className={field} />
                        </div>
                        <div>
                          <label className={label} htmlFor={`rate-${line.id}`}>Rate</label>
                          <input id={`rate-${line.id}`} inputMode="decimal" value={line.unitPrice} onChange={(e) => updateLine(line.id, { unitPrice: e.target.value })} placeholder="0.00" className={field} />
                        </div>
                        <button
                          type="button"
                          aria-label={`Remove line ${index + 1}`}
                          className="mb-1 min-h-12 min-w-12 text-[22px] text-white/60"
                          onClick={() => setLines((current) => (current.length === 1 ? [newLine()] : current.filter((item) => item.id !== line.id)))}
                        >
                          ×
                        </button>
                      </div>
                      <p className="mt-3 text-[16px] font-bold">{amount}</p>
                    </fieldset>
                  );
                })}
                <button
                  type="button"
                  className="min-h-12 w-full border border-white/20 text-[16px] font-bold"
                  onClick={() => setLines((current) => (current.length >= 20 ? current : [...current, newLine()]))}
                >
                  Add line
                </button>
              </div>

              <div>
                <label className={label} htmlFor="notes">Notes <span className="font-semibold normal-case tracking-normal text-white/45">optional</span></label>
                <textarea id="notes" value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} className={field} />
              </div>
              <div>
                <label className={label} htmlFor="terms">Terms</label>
                <textarea id="terms" value={terms} onChange={(e) => setTerms(e.target.value)} rows={3} className={field} />
              </div>
              {error ? <p className="text-[16px] text-[#ffb4b4]">{error}</p> : null}
              <button type="submit" disabled={busy} className="hidden min-h-14 w-full bg-[#c9a96e] text-[16px] font-bold text-black disabled:opacity-50 md:block">
                {busy ? 'Creating invoice…' : 'Create invoice'}
              </button>
            </form>
          )}
        </div>

        <div className={panel === 'form' ? 'hidden md:block' : 'block'}>
          <div className="md:sticky md:top-6">
            <InvoiceSheet invoice={created?.invoice || preview} />
          </div>
        </div>
      </div>

      {!created ? (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-white/10 bg-[#080808]/95 px-4 pt-3 backdrop-blur md:hidden" style={{ paddingBottom: 'max(12px, env(safe-area-inset-bottom))' }}>
          <div className="mb-3 flex gap-2">
            <button type="button" onClick={() => { setPanel('form'); window.scrollTo(0, 0); }} className={`min-h-11 flex-1 text-[15px] font-bold ${panel === 'form' ? 'bg-white text-black' : 'text-white/70'}`}>Form</button>
            <button type="button" onClick={() => { setPanel('preview'); window.scrollTo(0, 0); }} className={`min-h-11 flex-1 text-[15px] font-bold ${panel === 'preview' ? 'bg-white text-black' : 'text-white/70'}`}>Preview</button>
          </div>
          <div className="flex items-center gap-3">
            <p className="min-w-0 flex-1 text-[18px] font-bold" aria-live="polite">{formatUsd(created ? 0 : totalCents)}</p>
            <button
              type="button"
              disabled={busy}
              onClick={(event) => submit(event as unknown as React.FormEvent)}
              className="min-h-14 flex-1 bg-[#c9a96e] px-4 text-[16px] font-bold text-black disabled:opacity-50"
            >
              {busy ? 'Creating…' : 'Create invoice'}
            </button>
          </div>
        </div>
      ) : (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-white/10 bg-[#080808] px-4 py-3 md:hidden" style={{ paddingBottom: 'max(12px, env(safe-area-inset-bottom))' }}>
          <div className="flex gap-2">
            <button type="button" onClick={() => setPanel('form')} className={`min-h-11 flex-1 text-[15px] font-bold ${panel === 'form' ? 'text-[#c9a96e]' : 'text-white/60'}`}>Details</button>
            <button type="button" onClick={() => setPanel('preview')} className={`min-h-11 flex-1 text-[15px] font-bold ${panel === 'preview' ? 'text-[#c9a96e]' : 'text-white/60'}`}>Invoice</button>
          </div>
        </div>
      )}
      <p className="sr-only">{BRAND.legalName}</p>
    </main>
  );
}
