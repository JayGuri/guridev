import HeroField from '@/components/effects/HeroField';
import HeroName from '@/components/sections/HeroName';
import { PERSON, PROJECTS, EXPERIENCE } from '@/lib/content';
import './sections.css';

// The load animation is one CSS sequence (see .hero-* in sections.css): the
// name rises letter by letter, then everything else settles in together. The
// text is complete in the server-rendered HTML; only the dotted contour field
// and the name's response to the cursor need JS.
const stat = (list, id) => list.find((x) => x.id === id).stats[0].value;

// The hero asks how we know a machine is right; these answer it with one
// measured figure from each study, each a jump to its study in Research.
const PROOFS = [
  ['#rs-measure', 'Measure it', stat(PROJECTS, 'hunger'), 'macro F1, reading hunger from EEG and EMG'],
  ['#rs-prove', 'Prove it', stat(PROJECTS, 'mechanism'), 'mechanisms certified by formal solvers'],
  ['#rs-break', 'Break it', stat(EXPERIENCE, 'iitb'), 'tampered buoy packets rejected'],
];

export default function Hero() {
  return (
    <section id="hero" className="hero">
      <div className="hero-bg" aria-hidden="true">
        <div className="hero-glow" />
        <div className="hero-orb" />
        <HeroField className="hero-field" />
      </div>

      <div className="wrap hero-inner">
        <p className="hero-meta hero-late">
          <span>{PERSON.role}</span>
          <span>{PERSON.location}</span>
        </p>

        <ul className="hero-proofs hero-late" role="list" aria-label="How I check">
          {PROOFS.map(([href, verb, value, what]) => (
            <li key={href}>
              <a href={href}>
                <span className="hero-proofs__verb">{verb}</span>
                <span className="hero-proofs__value readout">{value}</span>
                <span className="hero-proofs__what">{what}</span>
              </a>
            </li>
          ))}
        </ul>

        <HeroName name={PERSON.name} />

        <div className="hero-lower hero-late">
          <p className="hero-question">
            {PERSON.question}
          </p>

          <div className="hero-side">
            <p className="lede">{PERSON.intro}</p>
            <div className="hero-actions">
              <a className="btn btn-primary" href="#desk">See the desk</a>
              <a className="btn btn-ghost" href={`mailto:${PERSON.email}`}>Email me</a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
