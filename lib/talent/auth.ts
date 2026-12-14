import { timingSafeEqual } from 'crypto';
import { cookies } from 'next/headers';

export const PREVIEW_ADMIN_CODE = 'ICM-BOARD-4R8M';
const COOKIE = 'talent_session';

export function isPreviewContext(): boolean {
  const ctx = process.env.CONTEXT || '';
  if (ctx === 'production') return false;
  if (ctx === 'branch-deploy' || ctx === 'deploy-preview' || ctx === 'dev') return true;
  if (process.env.NETLIFY === 'true') return false;
  return process.env.NODE_ENV !== 'production';
}

function sameSecret(input: string, expected: string): boolean {
  const a = Buffer.from(input);
  const b = Buffer.from(expected);
  if (a.length !== b.length || a.length === 0) return false;
  return timingSafeEqual(a, b);
}

export function adminAuthorized(header: string | null): boolean {
  const token = header?.replace(/^Bearer\s+/i, '').trim() || '';
  if (!token) return false;
  const expected = process.env.ADMIN_TOKEN;
  if (expected && sameSecret(token, expected)) return true;
  if (isPreviewContext() && sameSecret(token, PREVIEW_ADMIN_CODE)) return true;
  return false;
}

export function readSessionId(): string | null {
  return cookies().get(COOKIE)?.value || null;
}

export function setSessionCookie(id: string) {
  cookies().set(COOKIE, id, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 60 * 60 * 24 * 30,
  });
}

export function clearSessionCookie() {
  cookies().delete(COOKIE);
}
