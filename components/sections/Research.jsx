'use client';

import { useRef, useState } from 'react';
import { useInView } from 'framer-motion';
import Link from 'next/link';
import { PROJECTS, EXPERIENCE, BUOY_PACKET, PUBLICATION } from '@/lib/content';
import './sections.css';
import './research.css';

const byId = (list, id) => list.find((x) => x.id === id);

// Copies the APA citation; the label says what happened, then resets.
function CopyCite({ text, label, copied }) {
  const [done, setDone] = useState(false);
  const copy = async () => {
    try { await navigator.clipboard.writeText(text); setDone(true); setTimeout(() => setDone(false), 2000); } catch { /* clipboard blocked: the citation is on the page */ }
  };
  return (
    <button type="button" className="btn rs-copy" onClick={copy} aria-live="polite">
      {done ? copied : label}
    </button>
  );
}

// The same paper as BibTeX, built from PUBLICATION so the two never disagree.
// 'J. M. Guri' becomes 'Guri, J. M.'; an en dash in the pages becomes '--'.
const BIBTEX = (() => {
  const p = PUBLICATION;
  const authors = p.authors.map((a) => { const w = a.split(' '); return `${w.pop()}, ${w.join(' ')}`; }).join(' and ');
  const key = `${p.authors[0].split(' ').pop().toLowerCase()}${p.year}hunger`;
  return [
    `@article{${key},`,
    `  title = {${p.title}},`,
    `  author = {${authors}},`,
    `  journal = {${p.journal}},`,
    `  volume = {${p.volume}},`,
    `  number = {${p.issue}},`,
    `  pages = {${p.pages.replace('–', '--')}},`,
    `  year = {${p.year}},`,
    `  url = {${p.url}}`,
    '}',
  ].join('\n');
})();
const sentences = (text) => text.split(/(?<=[.?!])\s+/);

// Seeded noise, so server and client draw the same figure.
function rng(seed) {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) / 2147483647) - 0.5;
}

// Two seconds of signal on a 600 x 90 plot. EEG: a 10 Hz alpha rhythm that
// waxes and wanes, with faster noise on top. EMG: a quiet baseline and two bursts.
// One y per 2 px, so the scrubber can read the traces back.
function trace(kind, W = 600, H = 90) {
  const r = rng(kind === 'eeg' ? 7 : 19);
  const ys = [];
  for (let x = 0; x <= W; x += 2) {
    const t = (x / W) * 2;
    let y;
    if (kind === 'eeg') {
      const env = 0.55 + 0.45 * Math.sin(t * Math.PI * 1.1 + 0.6);
      y = Math.sin(t * Math.PI * 2 * 10) * 0.55 * env + Math.sin(t * Math.PI * 2 * 23 + 1) * 0.12 + r() * 0.22;
    } else {
      const burst = Math.exp(-((t - 0.55) ** 2) / 0.012) + 0.8 * Math.exp(-((t - 1.45) ** 2) / 0.02);
      y = r() * (0.12 + burst * 1.6);
    }
    ys.push(+(H / 2 - y * H * 0.42).toFixed(1));
  }
  return ys;
}
const path = (ys) => ys.map((y, i) => `${i ? 'L' : 'M'}${i * 2} ${y}`).join(' ');
const EEG_Y = trace('eeg'), EMG_Y = trace('emg');
const EEG = path(EEG_Y), EMG = path(EMG_Y);
// Where the drawn EMG bursts are (the same curve trace() uses).
const emgBurst = (t) => Math.exp(-((t - 0.55) ** 2) / 0.012) + 0.8 * Math.exp(-((t - 1.45) ** 2) / 0.02) > 0.3;
const at = (t) => (t === 0 || t === 2 ? `${t} s` : `${t.toFixed(2)} s`);

