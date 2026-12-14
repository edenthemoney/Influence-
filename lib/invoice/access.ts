import crypto from 'crypto';
import type { NextRequest, NextResponse } from 'next/server';
import { InvoiceRequestError } from './errors';
import { lineAmountCents } from './money';
import type { InvoiceView, NormalizedInvoice } from './types';

export const PREVIEW_ACCESS_CODE = 'ICM-PREVIEW-7K4Q';
const COOKIE = 'icm_invoice';
const SESSION_MS = 12 * 60 * 60 * 1000;

export type AccessTier = 'stripe' | 'preview';

type PreviewPayload = {
  v: 1;
  n: string;
  issue: string;
  due: string;
  creator: string;
  bill: { name: string; email: string; business: string; phone: string };
  lines: { d: string; q: number; u: number; a: number }[];
  notes: string;
  terms: string;
  total: number;
};

const hits = new Map<string, number[]>();

const NON_PRODUCTION_CONTEXTS = new Set(['deploy-preview', 'branch-deploy', 'dev']);

/**
 * True unless this build was explicitly a Netlify preview, branch deploy, or dev.
 * CONTEXT is inlined from the build in next.config. Missing or unknown values
 * are production, so the preview access code cannot open a production site.
 */
export function isProductionDeploy(): boolean {
  const context = process.env.CONTEXT;
  return !context || !NON_PRODUCTION_CONTEXTS.has(context);
}

export function accessAvailability() {
  const live = Boolean(process.env.INVOICE_ACCESS_CODE?.trim());
  const previewAvailable = !isProductionDeploy();
  return { configured: live || previewAvailable, live, previewAvailable };
}

function safeEqual(a: string, b: string): boolean {
  const left = crypto.createHash('sha256').update(a).digest();
  const right = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(left, right);
}

function linkSecret(): string {
  const dedicated = process.env.INVOICE_LINK_SECRET?.trim();
  if (dedicated) return dedicated;
  const stripeKey = process.env.STRIPE_SECRET_KEY?.trim();
  if (stripeKey) return stripeKey;
  const access = process.env.INVOICE_ACCESS_CODE?.trim();
  if (access) return access;
  if (!isProductionDeploy()) return 'influence-invoice-preview-signer';
  throw new InvoiceRequestError('Invoice links are not configured.', 503);
}

function mac(message: string): string {
  return crypto.createHmac('sha256', linkSecret()).update(message).digest('base64url').slice(0, 22);
}

export function authenticateCode(code: string): AccessTier | null {
  const submitted = code.trim();
  if (!submitted || submitted.length > 80) return null;
  const configured = process.env.INVOICE_ACCESS_CODE?.trim();
  if (configured && safeEqual(submitted, configured)) return 'stripe';
  if (!isProductionDeploy() && safeEqual(submitted, PREVIEW_ACCESS_CODE)) return 'preview';
  return null;
}

export function signSession(tier: AccessTier): string {
  const body = Buffer.from(JSON.stringify({ tier, exp: Date.now() + SESSION_MS })).toString('base64url');
  return `${body}.${mac(`session.${body}`)}`;
}

export function readSession(token: string | undefined | null): AccessTier | null {
  if (!token) return null;
  const [body, sig] = token.split('.');
  if (!body || !sig || !safeEqual(sig, mac(`session.${body}`))) return null;
  try {
    const payload = JSON.parse(Buffer.from(body, 'base64url').toString()) as { tier?: string; exp?: number };
    if (payload.exp == null || payload.exp < Date.now()) return null;
    if (payload.tier !== 'stripe' && payload.tier !== 'preview') return null;
    return payload.tier;
  } catch {
    return null;
  }
}

export function sessionFromRequest(req: NextRequest): AccessTier | null {
  return readSession(req.cookies.get(COOKIE)?.value);
}

export function cookieSecure(req: NextRequest): boolean {
  const forwarded = req.headers.get('x-forwarded-proto');
  if (forwarded) return forwarded.split(',')[0].trim() === 'https';
  return req.nextUrl.protocol === 'https:';
}

export function setSessionCookie(res: NextResponse, tier: AccessTier, secure: boolean) {
  res.cookies.set(COOKIE, signSession(tier), {
    httpOnly: true,
    sameSite: 'lax',
    secure,
    path: '/',
    maxAge: SESSION_MS / 1000,
  });
}

export function clearSessionCookie(res: NextResponse, secure: boolean) {
  res.cookies.set(COOKIE, '', {
    httpOnly: true,
    sameSite: 'lax',
    secure,
    path: '/',
    maxAge: 0,
  });
}

export function assertSameOrigin(req: NextRequest) {
  const origin = req.headers.get('origin');
  const host = req.headers.get('x-forwarded-host') || req.headers.get('host');
  if (!origin || !host) throw new InvoiceRequestError('Request was rejected.', 403);
  let originHost = '';
  try {
    originHost = new URL(origin).host;
  } catch {
    throw new InvoiceRequestError('Request was rejected.', 403);
  }
  if (originHost !== host) throw new InvoiceRequestError('Request was rejected.', 403);
}

export function clientIp(req: NextRequest): string {
  const forwarded = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim();
  return forwarded || req.headers.get('x-real-ip') || 'unknown';
}

