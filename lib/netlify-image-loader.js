/**
 * Bypass broken Next.js `/_next/image` on Netlify.
 * Raw `/images/...` files are fine; Netlify Image CDN can resize them.
 * In local `next dev`, serve the source path directly.
 */
export default function netlifyImageLoader({ src, width, quality }) {
  if (process.env.NODE_ENV === 'development') {
    return src;
  }

  const params = new URLSearchParams({
    url: src,
    w: String(width),
    q: String(quality || 85),
  });

  return `/.netlify/images?${params.toString()}`;
}
