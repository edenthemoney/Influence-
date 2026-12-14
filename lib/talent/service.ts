import { PREVIEW_ADMIN_CODE, adminAuthorized, clearSessionCookie, isPreviewContext, readSessionId, setSessionCookie } from './auth';
import {
  acceptSecret,
  addNotices,
  adminJobs,
  approve,
  createInvite,
  createPair,
  deactivate,
  decline,
  dismissNotice,
  dropPush,
  dropPushEndpoints,
  engagedTalentIds,
  formatDate,
  logout,
  newJobCopy,
  openPreviewSession,
  postUpdate,
  PREVIEW_LOGINS,
  release,
  respond,
  saveJob,
  savePush,
  sessionTalent,
  setAvail,
  setJobStatus,
  talentFeed,
  todayET,
} from './logic';
import { deliver, emailConfigured, publicPushKey, pushConfigured } from './notify';
import { persistenceKind, readState, update, type Outcome } from './store';
import type { BoardState, Job, Talent } from './types';

type Fail = { ok: false; error: string; status: number };
type Notice = { title: string; body: string; url: string; tag: string; talentIds: string[] };

function nowDate() {
  return new Date();
}

function activeByIds(state: BoardState, ids: string[]): Talent[] {
  const want = new Set(ids);
  return state.talent.filter((t) => want.has(t.id));
}

async function fanout(notices: Notice[]) {
  let pushed = 0;
  let emailed = 0;
  for (const notice of notices) {
    if (notice.talentIds.length === 0) continue;
    const state = await readState();
    const result = await deliver({
      recipients: activeByIds(state, notice.talentIds),
      subs: state.push,
      payload: notice,
    });
    pushed += result.pushed;
    emailed += result.emailed;
    if (result.dead.length) {
      await update((current) => ({ state: dropPushEndpoints(current, result.dead), result: true }));
    }
  }
  return { pushed, emailed };
}

function bookedCopy(job: Job) {
  return {
    title: `You're booked · ${job.role}`,
    body: job.callTime
      ? `Call time ${job.callTime}. Address and brief are in the app.`
      : 'Address and brief are in the app.',
    url: `/talent?job=${job.id}`,
    tag: `booked-${job.id}`,
  };
}

export async function acceptInvite(secret: string) {
  const raw = String(secret || '').trim();
  const value = raw.length === 6 ? raw.toUpperCase() : raw;
  const now = nowDate();
  const previewId = isPreviewContext() ? PREVIEW_LOGINS[value] : undefined;
  const saved = await update<Outcome>((state) => {
    const opened = previewId
      ? openPreviewSession(state, previewId, now)
      : acceptSecret(state, value, now);
    if (!opened.ok) return { state, result: opened };
    return { state: opened.state, result: opened };
  });
  if (!saved.ok) return saved;
  setSessionCookie(saved.value.sessionId);
  return { ok: true as const };
}

export async function talentGet() {
  const sessionId = readSessionId();
  const state = await readState();
  const talent = sessionId ? sessionTalent(state, sessionId, nowDate().toISOString()) : null;
  if (!talent || !sessionId) {
    return {
      ok: false as const,
      status: 401,
      body: {
        error: 'signed out',
        preview: isPreviewContext(),
        previewCodes: isPreviewContext() ? Object.keys(PREVIEW_LOGINS) : [],
      },
    };
  }
  const feed = talentFeed(state, talent.id);
  return {
    ok: true as const,
    body: {
      preview: isPreviewContext(),
      me: { id: talent.id, name: talent.name, email: talent.email, sample: Boolean(talent.sample) },
      today: todayET(),
      avail: talent.avail,
      pushKey: publicPushKey(),
      pushOn: pushConfigured(),
      emailOn: emailConfigured(),
      ...feed,
    },
  };
}

