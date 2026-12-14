// Public copy for the Jan 28 page. No secrets and no env reads.

export const VIP_PRICE_DEFAULT_DOLLARS = 150;
export const VIP_PRICE_MIN_DOLLARS = 125;
export const VIP_PRICE_MAX_DOLLARS = 150;
export const VIP_SEATS = 10;

export const EVENT = {
  name: 'Influence Connect',
  headline: 'Meet the Right Brand Ambassadors for Your Business',
  kicker: 'First of 2027',
  host: 'Deseray Marie',
  dateShort: 'Thu Jan 28',
  dateLong: 'Thursday, January 28, 2027',
  time: '5–8 PM ET',
  startDate: '2027-01-28T17:00-05:00',
  endDate: '2027-01-28T20:00-05:00',
  venue: 'Serena Pastificio',
  street: '301 Plaza Real',
  area: 'Mizner Park',
  cityLine: 'Boca Raton, FL 33432',
  mapsUrl:
    'https://www.google.com/maps/search/?api=1&query=301%20Plaza%20Real%2C%20Boca%20Raton%2C%20FL%2033432',
  calendarFile: '/jan28-assets/influence-connect-jan28.ics',
  pagePath: '/jan28',
  shareUrl: 'https://influencecreators.marketing/jan28',
  postImage: '/jan28-assets/influence-connect-jan28-post-clean.png',
  storyImage: '/jan28-assets/influence-connect-jan28-post-clean.jpg',
  movedFrom: 'Moved from Dec 16',
  dress: 'All black, touch of gold',
} as const;

/** Gentlemen ticket perks, in the approved order. No proposed dollar values. */
export const PERKS: { title: string; detail?: string }[] = [
  { title: '15-minute session with Eden' },
  {
    title: 'Matched ambassador intro',
    detail: 'Tell us what you sell and who you want to reach.',
  },
  { title: '30-day group chat' },
  { title: 'Q&A collab reel' },
  { title: 'Phone portraits' },
  {
    title: '$1,000 drawing entry',
    detail: 'Brand ambassador services. Your first month of marketing free.',
  },
  { title: 'Drink or appetizer' },
];
