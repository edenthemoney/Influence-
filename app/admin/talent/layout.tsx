import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Talent board',
  robots: { index: false, follow: false },
};

export default function AdminTalentLayout({ children }: { children: React.ReactNode }) {
  return children;
}
