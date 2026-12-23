import { createHash, randomBytes, timingSafeEqual } from 'crypto';
import type {
  BoardState,
  Job,
  JobInput,
  Notice,
  ResponseStatus,
  Talent,
  TalentJobView,
} from './types';

export const PREVIEW_LOGINS: Record<string, string> = {
  SAMPLE1: 'sample-talent-1',
  SAMPLE2: 'sample-talent-2',
};

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const ENGAGED = new Set<ResponseStatus>(['available', 'claimed', 'approved']);

export type Mutate<T> =
  | { ok: true; state: BoardState; value: T }
  | { ok: false; error: string; status: number };

export function emptyState(): BoardState {
  return {
    talent: [],
    jobs: [],
    invites: [],
    sessions: [],
    pairs: [],
    push: [],
    notices: [],
    seeded: false,
  };
}

export function hashSecret(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

export function newId(prefix: string): string {
  return `${prefix}_${randomBytes(8).toString('hex')}`;
}

export function newCode(len = 6): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = randomBytes(len);
  let out = '';
  for (let i = 0; i < len; i++) out += alphabet[bytes[i] % alphabet.length];
  return out;
}

export function todayET(now = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/New_York',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

export function addDays(iso: string, days: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

export function formatDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  return new Intl.DateTimeFormat('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(y, m - 1, d)));
}

export function jobHeadline(job: { role: string; sample?: boolean }): string {
  return job.sample ? `SAMPLE · ${job.role}` : job.role;
}

export function newJobCopy(job: Job): { title: string; body: string } {
  const area = job.hideArea ? 'Location after you are booked' : job.area;
  return {
    title: `New job · ${job.role}`,
    body: `${formatDate(job.date)} · ${job.duration} · ${area} · $${job.pay}`,
  };
}

function fail(error: string, status: number): Mutate<never> {
  return { ok: false, error, status };
}

function ok<T>(state: BoardState, value: T): Mutate<T> {
  return { ok: true, state, value };
}

function clone(state: BoardState): BoardState {
  return structuredClone(state);
}

function clean(value: unknown, max: number): string {
  return String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
}

export function bookingConflict(
  state: BoardState,
  talentId: string,
  date: string,
  exceptJobId?: string,
): { jobId: string; role: string } | null {
  for (const job of state.jobs) {
    if (job.id === exceptJobId) continue;
    if (job.date !== date) continue;
    if (job.responses[talentId]?.status === 'approved') {
      return { jobId: job.id, role: job.role };
    }
  }
  return null;
}

function approvedCount(job: Job): number {
  return Object.values(job.responses).filter((r) => r.status === 'approved').length;
}

function sortNewest<T extends { createdAt: string }>(rows: T[]): T[] {
  return [...rows].sort((a, b) => (a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : 0));
}

export function normalizeState(input: Partial<BoardState> | null | undefined): BoardState {
  const base = emptyState();
  if (!input || typeof input !== 'object') return base;
  return {
    talent: Array.isArray(input.talent) ? input.talent : [],
    jobs: Array.isArray(input.jobs) ? input.jobs : [],
    invites: Array.isArray(input.invites) ? input.invites : [],
    sessions: Array.isArray(input.sessions) ? input.sessions : [],
    pairs: Array.isArray(input.pairs) ? input.pairs : [],
    push: Array.isArray(input.push) ? input.push : [],
    notices: Array.isArray(input.notices) ? input.notices : [],
    seeded: Boolean(input.seeded),
  };
}

export function prune(state: BoardState, nowIso: string): BoardState {
  const next = clone(state);
  next.sessions = next.sessions.filter((s) => s.expiresAt > nowIso);
  next.pairs = next.pairs.filter((p) => p.expiresAt > nowIso);
  const keep = new Map<string, Notice[]>();
  for (const notice of next.notices) {
    const list = keep.get(notice.talentId) || [];
    list.push(notice);
    keep.set(notice.talentId, list);
  }
  next.notices = [];
  Array.from(keep.values()).forEach((list) => {
    next.notices.push(...list.sort((a, b) => (a.at < b.at ? 1 : -1)).slice(0, 20));
  });
  return next;
}

export function sessionTalent(state: BoardState, sessionId: string, nowIso: string): Talent | null {
  const session = state.sessions.find((s) => s.id === sessionId && s.expiresAt > nowIso);
  if (!session) return null;
  const talent = state.talent.find((t) => t.id === session.talentId && t.active);
  return talent || null;
}

function viewJob(job: Job, talentId: string): TalentJobView {
  const mine = job.responses[talentId];
  const booked = approvedCount(job);
  const approved = mine?.status === 'approved';
  const thread = mine && ENGAGED.has(mine.status);
  const view: TalentJobView = {
    id: job.id,
    role: job.role,
    sample: Boolean(job.sample),
    date: job.date,
    duration: job.duration,
    area: job.hideArea && !approved ? null : job.area,
    pay: job.pay,
    slots: job.slots,
    booked,
    status: job.status,
    createdAt: job.createdAt,
    myResponse: mine?.status || null,
  };
  if (approved) {
    view.callTime = job.callTime;
    view.address = job.address;
    view.brief = job.brief;
  }
  if (thread) {
    view.updates = job.updates.map((u) => ({
      id: u.id,
      authorName: u.authorName,
      body: u.body,
      at: u.at,
    }));
  }
  return view;
}

export function talentFeed(state: BoardState, talentId: string) {
  const jobs = sortNewest(state.jobs);
  const open = jobs
    .filter((job) => job.status === 'open' || job.status === 'filled')
    .map((job) => viewJob(job, talentId));
  const applied = jobs
    .filter((job) => {
      const status = job.responses[talentId]?.status;
      return job.status === 'open' && (status === 'available' || status === 'claimed');
    })
    .map((job) => viewJob(job, talentId));
  const bookings = jobs
    .filter((job) => job.responses[talentId]?.status === 'approved')
    .map((job) => viewJob(job, talentId));
  const notices = state.notices
    .filter((n) => n.talentId === talentId)
    .sort((a, b) => (a.at < b.at ? 1 : -1));
  return { open, applied, bookings, notices };
}

export function validateJob(input: JobInput): { ok: true; value: JobInput } | { ok: false; error: string } {
  const value: JobInput = {
    id: input.id,
    clientName: clean(input.clientName, 80),
    role: clean(input.role, 40),
    date: clean(input.date, 10),
    callTime: clean(input.callTime, 40),
    duration: clean(input.duration, 40),
    area: clean(input.area, 80),
    hideArea: Boolean(input.hideArea),
    address: clean(input.address, 160),
    slots: Math.round(Number(input.slots)),
    pay: Math.round(Number(input.pay)),
    brief: String(input.brief ?? '').trim().slice(0, 2000),
  };
  if (!value.clientName) return { ok: false, error: 'Add the client name' };
  if (!value.role) return { ok: false, error: 'Add the role' };
  if (!DATE_RE.test(value.date)) return { ok: false, error: 'Add the date' };
  if (!value.duration) return { ok: false, error: 'Add the duration' };
  if (!value.area) return { ok: false, error: 'Add the area' };
  if (!Number.isFinite(value.slots) || value.slots < 1 || value.slots > 30) {
    return { ok: false, error: 'Talent needed must be 1–30' };
  }
  if (!Number.isFinite(value.pay) || value.pay < 1 || value.pay > 20000) {
    return { ok: false, error: 'Add talent pay' };
  }
  return { ok: true, value };
}

export function saveJob(state: BoardState, input: JobInput, nowIso: string): Mutate<{ job: Job; created: boolean }> {
  const parsed = validateJob(input);
  if (!parsed.ok) return fail(parsed.error, 400);
  const next = clone(state);
  const value = parsed.value;
  if (value.id) {
    const job = next.jobs.find((j) => j.id === value.id);
    if (!job) return fail('Job not found', 404);
    if (value.slots < approvedCount(job)) return fail('Slots are below the number already booked', 400);
    Object.assign(job, value);
    if (job.status !== 'closed') {
      job.status = approvedCount(job) >= job.slots ? 'filled' : 'open';
    }
    return ok(next, { job, created: false });
  }
  const job: Job = {
    id: newId('job'),
    clientName: value.clientName,
    role: value.role,
    date: value.date,
    callTime: value.callTime,
    duration: value.duration,
    area: value.area,
    hideArea: value.hideArea,
    address: value.address,
    slots: value.slots,
    pay: value.pay,
    brief: value.brief,
    status: 'open',
    createdAt: nowIso,
    responses: {},
    updates: [],
  };
  next.jobs.push(job);
  return ok(next, { job, created: true });
}

export function respond(
  state: BoardState,
  talentId: string,
  jobId: string,
  status: 'available' | 'unavailable' | 'claimed',
  nowIso: string,
): Mutate<{ job: Job }> {
  const next = clone(state);
  const job = next.jobs.find((j) => j.id === jobId);
  const talent = next.talent.find((t) => t.id === talentId && t.active);
  if (!job || !talent) return fail('Job not found', 404);
  if (job.status !== 'open') return fail(job.status === 'filled' ? 'This job is filled' : 'This job is closed', 409);
  if (job.responses[talentId]?.status === 'approved') return fail('You are already booked', 409);
  job.responses[talentId] = { status, at: nowIso };
  return ok(next, { job });
}

export function approve(state: BoardState, jobId: string, talentId: string, nowIso: string): Mutate<{ job: Job; filled: boolean }> {
  const next = clone(state);
  const job = next.jobs.find((j) => j.id === jobId);
  const talent = next.talent.find((t) => t.id === talentId && t.active);
  if (!job || !talent) return fail('Job not found', 404);
  if (job.status !== 'open') return fail('Job is not open', 409);
  const current = job.responses[talentId];
  if (!current || (current.status !== 'available' && current.status !== 'claimed')) {
    return fail('They have not said they are available', 409);
  }
  if (!job.callTime || !job.address) return fail('Add call time and address first', 400);
  const conflict = bookingConflict(next, talentId, job.date, job.id);
  if (conflict) return fail(`Booked this date · ${conflict.role}`, 409);
  job.responses[talentId] = { status: 'approved', at: nowIso };
  const filled = approvedCount(job) >= job.slots;
  if (filled) job.status = 'filled';
  return ok(next, { job, filled });
}

export function decline(state: BoardState, jobId: string, talentId: string, nowIso: string): Mutate<{ job: Job }> {
  const next = clone(state);
  const job = next.jobs.find((j) => j.id === jobId);
  if (!job || !job.responses[talentId]) return fail('Response not found', 404);
  if (job.responses[talentId].status === 'approved') return fail('Release the booking first', 409);
  job.responses[talentId] = { status: 'declined', at: nowIso };
  return ok(next, { job });
}

export function release(state: BoardState, jobId: string, talentId: string): Mutate<{ job: Job }> {
  const next = clone(state);
  const job = next.jobs.find((j) => j.id === jobId);
  if (!job || job.responses[talentId]?.status !== 'approved') return fail('Booking not found', 404);
  delete job.responses[talentId];
  if (job.status === 'filled') job.status = 'open';
  return ok(next, { job });
}

export function setJobStatus(state: BoardState, jobId: string, status: 'open' | 'closed'): Mutate<{ job: Job }> {
  const next = clone(state);
  const job = next.jobs.find((j) => j.id === jobId);
  if (!job) return fail('Job not found', 404);
  if (status === 'open' && approvedCount(job) >= job.slots) return fail('Job is already filled', 409);
  job.status = status === 'open' ? 'open' : 'closed';
  return ok(next, { job });
}

export function postUpdate(
  state: BoardState,
  author: { id: string; name: string },
  jobId: string,
  body: string,
  nowIso: string,
): Mutate<{ job: Job; updateId: string }> {
  const text = String(body ?? '').trim().slice(0, 500);
  if (!text) return fail('Write an update', 400);
  const next = clone(state);
  const job = next.jobs.find((j) => j.id === jobId);
  if (!job) return fail('Job not found', 404);
  if (author.id !== 'admin') {
    const status = job.responses[author.id]?.status;
    if (!status || !ENGAGED.has(status)) return fail('Join this job before posting', 403);
  }
  const updateId = newId('upd');
  job.updates.push({ id: updateId, authorId: author.id, authorName: author.name, body: text, at: nowIso });
  return ok(next, { job, updateId });
}

export function setAvail(state: BoardState, talentId: string, dates: string[]): Mutate<{ dates: string[] }> {
  if (!Array.isArray(dates) || dates.length > 90) return fail('Too many dates', 400);
  const unique = Array.from(new Set(dates.map((d) => clean(d, 10)))).filter((d) => DATE_RE.test(d)).sort();
  const next = clone(state);
  const talent = next.talent.find((t) => t.id === talentId && t.active);
  if (!talent) return fail('Signed out', 401);
  talent.avail = unique;
  return ok(next, { dates: unique });
}

export function createInvite(
  state: BoardState,
  input: { name: string; email: string; instagram: string },
  now: Date,
): Mutate<{ token: string; code: string; talent: Talent }> {
  const name = clean(input.name, 80);
  const email = clean(input.email, 120).toLowerCase();
  const instagram = clean(input.instagram, 40).replace(/^@/, '');
  if (!name) return fail('Add a name', 400);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail('Add a valid email', 400);
  const next = clone(state);
  let talent = next.talent.find((t) => t.email.toLowerCase() === email);
  if (!talent) {
    talent = {
      id: newId('talent'),
      name,
      email,
      instagram,
      active: true,
      avail: [],
      createdAt: now.toISOString(),
    };
    next.talent.push(talent);
  } else {
    talent.name = name;
    talent.instagram = instagram || talent.instagram;
    talent.active = true;
  }
  const token = randomBytes(18).toString('base64url');
  const code = newCode(6);
  next.invites.push({
    id: newId('inv'),
    talentId: talent.id,
    tokenHash: hashSecret(token),
    codeHash: hashSecret(code),
    expiresAt: new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000).toISOString(),
    used: false,
  });
  return ok(next, { token, code, talent });
}

export function acceptSecret(state: BoardState, secret: string, now: Date): Mutate<{ sessionId: string }> {
  const value = secret.trim();
  if (!value) return fail('Enter your code', 400);
  const next = prune(clone(state), now.toISOString());
  const hashed = hashSecret(value);
  const invite = next.invites.find((i) => !i.used && i.expiresAt > now.toISOString() && (i.tokenHash === hashed || i.codeHash === hashed));
  let talentId = invite?.talentId || '';
  if (invite) invite.used = true;
  if (!talentId) {
    const pair = next.pairs.find((p) => p.codeHash === hashed && p.expiresAt > now.toISOString());
    if (pair) {
      talentId = pair.talentId;
      next.pairs = next.pairs.filter((p) => p !== pair);
    }
  }
  const talent = next.talent.find((t) => t.id === talentId && t.active);
  if (!talent) return fail('Code not valid', 401);
  const sessionId = randomBytes(24).toString('hex');
  next.sessions.push({
    id: sessionId,
    talentId: talent.id,
    expiresAt: new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000).toISOString(),
  });
  return ok(next, { sessionId });
}

