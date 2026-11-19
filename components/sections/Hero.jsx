import HeroField from '@/components/effects/HeroField';
import HeroName from '@/components/sections/HeroName';
import { PERSON } from '@/lib/content';
import './sections.css';

// The load animation is one CSS sequence (see .hero-* in sections.css): the
// name rises letter by letter, then everything else settles in together. The
// text is complete in the server-rendered HTML; only the dotted contour field
// and the name's response to the cursor need JS.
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
          <span className="readout">Mumbai 19.07° N, 72.88° E</span>
        </p>

        <HeroName name={PERSON.name} />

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
