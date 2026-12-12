import HeroField from '@/components/effects/HeroField';
import HeroName from '@/components/sections/HeroName';
import { PERSON } from '@/lib/content';
import './sections.css';

// The first screen says three things: who, the question the site hangs on,
// and the ways in. The rest of the page carries the detail.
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
        <div className="hero-meta hero-late">
          <p>{PERSON.role}, {PERSON.location.split(',')[0]}</p>
          <p className="hero-open">{PERSON.openTo}</p>
        </div>

        <HeroName name={PERSON.name} />

        <div className="hero-lower hero-late">
          <p className="hero-question">{PERSON.question}</p>
          <div className="hero-actions">
            <a className="btn btn-primary" href="#desk">See the desk</a>
            <a className="btn btn-ghost" href={`mailto:${PERSON.email}`}>Email me</a>
            <a className="text-link hero-resume" href={PERSON.resume} target="_blank" rel="noopener">Resume (PDF)</a>
          </div>
        </div>
      </div>
    </section>
  );
}
