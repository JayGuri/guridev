// Societies and hackathons: one list of what they were, over one wall of
// photographs from all of them, each tagged with the one it belongs to. The
// wall is justified rows (a photo grows by its aspect ratio, so a row shares
// one height and fills the measure); on a phone a row is a strip to swipe.

import Image from 'next/image';
import { PEOPLE } from '@/lib/content';
import './sections.css';
import './people.css';

const NAME = Object.fromEntries(PEOPLE.list.map((x) => [x.id, x.name]));

function Shot({ p, sizes }) {
  return (
    <figure className="pp-shot" style={{ '--ar': p.ar }} data-org={p.org}>
      <Image
        src={p.src}
        alt={p.alt}
        width={Math.round(1280 * Math.min(1, p.ar))}
        height={Math.round(1280 / Math.max(1, p.ar))}
        sizes={sizes}
      />
      <figcaption>
        <span className="pp-tag">{NAME[p.org]}</span>
        <b>{p.title}</b>
        <span>{p.caption}</span>
      </figcaption>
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

        <ul className="pp-list">
          {PEOPLE.list.map((x) => (
            <li key={x.id} data-org={x.id}>
              <h3 className="pp-name">{x.name}</h3>
              <p className="pp-role">{x.role}</p>
              <p className="pp-line">{x.line}</p>
            </li>
          ))}
        </ul>

        {PEOPLE.rows.map((row) => {
          const sum = row.reduce((a, p) => a + p.ar, 0);
          return (
            <div key={row[0].src} className="pp-row">
              {row.map((p) => <Shot key={p.src} p={p} sizes={`(max-width: 640px) ${Math.round(184 * p.ar)}px, ${Math.round((90 * p.ar) / sum)}vw`} />)}
            </div>
          );
        })}
      </div>
    </section>
  );
}
