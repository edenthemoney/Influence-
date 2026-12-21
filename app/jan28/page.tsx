import type { Metadata } from 'next';
import Tickets from './tickets';
import RsvpForm from './rsvp-form';
import ShareButton from './share-button';
import { checkoutUrl, testCheckoutAvailable, vipPriceConfigured, vipPriceDollars, type CheckoutTier } from '@/lib/jan28/config';
import { EVENT, PERKS } from '@/lib/jan28/event';
import { priceState } from '@/lib/jan28/pricing';

const TITLE = `${EVENT.headline} — Jan 28`;
const DESCRIPTION =
  `Influence Connect, the first of 2027. ${EVENT.dateLong}, ${EVENT.time} at Serena Pastificio, 301 Plaza Real, Mizner Park, Boca Raton. Hosted by Deseray Marie. Gentlemen $35 through Dec 27, then $49, then $75. Ladies RSVP free.`;

const SHARE_IMAGE = 'https://influencecreators.marketing/jan28-assets/influence-connect-jan28-post-clean.png';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: { absolute: `${TITLE} | Influence` },
  description: DESCRIPTION,
  robots:
    (process.env.NEXT_PUBLIC_DEPLOY_CONTEXT || 'production') === 'production'
      ? { index: true, follow: true }
      : { index: false, follow: false },
  alternates: { canonical: EVENT.shareUrl },
  openGraph: {
    title: TITLE,
    description: `Thu, Jan 28, 2027, ${EVENT.time} at Serena Pastificio, Mizner Park, Boca Raton. Hosted by Deseray Marie.`,
    url: EVENT.shareUrl,
    type: 'website',
    images: [
      {
        url: SHARE_IMAGE,
        width: 1080,
        height: 1350,
        type: 'image/png',
        alt: `Influence Connect, Thu Jan 28, ${EVENT.time}, Serena Pastificio, Boca Raton, hosted by Deseray Marie`,
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: TITLE,
    description: `Thu, Jan 28, 2027, ${EVENT.time}. Serena Pastificio, Mizner Park, Boca Raton. Hosted by Deseray Marie.`,
    images: [SHARE_IMAGE],
  },
};

const AMBASSADORS = ['Genesis', 'Seahra', 'Kat', 'Ferrari', 'Alisha'];

const label = 'text-[15px] font-bold uppercase tracking-[0.14em] text-[#c9a96e]';

export default function Jan28Page() {
  const tiers: CheckoutTier[] = ['early', 'mid', 'door', 'vip'];
  const urls = Object.fromEntries(tiers.map((tier) => [tier, checkoutUrl(tier)])) as Record<CheckoutTier, string | null>;
  const now = priceState(new Date());
  const eventJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Event',
    name: `${EVENT.name}: ${EVENT.headline}`,
    description: DESCRIPTION,
    startDate: EVENT.startDate,
    endDate: EVENT.endDate,
    eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
    eventStatus: 'https://schema.org/EventRescheduled',
    previousStartDate: '2026-12-16T16:00:00-05:00',
    image: [SHARE_IMAGE],
    location: {
      '@type': 'Place',
      name: EVENT.venue,
      address: {
        '@type': 'PostalAddress',
        streetAddress: EVENT.street,
        addressLocality: 'Boca Raton',
        addressRegion: 'FL',
        postalCode: '33432',
        addressCountry: 'US',
      },
    },
    organizer: { '@type': 'Person', name: EVENT.host },
    offers: [
      { '@type': 'Offer', name: 'Ladies & Brand Ambassadors RSVP', price: '0', priceCurrency: 'USD', availability: 'https://schema.org/InStock', url: EVENT.shareUrl },
      {
        '@type': 'Offer',
        name: 'Gentlemen',
        price: now.status === 'open' ? String(now.dollars) : '75',
        priceCurrency: 'USD',
        availability: now.status === 'open' ? 'https://schema.org/InStock' : 'https://schema.org/SoldOut',
        url: EVENT.shareUrl,
        priceValidUntil: EVENT.endDate,
      },
    ],
  };

  return (
    <main className="mx-auto min-h-dvh w-full max-w-[480px] bg-black pb-[env(safe-area-inset-bottom)] text-[#f4efe6]">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(eventJsonLd) }} />

      <section className="j28-screen" aria-label="Influence Connect" data-testid="first-screen">
        <div className="j28-flyer">
          <img
            src={EVENT.postImage}
            alt={`Influence Connect flyer. Thu Jan 28, ${EVENT.time}, Serena Pastificio, Mizner Park, Boca Raton. Hosted by Deseray Marie.`}
            width={1080}
            height={1350}
            fetchPriority="high"
            decoding="async"
          />
        </div>
        <div className="j28-facts" data-testid="event-facts">
          <p className="font-display text-[28px] font-bold leading-none tracking-[0.02em] text-[#c9a96e]">Influence Connect</p>
          <p className="mt-1 text-[15px] font-bold uppercase tracking-[0.12em] text-[#c9a96e]">{EVENT.kicker}</p>
          <p className="mt-2 text-[18px] font-black leading-snug text-[#f4efe6]">
            {EVENT.dateShort} · {EVENT.time}
          </p>
          <p className="mt-1 text-[17px] font-bold leading-snug text-[#f4efe6]">
            {EVENT.venue} · {EVENT.area}, Boca Raton
          </p>
          <p className="mt-1 text-[15px] font-bold uppercase tracking-[0.1em] text-[#c9a96e]">Hosted by {EVENT.host}</p>
          <p className="mt-1 text-[15px] font-bold text-[#f4efe6]/80">{EVENT.movedFrom}</p>
        </div>
      </section>

      <header className="px-5 pb-2 pt-6">
        <h1 className="font-display text-[34px] font-bold leading-[1.05] text-[#f4efe6]">
          Meet the Right
          <span className="mt-1 block text-[40px] leading-[0.95] tracking-[0.01em] text-[#c9a96e]">Brand Ambassadors</span>
          <span className="mt-1 block text-[28px]">for Your Business</span>
        </h1>
        <p className="mt-4 text-[17px] font-bold leading-relaxed text-[#f4efe6]">
          An evening for business owners, founders and brands. Deseray Marie and the Influence team introduce you to brand ambassadors who fit.
        </p>
      </header>

      <Tickets urls={urls} testMode={testCheckoutAvailable()} vipDollars={vipPriceDollars()} vipPriceSet={vipPriceConfigured()} />

      <div className="px-5 pb-6">
        <ShareButton />
      </div>

      <div className="ic-rule mx-5" />

      <section className="px-5 pb-7 pt-6" aria-labelledby="perks" data-testid="perks">
        <h2 id="perks" className={label}>Your ticket includes</h2>
        <ol className="mt-4 space-y-3">
          {PERKS.map((perk, i) => (
            <li key={perk.title} className="flex gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center border border-[#c9a96e] text-[18px] font-black text-[#c9a96e]">{i + 1}</span>
              <div className="min-w-0 pt-1">
                <p className="text-[18px] font-black leading-snug text-[#f4efe6]">{perk.title}</p>
                {perk.detail && <p className="mt-0.5 text-[16px] font-bold leading-snug text-[#f4efe6]/80">{perk.detail}</p>}
              </div>
            </li>
          ))}
        </ol>
      </section>

      <div className="ic-rule mx-5" />

      <section className="flex gap-4 px-5 py-5" aria-label="Host">
        <img
          src="/dec16-assets/host-deseray-marie.webp"
          alt="Deseray Marie, host"
          width={480}
          height={600}
          decoding="async"
          className="j28-face h-[180px] w-[136px] shrink-0 border border-[#c9a96e]"
        />
        <div className="min-w-0 pt-1">
          <p className={label}>Hosted by</p>
          <p className="mt-1 font-display text-[28px] font-bold leading-[1.05] text-[#f4efe6]">{EVENT.host}</p>
          <p className="mt-3 text-[17px] font-black uppercase leading-snug tracking-[0.04em] text-[#c9a96e]">
            {EVENT.dateShort}
            <br />
            {EVENT.time}
          </p>
          <p className="mt-2 text-[16px] font-bold leading-snug text-[#f4efe6]">
            {EVENT.venue}
            <br />
            {EVENT.area}
          </p>
        </div>
      </section>

      <section className="px-5 pb-7" aria-labelledby="how">
        <h2 id="how" className={label}>How it works</h2>
        <ol className="mt-4 space-y-3">
          {[
            ['Get your ticket', 'Gentlemen check out. Ladies and brand ambassadors RSVP free.'],
            ['Tell us about your business', 'At check-in, share what you sell and who you want to reach.'],
            ['Meet your matches', 'Deseray and the Influence team make the introductions.'],
          ].map(([title, detail], i) => (
            <li key={title} className="flex gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center border border-[#c9a96e] text-[18px] font-black text-[#c9a96e]">{i + 1}</span>
              <div>
                <p className="text-[18px] font-black leading-snug text-[#f4efe6]">{title}</p>
                <p className="mt-0.5 text-[16px] font-bold leading-snug text-[#f4efe6]/80">{detail}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <div className="ic-rule mx-5" />

      <section className="px-5 pb-7 pt-6" aria-labelledby="ambassadors">
        <h2 id="ambassadors" className={label}>Brand Ambassadors</h2>
        <ul className="mt-4 grid grid-cols-3 gap-[6px]">
          {AMBASSADORS.map((name) => (
            <li key={name}>
              <img
                src={`/dec16-assets/ambassador-${name.toLowerCase()}.webp`}
                alt={name}
                width={330}
                height={450}
                loading="lazy"
                decoding="async"
                className="j28-face aspect-[330/450] w-full"
              />
              <p className="mt-1.5 text-center text-[16px] font-black leading-tight text-[#f4efe6]">{name}</p>
            </li>
          ))}
          <li className="flex aspect-[330/450] flex-col items-center justify-center border border-[#c9a96e]/70 px-2 text-center">
            <p className="text-[20px] font-black leading-tight text-[#c9a96e]">&amp; many more</p>
          </li>
        </ul>
      </section>

      <section className="px-5 pb-4" aria-labelledby="details">
        <h2 id="details" className={label}>Details</h2>
        <ul className="mt-3 space-y-2 text-[17px] font-bold leading-snug text-[#f4efe6]">
          <li><span className="text-[#c9a96e]">Dress</span> · {EVENT.dress}</li>
          <li><span className="text-[#c9a96e]">Ladies</span> · free RSVP, first drink free</li>
        </ul>
        <a href={EVENT.mapsUrl} className="mt-5 block min-h-14 touch-manipulation border border-[#c9a96e]/70 px-4 py-4">
          <p className={label}>{EVENT.area}</p>
          <p className="mt-1.5 font-display text-[28px] font-bold leading-tight text-[#f4efe6]">{EVENT.venue}</p>
          <p className="mt-1.5 text-[17px] font-bold leading-snug text-[#f4efe6]">
            {EVENT.street}, {EVENT.cityLine}
          </p>
          <p className="mt-3 text-[15px] font-black uppercase tracking-[0.1em] text-[#c9a96e]">Open in Google Maps →</p>
        </a>
        <a
          href={EVENT.calendarFile}
          download="influence-connect-jan28.ics"
          className="mt-3 flex min-h-14 w-full touch-manipulation items-center justify-center border border-[#c9a96e] px-4 text-center text-[15px] font-black uppercase tracking-[0.12em] text-[#c9a96e]"
        >
          Add to calendar
        </a>
      </section>

      <RsvpForm />
    </main>
  );
}