// Drag, hover or use the arrow keys to move a cursor through the two seconds.
function useScrub() {
  const [t, setT] = useState(null);
  const ref = useRef(null);
  const fromX = (clientX) => {
    const r = ref.current.getBoundingClientRect();
    const vx = ((clientX - r.left) / r.width) * 680;
    setT(Math.min(2, Math.max(0, (vx - 60) / 300)));
  };
  const props = {
    ref,
    tabIndex: 0,
    role: 'slider',
    'aria-label': 'Time through two seconds of EEG and EMG',
    'aria-valuemin': 0,
    'aria-valuemax': 2,
    'aria-valuenow': t ?? 0,
    'aria-valuetext': t == null ? 'Not started' : `${at(t)}, EMG ${emgBurst(t) ? 'burst' : 'quiet'}`,
    onPointerDown: (e) => { e.currentTarget.setPointerCapture?.(e.pointerId); fromX(e.clientX); },
    onPointerMove: (e) => { if (e.pointerType === 'mouse' || e.buttons) fromX(e.clientX); },
    onPointerLeave: (e) => { if (e.pointerType === 'mouse') setT(null); },
    onBlur: () => setT(null),
    onKeyDown: (e) => {
      const step = { ArrowRight: 0.05, ArrowUp: 0.05, ArrowLeft: -0.05, ArrowDown: -0.05 }[e.key];
      if (step) { e.preventDefault(); setT((v) => Math.min(2, Math.max(0, (v ?? 0) + step))); }
      if (e.key === 'Home') { e.preventDefault(); setT(0); }
      if (e.key === 'End') { e.preventDefault(); setT(2); }
    },
  };
  return [t, props];
}

// Figure 1: two channels with a time axis, then the F1 result on a 0 to 100 scale.
function SignalFigure({ stat }) {
  const ours = parseFloat(stat.value);
  const base = parseFloat(stat.label.match(/([\d.]+)%/)?.[1]);
  const [t, scrub] = useScrub();
  const i = t == null ? 0 : Math.round(t * 150), cx = 60 + (t ?? 0) * 300;
  const burst = t != null && emgBurst(t);
  return (
    <figure className="rs-fig">
      <svg className="rs-plot" viewBox="0 0 680 250" data-scrub={t != null || undefined} {...scrub}>
        <title>Two seconds of EEG, a 10 Hz rhythm, and EMG, a quiet baseline with two bursts</title>
        {[0, 0.5, 1, 1.5, 2].map((s) => (
          <g key={s}>
            <line className="rs-plot__grid" x1={60 + s * 300} x2={60 + s * 300} y1="10" y2="214" />
            <text className="rs-plot__tick" x={60 + s * 300} y="236" textAnchor="middle">{s} s</text>
          </g>
        ))}
        <line className="rs-plot__axis" x1="60" x2="660" y1="214" y2="214" />
        <text className="rs-plot__label" x="0" y="64">EEG</text>
        <text className="rs-plot__label" x="0" y="166">EMG</text>
        <g transform="translate(60 14)"><path className="rs-plot__eeg" d={EEG} /></g>
        <g transform="translate(60 116)"><path className="rs-plot__emg" d={EMG} /></g>
        <line className="rs-plot__scan" x1="60" x2="60" y1="10" y2="214" />
        {t != null && (
          <g className="rs-plot__cursor" aria-hidden="true">
            <line x1={cx} x2={cx} y1="6" y2="214" />
            <circle cx={cx} cy={14 + EEG_Y[i]} r="4" />
            <circle cx={cx} cy={116 + EMG_Y[i]} r="4" data-burst={burst || undefined} />
            <text x={cx > 520 ? cx - 10 : cx + 10} y="20" textAnchor={cx > 520 ? 'end' : 'start'}>
              {at(t)}, EMG {burst ? 'burst: a muscle fired' : 'quiet'}
            </text>
          </g>
        )}
      </svg>
      {Number.isFinite(ours) && Number.isFinite(base) && (
        <div className="rs-score" role="img" aria-label={`Macro F1: ${ours}% for our pipeline, ${base}% for the supervised baseline`}>
          {[['Our teacher-student pipeline', ours, true], ['Supervised baseline', base, false]].map(([name, v, mine]) => (
            <div key={name} className="rs-score__row" data-ours={mine || undefined}>
              <span className="rs-score__name">{name}</span>
              <span className="rs-score__track"><span className="rs-score__fill" style={{ '--w': `${v}%` }} /></span>
              <b className="readout">{`${v}%`}</b>
            </div>
          ))}
          <div className="rs-score__scale readout" aria-hidden="true">
            <span>0</span><span>25</span><span>50</span><span>75</span><span>100</span>
          </div>
        </div>
      )}
      <figcaption><b>Fig. 1</b> Macro F1 on our low-cost EEG and EMG device. The traces are drawn to show the two signals; move across them to read one.</figcaption>
    </figure>
  );
}

