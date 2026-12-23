const HONEYPOT_FIELDS = ['website', 'companyUrl', 'hp', '_honey'];
const DISPOSABLE_DOMAINS = [
  'mailinator.com', 'guerrillamail.com', 'tempmail.com', 'yopmail.com',
  '10minutemail.com', 'sharklasers.com', 'trashmail.com', 'throwaway.email',
];
const SPAM_PHRASES = /\b(?:(?:buy|quality) backlinks|(?:seo|link building) services|(?:boost|improve) your (?:seo|rankings)|guest post (?:offer|opportunity)|crypto (?:investment|giveaway|trading signals)|casino bonus|online casino)\b/i;
const EMAIL_FORMAT = /^[^\s@<>"]+@(?:[a-z\d](?:[a-z\d-]*[a-z\d])?\.)+(?:[a-z]{2,}|xn--[a-z\d-]{2,})$/i;
const WINDOW_MS = 10 * 60 * 1000;
const REQUEST_LIMIT = 5;

function isFilled(value: unknown) {
  return value != null && (typeof value !== 'string' || value.trim() !== '');
}

export function hasValidContact({ email, phone }: { email?: unknown; phone?: unknown }) {
  const hasEmail = isFilled(email);
  const hasPhone = isFilled(phone);
  if (hasEmail && (typeof email !== 'string' || email.length > 254 || !EMAIL_FORMAT.test(email.trim()))) return false;
  if (hasPhone && (typeof phone !== 'string' || phone.replace(/\D/g, '').length < 7)) return false;
  return hasEmail || hasPhone;
}

export function leadSpamReason(lead: Record<string, unknown>) {
  if (HONEYPOT_FIELDS.some((field) => isFilled(lead[field]))) return 'honeypot';

  if (typeof lead.email === 'string') {
    const domain = lead.email.trim().toLowerCase().split('@').pop();
    if (domain && DISPOSABLE_DOMAINS.some((blocked) => domain === blocked || domain.endsWith(`.${blocked}`))) {
      return 'disposable-email';
    }
  }

  const name = typeof lead.name === 'string' ? lead.name : '';
  const notes = typeof lead.notes === 'string' ? lead.notes : '';
  if (name.length > 150 || notes.length > 5000) return 'excessive-length';
  const content = `${name}\n${notes}`;
  if (/<\s*\/?\s*[a-z][a-z\d-]*(?=[\s/>])[^>]*>/i.test(content) || /<\s*(?:script\b|a\s+href\b)/i.test(content)) return 'html';
  if ((content.match(/(?:https?:\/\/|www\.)[^\s<>]+/gi) || []).length >= 4) return 'multiple-urls';
  if (SPAM_PHRASES.test(content)) return 'spam-phrase';
  return null;
}

export function createLeadRateLimiter() {
  const requests = new Map<string, { count: number; expiresAt: number }>();
  let nextCleanup = 0;

  return (ip: string, now = Date.now()) => {
    if (now >= nextCleanup) {
      requests.forEach((entry, key) => {
        if (entry.expiresAt <= now) requests.delete(key);
      });
      nextCleanup = now + WINDOW_MS;
    }

    const entry = requests.get(ip);
    if (!entry || entry.expiresAt <= now) {
      requests.set(ip, { count: 1, expiresAt: now + WINDOW_MS });
      return true;
    }
    if (entry.count >= REQUEST_LIMIT) return false;
    entry.count++;
    return true;
  };
}