export async function talentPost(body: Record<string, unknown>) {
  const sessionId = readSessionId();
  if (!sessionId) return { ok: false as const, status: 401, error: 'signed out' };
  const action = String(body.action || '');
  const now = nowDate();
  const nowIso = now.toISOString();

  if (action === 'logout') {
    await update((state) => ({ state: logout(state, sessionId), result: true }));
    clearSessionCookie();
    return { ok: true as const, status: 200, body: { ok: true } };
  }

  const notices: Notice[] = [];
  const saved = await update<Outcome>((state) => {
    notices.length = 0;
    const talent = sessionTalent(state, sessionId, nowIso);
    if (!talent) return { state, result: { ok: false as const, error: 'signed out', status: 401 } };
    if (action === 'avail') {
      const result = setAvail(state, talent.id, Array.isArray(body.dates) ? body.dates as string[] : []);
      return { state: result.ok ? result.state : state, result };
    }
    if (action === 'respond') {
      const status = body.status;
      if (status !== 'available' && status !== 'unavailable' && status !== 'claimed') {
        return { state, result: { ok: false as const, error: 'Choose a response', status: 400 } };
      }
      const result = respond(state, talent.id, String(body.jobId || ''), status, nowIso);
      return { state: result.ok ? result.state : state, result };
    }
    if (action === 'update') {
      const result = postUpdate(state, { id: talent.id, name: talent.name.split(' ')[0] }, String(body.jobId || ''), String(body.body || ''), nowIso);
      if (!result.ok) return { state, result };
      const text = String(body.body || '').trim().slice(0, 140);
      const note: Notice = {
        title: `Update · ${result.value.job.role}`,
        body: text,
        url: `/talent?job=${result.value.job.id}`,
        tag: `upd-${result.value.updateId}`,
        talentIds: engagedTalentIds(result.value.job, talent.id),
      };
      notices.push(note);
      const next = addNotices(result.state, note.talentIds, note, nowIso);
      return { state: next, result };
    }
    if (action === 'pushSub') {
      const result = savePush(state, talent.id, (body.subscription || {}) as { endpoint?: string; keys?: { p256dh?: string; auth?: string } });
      return { state: result.ok ? result.state : state, result };
    }
    if (action === 'pushUnsub') {
      return { state: dropPush(state, talent.id, String(body.endpoint || '')), result: { ok: true as const, state, value: {} } };
    }
    if (action === 'pair') {
      const result = createPair(state, talent.id, now);
      return { state: result.ok ? result.state : state, result };
    }
    if (action === 'dismiss') {
      return { state: dismissNotice(state, talent.id, String(body.noticeId || '')), result: { ok: true as const, state, value: {} } };
    }
    return { state, result: { ok: false as const, error: 'Unknown action', status: 400 } };
  });

  if (!saved.ok) {
    if (saved.status === 401) clearSessionCookie();
    return { ok: false as const, status: saved.status, error: saved.error };
  }
  const sent = await fanout(notices);
  const code = saved.ok && action === 'pair' && 'value' in saved && saved.value && typeof saved.value === 'object' && 'code' in saved.value
    ? String((saved.value as { code: string }).code)
    : undefined;
  return { ok: true as const, status: 200, body: { ok: true, code, ...sent } };
}

export async function adminGet(header: string | null) {
  if (!adminAuthorized(header)) {
    return {
      ok: false as const,
      status: 401,
      body: {
        error: 'unauthorized',
        preview: isPreviewContext(),
        previewCode: isPreviewContext() ? PREVIEW_ADMIN_CODE : undefined,
      },
    };
  }
  const state = await readState();
  const jobs = adminJobs(state);
  const newestOpen = jobs.find((job) => job.status === 'open');
  return {
    ok: true as const,
    body: {
      preview: isPreviewContext(),
      today: todayET(),
      persistence: persistenceKind(),
      pushOn: pushConfigured(),
      emailOn: emailConfigured(),
      noticePreview: newestOpen ? newJobCopy(newestOpen) : null,
      jobs,
      talent: state.talent.map((t) => ({
        id: t.id,
        name: t.name,
        email: t.email,
        instagram: t.instagram,
        active: t.active,
        avail: t.avail,
        sample: Boolean(t.sample),
      })),
    },
  };
}

