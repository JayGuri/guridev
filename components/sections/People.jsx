// Societies and hackathons: the rooms behind the work, as photographs.
// Rows are justified: each photo grows in proportion to its aspect ratio, so a
// row's photos share one height and fill the measure exactly.

import { PEOPLE } from '@/lib/content';
import './sections.css';
import './people.css';

export default function People() {
  return (
    <section id="people" className="section people">
      {/* The band's content, not its edge: its edges are a ramp from the dark. */}
      <div className="wrap" data-band="light">
        <header className="pp-head">
          <h2 className="h-section">{PEOPLE.title}</h2>
          <p className="lede">{PEOPLE.lede}</p>
        </header>

        <div className="pp-rows">
          {PEOPLE.rows.map((row) => (
            <div key={row[0].src} className="pp-row">
              {row.map((p) => (
                <figure key={p.src} className="pp-shot" style={{ '--ar': p.ar }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={p.src}
                    alt={p.alt}
                    width={Math.round(1280 * Math.min(1, p.ar))}
                    height={Math.round(1280 / Math.max(1, p.ar))}
                    loading="lazy"
                    decoding="async"
                  />
                  <figcaption>
                    <b>{p.title}</b> {p.caption}
                  </figcaption>
                </figure>
              ))}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
