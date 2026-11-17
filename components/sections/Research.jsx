'use client';

import { useRef } from 'react';
import { useInView } from 'framer-motion';
import { PERSON, PROJECTS, EXPERIENCE } from '@/lib/content';
import './sections.css';
import './research.css';

const byId = (list, id) => list.find((x) => x.id === id);
const sentences = (text) => text.split(/(?<=[.?!])\s+/);

// Deterministic pseudo-signals, so server and client draw the same path.
function trace(seed, kind, w = 600, h = 80, step = 4) {
  let d = '';
  for (let x = 0; x <= w; x += step) {
    const t = x / w;
    let y;
    if (kind === 'eeg') {
      y = Math.sin(t * 52 + seed) * 0.35 + Math.sin(t * 131 + seed * 2) * 0.22 + Math.sin(t * 17 + seed * 3) * 0.3;
    } else {
      // EMG: quiet baseline with two bursts of muscle activity.
      const burst = Math.exp(-((t - 0.3) ** 2) / 0.004) + Math.exp(-((t - 0.75) ** 2) / 0.006);
      y = (Math.sin(t * 410 + seed) * 0.6 + Math.sin(t * 977 + seed) * 0.4) * (0.08 + burst * 0.9);
    }
    d += `${x === 0 ? 'M' : 'L'}${x} ${(h / 2 - y * h * 0.42).toFixed(1)} `;
  }
  return d;
}
const EEG = trace(1.3, 'eeg');
const EMG = trace(4.1, 'emg');

function Signal() {
  return (
    <div className="rs-signal" aria-hidden="true">
      {[['EEG', EEG], ['EMG', EMG]].map(([name, d]) => (
        <div key={name} className="rs-signal__row">
          <span>{name}</span>
          <svg viewBox="0 0 1200 80" preserveAspectRatio="none">
            <g className="rs-signal__run">
              <path d={d} />
              <path d={d} transform="translate(600 0)" />
              <path d={d} transform="translate(1200 0)" />
            </g>
          </svg>
        </div>
      ))}
    </div>
  );
}

function Bars({ stat }) {
  const ours = parseFloat(stat.value);
  const base = parseFloat(stat.label.match(/([\d.]+)%/)?.[1]);
  if (!Number.isFinite(ours) || !Number.isFinite(base)) return null;
  return (
    <div className="rs-bars" role="img" aria-label={`${stat.value} ${stat.label}`}>
      {[['Our teacher-student pipeline', ours, true], ['Supervised baseline', base, false]].map(([name, v, mine]) => (
        <div key={name}>
          <span className="rs-bar-text">{name} <b>{v}%</b></span>
          <span className="rs-bar-track">
            <span className={`rs-bar-fill${mine ? ' rs-bar-ours' : ''}`} style={{ '--w': `${v}%` }} />
          </span>
        </div>
      ))}
    </div>
  );
}

// 39 problems, each lit as it is certified; the row below is the run without repair.
function Certificates({ total = 39, without = 31 }) {
  return (
    <div className="rs-certs" role="img" aria-label={`${total} of ${total} certified with solver-guided repair, ${without} without`}>
      {[['With solver-guided repair', total], ['Without', without]].map(([name, n], r) => (
        <div key={name} className="rs-certs__row" data-row={r}>
          <span className="rs-certs__name">{name} <b>{n} / {total}</b></span>
          <span className="rs-certs__grid">
            {Array.from({ length: total }, (_, k) => (
              <i key={k} data-on={k < n || undefined} style={{ '--k': k }} />
            ))}
          </span>
        </div>
      ))}
    </div>
  );
}

// A buoy sending its 63-byte packet: rings go out, bytes light up in order.
function Packet() {
  return (
    <div className="rs-packet" aria-hidden="true">
      <div className="rs-packet__buoy">
        <i /><i /><i />
        <b />
      </div>
      <div className="rs-packet__bytes">
        {Array.from({ length: 63 }, (_, k) => <i key={k} style={{ '--k': k }} />)}
      </div>
      <p className="rs-packet__caption">63 bytes, every 15 s, sealed with AES-256-GCM</p>
    </div>
  );
}