export async function adminPost(header: string | null, body: Record<string, unknown>) {
  if (!adminAuthorized(header)) return { ok: false as const, status: 401, error: 'unauthorized' };
  const action = String(body.action || '');
  const now = nowDate();
  const nowIso = now.toISOString();
  const notices: Notice[] = [];

  const saved = await update<Outcome>((state) => {
    notices.length = 0;
    if (action === 'saveJob') {
      const result = saveJob(state, {
        id: body.id ? String(body.id) : undefined,
        clientName: String(body.clientName || ''),
        role: String(body.role || ''),
        date: String(body.date || ''),
        callTime: String(body.callTime || ''),
        duration: String(body.duration || ''),
        area: String(body.area || ''),
        hideArea: Boolean(body.hideArea),
        address: String(body.address || ''),
        slots: Number(body.slots),
        pay: Number(body.pay),
        brief: String(body.brief || ''),
      }, nowIso);
      if (!result.ok) return { state, result };
      let next = result.state;
      if (result.value.created) {
        const copy = newJobCopy(result.value.job);
        const talentIds = next.talent.filter((t) => t.active).map((t) => t.id);
        const note: Notice = { ...copy, url: `/talent?job=${result.value.job.id}`, tag: `job-${result.value.job.id}`, talentIds };
        notices.push(note);
        next = addNotices(next, talentIds, note, nowIso);
      }
      return { state: next, result };
    }
    if (action === 'approve') {
      const result = approve(state, String(body.jobId || ''), String(body.talentId || ''), nowIso);
      if (!result.ok) return { state, result };
      const job = result.value.job;
      const copy = bookedCopy(job);
      const bookedNote: Notice = { ...copy, talentIds: [String(body.talentId)] };
      notices.push(bookedNote);
      let next = addNotices(result.state, bookedNote.talentIds, bookedNote, nowIso);
      if (result.value.filled) {
        const passed = Object.entries(job.responses)
          .filter(([, response]) => response.status === 'available' || response.status === 'claimed')
          .map(([id]) => id);
        const filled: Notice = {
          title: `Filled · ${job.role}`,
          body: `${formatDate(job.date)} is filled.`,
          url: `/talent?job=${job.id}`,
          tag: `filled-${job.id}`,
          talentIds: passed,
        };
        notices.push(filled);
        next = addNotices(next, passed, filled, nowIso);
      }
      return { state: next, result };
    }
    if (action === 'decline') {
      const result = decline(state, String(body.jobId || ''), String(body.talentId || ''), nowIso);
      if (!result.ok) return { state, result };
      const note: Notice = {
        title: `Not selected · ${result.value.job.role}`,
        body: `${formatDate(result.value.job.date)} went to someone else.`,
        url: `/talent?job=${result.value.job.id}`,
        tag: `declined-${result.value.job.id}-${body.talentId}`,
        talentIds: [String(body.talentId)],
      };
      notices.push(note);
      return { state: addNotices(result.state, note.talentIds, note, nowIso), result };
    }
    if (action === 'release') {
      const result = release(state, String(body.jobId || ''), String(body.talentId || ''));
      return { state: result.ok ? result.state : state, result };
    }
    if (action === 'status') {
      const status = body.status === 'closed' ? 'closed' : 'open';
      const result = setJobStatus(state, String(body.jobId || ''), status);
      return { state: result.ok ? result.state : state, result };
    }
    if (action === 'update') {
      const result = postUpdate(state, { id: 'admin', name: 'Influence' }, String(body.jobId || ''), String(body.body || ''), nowIso);
      if (!result.ok) return { state, result };
      const note: Notice = {
        title: `Update · ${result.value.job.role}`,
        body: String(body.body || '').trim().slice(0, 140),
        url: `/talent?job=${result.value.job.id}`,
        tag: `upd-${result.value.updateId}`,
        talentIds: engagedTalentIds(result.value.job, 'admin'),
      };
      notices.push(note);
      return { state: addNotices(result.state, note.talentIds, note, nowIso), result };
    }
    if (action === 'invite') {
      const result = createInvite(state, {
        name: String(body.name || ''),
        email: String(body.email || ''),
        instagram: String(body.instagram || ''),
      }, now);
      return { state: result.ok ? result.state : state, result };
    }
    if (action === 'deactivate') {
      const result = deactivate(state, String(body.talentId || ''));
      return { state: result.ok ? result.state : state, result };
    }
    return { state, result: { ok: false as const, error: 'Unknown action', status: 400 } satisfies Fail };
  });

  if (!saved.ok) return { ok: false as const, status: saved.status, error: saved.error };
  const sent = await fanout(notices);
  if (action === 'invite' && saved.ok && 'value' in saved && saved.value && typeof saved.value === 'object' && 'token' in saved.value) {
    const value = saved.value as { token: string; code: string; talent: Talent };
    const origin = process.env.URL || process.env.DEPLOY_PRIME_URL || '';
    return {
      ok: true as const,
      status: 200,
      body: {
        ok: true,
        url: `${origin}/talent?invite=${value.token}`,
        code: value.code,
        talentId: value.talent.id,
        ...sent,
      },
    };
  }
  const created = action === 'saveJob' && 'value' in saved && saved.value && typeof saved.value === 'object' && 'created' in saved.value
    ? Boolean((saved.value as { created: boolean }).created)
    : false;
  return { ok: true as const, status: 200, body: { ok: true, created, ...sent } };
}
