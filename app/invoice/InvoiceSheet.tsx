import { BRAND } from '@/lib/invoice/brand';
import { formatLongDate } from '@/lib/invoice/dates';
import { formatQty, formatUsd } from '@/lib/invoice/money';
import { statusLabel, type InvoiceView } from '@/lib/invoice/types';

function show(value: string, fallback: string) {
  return value.trim() ? value : fallback;
}

export default function InvoiceSheet({ invoice }: { invoice: InvoiceView }) {
  const total = invoice.status === 'unpaid' && invoice.amountDueCents > 0 ? invoice.amountDueCents : invoice.totalCents;
  const status = statusLabel(invoice.status);
  return (
    <article className="w-full max-w-full overflow-hidden bg-white text-[#161410] shadow-[0_24px_80px_rgba(0,0,0,0.35)]">
      <header className="bg-[#080808] px-5 py-8 text-center sm:px-8">
        <p className="text-[26px] font-bold tracking-[0.28em] text-[#c9a96e] sm:text-[30px]">INFLUENCE</p>
        <div className="mx-auto mt-3 h-px w-16 bg-[#c9a96e]" />
        <p className="mt-3 text-[13px] font-bold tracking-[0.22em] text-[#c9a96e] sm:text-[14px]">CREATORS MARKETING</p>
      </header>

      <div className="px-5 py-6 sm:px-8 sm:py-8">
        <div className="grid gap-6 sm:grid-cols-2">
          <div>
            <p className="text-[13px] font-bold tracking-[0.16em] text-[#c9a96e]">FROM</p>
            <p className="mt-2 text-[16px] font-bold leading-snug">{BRAND.legalName}</p>
            <p className="mt-1 text-[15px] leading-relaxed text-[#3f3a34]">
              {BRAND.city}<br />
              {BRAND.website}<br />
              {BRAND.email}<br />
              {BRAND.phone}
            </p>
          </div>
          <div>
            <p className="text-[13px] font-bold tracking-[0.16em] text-[#c9a96e]">BILL TO</p>
            <p className="mt-2 text-[16px] font-bold leading-snug break-words">{show(invoice.clientName, 'Client name')}</p>
            <p className="mt-1 text-[15px] leading-relaxed text-[#3f3a34] break-words">
              {invoice.clientBusiness ? <>{invoice.clientBusiness}<br /></> : null}
              {show(invoice.clientEmail, 'Client email')}
              {invoice.clientPhone ? <><br />{invoice.clientPhone}</> : null}
            </p>
          </div>
        </div>

        <dl className="mt-6 grid grid-cols-2 gap-px overflow-hidden border border-[#e8e2d6] bg-[#e8e2d6] sm:grid-cols-4">
          {[
            ['Invoice', show(invoice.number, '—')],
            ['Issued', invoice.issueDate ? formatLongDate(invoice.issueDate) : '—'],
            ['Due', invoice.dueDate ? formatLongDate(invoice.dueDate) : '—'],
            ['Status', status],
          ].map(([label, value]) => (
            <div key={label} className="bg-[#fbfaf7] px-3 py-3">
              <dt className="text-[13px] font-bold tracking-[0.12em] text-[#6d665c]">{label.toUpperCase()}</dt>
              <dd className="mt-1 text-[15px] font-bold leading-snug break-words">{value}</dd>
            </div>
          ))}
        </dl>

        <div className="mt-6 hidden grid-cols-[1fr_4.5rem_6.5rem_6.5rem] bg-[#080808] px-3 py-3 text-[13px] font-bold tracking-[0.14em] text-[#c9a96e] sm:grid">
          <span>DESCRIPTION</span>
          <span>QTY</span>
          <span>RATE</span>
          <span className="text-right">AMOUNT</span>
        </div>
        <div className="sm:hidden mt-6 border-b border-[#080808] pb-2 text-[13px] font-bold tracking-[0.14em] text-[#6d665c]">LINE ITEMS</div>

        {invoice.lines.length === 0 ? (
          <p className="border-b border-[#e8e2d6] py-5 text-[16px] text-[#8a8378]">Line items appear here.</p>
        ) : (
          <ul>
            {invoice.lines.map((line, index) => (
              <li key={`${line.description}-${index}`} className="border-b border-[#e8e2d6] py-4 sm:grid sm:grid-cols-[1fr_4.5rem_6.5rem_6.5rem] sm:items-start sm:px-3">
                <p className="text-[16px] font-semibold leading-snug">{line.description}</p>
                <p className="mt-1 text-[15px] text-[#3f3a34] sm:mt-0">{formatQty(line.quantity)} <span className="sm:hidden">× {formatUsd(line.unitAmountCents)}</span></p>
                <p className="hidden text-[15px] text-[#3f3a34] sm:block">{formatUsd(line.unitAmountCents)}</p>
                <p className="mt-1 text-[16px] font-bold sm:mt-0 sm:text-right">{formatUsd(line.amountCents)}</p>
              </li>
            ))}
          </ul>
        )}

        <div className="mt-5 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-[13px] font-bold tracking-[0.14em] text-[#6d665c]">CREATOR</p>
            <p className="mt-1 text-[16px] font-bold">{show(invoice.creatorName, 'Creator name')}</p>
          </div>
          <div className="min-w-[200px] border-t-2 border-[#c9a96e] pt-3 sm:text-right">
            <p className="text-[14px] text-[#6d665c]">Subtotal {formatUsd(invoice.totalCents)}</p>
            <p className="mt-1 text-[22px] font-bold leading-none">{formatUsd(total)}</p>
            <p className="mt-1 text-[13px] font-bold tracking-[0.14em] text-[#6d665c]">TOTAL</p>
          </div>
        </div>

        {invoice.notes ? (
          <section className="mt-6">
            <h2 className="text-[13px] font-bold tracking-[0.16em] text-[#c9a96e]">NOTES</h2>
            <p className="mt-2 whitespace-pre-wrap text-[15px] leading-relaxed text-[#3f3a34]">{invoice.notes}</p>
          </section>
        ) : null}
        {invoice.terms ? (
          <section className="mt-5">
            <h2 className="text-[13px] font-bold tracking-[0.16em] text-[#c9a96e]">TERMS</h2>
            <p className="mt-2 whitespace-pre-wrap text-[15px] leading-relaxed text-[#3f3a34]">{invoice.terms}</p>
          </section>
        ) : null}
        {invoice.status === 'preview' ? (
          <p className="mt-6 border border-[#c9a96e] px-4 py-3 text-[15px] font-semibold text-[#3f3a34]">Preview copy. Not a request for payment.</p>
        ) : null}
      </div>

      <footer className="bg-[#080808] px-5 py-4 text-center text-[13px] font-semibold tracking-wide text-[#c9a96e] sm:px-8">
        {BRAND.legalName} · {BRAND.website} · {BRAND.phone}
      </footer>
    </article>
  );
}
