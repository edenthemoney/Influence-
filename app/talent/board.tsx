'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';

type ResponseStatus = 'available' | 'unavailable' | 'claimed' | 'approved' | 'declined';
type Update = { id: string; authorName: string; body: string; at: string };
type Job = {
  id: string;
  role: string;
  sample: boolean;
  date: string;
  duration: string;
  area: string | null;
  pay: number;
  slots: number;
  booked: number;
  status: 'open' | 'filled' | 'closed';
  createdAt: string;
  myResponse: ResponseStatus | null;
  callTime?: string;
  address?: string;
  brief?: string;
  updates?: Update[];
};
type Notice = { id: string; title: string; body: string; url: string; at: string };
type Feed = {
  me: { name: string };
  today: string;
  avail: string[];
  pushKey: string | null;
  open: Job[];
  applied: Job[];
  bookings: Job[];
  notices: Notice[];
};

const gold = '#c9a96e';
const btn = 'min-h-[52px] w-full px-4 text-[16px] font-bold disabled:opacity-40';

function pretty(iso: string) {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
}

function shift(iso: string, days: number) {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(y, m - 1, d + days);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
}

function title(job: Job) {
  return job.sample ? `SAMPLE · ${job.role}` : job.role;
}

function pill(job: Job) {
  if (job.myResponse === 'approved') return 'Confirmed';
  if (job.status === 'filled') return 'Filled';
  if (job.status === 'closed') return 'Closed';
  if (job.myResponse === 'available') return 'Available';
  if (job.myResponse === 'claimed') return 'Claimed';
  if (job.myResponse === 'unavailable') return 'Not available';
  if (job.myResponse === 'declined') return 'Not selected';
  return 'Open';
}

