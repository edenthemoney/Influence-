'use client';

import { useEffect } from 'react';
import { trackEvent } from '../../lib/analytics';

// One delegated listener: GA4 events for tel: and mailto: link clicks, sitewide.
export default function AnalyticsClicks() {
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.('a[href^="tel:"], a[href^="mailto:"]') as HTMLAnchorElement | null;
      if (!a) return;
      const href = a.getAttribute('href') || '';
      const isTel = href.toLowerCase().startsWith('tel:');
      trackEvent(isTel ? 'phone_click' : 'email_click', {
        link_url: href.split('?')[0],
        page_path: window.location.pathname,
      });
    };
    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, []);
  return null;
}
