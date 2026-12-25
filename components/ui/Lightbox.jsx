'use client';

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { photoFull, photoBlur, photoThumb } from '@/lib/photography';
import { lockScroll, unlockScroll } from '@/lib/scroll';
import { hasWebGL2 } from '@/lib/webgl';
import { createFlight, depthCell, loadPicture } from './dust';

const OPEN = 1250, STEP = 1000, CLOSE = 520; // ms
const place = (photo, rect) => ({ rect, aspect: photo.aspect || 1.5, depth: depthCell(photo.id) });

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
//
// The photograph arrives as dots: they leave the spot it was opened from
// (`from`), come together at full size, and the picture itself fades in over
// them. The next one is made of the same dots, and closing sends them to where
// `home()` says. Without WebGL2, or with reduced motion, it is a plain viewer.
export default function Lightbox({ photos, index, from, home, onClose, onNext, onPrev }) {
  const rootRef = useRef(null);
  const closeRef = useRef(null);
  const skyRef = useRef(null);
  const imgRef = useRef(null);
  const flight = useRef(null);
  const last = useRef(null); // the photo and texture the dots show now
  const [dust] = useState(() => hasWebGL2() && !window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [landed, setLanded] = useState(null); // ids: the dots are in place, the file is here
  const [loaded, setLoaded] = useState(null);
  const [closing, setClosing] = useState(false);
  const photo = photos?.[index];

  useEffect(() => {
    if (!dust) return undefined;
    flight.current = createFlight(skyRef.current);
    return () => { flight.current?.dispose(); flight.current = null; last.current = null; };
  }, [dust]);

  useEffect(() => {
    if (!dust || !photo) return undefined;
    let gone = false;
    const land = () => { if (!gone) setLanded(photo.id); };
    loadPicture(photoThumb(photo)).then(async (image) => {
      if (gone) return;
      if (!flight.current) { land(); return; }
      const box = imgRef.current.getBoundingClientRect();
      const start = last.current ?? place(photo, from ?? box);
      const ms = last.current ? STEP : OPEN;
      last.current = { ...place(photo, box), image };
      if (await flight.current.fly(image, start, last.current, ms)) land();
    }).catch(land);
    return () => { gone = true; };
    // `from` only matters to the photo it came with.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dust, photo]);

  // A second ask, or nowhere to go back to, closes at once.
  const close = () => {
    const back = home?.();
    const now = last.current;
    if (closing || !flight.current || !now || !back) { onClose(); return; }
    setClosing(true);
    const start = { ...now, rect: imgRef.current.getBoundingClientRect() };
    flight.current.fly(now.image, start, place(photo, back), CLOSE).then((done) => { if (done) onClose(); });
  };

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
      else if (e.key === 'Escape') close();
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
  });

  if (!photo) return null;
  // The dots stand in for the picture until they have landed and it has loaded.
  const real = !dust || (landed === photo.id && loaded === photo.id);
  const date = shotDate(photo);
  const exif = exifLine(photo);

  // On the body: inside its section it would be under the site's header.
  return createPortal(
    <div
      ref={rootRef}
      className="lb"
      role="dialog"
      aria-modal="true"
      aria-label={`${photo.title}, photograph ${index + 1} of ${photos.length}`}
      onClick={close}
      data-closing={closing || undefined}
      data-lenis-prevent
    >
      <figure
        className="lb-figure"
        key={photo.id}
        style={{ '--ar': photo.aspect || 1.5 }}
        onClick={(e) => e.stopPropagation()}
      >
        <img
          ref={imgRef}
          className="lb-img"
          data-real={real}
          onLoad={() => setLoaded(photo.id)}
          onError={() => setLoaded(photo.id)}
          src={photoFull(photo)}
          alt={`${photo.title}, ${photo.place}`}
          style={{ backgroundImage: dust ? undefined : `url(${photoBlur(photo)})` }}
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
      <div ref={skyRef} className="lb-sky" aria-hidden="true" />

      <button type="button" className="lb-btn lb-prev" aria-label="Previous photograph"
        onClick={(e) => { e.stopPropagation(); onPrev(); }}>
        {icon('M15 6l-6 6 6 6', 22)}
      </button>
      <button type="button" className="lb-btn lb-next" aria-label="Next photograph"
        onClick={(e) => { e.stopPropagation(); onNext(); }}>
        {icon('M9 6l6 6-6 6', 22)}
      </button>
      <button ref={closeRef} type="button" className="lb-btn lb-close" aria-label="Close"
        onClick={(e) => { e.stopPropagation(); close(); }}>
        {icon('M6 6l12 12M18 6L6 18', 20)}
      </button>
    </div>,
    document.body,
  );
}
