'use client';

import { useEffect, useState } from 'react';
import { EVENT } from '@/lib/jan28/event';

const FLYER = EVENT.storyImage;
let flyerFile: File | null = null;

function preload() {
  if (flyerFile || typeof window === 'undefined') return;
  fetch(FLYER)
    .then((r) => r.blob())
    .then((b) => {
      flyerFile = new File([b], 'influence-connect-jan28-post-clean.jpg', { type: 'image/jpeg' });
    })
    .catch(() => {});
}

export default function ShareButton() {
  const [note, setNote] = useState('');

  useEffect(() => {
    preload();
  }, []);

  async function onShare() {
    setNote('');
    try {
      if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(EVENT.shareUrl);
    } catch {
      /* The share sheet still works if the copy is blocked. */
    }
    const file = flyerFile;
    if (file && navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file] });
        return;
      } catch {
        /* The sheet was dismissed. */
      }
    }
    setNote('Link copied. Add it as a sticker on your story.');
  }

  return (
    <div>
      <button
        type="button"
        onClick={onShare}
        data-testid="share-btn"
        className="flex min-h-[60px] w-full touch-manipulation items-center justify-center border-2 border-[#c9a96e] px-4 text-[16px] font-black uppercase tracking-[0.1em] text-[#c9a96e]"
      >
        Share to my story
      </button>
      {note && <p className="mt-2 text-center text-[15px] font-bold text-[#f4efe6]">{note}</p>}
    </div>
  );
}
