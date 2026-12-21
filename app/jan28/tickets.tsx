'use client';

import { useEffect, useState } from 'react';
import { VIP_SEATS } from '@/lib/jan28/event';
import { trackEvent } from '@/lib/analytics';
import { priceState, type CheckoutTier, type GeneralTierId, type PriceState } from '@/lib/jan28/pricing';

type Urls = Record<CheckoutTier, string | null>;

const LADDER: { tier: GeneralTierId; dollars: number; when: string }[] = [
  { tier: 'early', dollars: 35, when: 'Through Sun Dec 27, 11:59 PM ET' },
  { tier: 'mid', dollars: 49, when: 'Mon Dec 28 through Sun Jan 10, 11:59 PM ET' },
  { tier: 'door', dollars: 75, when: 'Mon Jan 11 through Thu Jan 28, 8:00 PM ET' },
];

const goldBtn =
  'flex min-h-16 w-full touch-manipulation flex-col items-center justify-center gap-1 bg-[#c9a96e] px-3 py-2.5 text-center text-[#0b0a08]';

export default function Tickets({
  urls,
  testMode,
  vipDollars,
  vipPriceSet,
}: {
  urls: Urls;
  testMode: boolean;
  vipDollars: number;
  vipPriceSet: boolean;
}) {
  const [state, setState] = useState<PriceState>(() => priceState(new Date()));
  const [ticketsVisible, setTicketsVisible] = useState(false);
  const [formVisible, setFormVisible] = useState(false);
  const [focused, setFocused] = useState(false);
  const [busy, setBusy] = useState<CheckoutTier | null>(null);
  const [error, setError] = useState('');
  const showBar = !ticketsVisible && !formVisible && !focused;

  useEffect(() => {
    setState(priceState(new Date()));
  }, []);

  useEffect(() => {
    const root = document.querySelector('.j28') as HTMLElement | null;
    const bar = document.querySelector('[data-testid="sticky-bar"]') as HTMLElement | null;
    if (!root || !bar) return;
    const apply = () => {
      const h = bar.offsetHeight;
      if (h > 0) root.style.setProperty('--j28-sticky', `${h}px`);
    };
    apply();
    const ro = new ResizeObserver(apply);
    ro.observe(bar);
    window.addEventListener('resize', apply);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', apply);
    };
  }, [state.status]);

  useEffect(() => {
    const tickets = document.getElementById('tickets');
    const form = document.getElementById('rsvp');
    const ioTickets = new IntersectionObserver(([e]) => setTicketsVisible(e.isIntersecting), {
      rootMargin: '0px 0px -110px 0px',
      threshold: 0.2,
    });
    const ioForm = new IntersectionObserver(([e]) => setFormVisible(e.isIntersecting), { rootMargin: '0px 0px -8% 0px' });
    if (tickets) ioTickets.observe(tickets);
    if (form) ioForm.observe(form);
    const fin = (e: FocusEvent) => {
      if ((e.target as HTMLElement)?.closest?.('input,textarea,select')) setFocused(true);
    };
    const fout = (e: FocusEvent) => {
      const next = e.relatedTarget as HTMLElement | null;
      if (!next?.closest?.('input,textarea,select')) setFocused(false);
    };
    document.addEventListener('focusin', fin);
    document.addEventListener('focusout', fout);
    return () => {
      ioTickets.disconnect();
      ioForm.disconnect();
      document.removeEventListener('focusin', fin);
      document.removeEventListener('focusout', fout);
    };
  }, []);

  function trackCheckout(tier: CheckoutTier, value: number) {
    trackEvent('begin_checkout', {
      event_category: 'tickets',
      tier,
      value,
      currency: 'USD',
    });
  }

  async function startTest(tier: CheckoutTier) {
    if (busy) return;
    trackCheckout(tier, tier === 'vip' ? vipDollars : openValue());
    setError('');
    setBusy(tier);
    try {
      const res = await fetch('/api/jan28/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tier }),
      });
      const data = (await res.json().catch(() => null)) as { url?: string; error?: string } | null;
      if (!res.ok || !data?.url) {
        setError(data?.error || 'Checkout could not start.');
        setBusy(null);
        return;
      }
      window.location.assign(data.url);
    } catch {
      setError('Checkout could not start.');
      setBusy(null);
    }
  }

  const open = state.status === 'open' ? state : null;
  function openValue() {
    return state.status === 'open' ? state.dollars : 0;
  }

  return (
    <>
      <section id="tickets" data-testid="price-ladder" className="px-5 pb-8 pt-6" aria-labelledby="price-heading">
        <h2 id="price-heading" className="text-[15px] font-bold uppercase tracking-[0.14em] text-[#c9a96e]">
          Gentlemen
        </h2>
        {open ? (
          <>
            <p className="mt-3 text-[64px] font-black leading-none tracking-[-0.03em] text-[#c9a96e]">${open.dollars}</p>
            <p className="mt-2 text-[20px] font-black uppercase tracking-[0.08em] text-[#f4efe6]">{open.label}</p>
            <p className="mt-1 text-[17px] font-bold leading-snug text-[#f4efe6]">Through {open.through.replace(/^Through /, '')}</p>
            {open.next && (
              <p className="mt-2 text-[17px] font-bold leading-snug text-[#c9a96e]">
                Next: ${open.next.dollars} on {open.next.starts}
              </p>
            )}
            <ul className="mt-4 space-y-2">
              {LADDER.map((row) => {
                const current = row.tier === open.tier;
                return (
                  <li key={row.tier} className={`text-[16px] font-bold leading-snug ${current ? 'text-[#f4efe6]' : 'text-[#f4efe6]/70'}`}>
                    <span className={current ? 'text-[#c9a96e]' : ''}>${row.dollars}{current ? ' · current' : ''}</span>
                    <span className="mt-0.5 block">{row.when}</span>
                  </li>
                );
              })}
            </ul>
            <div className="mt-5">
              <BuyButton
                tier={open.tier}
                label={`Gentlemen · $${open.dollars}`}
                url={urls[open.tier]}
                testMode={testMode}
                busy={busy === open.tier}
                onTest={() => startTest(open.tier)}
                onCheckout={() => trackCheckout(open.tier, open.dollars)}
              />
            </div>
          </>
        ) : (
          <p className="mt-3 text-[22px] font-black leading-snug text-[#f4efe6]">This event has ended.</p>
        )}

        <div className="mt-8 border border-[#c9a96e] px-4 py-4" data-testid="vip-tier">
          <p className="text-[15px] font-bold uppercase tracking-[0.14em] text-[#c9a96e]">VIP · Limited to {VIP_SEATS}</p>
          {vipPriceSet && <p className="mt-2 text-[56px] font-black leading-none text-[#c9a96e]">${vipDollars}</p>}
          <p className="mt-2 text-[17px] font-bold leading-snug text-[#f4efe6]">30-minute session with Eden. Includes the gentlemen ticket.</p>
          {open && vipPriceSet && (
            <div className="mt-4">
              <BuyButton
                tier="vip"
                label={`VIP · $${vipDollars}`}
                url={urls.vip}
                testMode={testMode}
                busy={busy === 'vip'}
                onTest={() => startTest('vip')}
                onCheckout={() => trackCheckout('vip', vipDollars)}
              />
            </div>
          )}
        </div>

        {testMode && open && (
          <p className="mt-3 text-center text-[15px] font-bold text-[#c9a96e]">Test checkout. No live charge.</p>
        )}
        {error && (
          <p role="alert" className="mt-3 text-center text-[16px] font-bold text-[#f4efe6]">{error}</p>
        )}
        <p className="mt-4 text-center text-[16px] font-bold leading-snug text-[#f4efe6]">
          <a href="#rsvp" className="underline underline-offset-4">Ladies RSVP free</a>
        </p>
      </section>

      <div
        data-testid="sticky-bar"
        aria-hidden={!showBar}
        className={`fixed inset-x-0 bottom-0 z-40 border-t border-[#c9a96e]/50 bg-black px-3 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] transition-transform duration-300 ${showBar ? 'translate-y-0' : 'pointer-events-none translate-y-full'}`}
      >
        <div className="mx-auto max-w-[440px]">
          {open ? (
            <BuyButton
              tier={open.tier}
              label={`Gentlemen · $${open.dollars}`}
              url={urls[open.tier]}
              testMode={testMode}
              busy={busy === open.tier}
              onTest={() => startTest(open.tier)}
              onCheckout={() => trackCheckout(open.tier, open.dollars)}
              tabIndex={showBar ? 0 : -1}
            />
          ) : (
            <p className="py-3 text-center text-[17px] font-black text-[#f4efe6]">This event has ended.</p>
          )}
        </div>
      </div>
    </>
  );
}