export function openPreviewSession(state: BoardState, talentId: string, now: Date): Mutate<{ sessionId: string }> {
  const next = clone(state);
  const talent = next.talent.find((t) => t.id === talentId && t.active);
  if (!talent) return fail('Code not valid', 401);
  const sessionId = randomBytes(24).toString('hex');
  next.sessions.push({
    id: sessionId,
    talentId,
    expiresAt: new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000).toISOString(),
  });
  return ok(next, { sessionId });
}

export function logout(state: BoardState, sessionId: string): BoardState {
  const next = clone(state);
  next.sessions = next.sessions.filter((s) => s.id !== sessionId);
  return next;
}

export function createPair(state: BoardState, talentId: string, now: Date): Mutate<{ code: string }> {
  const next = clone(state);
  if (!next.talent.some((t) => t.id === talentId && t.active)) return fail('Signed out', 401);
  const code = newCode(6);
  next.pairs = next.pairs.filter((p) => p.talentId !== talentId);
  next.pairs.push({
    talentId,
    codeHash: hashSecret(code),
    expiresAt: new Date(now.getTime() + 15 * 60 * 1000).toISOString(),
  });
  return ok(next, { code });
}

export function savePush(
  state: BoardState,
  talentId: string,
  sub: { endpoint?: string; keys?: { p256dh?: string; auth?: string } },
): Mutate<{ endpoint: string }> {
  const endpoint = clean(sub.endpoint, 2000);
  const p256dh = clean(sub.keys?.p256dh, 200);
  const auth = clean(sub.keys?.auth, 200);
  if (!endpoint || !p256dh || !auth) return fail('Subscription missing', 400);
  const next = clone(state);
  next.push = next.push.filter((p) => p.endpoint !== endpoint);
  next.push.push({ talentId, endpoint, p256dh, auth });
  return ok(next, { endpoint });
}

