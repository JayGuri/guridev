'use client';

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { PHOTOGRAPHY } from '@/lib/content';
import './sections.css';

const NO_SPHERE = '(max-width: 640px), (prefers-reduced-motion: reduce)';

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

// Holds the gallery's place, exactly as tall (the same boxes with blank lines
// in them), so nothing below moves when it arrives and a jump to Contact lands.
const BLANK = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';
function Placeholder({ mode }) {
  if (mode === 'strip') {
    return (
      <div aria-hidden="true">
        <div className="photo-strip">
          <div className="photo-card">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={BLANK} alt="" style={{ aspectRatio: '1.5' }} />
            <span className="photo-card-title">&nbsp;</span>
            <span className="photo-card-place">&nbsp;</span>
          </div>
        </div>
        <div className="wrap">
          <p className="photo-hint">
            <span>Swipe sideways. Tap a photograph to open it.</span>
            <span>00 of 000 photographs</span>
          </p>
        </div>
      </div>
    );
  }
  return (
    <div aria-hidden="true">
      <div className="photo-stage" />
      {mode === 'sphere' && (
        <div className="wrap">
          <div className="photo-label">
            <div>
              <p className="photo-label__title">&nbsp;</p>
              <p className="photo-label__meta">&nbsp;</p>
            </div>
            <p className="photo-label__exif"><span>&nbsp;</span></p>
          </div>
          <p className="photo-hint">Drag to turn the sphere. Click the photograph in front to open it.</p>
        </div>
      )}
    </div>
  );
}

export default function Darkroom() {
  const sectionRef = useRef(null);
  const mode = useSyncExternalStore(subscribeMode, getMode, getServerMode);

  // The gallery (and the photo manifest) comes after the page: at the first idle
  // moment after load, or sooner if the visitor is already on the way.
  const [Gallery, setGallery] = useState(null);
  useEffect(() => {
    let gone = false, asked = false, idle = 0, retry = 0;
    const load = () => {
      if (asked) return;
      asked = true;
      import('./DarkroomGallery').then((m) => { if (!gone) setGallery(() => m.default); }, () => { asked = false; if (!gone) retry = setTimeout(load, 5000); });
    };
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) load(); }, { rootMargin: '2600px 0px' });
    io.observe(sectionRef.current);
    const later = () => {
      idle = window.requestIdleCallback ? window.requestIdleCallback(load) : setTimeout(load, 200);
    };
    if (document.readyState === 'complete') later();
    else window.addEventListener('load', later, { once: true });
    return () => {
      gone = true;
      clearTimeout(retry);
      io.disconnect();
      window.removeEventListener('load', later);
      (window.cancelIdleCallback ?? clearTimeout)(idle);
    };
  }, []);

  return (
    <section id="photography" className="section photo" ref={sectionRef}>
      <div className="wrap">
        <header className="rs-head photo-head">
          <h2 className="h-section">Photography</h2>
          <p className="lede">{PHOTOGRAPHY.line}</p>
        </header>
      </div>

      {Gallery && mode !== 'pending'
        ? <Gallery mode={mode} sectionRef={sectionRef} />
        : <Placeholder mode={mode} />}
    </section>
  );
}
