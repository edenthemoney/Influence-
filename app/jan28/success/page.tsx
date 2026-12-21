import type { Metadata } from 'next';
import { Suspense } from 'react';
import SuccessResult from './result';

export const metadata: Metadata = {
  title: { absolute: 'Influence Connect · Jan 28' },
  robots: { index: false, follow: false },
};

export default function SuccessPage() {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-black" />}>
      <SuccessResult />
    </Suspense>
  );
}