export default function Board() {
  const [feed, setFeed] = useState<Feed | null>(null);
  const [phase, setPhase] = useState<'loading' | 'in' | 'out'>('loading');
  const [tab, setTab] = useState<'open' | 'applied' | 'bookings'>('open');
  const [jobId, setJobId] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const [previewCodes, setPreviewCodes] = useState<string[]>([]);
  const [iphone, setIphone] = useState(false);
  const [installed, setInstalled] = useState(false);
  const [installOpen, setInstallOpen] = useState(false);
  const [pair, setPair] = useState('');
  const [push, setPush] = useState<'off' | 'on' | 'denied' | 'unsupported'>('off');
  const [availOpen, setAvailOpen] = useState(false);
  const [note, setNote] = useState('');

  const load = useCallback(async () => {
    const res = await fetch('/api/talent/me', { cache: 'no-store' });
    if (res.status === 401) {
      const data = await res.json().catch(() => ({}));
      setPreviewCodes(data.previewCodes || []);
      setPhase('out');
      setFeed(null);
      return;
    }
    const data = await res.json();
    setFeed(data);
    setPhase('in');
  }, []);

  useEffect(() => {
    const nav = navigator as Navigator & { standalone?: boolean };
    const standalone = nav.standalone === true || window.matchMedia('(display-mode: standalone)').matches;
    setIphone(/iPhone|iPad/.test(navigator.userAgent));
    setInstalled(standalone);
    const params = new URLSearchParams(location.search);
    setTab((params.get('tab') as 'open' | 'applied' | 'bookings') || 'open');
    setJobId(params.get('job'));
    const invite = params.get('invite');
    (async () => {
      if (invite) {
        history.replaceState(null, '', '/talent');
        const res = await fetch('/api/talent/accept', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ invite }),
        });
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          setError(data.error || 'Invite link not valid.');
        }
      }
      await load();
    })();
    const onPop = () => {
      const next = new URLSearchParams(location.search);
      setJobId(next.get('job'));
      setTab((next.get('tab') as 'open' | 'applied' | 'bookings') || 'open');
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [load]);

  useEffect(() => {
    if (!feed?.pushKey) return;
    if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) {
      setPush('unsupported');
      return;
    }
    if (Notification.permission === 'denied') {
      setPush('denied');
      return;
    }
    navigator.serviceWorker.register('/talent/sw.js', { scope: '/talent' })
      .then((reg) => reg.pushManager.getSubscription())
      .then((sub) => setPush(sub && Notification.permission === 'granted' ? 'on' : 'off'))
      .catch(() => setPush('unsupported'));
  }, [feed?.pushKey]);

  const jobs = feed ? (tab === 'applied' ? feed.applied : tab === 'bookings' ? feed.bookings : feed.open) : [];
  const selected = useMemo(() => {
    if (!feed || !jobId) return null;
    return [...feed.open, ...feed.applied, ...feed.bookings].find((job) => job.id === jobId) || null;
  }, [feed, jobId]);

  function go(next: { tab?: 'open' | 'applied' | 'bookings'; job?: string | null }) {
    const params = new URLSearchParams();
    const nextTab = next.tab || tab;
    if (nextTab !== 'open') params.set('tab', nextTab);
    if (next.job) params.set('job', next.job);
    const url = params.toString() ? `/talent?${params}` : '/talent';
    history.pushState(null, '', url);
    setTab(nextTab);
    setJobId(next.job ?? null);
    setError('');
    setNote('');
  }

  async function signIn(invite: string) {
    setBusy('in');
    setError('');
    const res = await fetch('/api/talent/accept', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ invite }),
    });
    const data = await res.json().catch(() => ({}));
    setBusy('');
    if (!res.ok) {
      setError(data.error || 'Could not sign in.');
      return;
    }
    setCode('');
    await load();
  }

  async function act(payload: Record<string, unknown>, key: string) {
    setBusy(key);
    setError('');
    const res = await fetch('/api/talent/me', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    setBusy('');
    if (res.status === 401) {
      setPhase('out');
      return data;
    }
    if (!res.ok) setError(data.error || 'Try again.');
    await load();
    return data;
  }

  async function enablePush() {
    if (!feed?.pushKey) return;
    setBusy('push');
    try {
      const permission = await Notification.requestPermission();
      if (permission !== 'granted') {
        setPush(permission === 'denied' ? 'denied' : 'off');
        setBusy('');
        return;
      }
      const reg = await navigator.serviceWorker.register('/talent/sw.js', { scope: '/talent' });
      await navigator.serviceWorker.ready;
      const pad = feed.pushKey.replace(/-/g, '+').replace(/_/g, '/');
      const raw = atob(pad + '='.repeat((4 - (pad.length % 4)) % 4));
      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: Uint8Array.from(raw, (ch) => ch.charCodeAt(0)),
      });
      await act({ action: 'pushSub', subscription: sub.toJSON() }, 'push');
      setPush('on');
    } catch {
      setPush('unsupported');
      setBusy('');
    }
  }

  const days = feed ? Array.from({ length: 28 }, (_, i) => shift(feed.today, i)) : [];
  const lead = days[0] ? new Date(days[0].slice(0, 4) + '-' + days[0].slice(5, 7) + '-' + days[0].slice(8) + 'T12:00:00').getDay() : 0;

  return (
    <main className="min-h-screen overflow-x-hidden bg-[#080808] px-4 pb-[max(28px,env(safe-area-inset-bottom))] pt-[max(16px,env(safe-area-inset-top))] text-white" style={{ colorScheme: 'dark' }}>
      <div className="mx-auto w-full max-w-xl">
        <header className="flex items-center justify-between py-3">
          <p className="text-[15px] font-bold tracking-[0.28em]" style={{ color: gold }}>INFLUENCE</p>
          {phase === 'in' && (
            <button type="button" onClick={() => act({ action: 'logout' }, 'out')} className="min-h-[44px] text-[14px] font-bold text-white/70">
              Sign out
            </button>
          )}
        </header>

        {phase === 'loading' && <p className="mt-16 text-center text-[16px] font-bold text-white/70">Loading…</p>}

        {phase === 'out' && (
          <form className="mt-10 space-y-4" onSubmit={(e) => { e.preventDefault(); signIn(code); }}>
            <h1 className="text-[34px] font-bold leading-tight">Talent</h1>
            <p className="text-[16px] leading-snug text-white/75">Open the invite link, or enter the 6-character code.</p>
            <input
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              autoCapitalize="characters"
              autoComplete="one-time-code"
              inputMode="text"
              maxLength={64}
              placeholder="CODE"
              className="min-h-[56px] w-full border border-white/25 bg-black px-4 text-center text-[24px] font-bold tracking-[0.28em]"
            />
            {error && <p className="text-[15px] font-bold text-red-400">{error}</p>}
            <button type="submit" disabled={code.trim().length < 6 || busy === 'in'} className={btn} style={{ background: gold, color: '#000' }}>
              {busy === 'in' ? 'Signing in…' : 'Sign in'}
            </button>
            {previewCodes.length > 0 && (
              <div className="space-y-2 border border-white/15 p-4">
                <p className="text-[14px] font-bold text-white/70">Preview sign-in</p>
                {previewCodes.map((item) => (
                  <button key={item} type="button" onClick={() => signIn(item)} className="min-h-[48px] w-full border border-white/20 text-[16px] font-bold">
                    {item}
                  </button>
                ))}
              </div>
            )}
          </form>
        )}

        {phase === 'in' && feed && !selected && (
          <div className="space-y-4">
            <h1 className="text-[32px] font-bold leading-tight">Hi, {feed.me.name.split(' ')[0]}</h1>

            {iphone && !installed && (
              <div className="border border-[#c9a96e] p-4">
                <button type="button" className="min-h-[44px] w-full text-left text-[16px] font-bold" onClick={() => setInstallOpen((v) => !v)}>
                  Add to Home Screen to get notifications
                </button>
                {installOpen && (
                  <div className="mt-2 space-y-3 text-[16px] leading-snug text-white/80">
                    <p>1. Tap Share in Safari.</p>
                    <p>2. Tap Add to Home Screen.</p>
                    <p>3. Open Influence from the home screen.</p>
                    <p>4. Enter this code there. Safari and the home-screen app do not share sign-in.</p>
                    {pair && <p className="text-center text-[32px] font-bold tracking-[0.28em]" style={{ color: gold }}>{pair}</p>}
                    <button
                      type="button"
                      className={`${btn} border border-white/25`}
                      onClick={async () => {
                        const data = await act({ action: 'pair' }, 'pair');
                        if (data?.code) setPair(data.code);
                      }}
                    >
                      {pair ? 'New code · 15 min' : 'Get a sign-in code'}
                    </button>
                  </div>
                )}
              </div>
            )}

            {feed.notices.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => { go({ job: new URL(item.url, location.origin).searchParams.get('job') }); act({ action: 'dismiss', noticeId: item.id }, item.id); }}
                className="block w-full rounded-2xl bg-[#1c1c1e] p-4 text-left"
              >
                <span className="flex items-center gap-2">
                  <span className="grid h-8 w-8 place-items-center text-[16px] font-bold text-black" style={{ background: gold }}>I</span>
                  <span className="text-[13px] font-bold text-white/70">INFLUENCE</span>
                  <span className="ml-auto text-[12px] font-bold text-white/45">now</span>
                </span>
                <span className="mt-2 block text-[17px] font-bold">{item.title}</span>
                <span className="mt-1 block text-[15px] leading-snug text-white/80">{item.body}</span>
              </button>
            ))}

            {feed.pushKey && push !== 'on' && push !== 'unsupported' && (installed || !iphone) && (
              <div className="border border-[#c9a96e] p-4">
                <p className="text-[16px] font-bold">Get notified when a job is posted.</p>
                {push === 'denied' ? (
                  <p className="mt-2 text-[15px] text-white/75">Notifications are blocked. On iPhone: Settings → Notifications → Influence → Allow.</p>
                ) : (
                  <button type="button" onClick={enablePush} disabled={busy === 'push'} className={`${btn} mt-3`} style={{ background: gold, color: '#000' }}>
                    Turn on notifications
                  </button>
                )}
              </div>
            )}
            {!feed.pushKey && (
              <p className="text-[14px] font-bold text-white/55">Phone alerts turn on after push keys are set. Email is the fallback.</p>
            )}

            <nav className="grid grid-cols-3 border border-white/15">
              {([
                ['open', `Open${feed.open.length ? ` ${feed.open.length}` : ''}`],
                ['applied', `Applied${feed.applied.length ? ` ${feed.applied.length}` : ''}`],
                ['bookings', `Bookings${feed.bookings.length ? ` ${feed.bookings.length}` : ''}`],
              ] as const).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => go({ tab: key, job: null })}
                  className="min-h-[52px] px-1 text-[13px] font-bold"
                  style={tab === key ? { background: gold, color: '#000' } : { color: 'rgba(255,255,255,.72)' }}
                >
                  {label}
                </button>
              ))}
            </nav>

            {error && <p className="text-[15px] font-bold text-red-400">{error}</p>}

            <section className="space-y-3">
              {jobs.length === 0 && (
                <p className="py-8 text-center text-[16px] font-bold text-white/60">
                  {tab === 'bookings' ? 'No confirmed bookings.' : tab === 'applied' ? 'You have not responded to an open job.' : 'No open jobs.'}
                </p>
              )}
              {jobs.map((job) => (
                <button key={job.id} type="button" onClick={() => go({ job: job.id })} className="block w-full border border-white/15 p-4 text-left">
                  <span className="flex items-start justify-between gap-3">
                    <span>
                      <span className="block text-[20px] font-bold leading-tight">{title(job)}</span>
                      <span className="mt-1 block text-[15px] text-white/75">{pretty(job.date)} · {job.duration}</span>
                      <span className="block text-[15px] text-white/75">{job.area || 'Location after you are booked'}</span>
                      {tab === 'bookings' && job.callTime && <span className="mt-1 block text-[15px] font-bold">Call time {job.callTime}</span>}
                      {tab === 'bookings' && job.address && <span className="block text-[15px]">{job.address}</span>}
                    </span>
                    <span className="shrink-0 text-[20px] font-bold" style={{ color: gold }}>${job.pay.toLocaleString()}</span>
                  </span>
                  <span className="mt-3 inline-block border border-white/20 px-2 py-1 text-[12px] font-bold uppercase tracking-wide">{pill(job)}</span>
                </button>
              ))}
            </section>

            {tab === 'open' && (
              <section className="border-t border-white/15 pt-3">
                <button type="button" className="flex min-h-[48px] w-full items-center justify-between text-left text-[15px] font-bold" onClick={() => setAvailOpen((v) => !v)}>
                  <span>General availability</span>
                  <span>{availOpen ? '−' : '+'}</span>
                </button>
                {availOpen && (
                  <div>
                    <p className="text-[15px] leading-snug text-white/70">Optional. Jobs are still answered one by one.</p>
                    <div className="mt-3 grid grid-cols-7 gap-1.5">
                      {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => (
                        <p key={d + i} className="text-center text-[12px] font-bold text-white/45">{d}</p>
                      ))}
                      {Array.from({ length: lead }, (_, i) => <span key={`b${i}`} />)}
                      {days.map((day) => {
                        const on = feed.avail.includes(day);
                        return (
                          <button
                            key={day}
                            type="button"
                            aria-pressed={on}
                            onClick={() => {
                              const next = on ? feed.avail.filter((d) => d !== day) : [...feed.avail, day];
                              act({ action: 'avail', dates: next }, 'avail');
                            }}
                            className="flex aspect-square min-h-[40px] flex-col items-center justify-center border text-[14px] font-bold"
                            style={on ? { background: gold, color: '#000', borderColor: gold } : { borderColor: 'rgba(255,255,255,.15)' }}
                          >
                            {Number(day.slice(8))}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </section>
            )}
          </div>
        )}

        {phase === 'in' && feed && selected && (
          <article className="space-y-4">
            <button type="button" onClick={() => go({ job: null })} className="min-h-[44px] text-[16px] font-bold" style={{ color: gold }}>
              ← Jobs
            </button>
            <div className="flex items-start justify-between gap-3">
              <h1 className="text-[30px] font-bold leading-tight">{title(selected)}</h1>
              <p className="shrink-0 text-[22px] font-bold" style={{ color: gold }}>${selected.pay.toLocaleString()}</p>
            </div>
            <p className="text-[16px] font-bold text-white/80">{pretty(selected.date)} · {selected.duration}</p>
            <p className="text-[16px] text-white/80">{selected.area || 'Location after you are booked'}</p>
            <p className="text-[15px] font-bold uppercase tracking-wide text-white/70">
              {selected.status === 'open' ? `${Math.max(selected.slots - selected.booked, 0)} of ${selected.slots} open` : pill(selected)}
              {selected.myResponse && selected.status === 'open' ? ` · ${pill(selected)}` : ''}
            </p>
            {error && <p className="text-[15px] font-bold text-red-400">{error}</p>}

            {selected.myResponse === 'approved' && (
              <div className="space-y-2 border border-[#c9a96e] p-4 text-[16px]">
                <p className="font-bold" style={{ color: gold }}>You&apos;re booked</p>
                <p><span className="font-bold text-white/55">Call time </span>{selected.callTime || '—'}</p>
                <p>
                  <span className="font-bold text-white/55">Address </span>
                  {selected.address ? (
                    <a className="underline" href={`https://maps.apple.com/?q=${encodeURIComponent(selected.address)}`}>{selected.address}</a>
                  ) : '—'}
                </p>
                {selected.brief && <p className="whitespace-pre-wrap border-t border-white/15 pt-2">{selected.brief}</p>}
              </div>
            )}

            {selected.status === 'open' && selected.myResponse !== 'approved' && (
              <div className="space-y-2">
                {([
                  ['available', "I'm available"],
                  ['claimed', 'Claim'],
                  ['unavailable', 'Not available'],
                ] as const).map(([status, label]) => {
                  const on = selected.myResponse === status;
                  return (
                    <button
                      key={status}
                      type="button"
                      disabled={busy === selected.id}
                      onClick={() => act({ action: 'respond', jobId: selected.id, status }, selected.id)}
                      className={btn}
                      style={on ? { background: gold, color: '#000' } : { border: '1px solid rgba(255,255,255,.28)', color: '#fff' }}
                    >
                      {busy === selected.id ? '…' : label}
                    </button>
                  );
                })}
              </div>
            )}

            {selected.status !== 'open' && selected.myResponse !== 'approved' && (
              <p className="text-[16px] font-bold">This job is {selected.status}.</p>
            )}

            {selected.updates && (
              <section className="space-y-3 border-t border-white/15 pt-4">
                <h2 className="text-[15px] font-bold uppercase tracking-wide" style={{ color: gold }}>Updates</h2>
                {selected.updates.length === 0 && <p className="text-[15px] text-white/65">No updates yet.</p>}
                {selected.updates.map((item) => (
                  <div key={item.id} className="border border-white/10 p-3">
                    <p className="text-[13px] font-bold text-white/55">{item.authorName}</p>
                    <p className="mt-1 whitespace-pre-wrap text-[16px]">{item.body}</p>
                  </div>
                ))}
                <textarea
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  maxLength={500}
                  placeholder="Write an update"
                  className="min-h-[96px] w-full border border-white/20 bg-black p-3 text-[16px]"
                />
                <button
                  type="button"
                  disabled={!note.trim() || busy === 'note'}
                  onClick={async () => {
                    await act({ action: 'update', jobId: selected.id, body: note }, 'note');
                    setNote('');
                  }}
                  className={btn}
                  style={{ background: gold, color: '#000' }}
                >
                  Send update
                </button>
              </section>
            )}
          </article>
        )}

        {phase === 'in' && feed && jobId && !selected && (
          <div className="mt-8 space-y-4">
            <button type="button" onClick={() => go({ job: null })} className="min-h-[44px] text-[16px] font-bold" style={{ color: gold }}>← Jobs</button>
            <p className="text-[16px] font-bold">That job is not on your list.</p>
          </div>
        )}
      </div>
    </main>
  );
}
