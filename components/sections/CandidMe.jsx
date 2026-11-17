'use client';

import { useState } from 'react';
import { OFFCLOCK } from '@/lib/content';
import { FEATURED, photoThumb } from '@/lib/photography';
import { scramble } from '@/lib/commands';
import './sections.css';
import './offclock.css';

const item = (id) => OFFCLOCK.items.find((x) => x.id === id);
const SNAPS = [FEATURED[1], FEATURED[6], FEATURED[9]].filter(Boolean);

// Cursor-following light on whichever card is under the pointer.
function spotlight(e) {
  const card = e.target.closest?.('.oc-card');
  if (!card) return;
  const r = card.getBoundingClientRect();
  card.style.setProperty('--mx', `${e.clientX - r.left}px`);
  card.style.setProperty('--my', `${e.clientY - r.top}px`);
}

// A cube one turn from solved, so it reads as a real puzzle mid-solve.
const FACE_COLORS = {
  front: ['#d6342c', '#d6342c', '#f2f0eb', '#d6342c', '#d6342c', '#1f8f4e', '#d6342c', '#ffcf1f', '#d6342c'],
  back: Array(9).fill('#ff7a1a'),
  right: ['#1f5fd0', '#1f5fd0', '#1f5fd0', '#ffcf1f', '#1f5fd0', '#1f5fd0', '#1f5fd0', '#1f5fd0', '#d6342c'],
  left: Array(9).fill('#1f8f4e'),
  top: ['#f2f0eb', '#f2f0eb', '#1f5fd0', '#f2f0eb', '#f2f0eb', '#f2f0eb', '#ff7a1a', '#f2f0eb', '#f2f0eb'],
  bottom: Array(9).fill('#ffcf1f'),
};

function Cube() {
  return (
    <div className="oc-cube-stage" aria-hidden="true">
      <div className="oc-cube">
        {Object.entries(FACE_COLORS).map(([face, cols]) => (
          <div key={face} className={`oc-face oc-face--${face}`}>
            {cols.map((c, k) => <i key={k} style={{ background: c }} />)}
          </div>
        ))}
      </div>
      <div className="oc-cube-shadow" />
    </div>
  );
}

function Rally() {
  return (
    <div className="oc-rally" aria-hidden="true">
      <svg className="oc-bat oc-bat--l" viewBox="0 0 40 70"><ellipse cx="20" cy="22" rx="18" ry="20" /><rect x="16" y="38" width="8" height="28" rx="3" /></svg>
      <div className="oc-net" />
      <div className="oc-ball-x"><div className="oc-ball-y"><i /></div></div>
      <svg className="oc-bat oc-bat--r" viewBox="0 0 40 70"><ellipse cx="20" cy="22" rx="18" ry="20" /><rect x="16" y="38" width="8" height="28" rx="3" /></svg>
      <div className="oc-table" />
    </div>
  );
}

function Football() {
  return (
    <svg className="oc-football" viewBox="0 0 100 100" aria-hidden="true">
      <circle cx="50" cy="50" r="46" className="oc-football__skin" />
      <g className="oc-football__spin">
        <path d="M50 30 l19 14 -7 22 h-24 l-7 -22 Z" />
        <path d="M50 4 l9 8 -3 10 h-12 l-3 -10 Z" />
        <path d="M92 40 l-4 12 -10 2 -6 -10 6 -10 Z" />
        <path d="M8 40 l4 12 10 2 6 -10 -6 -10 Z" />
        <path d="M24 86 l4 -12 12 2 2 12 -10 6 Z" />
        <path d="M76 86 l-4 -12 -12 2 -2 12 10 6 Z" />
      </g>
      <circle cx="50" cy="50" r="46" className="oc-football__rim" />
    </svg>
  );
}

function Heart() {
  return (
    <svg className="oc-heart" viewBox="0 0 28 28" aria-hidden="true">
      <path d="M14 24 C6 18 2.5 13.5 2.5 9.2 A5.7 5.7 0 0 1 14 7 A5.7 5.7 0 0 1 25.5 9.2 C25.5 13.5 22 18 14 24 Z" />
    </svg>
  );
}

export default function CandidMe() {
  const [mix, setMix] = useState(null);
  const cubing = item('cubing'), sport = item('sport'), football = item('football'), community = item('community');

  return (
    <section id="me" className="section me oc">
      <div className="wrap">
        <header className="oc-head">
          <h2 className="h-section">{OFFCLOCK.title}</h2>
          <p className="lede">{OFFCLOCK.heading} Cubes, a table tennis bat, two football clubs and ten years with the Lions Club.</p>
        </header>

        <div className="oc-grid" onPointerMove={spotlight}>
          <article className="oc-card oc-card--cube" style={{ '--c': '#F4C430' }}>
            <Cube />
            <div className="oc-copy">
              <p className="oc-figure">{cubing.figure} <span>{cubing.figureLabel}</span></p>
              <h3>{cubing.title}</h3>
              <p>{cubing.text}</p>
              <button type="button" className="oc-btn" onClick={() => setMix(scramble())}>
                {mix ? 'Another scramble' : 'Give me a scramble'}
              </button>
              <p className="oc-scramble" aria-live="polite">{mix}</p>
            </div>
          </article>

          <article className="oc-card oc-card--football" style={{ '--c': '#E5322D' }}>
            <Football />
            <div className="oc-copy">
              <p className="oc-figure oc-figure--chant">{football.figure} <span>{football.figureLabel}</span></p>
              <h3>{football.title}</h3>
              <p>{football.text}</p>
            </div>
          </article>

          <article className="oc-card oc-card--sport" style={{ '--c': '#28C840' }}>
            <Rally />
            <div className="oc-copy">
              <h3>{sport.title}</h3>
              <p>{sport.text}</p>
            </div>
          </article>

          <article className="oc-card oc-card--community" style={{ '--c': '#E8935A' }}>
            <div className="oc-copy">
              <div className="oc-community-head">
                <Heart />
                <h3>{community.title}</h3>
              </div>
              <ul className="oc-counts">
                <li><b>10</b><span>years with the Lions Club of Bombay Uptown</span></li>
                <li><b>~600</b><span>eleventh graders a year at the anti-tobacco seminar</span></li>
                <li><b>2016</b><span>the year I started the dental check-up camps</span></li>
                <li><b>2×</b><span>blood donations a year since I turned 18</span></li>
              </ul>
            </div>
          </article>

          <article className="oc-card oc-card--prints" style={{ '--c': '#A99FFA' }}>
            <div className="me-snaps" aria-label="Three of my photographs">
              {SNAPS.map((p, i) => (
                <figure key={p.id} className="me-snap" style={{ '--r': `${[-8, 2, 10][i]}deg`, '--i': i }}>
                  <img src={photoThumb(p)} alt={`${p.title}, ${p.place}`} loading="lazy" decoding="async" />
                  <figcaption>{p.place.split(',')[0]}</figcaption>
                </figure>
              ))}
            </div>
            <a className="oc-link" href="#photography">More in the darkroom</a>
          </article>
        </div>
      </div>
    </section>
  );
}