export function rateLimit(key: string, limit: number, windowMs: number) {
  const now = Date.now();
  const recent = (hits.get(key) || []).filter((time) => now - time < windowMs);
  if (recent.length >= limit) {
    hits.set(key, recent);
    throw new InvoiceRequestError('Too many attempts. Wait a few minutes and try again.', 429);
  }
  recent.push(now);
  hits.set(key, recent);
  if (hits.size > 5000) {
    const oldest = hits.keys().next().value;
    if (oldest) hits.delete(oldest);
  }
}

function payloadFromDraft(draft: NormalizedInvoice): PreviewPayload {
  return {
    v: 1,
    n: draft.invoiceNumber,
    issue: draft.issueDate,
    due: draft.dueDate,
    creator: draft.creatorName,
    bill: {
      name: draft.clientName,
      email: draft.clientEmail,
      business: draft.clientBusiness,
      phone: draft.clientPhone,
    },
    lines: draft.lines.map((line) => ({
      d: line.description,
      q: line.quantity,
      u: line.unitAmountCents,
      a: line.amountCents,
    })),
    notes: draft.notes,
    terms: draft.terms,
    total: draft.totalCents,
  };
}

export function previewView(draft: NormalizedInvoice): InvoiceView {
  return {
    mode: 'preview',
    status: 'preview',
    number: draft.invoiceNumber,
    issueDate: draft.issueDate,
    dueDate: draft.dueDate,
    creatorName: draft.creatorName,
    clientName: draft.clientName,
    clientEmail: draft.clientEmail,
    clientBusiness: draft.clientBusiness,
    clientPhone: draft.clientPhone,
    lines: draft.lines,
    totalCents: draft.totalCents,
    amountDueCents: draft.totalCents,
    amountPaidCents: 0,
    notes: draft.notes,
    terms: draft.terms,
    payUrl: null,
  };
}

export function signPreviewToken(draft: NormalizedInvoice): string {
  const body = Buffer.from(JSON.stringify(payloadFromDraft(draft))).toString('base64url');
  return `p~${body}~${mac(`p~${body}`)}`;
}

export function signStripeToken(invoiceId: string): string {
  return `s~${invoiceId}~${mac(`s~${invoiceId}`)}`;
}

function viewFromPayload(payload: PreviewPayload): InvoiceView {
  if (payload.v !== 1 || !Array.isArray(payload.lines) || payload.lines.length < 1 || payload.lines.length > 20) {
    throw new InvoiceRequestError('This invoice link is not valid.', 404);
  }
  const lines = payload.lines.map((line) => {
    if (typeof line.d !== 'string' || typeof line.q !== 'number' || typeof line.u !== 'number' || typeof line.a !== 'number') {
      throw new InvoiceRequestError('This invoice link is not valid.', 404);
    }
    if (lineAmountCents(line.q, line.u) !== line.a) {
      throw new InvoiceRequestError('This invoice link is not valid.', 404);
    }
    return {
      description: line.d,
      quantity: line.q,
      unitAmountCents: line.u,
      amountCents: line.a,
    };
  });
  const total = lines.reduce((sum, line) => sum + line.amountCents, 0);
  if (total !== payload.total) throw new InvoiceRequestError('This invoice link is not valid.', 404);
  return {
    mode: 'preview',
    status: 'preview',
    number: String(payload.n || ''),
    issueDate: String(payload.issue || ''),
    dueDate: String(payload.due || ''),
    creatorName: String(payload.creator || ''),
    clientName: String(payload.bill?.name || ''),
    clientEmail: String(payload.bill?.email || ''),
    clientBusiness: String(payload.bill?.business || ''),
    clientPhone: String(payload.bill?.phone || ''),
    lines,
    totalCents: total,
    amountDueCents: total,
    amountPaidCents: 0,
    notes: String(payload.notes || ''),
    terms: String(payload.terms || ''),
    payUrl: null,
  };
}

export function openToken(token: string): { kind: 'stripe'; invoiceId: string } | { kind: 'preview'; view: InvoiceView } {
  if (!token || token.length > 12_000) throw new InvoiceRequestError('This invoice link is not valid.', 404);
  const parts = token.split('~');
  if (parts.length !== 3) throw new InvoiceRequestError('This invoice link is not valid.', 404);
  const [kind, body, sig] = parts;
  if (kind === 's') {
    if (!/^in_[A-Za-z0-9]+$/.test(body) || !safeEqual(sig, mac(`s~${body}`))) {
      throw new InvoiceRequestError('This invoice link is not valid.', 404);
    }
    return { kind: 'stripe', invoiceId: body };
  }
  if (kind === 'p') {
    if (!safeEqual(sig, mac(`p~${body}`))) throw new InvoiceRequestError('This invoice link is not valid.', 404);
    try {
      const payload = JSON.parse(Buffer.from(body, 'base64url').toString()) as PreviewPayload;
      return { kind: 'preview', view: viewFromPayload(payload) };
    } catch (error) {
      if (error instanceof InvoiceRequestError) throw error;
      throw new InvoiceRequestError('This invoice link is not valid.', 404);
    }
  }
  throw new InvoiceRequestError('This invoice link is not valid.', 404);
}

export function shouldChargeStripe(tier: AccessTier): boolean {
  const key = process.env.STRIPE_SECRET_KEY?.trim() || '';
  if (!key) return false;
  if (tier === 'stripe') return true;
  return key.startsWith('sk_test');
}
