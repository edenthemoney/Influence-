'use client';
import { useEffect, useState } from 'react';
import { PAYMENT_LINK_URL } from '@/lib/dec16/payment-link';
import ShareButton from './share-button';
import { SHOW_QR_ON_PAGE } from '@/lib/dec16/share-options';

export const PERKS_LINE =
  'Every ticket includes a free drink or appetizer and an entry to win $1,000 in brand ambassador services (your first month of marketing free). Bringing a lady guest? She gets in free, with a drink or appetizer too.';
export const PERKS_LINE_STICKY_A =
  'Every ticket: a free drink or appetizer + an entry to win $1,000 in brand ambassador services (first month of marketing free).';
export const PERKS_LINE_STICKY_B =
  'Bringing a lady guest? She gets in free, with a drink or appetizer too.';

const gold =
  'flex min-h-14 touch-manipulation items-center justify-center bg-[#c9a96e] px-3 text-center text-[#0b0a08]';

export function TicketButton({
  className = '',
  tabIndex,
}: {
  className?: string;
  tabIndex?: number;
}) {
  return (
    <a
      href={PAYMENT_LINK_URL}
      tabIndex={tabIndex}
      className={`${gold} w-full min-h-[64px] flex-col gap-1 py-2.5 ${className}`}
    >
      <span className="text-[17px] font-black uppercase leading-none tracking-[0.12em]">
        Entry · $75&nbsp;&nbsp;→
      </span>
      <span className="text-[14px] font-bold leading-tight tracking-normal normal-case">
        Free drink or appetizer + $1K drawing entry
      </span>
    </a>
  );
}

export function PerksLine({ className = '', children = PERKS_LINE }: { className?: string; children?: string }) {
  return (
    <p className={`text-[15px] font-bold leading-snug text-[#f4efe6] ${className}`}>
      {children}
    </p>
  );
}

export function HeroButtons() {
  return (
    <div id="hero-cta" className="px-5 pb-4">
      <TicketButton />
      <PerksLine className="mt-2.5 text-center" />
      <ShareButton className="mt-3" />
    </div>
  );
}

export function StickyBar() {
  const [heroOff, setHeroOff] = useState(false);
  const [formVisible, setFormVisible] = useState(false);
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    const hero = document.querySelector('#hero-cta a');
    const form = document.getElementById('rsvp');
    // Show the bar whenever the hero Entry button is off screen: below the fold on load (short iPhone/Instagram viewports) or scrolled past.
    const io1 = new IntersectionObserver(([e]) => setHeroOff(e.intersectionRatio < 0.98), { threshold: [0, 0.98, 1] });
    const io2 = new IntersectionObserver(([e]) => setFormVisible(e.isIntersecting), { rootMargin: '0px 0px -10% 0px' });
    if (hero) io1.observe(hero);
    if (form) io2.observe(form);
    const fin = (e: FocusEvent) => setFocused(!!(e.target as HTMLElement)?.closest?.('input,textarea,select'));
    const fout = () => setFocused(false);
    document.addEventListener('focusin', fin);
    document.addEventListener('focusout', fout);
    return () => { io1.disconnect(); io2.disconnect(); document.removeEventListener('focusin', fin); document.removeEventListener('focusout', fout); };
  }, []);

  // Keep the first-screen flyer and subtitle ending above this panel (never half-covered).
  useEffect(() => {
    const root = document.querySelector('.ic-tickets') as HTMLElement | null;
    const bar = document.querySelector('[data-testid="sticky-bar"]') as HTMLElement | null;
    if (!root || !bar) return;
    const apply = () => {
      const h = bar.offsetHeight;
      if (h > 0) root.style.setProperty('--ic-sticky-h', `${h}px`);
    };
    apply();
    const ro = new ResizeObserver(apply);
    ro.observe(bar);
    window.addEventListener('resize', apply);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', apply);
    };
  }, []);

  const show = heroOff && !formVisible && !focused;
  return (
    <div
      data-testid="sticky-bar"
      aria-hidden={!show}
      className={`fixed inset-x-0 bottom-0 z-40 border-t border-[#c9a96e]/40 bg-black px-3 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] transition-transform duration-300 ${show ? 'translate-y-0' : 'pointer-events-none translate-y-full'}`}
    >
      <div className="mx-auto max-w-[440px]">
        <div className="mb-2 text-center">
          <p className="text-[15px] font-bold leading-snug text-[#f4efe6]">{PERKS_LINE_STICKY_A}</p>
          <p className="mt-1 text-[15px] font-bold leading-snug text-[#c9a96e]">{PERKS_LINE_STICKY_B}</p>
        </div>
        <TicketButton tabIndex={show ? 0 : -1} />
        <p className="mt-2 text-center text-[12px] font-bold uppercase tracking-[0.12em] text-[#f4efe6]/80">Wed Dec 16 · 4–7 PM · Serena, Mizner Park</p>
      </div>
    </div>
  );
}

/** Scan-or-tap QR: the image is wrapped in a link to the same Stripe checkout as the Entry button. */
export function TicketQr({ className = '' }: { className?: string }) {
  if (!SHOW_QR_ON_PAGE) return null;
  return (
    <a
      href={PAYMENT_LINK_URL}
      data-testid="ticket-qr"
      className={`mx-auto flex w-fit touch-manipulation items-center gap-4 border border-[#c9a96e]/70 p-3 ${className}`}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/dec16-assets/dec16-stripe-qr.png"
        alt="QR code for the $75 Entry ticket checkout"
        width={123}
        height={123}
        decoding="async"
        className="h-[123px] w-[123px] shrink-0"
      />
      <span className="text-[15px] font-black uppercase leading-snug tracking-[0.12em] text-[#c9a96e]">
        Scan or tap
        <br />
        for tickets
        <br />
        <span className="text-[#f4efe6]">Entry · $75</span>
      </span>
    </a>
  );
}