function Study({ c, cText, flip, visual, children }) {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, amount: 0.25 });
  return (
    <article
      ref={ref}
      className={`rs-study${flip ? ' rs-study--flip' : ''}`}
      style={{ '--c': c, '--c-text': cText }}
      data-inview={inView || undefined}
    >
      <div className="rs-study__visual">{visual}</div>
      <div className="rs-study__copy">{children}</div>
    </article>
  );
}

export default function Research() {
  const hunger = byId(PROJECTS, 'hunger');
  const mech = byId(PROJECTS, 'mechanism');
  const buoy = byId(EXPERIENCE, 'iitb');
  const hungerBody = sentences(hunger.body);
  const mechBody = sentences(mech.body);
  const paper = hunger.links.find((l) => /paper/i.test(l.label));

  return (
    <section id="research" className="section research">
      <div className="wrap">
        <header className="rs-head">
          <h2 className="h-section">Research</h2>
          <p className="lede">
            The long answer to “{PERSON.question}” So far I have three ways of checking: measure it,
            prove it, or take it outside and try to break it.
          </p>
        </header>

        <div className="rs-studies">
          {/* Measured: the published paper comes first. */}
          <Study
            c="#28C840"
            cText="#5BDB6E"
            visual={(
              <>
                <Signal />
                <Bars stat={hunger.stats[0]} />
                <p className="rs-caption">Macro F1 on our low-cost EEG and EMG device.</p>
              </>
            )}
          >
            <p className="rs-kicker"><b>Measure it.</b> {hunger.kind}, {hunger.period}</p>
            <h3 className="rs-title">{hunger.name}</h3>
            <p className="rs-standfirst">{hunger.tagline}</p>
            <p className="rs-body">{hungerBody.slice(1, -1).join(' ')}</p>
            <blockquote className="rs-pull">{hungerBody.slice(-1)[0]}</blockquote>
            <div className="rs-meta">
              <span className="rs-badge">Q2, Scopus-indexed</span>
              <span className="rs-badge">2nd Runner-Up, DJS Sanshodhan</span>
            </div>
            <p className="rs-note">Journal of Intelligent Decision Making and Information Science, Vol. 3, No. 18s (2026), pp. 644 to 661.</p>
            {paper && (
              <a className="rs-cta" href={paper.href} target="_blank" rel="noopener noreferrer">
                Read the paper
                <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M5 11 11 5M6 5h5v5" /></svg>
              </a>
            )}
          </Study>

          {/* Proved */}
          <Study
            c="#7C6FF7"
            cText="#A99FFA"
            flip
            visual={(
              <>
                <div className="rs-hero-stat">
                  <span className="rs-hero-stat__value">{mech.stats[0].value}</span>
                  <span className="rs-hero-stat__label">{mech.stats[0].label}</span>
                </div>
                <Certificates />
                <div className="rs-substats">
                  {mech.stats.slice(1).map((s) => (
                    <div key={s.label} className="rs-mini">
                      <b>{s.value}</b>
                      <span>{s.label}</span>
                    </div>
                  ))}
                </div>
              </>
            )}
          >
            <p className="rs-kicker"><b>Prove it.</b> {mech.kind}, {mech.period}</p>
            <h3 className="rs-title">{mech.name}</h3>
            <p className="rs-standfirst">{mech.tagline}</p>
            <p className="rs-body">{mechBody.slice(0, -2).join(' ')}</p>
            <blockquote className="rs-pull">{mechBody.slice(-2).join(' ')}</blockquote>
            <p className="rs-note">{mech.note}</p>
          </Study>

          {/* Field-tested */}
          <Study
            c="#E8935A"
            cText="#F0A877"
            visual={(
              <>
                <div className="rs-hero-stat">
                  <span className="rs-hero-stat__value">{buoy.stats[0].value}</span>
                  <span className="rs-hero-stat__label">{buoy.stats[0].label}</span>
                </div>
                <Packet />
              </>
            )}
          >
            <p className="rs-kicker"><b>Try to break it.</b> {buoy.org}, {buoy.period}</p>
            <h3 className="rs-title">A flood-warning buoy for glacial lakes</h3>
            <p className="rs-standfirst">{buoy.summary}</p>
            <ul className="rs-points">
              <li>{buoy.points[2]}</li>
              <li>{buoy.points[0]}</li>
            </ul>
            <p className="rs-note">{buoy.status}</p>
          </Study>
        </div>
      </div>
    </section>
  );
}
