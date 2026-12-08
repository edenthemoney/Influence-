'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { Check, Minus, Plus, ArrowRight, Lock } from 'lucide-react';
import MobileNav from '../components/MobileNav';
import {
  MENU, GROUPS, RULES, CHECKOUT_TERMS, buildQuote, usd,
  type MenuItem, type Selection,
} from '@/lib/custom-packages';
import { CHECKOUT_LIVE, SHOW_PREVIEW_BANNER } from '@/lib/custom-packages-flags';

const gold = '#c9a96e';

const TIMING = ['As soon as possible', 'Within 2 weeks', 'This month', 'Next month or later'];

function priceLabel(item: MenuItem) {
  if (item.percentOfMonthly) return item.unit;
  const from = item.options && item.options.length > 1 ? 'From ' : '';
  return from + usd(item.price) + ' ' + item.unit;
}

export default function Builder() {
  const [sel, setSel] = useState<Record<string, Selection>>({});
  const [form, setForm] = useState({ name: '', email: '', phone: '', business: '', need: '', timing: '', date: '' });
  const [status, setStatus] = useState<'idle' | 'sending' | 'done' | 'error'>('idle');
  const [error, setError] = useState('');

  const selections = Object.values(sel);
  const quote = useMemo(() => buildQuote(selections), [sel]); // eslint-disable-line react-hooks/exhaustive-deps

  const toggle = (item: MenuItem) =>
    setSel((s) => {
      const n = { ...s };
      if (n[item.id]) delete n[item.id];
      else n[item.id] = { id: item.id, qty: item.qty?.min, option: item.options?.[0]?.id };
      return n;
    });
  const update = (id: string, patch: Partial<Selection>) => setSel((s) => ({ ...s, [id]: { ...s[id], ...patch } }));

  const canContinue = selections.length > 0 && !quote.belowFloor && quote.upgradesWithoutPlan.length === 0;
  const valid = form.name.trim() && /.+@.+\..+/.test(form.email) && form.phone.replace(/\D/g, '').length >= 10 && form.business.trim();

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!canContinue || !valid) return;
    setStatus('sending');
    setError('');
    try {
      const res = await fetch('/api/build-lead', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ selections, lead: form }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Something went wrong');
      if (data.url) {
        window.location.href = data.url;
        return;
      }
      setStatus('done');
    } catch (err: any) {
      setError(err.message || 'Something went wrong');
      setStatus('error');
    }
  }

  const input = 'w-full bg-[#111] border border-white/15 text-white text-[17px] px-4 py-4 rounded-none focus:outline-none focus:border-[#c9a96e] placeholder:text-white/40';

  return (
    <div className="min-h-screen bg-[#080808] text-white pb-36">
      {SHOW_PREVIEW_BANNER && (
        <div className="bg-[#c9a96e] text-black text-center text-[14px] font-bold tracking-wide py-2 px-4" data-testid="preview-banner">
          PREVIEW · prices proposed · checkout not live
        </div>
      )}
      <nav className="border-b border-white/[0.08] bg-[#080808]">
        <div className="flex items-center justify-between h-16 px-5 md:px-14">
          <MobileNav />
          <Link href="/" className="font-heading text-[26px] tracking-[0.18em]" style={{ color: gold }}>INFLUENCE</Link>
          <span className="w-8" />
        </div>
      </nav>

      <header className="px-5 md:px-14 pt-10 pb-6 max-w-3xl mx-auto">
        <p className="text-[13px] font-bold tracking-[0.3em] uppercase mb-3" style={{ color: gold }}>Build your package</p>
        <h1 className="font-display italic text-[40px] leading-[1.05] md:text-6xl">Pick what you need. See your monthly rate.</h1>
      </header>

      <main className="px-5 md:px-14 max-w-3xl mx-auto space-y-10">
        {GROUPS.map((g) => (
          <section key={g.id} data-testid={'group-' + g.id}>
            <h2 className="font-heading text-[30px] tracking-wide" style={{ color: gold }}>{g.title}</h2>
            <p className="text-white/70 text-[16px] mb-4">{g.note}</p>
            <div className="space-y-3">
              {MENU.filter((m) => m.group === g.id).map((item) => {
                const on = !!sel[item.id];
                const s = sel[item.id];
                return (
                  <div key={item.id} className="border-2 transition-colors" style={{ borderColor: on ? gold : 'rgba(255,255,255,0.12)', background: on ? 'rgba(201,169,110,0.08)' : '#0f0f0f' }}>
                    <button type="button" onClick={() => toggle(item)} className="w-full text-left p-4 flex gap-4 items-start" aria-pressed={on} data-testid={'item-' + item.id}>
                      <span className="mt-1 w-7 h-7 shrink-0 border-2 flex items-center justify-center" style={{ borderColor: gold, background: on ? gold : 'transparent' }}>
                        {on && <Check className="w-5 h-5 text-black" strokeWidth={3} />}
                      </span>
                      <span className="flex-1 min-w-0">
                        <span className="block text-[19px] font-bold leading-tight">{item.name}</span>
                        <span className="block text-[17px] font-bold mt-1" style={{ color: gold }}>{priceLabel(item)}</span>
                        <span className="block text-[15px] text-white/75 mt-1 leading-snug">{item.includes}</span>
                      </span>
                    </button>
                    {on && (item.options || item.qty) && (
                      <div className="px-4 pb-4 pl-[60px] space-y-3">
                        {item.options && (
                          <div className="flex flex-wrap gap-2">
                            {item.options.map((o) => {
                              const active = s?.option === o.id;
                              return (
                                <button key={o.id} type="button" onClick={() => update(item.id, { option: o.id })}
                                  className="px-3 py-2 text-[15px] font-bold border-2"
                                  style={{ borderColor: active ? gold : 'rgba(255,255,255,0.2)', background: active ? gold : 'transparent', color: active ? '#000' : '#fff' }}>
                                  {o.label} · {usd(o.price)}
                                </button>
                              );
                            })}
                          </div>
                        )}
                        {item.qty && (
                          <div className="flex items-center gap-3">
                            <span className="text-[15px] text-white/80 font-bold">{item.qty.label}</span>
                            <button type="button" aria-label="Less" onClick={() => update(item.id, { qty: Math.max(item.qty!.min, (s?.qty || 1) - 1) })} className="w-11 h-11 border-2 border-white/25 flex items-center justify-center"><Minus className="w-5 h-5" /></button>
                            <span className="text-[20px] font-bold w-8 text-center" data-testid={'qty-' + item.id}>{s?.qty || 1}</span>
                            <button type="button" aria-label="More" onClick={() => update(item.id, { qty: Math.min(item.qty!.max, (s?.qty || 1) + 1) })} className="w-11 h-11 border-2 border-white/25 flex items-center justify-center"><Plus className="w-5 h-5" /></button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        ))}

        <section id="summary" className="border-2 p-5" style={{ borderColor: gold }} data-testid="summary">
          <h2 className="font-heading text-[30px] tracking-wide mb-3" style={{ color: gold }}>Your package</h2>
          {quote.lines.length === 0 ? (
            <p className="text-white/70 text-[16px]">Tap the services you want above.</p>
          ) : (
            <ul className="space-y-2 mb-4">
              {quote.lines.map((l) => (
                <li key={l.id} className="flex justify-between gap-3 text-[16px]">
                  <span className="min-w-0">
                    <span className="font-bold">{l.name}</span>
                    {l.detail && <span className="text-white/60"> · {l.detail}</span>}
                  </span>
                  <span className="font-bold whitespace-nowrap">{usd(l.amount)}{l.billing === 'monthly' ? '/mo' : ''}</span>
                </li>
              ))}
              {quote.discount > 0 && (
                <li className="flex justify-between text-[16px]" style={{ color: gold }}>
                  <span className="font-bold">Bundle savings · {quote.discountPercent}%</span>
                  <span className="font-bold">−{usd(quote.discount)}/mo</span>
                </li>
              )}
            </ul>
          )}
          <div className="border-t border-white/15 pt-3 space-y-1">
            <div className="flex justify-between text-[20px] font-bold"><span>Monthly</span><span data-testid="monthly-total">{usd(quote.monthlyTotal)}</span></div>
            {quote.oneTimeTotal > 0 && (
              <div className="flex justify-between text-[18px] font-bold text-white/85"><span>One-time</span><span data-testid="onetime-total">{usd(quote.oneTimeTotal)}</span></div>
            )}
          </div>
          {quote.belowFloor && (
            <p className="mt-3 text-[15px] font-bold" style={{ color: gold }}>Monthly plans start at {usd(RULES.monthlyFloor)}. Add a service to continue.</p>
          )}
          {quote.upgradesWithoutPlan.length > 0 && (
            <p className="mt-3 text-[15px] font-bold" style={{ color: gold }}>{quote.upgradesWithoutPlan.join(', ')} need a monthly service.</p>
          )}
        </section>

        {status === 'done' ? (
          <section className="border-2 p-6 text-center" style={{ borderColor: gold }} data-testid="checkout-pending">
            <Lock className="w-9 h-9 mx-auto mb-3" style={{ color: gold }} />
            <h2 className="font-heading text-[30px] tracking-wide" style={{ color: gold }}>Checkout opens after approval</h2>
            <p className="text-white/80 text-[16px] mt-2">Your package and details passed every check. Payment is not taken on this preview.</p>
          </section>
        ) : (
          <form id="details" onSubmit={submit} className="space-y-3" data-testid="lead-form">
            <h2 className="font-heading text-[30px] tracking-wide" style={{ color: gold }}>Your details</h2>
            <input className={input} placeholder="Full name" autoComplete="name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            <input className={input} placeholder="Email" type="email" autoComplete="email" inputMode="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            <input className={input} placeholder="Phone" type="tel" autoComplete="tel" inputMode="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            <input className={input} placeholder="Business name or Instagram" value={form.business} onChange={(e) => setForm({ ...form, business: e.target.value })} />
            <textarea className={input + ' min-h-[96px]'} placeholder="What do you need? (optional)" value={form.need} onChange={(e) => setForm({ ...form, need: e.target.value })} />
            <select className={input} value={form.timing} onChange={(e) => setForm({ ...form, timing: e.target.value })}>
              <option value="">When do you want to start?</option>
              {TIMING.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
            {quote.oneTimeTotal > 0 && (
              <label className="block">
                <span className="block text-[15px] font-bold text-white/80 mb-1">Booked date</span>
                <input className={input} type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
              </label>
            )}
            <ul className="text-[15px] text-white/75 space-y-1 pt-2" data-testid="checkout-terms">
              {CHECKOUT_TERMS.map((t) => <li key={t}>· {t}</li>)}
            </ul>
            {error && <p className="text-[15px] font-bold text-red-400">{error}</p>}
            <button type="submit" disabled={!canContinue || !valid || status === 'sending'}
              className="w-full py-5 text-[18px] font-bold tracking-wide flex items-center justify-center gap-2 disabled:opacity-40"
              style={{ background: gold, color: '#000' }} data-testid="checkout-button">
              {status === 'sending' ? 'Checking…' : CHECKOUT_LIVE ? 'Continue to secure checkout' : 'Continue'} <ArrowRight className="w-5 h-5" />
            </button>
          </form>
        )}
      </main>

      {quote.lines.length > 0 && status !== 'done' && (
        <div className="fixed bottom-0 inset-x-0 z-40 bg-[#080808]/95 backdrop-blur border-t-2" style={{ borderColor: gold, paddingBottom: 'env(safe-area-inset-bottom)' }} data-testid="total-bar">
          <div className="max-w-3xl mx-auto px-5 py-3 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-[22px] font-bold leading-tight">{usd(quote.monthlyTotal)}<span className="text-[15px] text-white/70">/mo</span></div>
              {quote.oneTimeTotal > 0 && <div className="text-[15px] font-bold text-white/80">+ {usd(quote.oneTimeTotal)} one-time</div>}
            </div>
            <a href="#details" className="px-5 py-3 text-[17px] font-bold whitespace-nowrap" style={{ background: gold, color: '#000' }}>Continue</a>
          </div>
        </div>
      )}
    </div>
  );
}
