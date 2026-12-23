'use client';

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import dynamic from 'next/dynamic';
import { useInView } from 'framer-motion';
import Lightbox from '@/components/ui/Lightbox';
import { PHOTOS, FEATURED, photoThumb } from '@/lib/photography';
import { PHOTOGRAPHY } from '@/lib/content';
import './sections.css';

const InfiniteMenu = dynamic(() => import('@/components/ui/InfiniteMenu'), { ssr: false });

const ACCENT = '#5CC8C4';
const NO_SPHERE = '(max-width: 640px), (prefers-reduced-motion: reduce)';

function exifParts(p) {
  const e = p.exif || {};
  return [
    e.focalLength ? `${e.focalLength}mm` : null,
    e.aperture ? `f/${e.aperture}` : null,
    e.shutter,
    e.iso ? `ISO ${e.iso}` : null,
  ].filter(Boolean);
}
const exifLine = (p) => exifParts(p).join(', ');
const frameNo = (n) => String(n).padStart(3, '0');

// 'sphere' needs WebGL2, a screen wider than a small phone and no reduced-motion
// preference; everyone else gets the strip. 'pending' is the server render.
let webgl2;
function hasWebGL2() {
  if (webgl2 === undefined) {
    try {
      webgl2 = Boolean(document.createElement('canvas').getContext('webgl2'));
    } catch {
      webgl2 = false;
    }
  }
  return webgl2;
}
function subscribeMode(cb) {
  const mq = window.matchMedia(NO_SPHERE);
  mq.addEventListener('change', cb);
  return () => mq.removeEventListener('change', cb);
}
const getMode = () => (!window.matchMedia(NO_SPHERE).matches && hasWebGL2() ? 'sphere' : 'strip');
const getServerMode = () => 'pending';

export default function Darkroom() {
  const sectionRef = useRef(null);
  // The sphere is built (and its images fetched) on the way to it: at the first pause
  // in the scrolling, when its start-up costs nobody a frame, or at the latest when it is close.
  const close = useInView(sectionRef, { once: true, margin: '700px 0px' });
  const coming = useInView(sectionRef, { once: true, margin: '2600px 0px' });
  const [paused, setPaused] = useState(false);
  const near = close || paused;
  useEffect(() => {
    if (!coming || near) return undefined;
    let t = 0;
    const wait = () => { clearTimeout(t); t = setTimeout(() => setPaused(true), 250); };
    wait();
    window.addEventListener('scroll', wait, { passive: true });
    return () => { clearTimeout(t); window.removeEventListener('scroll', wait); };
  }, [coming, near]);
  const mode = useSyncExternalStore(subscribeMode, getMode, getServerMode);

  // Lightbox state: which list is open, and where in it.
  const [open, setOpen] = useState(null);
  const list = open?.list === 'featured' ? FEATURED : PHOTOS;
  const shut = useCallback(() => setOpen(null), []);
  const step = useCallback(
    (d) => setOpen((o) => {
      if (!o) return o;
      const n = (o.list === 'featured' ? FEATURED : PHOTOS).length;
      return { ...o, index: (o.index + d + n) % n };
    }),
    [],
  );
  const next = useCallback(() => step(1), [step]);
  const prev = useCallback(() => step(-1), [step]);

  const items = useMemo(
    () => PHOTOS.map((p) => ({
      image: photoThumb(p),
      title: p.title,
      description: [p.place, exifLine(p)].filter(Boolean).join('. '),
    })),
    [],
  );
  const openFromSphere = useCallback((_, index) => setOpen({ list: 'all', index }), []);
  // The photograph in front of the sphere, captioned below it like a print label.
  const [front, setFront] = useState(0);
  const onFront = useCallback((_, index) => setFront(index), []);
  const shown = PHOTOS[front] ?? PHOTOS[0];

  return (
    <section id="photography" className="section photo" ref={sectionRef}>
      <div className="wrap">
        <header className="rs-head photo-head">
          <h2 className="h-section">Photography</h2>
          <p className="lede">{PHOTOGRAPHY.line}</p>
        </header>
      </div>

      {mode === 'sphere' && (
        <>
          <div className="photo-stage">
            {/* A viewfinder's corner marks, on the content edges. */}
            <div className="photo-vf" aria-hidden="true"><i /><i /><i /><i /></div>
            {near && (
              <InfiniteMenu
                items={items}
                count={160}
                tileSize={0.63}
                roundness={0.05}
                zoom={1.65}
                pullBack={1}
                stretch={0.6}
                inertia={0.6}
                autoplay={3}
                grayscale
                dim={0.5}
                intro
                showInfo
                theme="dark"
                accentColor={ACCENT}
                onItemClick={openFromSphere}
                onActiveChange={onFront}
              />
            )}
          </div>
          <div className="wrap">
            {/* Read like the camera's own display: what and where on the left,
                the exposure and the frame counter on the right. */}
            <div className="photo-label" aria-live="polite">
              <div>
                <p className="photo-label__title">{shown.title}</p>
                {shown.place && <p className="photo-label__meta">{shown.place}</p>}
              </div>
              <p className="photo-label__exif">
                {exifParts(shown).map((x) => <span key={x}>{x}</span>)}
                <span className="photo-label__count" aria-label={`Photograph ${front + 1} of ${PHOTOS.length}`}>
                  {frameNo(front + 1)}/{frameNo(PHOTOS.length)}
                </span>
              </p>
            </div>
            <p className="photo-hint">Drag to turn the sphere. Click the photograph in front to open it.</p>
          </div>
        </>
      )}

      {mode === 'strip' && (
        <>
          <ul className="photo-strip" role="list" tabIndex={0} aria-label="Featured photographs">
            {FEATURED.map((p, i) => (
              <li key={p.id}>
                <button
                  type="button"
                  className="photo-card"
                  onClick={() => setOpen({ list: 'featured', index: i })}
                >
                  <img
                    src={photoThumb(p)}
                    alt=""
                    loading="lazy"
                    decoding="async"
                    style={{ aspectRatio: String(p.aspect || 1.5), backgroundImage: `url(${p.blurDataURL})` }}
                  />
                  <span className="photo-card-title">{p.title}</span>
                  <span className="photo-card-place">{p.place}</span>
                </button>
              </li>
            ))}
          </ul>
          <div className="wrap">
            <p className="photo-hint">
              <span>Swipe sideways. Tap a photograph to open it.</span>
              <span>{FEATURED.length} of {PHOTOS.length} photographs</span>
            </p>
          </div>
        </>
      )}

      {mode === 'pending' && <div className="photo-stage" />}

      {open && (
        <Lightbox photos={list} index={open.index} onClose={shut} onNext={next} onPrev={prev} />
      )}
    </section>
  );
}