// Figure 2: 39 literature problems as tally marks, with repair and without.
function TallyFigure({ total = 39, without = 31, extra = [] }) {
  return (
    <figure className="rs-fig">
      <div className="rs-tally" role="img" aria-label={`${total} of ${total} certified with solver-guided repair, ${without} of ${total} without`}>
        {[['With solver-guided repair', total, 0], ['Without', without, 1]].map(([name, n, r]) => (
          <div key={name} className="rs-tally__row" data-row={r}>
            <span className="rs-tally__name">{name}</span>
            <span className="rs-tally__marks">
              {Array.from({ length: total }, (_, k) => <i key={k} data-on={k < n || undefined} style={{ '--k': k }} />)}
            </span>
            <b className="readout">{n}/{total}</b>
          </div>
        ))}
      </div>
      {extra.length > 0 && (
        <dl className="rs-readouts">
          {extra.map((s) => (
            <div key={s.label}>
              <dt className="readout">{s.value}</dt>
              <dd>{s.label}</dd>
            </div>
          ))}
        </dl>
      )}
      <figcaption><b>Fig. 2</b> Literature problems certified incentive compatible and individually rational.</figcaption>
    </figure>
  );
}

// Figure 3: a lake in contours, the buoy pinging from it, and its packet.
const LAKE = (() => {
  const r = rng(41);
  const bumps = Array.from({ length: 7 }, () => r());
  return [1, 0.78, 0.58, 0.4, 0.24].map((k) => {
    let d = '';
    for (let a = 0; a <= 64; a++) {
      const t = (a / 64) * Math.PI * 2;
      const wob = bumps.reduce((acc, b, i) => acc + b * 0.14 * Math.sin(t * (i + 2) + i), 0);
      const R = 120 * k * (1 + wob);
      d += `${a === 0 ? 'M' : 'L'}${(300 + Math.cos(t) * R * 1.7).toFixed(1)} ${(130 + Math.sin(t) * R * 0.8).toFixed(1)} `;
    }
    return `${d}Z`;
  });
})();

// The 63 bytes, tinted by field; picking one lights its bytes. Tapping a byte picks its
// field; the buttons do the same from the keyboard.
const FIELD_OF = BUOY_PACKET.flatMap((f, n) => Array(f.bytes).fill(n));
function Packet() {
  const [pick, setPick] = useState(null);
  const f = pick == null ? null : BUOY_PACKET[pick];
  return (
    <div className="rs-packet" data-pick={pick ?? undefined}>
      <div className="rs-bytes" aria-hidden="true" onClick={(e) => { const k = e.target.dataset?.k; if (k != null) setPick(FIELD_OF[k]); }}>
        {FIELD_OF.map((n, k) => <i key={k} data-k={k} data-f={n} data-on={pick === n || undefined} style={{ '--k': k }} />)}
      </div>
      <div className="rs-packet__fields">
        {BUOY_PACKET.map((x, n) => (
          <button key={x.name} type="button" data-f={n} aria-pressed={pick === n} onClick={() => setPick(pick === n ? null : n)}>
            {x.name} <span className="readout">{x.bytes} B</span>
          </button>
        ))}
      </div>
      <p className="rs-packet__note" aria-live="polite">{f ? f.text : ''}</p>
    </div>
  );
}

function BuoyFigure() {
  return (
    <figure className="rs-fig">
      <div className="rs-lake" aria-hidden="true">
        <svg viewBox="0 0 600 260">
          {LAKE.map((d, i) => <path key={d} d={d} className="rs-lake__line" data-shore={i === 0 || undefined} />)}
        </svg>
        <span className="rs-lake__buoy"><i /><i /><i /><b /></span>
      </div>
      <Packet />
      <figcaption><b>Fig. 3</b> One packet: 63 bytes every 15 seconds over LoRa, sealed with AES-256-GCM. Tap a byte to see what it carries.</figcaption>
    </figure>
  );
}

const BUOY_TITLE = 'A flood-warning buoy for glacial lakes';