function BuyButton({
  tier,
  label,
  url,
  testMode,
  busy,
  onTest,
  onCheckout,
  tabIndex,
}: {
  tier: CheckoutTier;
  label: string;
  url: string | null;
  testMode: boolean;
  busy: boolean;
  onTest: () => void;
  onCheckout: () => void;
  tabIndex?: number;
}) {
  if (url) {
    return (
      <a href={url} tabIndex={tabIndex} data-testid={`buy-${tier}`} className={goldBtn} onClick={onCheckout}>
        <span className="text-[18px] font-black uppercase leading-none tracking-[0.08em]">{label} →</span>
      </a>
    );
  }
  if (testMode) {
    return (
      <button type="button" tabIndex={tabIndex} data-testid={`buy-${tier}`} disabled={busy} onClick={onTest} className={`${goldBtn} disabled:opacity-60`}>
        <span className="text-[18px] font-black uppercase leading-none tracking-[0.08em]">{busy ? 'Opening checkout…' : `${label} →`}</span>
        <span className="text-[14px] font-bold normal-case tracking-normal">Test mode</span>
      </button>
    );
  }
  return (
    <button type="button" tabIndex={tabIndex} data-testid={`buy-${tier}`} disabled className="flex min-h-16 w-full cursor-not-allowed touch-manipulation flex-col items-center justify-center gap-1 border-2 border-[#c9a96e] bg-black px-3 py-2.5 text-center text-[#c9a96e]" aria-disabled="true">
      <span className="text-[18px] font-black uppercase leading-none tracking-[0.08em]">{label}</span>
      <span className="text-[15px] font-bold normal-case tracking-normal text-[#f4efe6]">Checkout not connected</span>
    </button>
  );
}
