import type { Metadata } from 'next';
import Builder from './Builder';

export const metadata: Metadata = {
  title: 'Build Your Package | Influence Creators Marketing',
  description: 'Pick the creator services you need and see your monthly rate.',
  // Preview only until prices are approved.
  robots: { index: false, follow: false },
};

export default function BuildPage() {
  return <Builder />;
}