function Study({ id, meta, title, flip, figure, children }) {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, amount: 0.2 });
  return (
    <article id={id} ref={ref} className={`rs-study${flip ? ' rs-study--flip' : ''}`} data-inview={inView || undefined}>
      <div className="rs-study__copy">
        <p className="rs-kicker">{meta}</p>
        <h3 className="rs-title">{title}</h3>
        {children}
      </div>
      <div className="rs-study__figure">{figure}</div>
    </article>
  );
}

export default function Research() {
  const hunger = byId(PROJECTS, 'hunger');
  const mech = byId(PROJECTS, 'mechanism');
  const buoy = byId(EXPERIENCE, 'iitb');
  const hungerBody = sentences(hunger.research.body);
  const mechBody = sentences(mech.research.body);
  const paper = hunger.links.find((l) => /paper/i.test(l.label));

  return (
    <section id="research" className="section research">
      <div className="wrap">
        <header className="rs-head">
          <h2 className="h-section">Research</h2>
          <div className="rs-head__side">
            <p className="lede">
              Three ways of checking a machine: measure it, prove it, or take it outside and try to break it.
            </p>
            <ol className="rs-index">
              {[
                ['rs-measure', 'Measure it', hunger.name],
                ['rs-prove', 'Prove it', mech.name],
                ['rs-break', 'Break it', BUOY_TITLE],
              ].map(([id, verb, name]) => (
                <li key={id}>
                  <a href={`#${id}`}>
                    <span className="rs-index__verb">{verb}</span>
                    <span className="rs-index__name">{name}</span>
                  </a>
                </li>
              ))}
            </ol>
          </div>
        </header>

        <div className="rs-studies">
          <Study
            id="rs-measure"
            meta={`${hunger.kind}, ${hunger.period}`}
            title={hunger.name}
            figure={<SignalFigure stat={hunger.stats[0]} />}
          >
            <p className="rs-standfirst">{hunger.tagline}</p>
            <p className="rs-body">{hungerBody.slice(1, -1).join(' ')}</p>
            <p className="rs-pull">{hungerBody.slice(-1)[0]}</p>
            <ul className="rs-honours">
              <li>Q2, Scopus-indexed journal</li>
              <li>2nd Runner-Up, DJS Sanshodhan</li>
            </ul>
            <p className="rs-cite">{PUBLICATION.authors.join(', ')}. {PUBLICATION.journal}, Vol. {PUBLICATION.volume}, No. {PUBLICATION.issue} ({PUBLICATION.year}), pp. {PUBLICATION.pages}.</p>
            <p className="rs-actions">
              {paper && (
                <a className="btn btn-primary rs-cta" href={paper.href} target="_blank" rel="noopener noreferrer">
                  Read the paper
                </a>
              )}
              <CopyCite text={PUBLICATION.cite} label="Copy citation" copied="Citation copied" />
              <CopyCite text={BIBTEX} label="BibTeX" copied="BibTeX copied" />
              <Link className="text-link rs-more" href="/work/hunger">The full write-up</Link>
            </p>
          </Study>

          <Study
            id="rs-prove"
            meta={`${mech.kind}, ${mech.period}`}
            title={mech.name}
            flip
            figure={<TallyFigure extra={mech.stats.slice(1)} />}
          >
            <p className="rs-standfirst">{mech.tagline}</p>
            <p className="rs-body">{mechBody.slice(0, -2).join(' ')}</p>
            <p className="rs-pull">{mechBody.slice(-2).join(' ')}</p>
            <p className="rs-cite">{mech.research.note}</p>
            <p className="rs-actions">
              <Link className="text-link rs-more" href="/work/mechanism">The full write-up</Link>
            </p>
          </Study>

          <Study
            id="rs-break"
            meta={`${buoy.org}, ${buoy.period}`}
            title={BUOY_TITLE}
            figure={<BuoyFigure />}
          >
            <p className="rs-standfirst">{buoy.summary}</p>
            <ul className="rs-points">
              <li>{buoy.points[2]}</li>
              <li>{buoy.points[0]}</li>
            </ul>
            <p className="rs-cite">{buoy.status}</p>
          </Study>
        </div>
      </div>
    </section>
  );
}
