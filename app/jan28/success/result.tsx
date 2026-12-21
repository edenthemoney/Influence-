'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { EVENT } from '@/lib/jan28/event';
import { trackEvent } from '@/lib/analytics';

type Status = 'loading' | 'rsvp' | 'paid' | 'pending';

export default function SuccessResult() {
  const params = useSearchParams();
  const rsvp = params.get('rsvp') === 'ladies';
  const sessionId = params.get('session_id')?.trim() ?? '';
  const [status, setStatus] = useState<Status>(rsvp ? 'rsvp' : 'loading');

  useEffect(() => {
    if (rsvp) return;
    if (!sessionId) {
      setStatus('pending');
      return;
    }
    let cancelled = false;
    fetch(`/api/jan28/verify?session_id=${encodeURIComponent(sessionId)}`)
      .then(async (res) => {
        const data = (await res.json().catch(() => null)) as { verified?: boolean; value?: number | null; currency?: string } | null;
        if (cancelled) return;
        if (!res.ok || !data?.verified) {
          setStatus('pending');
          return;
        }
        setStatus('paid');
        const key = `jan28_purchase_${sessionId}`;
        try {
          if (sessionStorage.getItem(key)) return;
          sessionStorage.setItem(key, '1');
        } catch {
          /* Still fire once for this page view if storage is blocked. */
        }
        trackEvent('purchase', {
          transaction_id: sessionId,
          value: typeof data.value === 'number' ? data.value : undefined,
          currency: data.currency || 'USD',
          event_category: 'tickets',
        });
      })
      .catch(() => {
        if (!cancelled) setStatus('pending');
      });
    return () => {
      cancelled = true;
    };
  }, [rsvp, sessionId]);

  const title =
    status === 'rsvp' ? "You're on the list." : status === 'paid' ? "You're in." : status === 'loading' ? 'Checking your ticket.' : 'Check your email.';
  const detail =
    status === 'rsvp'
      ? 'Your RSVP is saved. First drink is free. Show your name at the door.'
      : status === 'paid'
        ? 'Your ticket is confirmed. Your Stripe receipt is on its way. Show it with your name at the door.'
        : status === 'loading'
          ? 'Confirming this checkout.'
          : 'If you paid, your Stripe receipt is in your email. This page does not confirm a ticket until that payment is verified.';

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[480px] flex-col bg-black px-5 pb-[max(2rem,env(safe-area-inset-bottom))] pt-10 text-[#f4efe6]">
      <p className="font-display text-[40px] font-bold leading-none text-[#c9a96e]">Influence Connect</p>
      <p className="mt-3 text-[17px] font-bold leading-snug text-[#f4efe6]">
        {EVENT.dateLong}
        <br />
        {EVENT.time}
        <br />
        {EVENT.venue}, {EVENT.cityLine}
      </p>
      <h1 className="mt-8 font-display text-[40px] font-bold leading-none text-[#f4efe6]">{title}</h1>
      <p className="mt-4 text-[17px] font-bold leading-relaxed text-[#f4efe6]">{detail}</p>
      {(status === 'rsvp' || status === 'paid') && (
        <a
          href={EVENT.calendarFile}
          download="influence-connect-jan28.ics"
          className="mt-8 flex min-h-14 w-full items-center justify-center bg-[#c9a96e] px-4 text-center text-[16px] font-black uppercase tracking-[0.1em] text-[#0b0a08]"
        >
          Add to calendar
        </a>
      )}
      <Link
        href="/jan28"
        className="mt-3 flex min-h-14 w-full items-center justify-center border border-[#c9a96e] px-4 text-center text-[16px] font-black uppercase tracking-[0.1em] text-[#c9a96e]"
      >
        Back to tickets
      </Link>
    </main>
  );
}
