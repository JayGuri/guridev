'use client';

// Off the clock: the rest of Jay, told with his own photographs (the cube
// towers, the Glory Glory scarf), a results table for sport, and the Lions Club
// numbers as one row of readouts. Each row moves the way its subject does: the
// cube photo is a face that solves itself, the scarf unrolls, the counts roll.

import { useEffect, useRef, useState } from 'react';
import { useInView } from 'framer-motion';
import { OFFCLOCK } from '@/lib/content';
import { scramble } from '@/lib/commands';
import './sections.css';
import './offclock.css';

const item = (id) => OFFCLOCK.items.find((x) => x.id === id);

const SPORT = [
  ['Table tennis', 'College champion, every year'],
  ['Football', 'District level'],
  ['Swimming', 'State level'],
];

// The cube photo as a 3x3 face. perm[tile] is the slot a tile sits in while
// scrambled. The first scramble is fixed so the server and client agree.
const FIRST = [4, 7, 0, 8, 2, 5, 1, 3, 6];
function shuffle() {
  const a = [0, 1, 2, 3, 4, 5, 6, 7, 8];
  for (let i = 8; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a.some((v, i) => v !== i) ? a : shuffle();
}

function CubeFace({ perm, solved }) {
  return (
    <div className="oc-cube" data-solved={solved || undefined} role="img" aria-label="Jay’s cube collection, stacked in six towers on an Old Trafford desk mat">
      {perm.map((slot, i) => {
        const at = solved ? i : slot;
        return (
          <span
            key={i}
            className="oc-cube__tile"
            aria-hidden="true"
            style={{ '--c': i % 3, '--r': Math.floor(i / 3), '--sc': at % 3, '--sr': Math.floor(at / 3), '--d': `${(i % 3) * 70 + Math.floor(i / 3) * 110}ms` }}
          />
        );
      })}
    </div>
  );
}

// A number that rolls up digit by digit, like an odometer, once it is seen.
function Odometer({ value, on }) {
  return (
    <>
      <span className="sr-only">{value}</span>
      <span className="odo" aria-hidden="true">
        {[...value].map((ch, i) => (/\d/.test(ch) ? (
          <span key={i} className="odo__d" style={{ '--n': on ? Number(ch) : 0, '--i': i }}>
            <span>{'0123456789'.split('').map((d) => <span key={d}>{d}</span>)}</span>
          </span>
        ) : <span key={i}>{ch}</span>))}
      </span>
    </>
  );
}

const COUNTS = [
  ['10', 'years with the Lions Club of Bombay Uptown'],
  ['~600', 'eleventh graders a year at the anti-tobacco seminar'],
  ['2016', 'the year I started the dental check-up camps'],
  ['2×', 'blood donations a year since I turned 18'],
];

export default function CandidMe() {
  const [mix, setMix] = useState(null);
  const [perm, setPerm] = useState(FIRST);
  const [solved, setSolved] = useState(false);
  const cubeRef = useRef(null);
  const countsRef = useRef(null);
  const timer = useRef(0);
  const cubeSeen = useInView(cubeRef, { once: true, amount: 0.45 });
  const countsSeen = useInView(countsRef, { once: true, amount: 0.5 });
  const cubing = item('cubing'), football = item('football');

  // Solve the face shortly after it comes into view.
  useEffect(() => {
    if (!cubeSeen) return undefined;
    const t = setTimeout(() => setSolved(true), 350);
    return () => clearTimeout(t);
  }, [cubeSeen]);
  useEffect(() => () => clearTimeout(timer.current), []);

  const onScramble = () => {
    setMix(scramble());
    setPerm(shuffle());
    setSolved(false);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setSolved(true), 1700);
  };

  return (
    <section id="me" className="section me oc">
      <div className="wrap">
        <header className="oc-head">
          <h2 className="h-section">{OFFCLOCK.title}</h2>
          <p className="lede">{OFFCLOCK.heading} Cubes, a table tennis bat, two football clubs and ten years with the Lions Club.</p>
        </header>

        <article className="oc-row oc-row--cubes">
          <figure className="oc-photo oc-photo--wide" ref={cubeRef}>
            <CubeFace perm={perm} solved={solved} />
            <figcaption>Six towers, on the Old Trafford mat</figcaption>
          </figure>
          <div className="oc-copy">
            <h3 className="oc-title">{cubing.title}</h3>
            <p className="oc-text">{cubing.text}</p>
            <button type="button" className="btn btn-primary oc-btn" onClick={onScramble}>
              {mix ? 'Another scramble' : 'Give me a scramble'}
            </button>
            <p className="oc-scramble readout" aria-live="polite">{mix}</p>
          </div>
        </article>

        <article className="oc-row oc-row--monster">
          <div className="oc-copy">
            <h3 className="oc-title">The great wall of Monster</h3>
            <p className="oc-text">
              When the dev gods ain’t helping, it’s time to pray to the great wall of
              Monster.
            </p>
          </div>
          <figure className="oc-photo oc-photo--monster">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/photos/me/monster-wall.jpg" alt="Jay with his head bowed over folded hands beside a wall of Monster cans, stacked three high next to his laptop" width="1200" height="1600" loading="lazy" />
            <figcaption className="oc-aside">
              <span>Tackled by a team of 3 in 20 hours</span>
              <svg viewBox="0 0 120 48" aria-hidden="true">
                <path pathLength="1" d="M4 10c26-6 52-2 74 10s30 18 34 22" />
                <path pathLength="1" d="M98 40l15 3-4-14" />
              </svg>
            </figcaption>
          </figure>
        </article>

        <div className="oc-pair">
          <article className="oc-row oc-row--football">
            <figure className="oc-photo oc-photo--tall">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/photos/me/united-scarf.jpg" alt="Jay’s red, white and black Glory Glory Man United scarf, hung on a hook" width="960" height="1280" loading="lazy" />
            </figure>
            <div className="oc-copy">
              <p className="oc-chant">{football.figure}</p>
              <h3 className="oc-title">{football.title}</h3>
              <p className="oc-text">{football.text}</p>
            </div>
          </article>

          <article className="oc-row oc-row--sport">
            <div className="oc-copy">
              <h3 className="oc-title">Sport</h3>
              <dl className="oc-results">
                {SPORT.map(([k, v]) => (
                  <div key={k}>
                    <dt>{k}</dt>
                    <dd>{v}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </article>
        </div>

        <article className="oc-row oc-row--community" ref={countsRef}>
          <h3 className="oc-title">Community</h3>
          <dl className="oc-counts">
            {COUNTS.map(([n, label]) => (
              <div key={label}>
                <dt className="readout"><Odometer value={n} on={countsSeen} /></dt>
                <dd>{label}</dd>
              </div>
            ))}
          </dl>
        </article>
      </div>
    </section>
  );
}
