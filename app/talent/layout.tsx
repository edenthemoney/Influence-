import type { Metadata, Viewport } from 'next';

export const metadata: Metadata = {
  title: 'Talent',
  robots: { index: false, follow: false },
  manifest: '/talent.webmanifest',
  appleWebApp: { capable: true, title: 'Influence', statusBarStyle: 'black-translucent' },
  icons: { apple: '/talent-icon-180.png' },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#080808',
};

export default function TalentLayout({ children }: { children: React.ReactNode }) {
  return children;
}
