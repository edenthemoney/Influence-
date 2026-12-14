import type { Metadata } from 'next';
import Link from 'next/link';
import { EVENT } from '@/lib/jan28/event';

export const metadata: Metadata = {
  title: { absolute: "You're on the list | Influence Connect" },
  robots: { index: false, follow: false },
};

export default function SuccessPage({ searchParams }: { searchParams: { rsvp?: string } }) {
  const rsvp = searchParams.rsvp === 'ladies';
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
      <h1 className="mt-8 font-display text-[40px] font-bold leading-none text-[#f4efe6]">
        {rsvp ? "You're on the list." : "You're in."}
      </h1>
      <p className="mt-4 text-[17px] font-bold leading-relaxed text-[#f4efe6]">
        {rsvp
          ? 'Your RSVP is saved. First drink is free. Show your name at the door.'
          : 'If checkout completed, your Stripe receipt is on its way. Show it with your name at the door.'}
      </p>
      <a
        href={EVENT.calendarFile}
        download="influence-connect-jan28.ics"
        className="mt-8 flex min-h-14 w-full items-center justify-center bg-[#c9a96e] px-4 text-center text-[16px] font-black uppercase tracking-[0.1em] text-[#0b0a08]"
      >
        Add to calendar
      </a>
      <Link
        href="/jan28"
        className="mt-3 flex min-h-14 w-full items-center justify-center border border-[#c9a96e] px-4 text-center text-[16px] font-black uppercase tracking-[0.1em] text-[#c9a96e]"
      >
        Back to tickets
      </Link>
    </main>
  );
}
