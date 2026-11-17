import HeroField from '@/components/effects/HeroField';
import { PERSON } from '@/lib/content';
import './sections.css';

// The load animation is one CSS sequence (see .hero-* in sections.css): the
// name rises letter by letter, then everything else settles in together. The
// text is complete in the server-rendered HTML; only the dot field needs JS.
export default function Hero() {
  const letters = Array.from(PERSON.name);

  return (
    <section id="hero" className="hero">
      <div className="hero-bg" aria-hidden="true">
        <div className="hero-glow" />
        <div className="hero-orb hero-orb--a" />
        <div className="hero-orb hero-orb--b" />
        <HeroField className="hero-field" />
      </div>

      <div className="wrap hero-inner">
        <p className="hero-meta hero-late">
          <span>{PERSON.role}</span>
          <span>{PERSON.location}</span>
        </p>

        <h1 className="hero-name" aria-label={PERSON.name}>
          {letters.map((ch, i) => (
            <span key={i} className="hero-letter-mask" aria-hidden="true">
              <span className="hero-letter" style={{ '--i': i }}>
                {ch === ' ' ? ' ' : ch}
              </span>
            </span>
          ))}
        </h1>

        <div className="hero-lower hero-late">
          <p className="hero-question">
            {PERSON.question}
            <span className="hero-caret" aria-hidden="true" />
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
