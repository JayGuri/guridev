'use client';

// Off the clock: the rest of Jay, told with his own photographs (the cube
// towers, the Glory Glory scarf), a results table for sport, and the Lions Club
// numbers as one row of readouts. No drawings standing in for the real thing.

import { useState } from 'react';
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

const COUNTS = [
  ['10', 'years with the Lions Club of Bombay Uptown'],
  ['~600', 'eleventh graders a year at the anti-tobacco seminar'],
  ['2016', 'the year I started the dental check-up camps'],
  ['2×', 'blood donations a year since I turned 18'],
];

export default function CandidMe() {
  const [mix, setMix] = useState(null);
  const cubing = item('cubing'), football = item('football');

  return (
    <section id="me" className="section me oc">
      <div className="wrap">
        <header className="oc-head">
          <h2 className="h-section">{OFFCLOCK.title}</h2>
          <p className="lede">{OFFCLOCK.heading} Cubes, a table tennis bat, two football clubs and ten years with the Lions Club.</p>
        </header>

        <article className="oc-row oc-row--cubes">
          <figure className="oc-photo oc-photo--wide">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/photos/me/cube-collection.jpg" alt="Jay’s cube collection, stacked in six towers on an Old Trafford desk mat" width="1179" height="1280" loading="lazy" />
            <figcaption>Six towers, on the Old Trafford mat</figcaption>
          </figure>
          <div className="oc-copy">
            <h3 className="oc-title">{cubing.title}</h3>
            <p className="oc-text">{cubing.text}</p>
            <button type="button" className="btn btn-primary oc-btn" onClick={() => setMix(scramble())}>
              {mix ? 'Another scramble' : 'Give me a scramble'}
            </button>
            <p className="oc-scramble readout" aria-live="polite">{mix}</p>
          </div>
        </article>

        <article className="oc-row oc-row--monster">
          <div className="oc-copy">
            <h3 className="oc-title">The great wall of Monster</h3>
            <p className="oc-text">
              When the code gets too serious and the dev gods aren’t helping, there is one
              thing left to do: pray to the great wall of Monster.
            </p>
          </div>
          <figure className="oc-photo oc-photo--monster">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/photos/me/monster-wall.jpg" alt="Jay with his head bowed over folded hands beside a wall of Monster cans, stacked three high next to his laptop" width="1200" height="1600" loading="lazy" />
            <figcaption className="oc-aside">
              <span>Tackled by a team of 3 in 20 hours</span>
              <svg viewBox="0 0 120 48" aria-hidden="true">
                <path d="M4 10c26-6 52-2 74 10s30 18 34 22" />
                <path d="M98 40l15 3-4-14" />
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

        <article className="oc-row oc-row--community">
          <h3 className="oc-title">Community</h3>
          <dl className="oc-counts">
            {COUNTS.map(([n, label]) => (
              <div key={label}>
                <dt className="readout">{n}</dt>
                <dd>{label}</dd>
              </div>
            ))}
          </dl>
        </article>
      </div>
    </section>
  );
}