export function dropPush(state: BoardState, talentId: string, endpoint: string): BoardState {
  const next = clone(state);
  next.push = next.push.filter((p) => !(p.talentId === talentId && p.endpoint === endpoint));
  return next;
}

export function dropPushEndpoints(state: BoardState, endpoints: string[]): BoardState {
  if (!endpoints.length) return state;
  const gone = new Set(endpoints);
  const next = clone(state);
  next.push = next.push.filter((p) => !gone.has(p.endpoint));
  return next;
}

export function addNotices(
  state: BoardState,
  talentIds: string[],
  payload: { title: string; body: string; url: string },
  nowIso: string,
): BoardState {
  const next = clone(state);
  for (const talentId of talentIds) {
    next.notices.push({
      id: newId('note'),
      talentId,
      title: payload.title,
      body: payload.body,
      url: payload.url,
      at: nowIso,
    });
  }
  return prune(next, nowIso);
}

export function dismissNotice(state: BoardState, talentId: string, noticeId: string): BoardState {
  const next = clone(state);
  next.notices = next.notices.filter((n) => !(n.talentId === talentId && n.id === noticeId));
  return next;
}

export function deactivate(state: BoardState, talentId: string): Mutate<{ talent: Talent }> {
  const next = clone(state);
  const talent = next.talent.find((t) => t.id === talentId);
  if (!talent) return fail('Talent not found', 404);
  talent.active = false;
  next.sessions = next.sessions.filter((s) => s.talentId !== talentId);
  return ok(next, { talent });
}

