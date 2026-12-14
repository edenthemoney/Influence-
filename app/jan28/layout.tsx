import type { Viewport } from 'next';
import { Bodoni_Moda } from 'next/font/google';
import TicketBodyColor from '../dec16/body-color';
import '../dec16/soiree.css';
import './jan28.css';

const bodoni = Bodoni_Moda({
  subsets: ['latin'],
  weight: '700',
  variable: '--font-display',
  display: 'swap',
});

export const viewport: Viewport = {
  themeColor: '#000000',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
  viewportFit: 'cover',
};

export default function Jan28Layout({ children }: { children: React.ReactNode }) {
  return (
    <div className={`${bodoni.variable} ic-tickets j28 min-h-dvh bg-black text-[#f4efe6]`}>
      <link rel="preconnect" href="https://api.fontshare.com" crossOrigin="" />
      <link rel="preconnect" href="https://cdn.fontshare.com" crossOrigin="" />
      <link rel="stylesheet" href="https://api.fontshare.com/v2/css?f[]=satoshi@700,900&display=swap" />
      <TicketBodyColor />
      {children}
    </div>
  );
}
