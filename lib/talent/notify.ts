import { sendNotification, setVapidDetails } from 'web-push';
import type { PushSub, Talent } from './types';

let vapidReady = false;

export function pushConfigured(): boolean {
  return Boolean(process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY);
}

export function emailConfigured(): boolean {
  const gmail = Boolean(process.env.GMAIL_USER && process.env.GMAIL_APP_PASSWORD);
  return gmail || Boolean(process.env.RESEND_API_KEY);
}

export function publicPushKey(): string | null {
  return process.env.VAPID_PUBLIC_KEY || null;
}

function ensureVapid() {
  if (vapidReady) return;
  const pub = process.env.VAPID_PUBLIC_KEY || '';
  const priv = process.env.VAPID_PRIVATE_KEY || '';
  if (!pub || !priv) return;
  setVapidDetails(process.env.VAPID_SUBJECT || 'mailto:influencemodelsagency@gmail.com', pub, priv);
  vapidReady = true;
}

function esc(value: string): string {
  return value.replace(/[&<>"']/g, (ch) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch] || ch
  ));
}

function appOrigin(): string {
  return process.env.URL || process.env.DEPLOY_PRIME_URL || process.env.NEXT_PUBLIC_BASE_URL || 'https://influencecreators.marketing';
}

async function sendMail(to: string, payload: { title: string; body: string; url: string }) {
  const link = `${appOrigin()}${payload.url}`;
  const html = `
    <div style="font-family:Arial,Helvetica,sans-serif;background:#080808;color:#fff;padding:28px;max-width:520px;">
      <p style="margin:0 0 12px;font-size:13px;font-weight:700;letter-spacing:3px;color:#c9a96e;">INFLUENCE</p>
      <h1 style="margin:0 0 12px;font-size:22px;line-height:1.3;">${esc(payload.title)}</h1>
      <p style="margin:0 0 20px;font-size:16px;line-height:1.45;">${esc(payload.body)}</p>
      <a href="${esc(link)}" style="display:inline-block;background:#c9a96e;color:#000;font-weight:700;text-decoration:none;padding:14px 18px;">Open the job</a>
    </div>`;
  if (process.env.GMAIL_USER && process.env.GMAIL_APP_PASSWORD) {
    const nodemailer = await import('nodemailer');
    const transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: { user: process.env.GMAIL_USER, pass: process.env.GMAIL_APP_PASSWORD },
    });
    await transporter.sendMail({
      from: `"Influence" <${process.env.GMAIL_USER}>`,
      to,
      subject: payload.title,
      html,
    });
    return;
  }
  if (process.env.RESEND_API_KEY) {
    const { Resend } = await import('resend');
    const from = process.env.RESEND_FROM_EMAIL || 'Influence <onboarding@resend.dev>';
    const resend = new Resend(process.env.RESEND_API_KEY);
    const sent = await resend.emails.send({ from, to: [to], subject: payload.title, html });
    if (sent.error) throw new Error(sent.error.message);
  }
}

export async function deliver(opts: {
  recipients: Talent[];
  subs: PushSub[];
  payload: { title: string; body: string; url: string; tag: string };
}): Promise<{ pushed: number; emailed: number; dead: string[] }> {
  const people = opts.recipients.filter((t) => t.active && !t.sample);
  const ids = new Set(people.map((t) => t.id));
  const subs = opts.subs.filter((s) => ids.has(s.talentId));
  let pushed = 0;
  const dead: string[] = [];
  const reached = new Set<string>();

  if (pushConfigured() && subs.length) {
    ensureVapid();
    const body = JSON.stringify({
      title: opts.payload.title,
      body: opts.payload.body,
      url: opts.payload.url,
      tag: opts.payload.tag,
    });
    await Promise.all(subs.map(async (sub) => {
      try {
        await sendNotification(
          { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
          body,
        );
        pushed += 1;
        reached.add(sub.talentId);
      } catch (error) {
        const status = (error as { statusCode?: number }).statusCode;
        if (status === 404 || status === 410) dead.push(sub.endpoint);
      }
    }));
  }

  let emailed = 0;
  const fallback = people.filter((t) => t.email && !reached.has(t.id));
  if (emailConfigured() && fallback.length) {
    const results = await Promise.all(fallback.map(async (t) => {
      try {
        await sendMail(t.email, opts.payload);
        return true;
      } catch (error) {
        console.error('Talent email failed', error);
        return false;
      }
    }));
    emailed = results.filter(Boolean).length;
  }

  return { pushed, emailed, dead };
}