export function adminJobs(state: BoardState) {
  return sortNewest(state.jobs).map((job) => {
    const applicants = Object.entries(job.responses).map(([talentId, response]) => {
      const talent = state.talent.find((t) => t.id === talentId);
      return {
        talentId,
        name: talent?.name || 'Unknown',
        email: talent?.email || '',
        instagram: talent?.instagram || '',
        status: response.status,
        at: response.at,
        conflict: response.status === 'approved' ? null : bookingConflict(state, talentId, job.date, job.id),
      };
    });
    const responded = new Set(Object.keys(job.responses));
    const freeThatDay = state.talent
      .filter((t) => t.active && t.avail.includes(job.date) && !responded.has(t.id))
      .map((t) => ({ talentId: t.id, name: t.name }));
    return { ...job, applicants, freeThatDay };
  });
}

export function engagedTalentIds(job: Job, exceptId?: string): string[] {
  return Object.entries(job.responses)
    .filter(([id, response]) => id !== exceptId && ENGAGED.has(response.status))
    .map(([id]) => id);
}

export function seedPreview(state: BoardState, now = new Date()): BoardState {
  if (state.seeded || state.jobs.length > 0 || state.talent.length > 0) {
    const next = clone(state);
    next.seeded = true;
    return next;
  }
  const next = clone(state);
  const today = todayET(now);
  const dayA = addDays(today, 2);
  const dayB = addDays(today, 6);
  const t1: Talent = {
    id: 'sample-talent-1',
    name: 'Sample Talent',
    email: 'sample.talent@example.com',
    instagram: '',
    active: true,
    avail: [dayA, dayB],
    createdAt: new Date(now.getTime() - 86400000).toISOString(),
    sample: true,
  };
  const t2: Talent = {
    id: 'sample-talent-2',
    name: 'Sample Two',
    email: 'sample.two@example.com',
    instagram: '',
    active: true,
    avail: [],
    createdAt: new Date(now.getTime() - 86400000).toISOString(),
    sample: true,
  };
  const dancer: Job = {
    id: 'job_sample_dancer',
    clientName: 'Sample Client',
    role: 'Dancer',
    date: dayA,
    callTime: '6:00 PM',
    duration: '3 hours',
    area: 'Brickell',
    hideArea: false,
    address: '100 Sample Street, Miami, FL',
    slots: 1,
    pay: 300,
    brief: 'Sample brief. This is not a real booking.',
    status: 'filled',
    createdAt: new Date(now.getTime() - 3600000).toISOString(),
    sample: true,
    responses: { [t1.id]: { status: 'approved', at: new Date(now.getTime() - 1800000).toISOString() } },
    updates: [{
      id: 'upd_sample_dancer',
      authorId: 'admin',
      authorName: 'Influence',
      body: 'Sample update: call time stays 6:00 PM.',
      at: new Date(now.getTime() - 1200000).toISOString(),
    }],
  };
  const host: Job = {
    id: 'job_sample_host',
    clientName: 'Sample Client',
    role: 'Host',
    date: dayA,
    callTime: '8:00 PM',
    duration: '4 hours',
    area: 'Downtown Miami',
    hideArea: false,
    address: '200 Sample Avenue, Miami, FL',
    slots: 2,
    pay: 250,
    brief: 'Sample requirements. Black outfit.',
    status: 'open',
    createdAt: new Date(now.getTime() - 2400000).toISOString(),
    sample: true,
    responses: { [t1.id]: { status: 'available', at: new Date(now.getTime() - 600000).toISOString() } },
    updates: [],
  };
  const model: Job = {
    id: 'job_sample_model',
    clientName: 'Sample Client',
    role: 'Model',
    date: dayB,
    callTime: '10:00 AM',
    duration: '6 hours',
    area: 'Wynwood',
    hideArea: false,
    address: '300 Sample Road, Miami, FL',
    slots: 1,
    pay: 400,
    brief: 'Sample shoot brief.',
    status: 'open',
    createdAt: new Date(now.getTime() - 600000).toISOString(),
    sample: true,
    responses: { [t2.id]: { status: 'claimed', at: new Date(now.getTime() - 300000).toISOString() } },
    updates: [],
  };
  const copy = newJobCopy(model);
  next.talent = [t1, t2];
  next.jobs = [dancer, host, model];
  next.notices = [{
    id: 'note_sample_model',
    talentId: t1.id,
    title: copy.title,
    body: copy.body,
    url: `/talent?job=${model.id}`,
    at: model.createdAt,
  }];
  next.seeded = true;
  return next;
}
