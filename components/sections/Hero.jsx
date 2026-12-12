import HeroName from '@/components/sections/HeroName';
import MumbaiHero from '@/components/hero/MumbaiHero';
import LiveLine from '@/components/hero/LiveLine';
import { PERSON } from '@/lib/content';
import './sections.css';

// The first screen says three things: who, the question the site hangs on,
// and the ways in. Behind it is Mumbai as it is right now, from the Bandra
// rocks (components/hero): the real sun or moon, the weather and the tide.
// Four things out there open a story about a project.
// The text is complete in the server-rendered HTML; the scene loads after it.
export default function Hero() {
  return (
    <section id="hero" className="hero" data-band="dark">
      <MumbaiHero />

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

        <LiveLine />
      </div>
    </section>
  );
}
