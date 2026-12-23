'use client';

import { useEffect, useRef } from 'react';
import { photoFull, photoBlur } from '@/lib/photography';
import { lockScroll, unlockScroll } from '@/lib/scroll';

function exifLine(p) {
  const e = p.exif || {};
  return [
    e.camera,
    e.focalLength ? `${e.focalLength}mm` : null,
    e.aperture ? `f/${e.aperture}` : null,
    e.shutter,
    e.iso ? `ISO ${e.iso}` : null,
  ].filter(Boolean).join(', ');
}

const icon = (d, size) => (
  <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true"><path d={d} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
);

function shotDate(p) {
  if (!p.shotAt) return null;
  const d = new Date(p.shotAt);
  return Number.isNaN(d.getTime())
    ? null
    : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
}

// Modal photo viewer. Arrow keys step, Escape closes, Tab stays inside, page
// scroll is locked while it is open and focus returns to the opener on close.
export default function Lightbox({ photos, index, onClose, onNext, onPrev }) {
  const rootRef = useRef(null);
  const closeRef = useRef(null);

  useEffect(() => {
    const opener = document.activeElement;
    lockScroll();
    closeRef.current?.focus({ preventScroll: true });
    return () => {
      unlockScroll();
      opener?.focus?.({ preventScroll: true });
    };
  }, []);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'ArrowRight') onNext();
      else if (e.key === 'ArrowLeft') onPrev();
      else if (e.key === 'Escape') onClose();
      else if (e.key === 'Tab') {
        const nodes = Array.from(rootRef.current?.querySelectorAll('button') || []);
        if (!nodes.length) return;
        const i = nodes.indexOf(document.activeElement);
        const n = e.shiftKey ? (i <= 0 ? nodes.length - 1 : i - 1) : (i + 1) % nodes.length;
        e.preventDefault();
        nodes[n].focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, onNext, onPrev]);

  if (!photos?.length || index == null) return null;
  const photo = photos[index];
  const date = shotDate(photo);
  const exif = exifLine(photo);

  return (
    <div
      ref={rootRef}
      className="lb"
      role="dialog"
      aria-modal="true"
      aria-label={`${photo.title}, photograph ${index + 1} of ${photos.length}`}
      onClick={onClose}
      data-lenis-prevent
    >
      <figure
        className="lb-figure"
        key={photo.id}
        style={{ '--ar': photo.aspect || 1.5 }}
        onClick={(e) => e.stopPropagation()}
      >
        <img
          className="lb-img"
          src={photoFull(photo)}
          alt={`${photo.title}, ${photo.place}`}
          style={{ backgroundImage: `url(${photoBlur(photo)})` }}
        />
        <figcaption className="lb-caption">
          <div>
            <h3 className="lb-title">{photo.title}</h3>
            <p className="lb-place">{[photo.place, date].filter(Boolean).join(', ')}</p>
          </div>
          <div className="lb-meta">
            {exif && <p>{exif}</p>}
            <p aria-hidden="true">{index + 1} / {photos.length}</p>
          </div>
        </figcaption>
      </figure>

      <button type="button" className="lb-btn lb-prev" aria-label="Previous photograph"
        onClick={(e) => { e.stopPropagation(); onPrev(); }}>
        {icon('M15 6l-6 6 6 6', 22)}
      </button>
      <button type="button" className="lb-btn lb-next" aria-label="Next photograph"
        onClick={(e) => { e.stopPropagation(); onNext(); }}>
        {icon('M9 6l6 6-6 6', 22)}
      </button>
      <button ref={closeRef} type="button" className="lb-btn lb-close" aria-label="Close"
        onClick={(e) => { e.stopPropagation(); onClose(); }}>
        {icon('M6 6l12 12M18 6L6 18', 20)}
      </button>
    </div>
  );
}
