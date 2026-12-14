const ZONE = 'America/New_York';

export function todayIsoET(now = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

export function addDaysIso(iso: string, days: number): string {
  const [year, month, day] = iso.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function isRealDate(iso: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false;
  const [year, month, day] = iso.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

export function formatLongDate(iso: string): string {
  if (!isRealDate(iso)) return '—';
  const [year, month, day] = iso.split('-').map(Number);
  return new Intl.DateTimeFormat('en-US', {
    timeZone: 'UTC',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date(Date.UTC(year, month - 1, day)));
}

/** Wall-clock time in America/New_York, converted to a UTC Date. */
export function zonedTimeToUtc(isoDate: string, hour: number, minute: number, second: number, timeZone = ZONE): Date {
  const [year, month, day] = isoDate.split('-').map(Number);
  const utcGuess = new Date(Date.UTC(year, month - 1, day, hour, minute, second));
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hour12: false,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).formatToParts(utcGuess);
  const pick = (type: Intl.DateTimeFormatPartTypes) => Number(parts.find((part) => part.type === type)?.value);
  let hourPart = pick('hour');
  if (hourPart === 24) hourPart = 0;
  const asIfUtc = Date.UTC(pick('year'), pick('month') - 1, pick('day'), hourPart, pick('minute'), pick('second'));
  const offset = asIfUtc - utcGuess.getTime();
  return new Date(utcGuess.getTime() - offset);
}

export function dueDateUnix(isoDate: string, now = new Date()): number {
  let dueUnix = Math.floor(zonedTimeToUtc(isoDate, 23, 59, 59).getTime() / 1000);
  const nowUnix = Math.floor(now.getTime() / 1000);
  if (dueUnix <= nowUnix + 120) dueUnix = nowUnix + 60 * 60;
  return dueUnix;
}

export function suggestInvoiceNumber(now = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: ZONE,
    year: '2-digit',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const pick = (type: Intl.DateTimeFormatPartTypes) => parts.find((part) => part.type === type)?.value || '';
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = new Uint8Array(4);
  crypto.getRandomValues(bytes);
  let suffix = '';
  for (let index = 0; index < bytes.length; index += 1) {
    suffix += alphabet[bytes[index] % alphabet.length];
  }
  return `ICM-${pick('year')}${pick('month')}${pick('day')}-${suffix}`;
}
