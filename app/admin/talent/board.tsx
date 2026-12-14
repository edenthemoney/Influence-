'use client';

import { useCallback, useEffect, useState } from 'react';

type Applicant = {
  talentId: string;
  name: string;
  status: 'available' | 'unavailable' | 'claimed' | 'approved' | 'declined';
  conflict: { role: string } | null;
};
type Job = {
  id: string;
  clientName: string;
  role: string;
  date: string;
  callTime: string;
  duration: string;
  area: string;
  hideArea: boolean;
  address: string;
  slots: number;
  pay: number;
  brief: string;
  status: 'open' | 'filled' | 'closed';
  sample?: boolean;
  applicants: Applicant[];
  freeThatDay: { talentId: string; name: string }[];
  updates: { id: string; authorName: string; body: string }[];
};
type Talent = { id: string; name: string; email: string; instagram: string; active: boolean; avail: string[]; sample?: boolean };
type Data = {
  preview: boolean;
  today: string;
  persistence: string;
  pushOn: boolean;
  emailOn: boolean;
  noticePreview: { title: string; body: string } | null;
  jobs: Job[];
  talent: Talent[];
};

const gold = '#c9a96e';
const field = 'min-h-[52px] w-full border border-white/20 bg-black px-3 text-[16px] text-white placeholder:text-white/40';
const btn = 'min-h-[48px] px-3 text-[14px] font-bold disabled:opacity-40';
const empty = {
  id: '', clientName: '', role: 'Host', date: '', callTime: '', duration: '', area: '', hideArea: false,
  address: '', slots: '1', pay: '', brief: '',
};

const ROLES = ['Model', 'Dancer', 'Host', 'Brand ambassador', 'Promoter'];

function pretty(iso: string) {
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || !m || !d) return iso;
  return new Date(y, m - 1, d).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
}
const RESPONSE: Record<string, string> = {
  available: 'Available',
  claimed: 'Claimed',
  unavailable: 'Not available',
  approved: 'Booked',
  declined: 'Not selected',
};

