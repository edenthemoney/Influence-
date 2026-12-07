// Eden's switches for the short link and QR. Flip a value, redeploy, done.
// Printed on the flyer/story image itself: re-run the image script (flyer art is baked into the PNG).

/** Tappable QR code (opens the $75 Stripe checkout directly) in the tickets section of /dec16. */
export const SHOW_QR_ON_PAGE = true;

/** Short ticket link (influencecreators.marketing/tix) as a small line in the page header, under the flyer. */
export const SHOW_SHORT_URL_IN_HEADER = true;

/** Share image (og:image / twitter:image). New filename so social caches refresh. */
export const SHARE_IMAGE_URL = 'https://influencecreators.marketing/dec16-assets/dec16-share-1207.png';

/** Story flyer shared from the page's Share button and /dec16/share (QR + short link printed on it). */
export const STORY_FLYER_PNG = '/dec16-assets/dec16-story-1207.png';
export const STORY_FLYER_JPG = '/dec16-assets/dec16-story-1207.jpg';
