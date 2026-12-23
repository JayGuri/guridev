// Societies and hackathons: the rooms behind the work, as photographs. One
// group per society: what it was, its figures and a lead photo, then the rest
// in justified rows (each photo grows by its aspect ratio, so a row shares one
// height and fills the measure). On a phone a row is a strip to swipe.

import Image from 'next/image';
import { PEOPLE } from '@/lib/content';
import './sections.css';
import './people.css';

function Shot({ p, sizes, className = '' }) {
  return (
    <figure className={`pp-shot ${className}`} style={{ '--ar': p.ar }}>
      <Image
        src={p.src}
        alt={p.alt}
        width={Math.round(1280 * Math.min(1, p.ar))}
        height={Math.round(1280 / Math.max(1, p.ar))}
        sizes={sizes}
      />
      <figcaption><b>{p.title}</b> {p.caption}</figcaption>
    </figure>
  );
}

export default function People() {
  return (
    <section id="people" className="section people">
      <div className="wrap">
        <header className="pp-head">
          <h2 className="h-section">{PEOPLE.title}</h2>
          <p className="lede">{PEOPLE.lede}</p>
        </header>

        {PEOPLE.groups.map((g) => (
          <section key={g.id} className="pp-group" aria-labelledby={`pp-${g.id}`}>
            <div className="pp-top">
              <div className="pp-text">
                <h3 id={`pp-${g.id}`} className="pp-name">{g.name}</h3>
                <p className="pp-role">{g.role}</p>
                <p className="pp-line">{g.line}</p>
                {g.figures && (
                  <dl className="pp-figures">
                    {g.figures.map(([v, k]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
                  </dl>
                )}
              </div>
              <div className="pp-row pp-row--lead">
                <Shot p={g.lead} sizes="(max-width: 860px) 100vw, 60vw" />
                {g.beside && <Shot p={g.beside} sizes="(max-width: 640px) 100vw, 20vw" />}
              </div>
            </div>
            {g.rows?.map((row) => (
              <div key={row[0].src} className="pp-row pp-row--more">
                {row.map((p) => <Shot key={p.src} p={p} sizes="(max-width: 640px) 80vw, 33vw" />)}
              </div>
            ))}
          </section>
        ))}
      </div>
    </section>
  );
}
