// General-entry ladder for Influence Connect, Thursday Jan 28, 2027.
// Cutoffs are America/New_York clock times. No countdown and no ticket-count scarcity.

export const DOOR_DOLLARS = 75;

export const EARLY_END_STAMP = 20261227235959;
export const MID_END_STAMP = 20270110235959;
/** Sales stop when the event ends, 8:00 PM ET on Jan 28, 2027. */
export const EVENT_END_STAMP = 20270128200000;

export type GeneralTierId = 'early' | 'mid' | 'door';
export type CheckoutTier = GeneralTierId | 'vip';

export type OpenPrice = {
  status: 'open';
  tier: GeneralTierId;
  dollars: number;
  cents: number;
  label: string;
  /** When this price stops, in plain language. */
  through: string;
  /** The following price. Null once the door price is current. */
  next: { dollars: number; starts: string } | null;
  /** Strike $75 only while a lower tier is the current price. */
  strikeDoor: boolean;
};

export type PriceState = OpenPrice | { status: 'ended' };

function part(parts: Intl.DateTimeFormatPart[], type: string): string {
  return parts.find((p) => p.type === type)?.value ?? '00';
}

/** YYYYMMDDHHMMSS in America/New_York. */
export function etStamp(date: Date): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/New_York',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);
  let hour = part(parts, 'hour');
  if (hour === '24') hour = '00';
  return Number(`${part(parts, 'year')}${part(parts, 'month')}${part(parts, 'day')}${hour}${part(parts, 'minute')}${part(parts, 'second')}`);
}

export function priceState(now: Date): PriceState {
  const stamp = etStamp(now);
  if (stamp <= EARLY_END_STAMP) {
    return {
      status: 'open',
      tier: 'early',
      dollars: 35,
      cents: 3500,
      label: 'Early bird',
      through: 'Sun Dec 27, 11:59 PM ET',
      next: { dollars: 49, starts: 'Mon Dec 28' },
      strikeDoor: true,
    };
  }
  if (stamp <= MID_END_STAMP) {
    return {
      status: 'open',
      tier: 'mid',
      dollars: 49,
      cents: 4900,
      label: 'General entry',
      through: 'Sun Jan 10, 11:59 PM ET',
      next: { dollars: 75, starts: 'Mon Jan 11' },
      strikeDoor: true,
    };
  }
  if (stamp < EVENT_END_STAMP) {
    return {
      status: 'open',
      tier: 'door',
      dollars: DOOR_DOLLARS,
      cents: DOOR_DOLLARS * 100,
      label: 'Door',
      through: 'Thu Jan 28, 8:00 PM ET',
      next: null,
      strikeDoor: false,
    };
  }
  return { status: 'ended' };
}

export function generalTierAmount(tier: GeneralTierId): { dollars: number; cents: number; name: string } {
  if (tier === 'early') return { dollars: 35, cents: 3500, name: 'Influence Connect · Jan 28 · Early bird' };
  if (tier === 'mid') return { dollars: 49, cents: 4900, name: 'Influence Connect · Jan 28 · General entry' };
  return { dollars: 75, cents: 7500, name: 'Influence Connect · Jan 28 · Door' };
}