export default function Board() {
  const [token, setToken] = useState('');
  const [password, setPassword] = useState('');
  const [ready, setReady] = useState(false);
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState('');
  const [previewCode, setPreviewCode] = useState('');
  const [form, setForm] = useState(empty);
  const [tab, setTab] = useState<'jobs' | 'talent'>('jobs');
  const [note, setNote] = useState<Record<string, string>>({});
  const [invite, setInvite] = useState({ name: '', email: '', instagram: '' });
  const [link, setLink] = useState('');
  const [sent, setSent] = useState('');

  const load = useCallback(async (auth: string) => {
    const res = await fetch('/api/admin/talent', { cache: 'no-store', headers: { Authorization: `Bearer ${auth}` } });
    const body = await res.json().catch(() => ({}));
    if (res.status === 401) {
      setPreviewCode(body.previewCode || '');
      setData(null);
      setToken('');
      sessionStorage.removeItem('talent_admin');
      return;
    }
    if (!res.ok) {
      setError(body.error || 'Could not load');
      return;
    }
    setData(body);
    setError('');
  }, []);

  useEffect(() => {
    const saved = sessionStorage.getItem('talent_admin') || '';
    setReady(true);
    if (saved) {
      setToken(saved);
      load(saved);
    } else {
      fetch('/api/admin/talent').then((res) => res.json()).then((body) => setPreviewCode(body.previewCode || '')).catch(() => {});
    }
  }, [load]);

  async function post(payload: Record<string, unknown>) {
    setError('');
    const res = await fetch('/api/admin/talent', {
      method: 'POST',
      headers: { 'content-type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(payload),
    });
    const body = await res.json().catch(() => ({}));
    if (res.status === 401) {
      setToken('');
      return null;
    }
    if (!res.ok) {
      setError(body.error || 'Failed');
      return null;
    }
    await load(token);
    return body;
  }

  function signIn(value: string) {
    sessionStorage.setItem('talent_admin', value);
    setToken(value);
    setPassword('');
    load(value);
  }

  if (!ready) return <main className="min-h-screen bg-[#080808]" />;

  if (!token || !data) {
    return (
      <main className="flex min-h-screen items-center bg-[#080808] px-4 text-white" style={{ colorScheme: 'dark' }}>
        <form className="mx-auto w-full max-w-sm space-y-4" onSubmit={(e) => { e.preventDefault(); signIn(password); }}>
          <p className="text-[13px] font-bold tracking-[0.28em]" style={{ color: gold }}>INFLUENCE · ADMIN</p>
          <h1 className="text-[36px] font-bold">Talent</h1>
          <input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Admin password" className={field} />
          {error && <p className="text-[15px] font-bold text-red-400">{error}</p>}
          <button type="submit" className={`${btn} w-full`} style={{ background: gold, color: '#000' }}>Sign in</button>
          {previewCode && (
            <button type="button" className={`${btn} w-full border border-white/25`} onClick={() => signIn(previewCode)}>
              Use preview code
            </button>
          )}
        </form>
      </main>
    );
  }

  return (
    <main className="min-h-screen overflow-x-hidden bg-[#080808] px-4 pb-16 pt-6 text-white" style={{ colorScheme: 'dark' }}>
      <div className="mx-auto w-full max-w-xl space-y-5">
        <header className="flex items-center justify-between gap-3">
          <div>
            <p className="text-[13px] font-bold tracking-[0.28em]" style={{ color: gold }}>INFLUENCE · ADMIN</p>
            <h1 className="text-[34px] font-bold leading-none">Talent</h1>
          </div>
          <button type="button" className="min-h-[44px] text-[14px] font-bold text-white/70" onClick={() => { sessionStorage.removeItem('talent_admin'); setToken(''); }}>
            Sign out
          </button>
        </header>

        {data.preview && <p className="border border-[#c9a96e] px-3 py-3 text-[15px] font-bold">Preview. Sample jobs are not real bookings.</p>}
        {error && <p className="text-[15px] font-bold text-red-400">{error}</p>}
        {sent && <p className="text-[15px] font-bold text-emerald-300">{sent}</p>}

        <nav className="grid grid-cols-2 border border-white/15">
          {(['jobs', 'talent'] as const).map((key) => (
            <button key={key} type="button" onClick={() => setTab(key)} className="min-h-[48px] text-[14px] font-bold uppercase" style={tab === key ? { background: gold, color: '#000' } : { color: 'rgba(255,255,255,.7)' }}>
              {key}
            </button>
          ))}
        </nav>

        {tab === 'jobs' && (
          <>
            {data.noticePreview && (
              <div className="rounded-2xl bg-[#1c1c1e] p-4">
                <p className="text-[12px] font-bold uppercase tracking-wide text-white/50">Notification talent receive</p>
                <div className="mt-3 flex items-center gap-2">
                  <span className="grid h-8 w-8 place-items-center text-[16px] font-bold text-black" style={{ background: gold }}>I</span>
                  <span className="text-[13px] font-bold text-white/70">INFLUENCE</span>
                  <span className="ml-auto text-[12px] font-bold text-white/45">now</span>
                </div>
                <p className="mt-2 text-[17px] font-bold">{data.noticePreview.title}</p>
                <p className="mt-1 text-[15px] leading-snug text-white/80">{data.noticePreview.body}</p>
                <p className="mt-3 text-[13px] font-bold text-white/50">
                  {data.pushOn ? 'Web push is on.' : 'Web push keys are not set.'} {data.emailOn ? 'Email fallback is on.' : 'Email fallback is not set.'}
                </p>
              </div>
            )}

            <form
              className="space-y-3 border border-white/15 p-4"
              onSubmit={async (e) => {
                e.preventDefault();
                const result = await post({ action: 'saveJob', ...form, hideArea: form.hideArea, slots: Number(form.slots), pay: Number(form.pay) });
                if (result) {
                  setSent(result.created ? `Posted. Push ${result.pushed}. Email ${result.emailed}.` : 'Saved.');
                  setForm(empty);
                }
              }}
            >
              <h2 className="text-[14px] font-bold uppercase tracking-wide" style={{ color: gold }}>{form.id ? 'Edit job' : 'New job'}</h2>
              <input className={field} placeholder="Client (internal)" value={form.clientName} onChange={(e) => setForm({ ...form, clientName: e.target.value })} />
              <select className={field} value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
                {ROLES.map((role) => <option key={role}>{role}</option>)}
              </select>
              <input type="date" className={field} value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} aria-label="Date" />
              <input className={field} placeholder="Call time (hidden until booked)" value={form.callTime} onChange={(e) => setForm({ ...form, callTime: e.target.value })} />
              <input className={field} placeholder="Duration (4 hours)" value={form.duration} onChange={(e) => setForm({ ...form, duration: e.target.value })} />
              <input className={field} placeholder="Area talent can see" value={form.area} onChange={(e) => setForm({ ...form, area: e.target.value })} />
              <label className="flex min-h-[48px] items-center gap-3 text-[15px] font-bold">
                <input type="checkbox" className="h-5 w-5" checked={form.hideArea} onChange={(e) => setForm({ ...form, hideArea: e.target.checked })} />
                Hide the area until booked
              </label>
              <input className={field} placeholder="Street address (hidden until booked)" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
              <div className="grid grid-cols-2 gap-3">
                <label className="text-[13px] font-bold text-white/70">Talent needed
                  <input type="number" min={1} inputMode="numeric" className={field} value={form.slots} onChange={(e) => setForm({ ...form, slots: e.target.value })} />
                </label>
                <label className="text-[13px] font-bold text-white/70">Talent pay ($)
                  <input type="number" min={1} inputMode="decimal" className={field} value={form.pay} onChange={(e) => setForm({ ...form, pay: e.target.value })} />
                </label>
              </div>
              <textarea className={`${field} min-h-[96px] py-3`} placeholder="Brief and requirements. Shown after you approve." value={form.brief} onChange={(e) => setForm({ ...form, brief: e.target.value })} />
              <div className="flex gap-2">
                <button type="submit" className={`${btn} flex-1`} style={{ background: gold, color: '#000' }}>{form.id ? 'Save job' : 'Post job'}</button>
                {form.id && <button type="button" className={`${btn} border border-white/25`} onClick={() => setForm(empty)}>Cancel</button>}
              </div>
            </form>

            {data.jobs.length === 0 && <p className="text-[16px] font-bold text-white/60">No jobs yet.</p>}
            {data.jobs.map((job) => (
              <article key={job.id} className="space-y-3 border border-white/15 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-[20px] font-bold">{job.sample ? `SAMPLE · ${job.role}` : job.role}</h3>
                    <p className="text-[14px] font-bold text-white/55">Client · {job.clientName}</p>
                  </div>
                  <p className="text-[20px] font-bold" style={{ color: gold }}>${job.pay}</p>
                </div>
                <p className="text-[15px] text-white/80">{pretty(job.date)} · {job.callTime || 'No call time'} · {job.duration}</p>
                <p className="text-[15px] text-white/80">{job.hideArea ? 'Area hidden' : job.area}{job.address ? ` · ${job.address}` : ''}</p>
                <p className="text-[14px] font-bold uppercase tracking-wide">{job.status} · {job.applicants.filter((a) => a.status === 'approved').length}/{job.slots} booked</p>
                {job.brief && <p className="whitespace-pre-wrap text-[15px] text-white/75">{job.brief}</p>}

                {job.applicants.length === 0 && <p className="text-[15px] text-white/60">No responses yet.</p>}
                {job.applicants.map((person) => {
                  const canApprove = job.status === 'open' && (person.status === 'available' || person.status === 'claimed') && !person.conflict && Boolean(job.callTime) && Boolean(job.address);
                  return (
                    <div key={person.talentId} className="space-y-2 border-t border-white/10 pt-3">
                      <p className="text-[16px] font-bold">{person.name} · {RESPONSE[person.status]}</p>
                      {person.conflict && <p className="text-[15px] font-bold text-amber-200">Booked this date · {person.conflict.role}</p>}
                      <div className="flex flex-wrap gap-2">
                        {(person.status === 'available' || person.status === 'claimed') && (
                          <button type="button" disabled={!canApprove} onClick={() => post({ action: 'approve', jobId: job.id, talentId: person.talentId })} className={btn} style={{ background: gold, color: '#000' }}>
                            Approve
                          </button>
                        )}
                        {(person.status === 'available' || person.status === 'claimed') && (
                          <button type="button" onClick={() => post({ action: 'decline', jobId: job.id, talentId: person.talentId })} className={`${btn} border border-white/25`}>
                            Decline
                          </button>
                        )}
                        {person.status === 'approved' && (
                          <button type="button" onClick={() => post({ action: 'release', jobId: job.id, talentId: person.talentId })} className={`${btn} border border-white/25`}>
                            Release
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
                {job.freeThatDay.length > 0 && (
                  <p className="text-[14px] text-white/65">Marked this date free: {job.freeThatDay.map((t) => t.name).join(', ')}</p>
                )}

                <div className="space-y-2 border-t border-white/10 pt-3">
                  {job.updates.map((item) => (
                    <p key={item.id} className="text-[15px]"><span className="font-bold text-white/55">{item.authorName}: </span>{item.body}</p>
                  ))}
                  <textarea value={note[job.id] || ''} onChange={(e) => setNote({ ...note, [job.id]: e.target.value })} placeholder="Update the people on this job" className={`${field} min-h-[80px] py-3`} />
                  <button type="button" className={`${btn} w-full border border-white/25`} onClick={async () => {
                    const result = await post({ action: 'update', jobId: job.id, body: note[job.id] || '' });
                    if (result) setNote({ ...note, [job.id]: '' });
                  }}>
                    Send update
                  </button>
                </div>

                <div className="flex gap-2">
                  <button type="button" className={`${btn} flex-1 border border-white/25`} onClick={() => { setForm({ ...empty, ...job, slots: String(job.slots), pay: String(job.pay) }); scrollTo({ top: 0, behavior: 'smooth' }); }}>
                    Edit
                  </button>
                  <button type="button" className={`${btn} flex-1 border border-white/25`} onClick={() => post({ action: 'status', jobId: job.id, status: job.status === 'open' ? 'closed' : 'open' })}>
                    {job.status === 'open' ? 'Close' : 'Reopen'}
                  </button>
                </div>
              </article>
            ))}
            <p className="text-[13px] font-bold text-white/45">Stored in {data.persistence === 'blobs' ? 'Netlify Blobs' : 'a local file on this machine'}.</p>
          </>
        )}

        {tab === 'talent' && (
          <div className="space-y-4">
            <form className="space-y-3 border border-white/15 p-4" onSubmit={async (e) => {
              e.preventDefault();
              const result = await post({ action: 'invite', ...invite });
              if (result?.url) {
                const absolute = result.url.startsWith('http') ? result.url : `${location.origin}${result.url}`;
                setLink(`${absolute} · code ${result.code}`);
                try { await navigator.clipboard.writeText(absolute); } catch { /* copy is optional */ }
                setInvite({ name: '', email: '', instagram: '' });
              }
            }}>
              <h2 className="text-[14px] font-bold uppercase tracking-wide" style={{ color: gold }}>Invite talent</h2>
              <p className="text-[15px] text-white/70">The link works once, for 7 days. Nothing is emailed until you send it.</p>
              <input className={field} placeholder="Name" value={invite.name} onChange={(e) => setInvite({ ...invite, name: e.target.value })} />
              <input type="email" className={field} placeholder="Email" value={invite.email} onChange={(e) => setInvite({ ...invite, email: e.target.value })} />
              <input className={field} placeholder="Instagram" value={invite.instagram} onChange={(e) => setInvite({ ...invite, instagram: e.target.value })} />
              <button type="submit" className={`${btn} w-full`} style={{ background: gold, color: '#000' }}>Create invite</button>
              {link && <p className="break-all text-[14px] font-bold text-emerald-300">{link}</p>}
            </form>
            {data.talent.map((person) => (
              <div key={person.id} className="flex items-center gap-3 border border-white/15 p-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[16px] font-bold">{person.name}{person.sample ? ' · Sample' : ''}</p>
                  <p className="truncate text-[13px] text-white/55">{person.email} · {person.active ? 'Active' : 'Off'}{person.avail.length ? ` · ${person.avail.length} free days` : ''}</p>
                </div>
                {person.active && !person.sample && (
                  <button type="button" className="min-h-[44px] text-[13px] font-bold text-white/60 underline" onClick={() => post({ action: 'deactivate', talentId: person.id })}>Off</button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
