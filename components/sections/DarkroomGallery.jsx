'use client';

// The photographs themselves: the sphere or the strip, the caption and the
// lightbox. Darkroom.jsx imports this once the page has loaded, so the photo
// manifest and its inline blurs are not in the first load. Whatever changes
// here in height must change in Darkroom's placeholder too.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { useInView } from '@/lib/useInView';
import Lightbox from '@/components/ui/Lightbox';
import { depthCell } from '@/components/ui/dust';
import { PHOTOS, FEATURED, photoThumb } from '@/lib/photography';

const InfiniteMenu = dynamic(() => import('@/components/ui/InfiniteMenu'), { ssr: false });

const ACCENT = '#5CC8C4';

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

export default function DarkroomGallery({ mode, sectionRef }) {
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

  // Lightbox state: which list is open, where in it, and the spot on the page it
  // was opened from (its dots fly out of there).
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
      aspect: p.aspect || 1.5,
      depth: depthCell(p.id),
    })),
    [],
  );
  const globe = useRef(null);
  const strip = useRef(null);
  const openFromSphere = useCallback((_, index, from) => setOpen({ list: 'all', index, from }), []);
  // The globe turns to whichever photograph is open, so closing sends it home.
  const onSphere = open?.list === 'all' ? open.index : -1;
  useEffect(() => { if (onSphere >= 0) globe.current?.show(onSphere); }, [onSphere]);
  const cardRect = (index) => strip.current?.children[index]?.querySelector('img').getBoundingClientRect() ?? null;
  const home = () => (open?.list === 'all' ? globe.current?.rect() : cardRect(open?.index)) ?? null;
  // The photograph in front of the sphere, captioned below it like a print label.
  const [front, setFront] = useState(0);
  const onFront = useCallback((_, index) => setFront(index), []);
  const shown = PHOTOS[front] ?? PHOTOS[0];

  return (
    <>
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
                zoom={1.65}
                pullBack={1}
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
                paused={open !== null}
                handleRef={globe}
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
            <p className="photo-hint">Drag to turn the globe. Click any photograph and its dots come together.</p>
          </div>
        </>
      )}

      {mode === 'strip' && (
        <>
          <ul ref={strip} className="photo-strip" role="list" tabIndex={0} aria-label="Featured photographs">
            {FEATURED.map((p, i) => (
              <li key={p.id}>
                <button
                  type="button"
                  className="photo-card"
                  onClick={() => setOpen({ list: 'featured', index: i, from: cardRect(i) })}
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

      {open && (
        <Lightbox photos={list} index={open.index} from={open.from} home={home} onClose={shut} onNext={next} onPrev={prev} />
      )}
    </>
  );
}
