import type { Metadata, Viewport } from 'next';

export const metadata: Metadata = {
  title: 'Invoice',
  robots: {
    index: false,
    follow: false,
    nocache: true,
    googleBot: { index: false, follow: false, noimageindex: true },
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
  viewportFit: 'cover',
  themeColor: '#080808',
};

export default function InvoiceLayout({ children }: { children: React.ReactNode }) {
  return children;
}
