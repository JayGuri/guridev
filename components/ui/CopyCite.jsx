'use client';

import { useState } from 'react';

// Copies a citation; the label says what happened, then resets.
export default function CopyCite({ text, label, copied, className = 'btn btn-ghost' }) {
  const [done, setDone] = useState(false);
  const copy = async () => {
    try { await navigator.clipboard.writeText(text); setDone(true); setTimeout(() => setDone(false), 2000); } catch { /* clipboard blocked: the citation is on the page */ }
  };
  return (
    <button type="button" className={className} onClick={copy} aria-live="polite">
      {done ? copied : label}
    </button>
  );
}
