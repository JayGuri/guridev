// Societies and hackathons, as four short stories. Each opens on what happened,
// set large, beside the photographs of it.

import { PEOPLE } from '@/lib/content';
import './sections.css';
import './people.css';

function Shot({ p }) {
  return (
    <figure className="pp-shot" style={{ '--ar': p.ar }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={p.src} alt={p.alt} width={Math.round(1280 * Math.min(1, p.ar))} height={Math.round(1280 / Math.max(1, p.ar))} loading="lazy" decoding="async" />
      <figcaption>{p.caption}</figcaption>
    </figure>
  );
}

export default function People() {
  return (
    <section id="people" className="section people">
      <div className="pp-lead">
        <Shot p={PEOPLE.lead} />
      </div>
      <div className="wrap">
        <header className="pp-head">
          <h2 className="h-section">{PEOPLE.title}</h2>
          <p className="lede">{PEOPLE.lede}</p>
        </header>
        {PEOPLE.stories.map((s) => (
          <article key={s.name} className="pp-story" data-n={s.photos.length}>
            <div className="pp-say">
              <h3>{s.line}</h3>
              <p><b>{s.name}</b> {s.text}</p>
            </div>
            {s.photos.map((p) => <Shot key={p.src} p={p} />)}
          </article>
        ))}
      </div>
    </section>
  );
}
