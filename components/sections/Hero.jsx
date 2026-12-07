import HeroField from '@/components/effects/HeroField';
import HeroName from '@/components/sections/HeroName';
import { PERSON, PROJECTS, EXPERIENCE, ABOUT } from '@/lib/content';
import './sections.css';

// The load animation is one CSS sequence (see .hero-* in sections.css): the
// name rises letter by letter, then everything else settles in together. The
// text is complete in the server-rendered HTML; only the dotted contour field
// and the name's response to the cursor need JS.
const stat = (list, id) => list.find((x) => x.id === id).stats[0].value;

// The hero asks how we know a machine is right; these answer it with one
// measured figure from each study, each a jump to its study in Research.
// Each in its study's colour, with a small loop of what the check looks like.
const hue = (list, id) => list.find((x) => x.id === id).hue;
const PROOFS = [
  ['#rs-measure', 'Measure it', stat(PROJECTS, 'hunger'), 'macro F1, reading hunger from EEG and EMG', hue(PROJECTS, 'hunger'), 'trace'],
  ['#rs-prove', 'Prove it', stat(PROJECTS, 'mechanism'), 'mechanisms certified by formal solvers', hue(PROJECTS, 'mechanism'), 'ticks'],
  ['#rs-break', 'Break it', stat(EXPERIENCE, 'iitb'), 'tampered buoy packets rejected', hue(EXPERIENCE, 'iitb'), 'bytes'],
];
const BENCH = ABOUT.find((t) => t.id === 'profile').now;

// The three loops. CSS only: they draw, fill and flip on their own.
function Viz({ kind }) {
  if (kind === 'trace') {
    return (
      <svg className="hp-viz hp-viz--trace" viewBox="0 0 120 32" aria-hidden="true">
        <path pathLength="1" d="M0 16 L8 16 L11 9 L14 23 L17 6 L20 26 L23 12 L27 18 L33 16 L40 16 L43 11 L46 21 L49 4 L52 28 L55 10 L59 19 L66 16 L74 16 L77 8 L80 24 L83 5 L86 27 L89 13 L93 17 L100 16 L120 16" />
      </svg>
    );
  }
  if (kind === 'ticks') {
    return (
      <span className="hp-viz hp-viz--ticks" aria-hidden="true">
        {Array.from({ length: 39 }, (_, i) => <i key={i} style={{ '--k': i }} />)}
      </span>
    );
  }
  return (
    <span className="hp-viz hp-viz--bytes" aria-hidden="true">
      {Array.from({ length: 21 }, (_, i) => <i key={i} data-flip={i === 13 || undefined} style={{ '--k': i }} />)}
    </span>
  );
}

export default function Hero() {
  return (
    <section id="hero" className="hero">
      <div className="hero-bg" aria-hidden="true">
        <div className="hero-glow" />
        <div className="hero-orb" />
        <HeroField className="hero-field" />
      </div>

      <div className="wrap hero-inner">
        <div className="hero-meta hero-late">
          <p>{PERSON.role}, {PERSON.location.split(',')[0]}</p>
          {/* What is on the bench right now, one at a time. */}
          <p className="hero-bench">
            <i className="hero-bench__dot" aria-hidden="true" />
            <span className="hero-bench__label">On the bench</span>
            <span className="hero-bench__items">
              {BENCH.map((b, i) => <span key={b.what} style={{ '--n': i }}>{b.what}</span>)}
            </span>
          </p>
        </div>

        <HeroName name={PERSON.name} />

        <div className="hero-lower hero-late">
          <div className="hero-main">
            <p className="hero-question">{PERSON.question}</p>
            <p className="lede">{PERSON.intro}</p>
            <p className="hero-open">{PERSON.openTo}</p>
            <div className="hero-actions">
              <a className="btn btn-primary" href="#desk">See the desk</a>
              <a className="btn btn-ghost" href={`mailto:${PERSON.email}`}>Email me</a>
              <a className="text-link hero-resume" href={PERSON.resume} target="_blank" rel="noopener">Resume (PDF)</a>
            </div>
          </div>

          <ul className="hero-proofs" role="list" aria-label="How I check">
            {PROOFS.map(([href, verb, value, what, color, kind]) => (
              <li key={href} style={{ '--hue': color }}>
                <a href={href}>
                  <span className="hero-proofs__verb">{verb}</span>
                  <Viz kind={kind} />
                  <span className="hero-proofs__value readout">{value}</span>
                  <span className="hero-proofs__what">{what}</span>
                </a>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
