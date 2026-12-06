import Link from 'next/link';
import { PERSON, PROJECTS } from '@/lib/content';
import { SITE_URL } from '@/lib/site';
import Mark from '@/components/ui/Mark';
import './work.css';

// /work on its own: every write-up, for anyone who trims the URL.
export const metadata = {
  title: 'Write-ups',
  description: `Every project ${PERSON.name} has a write-up for: what was built, how it works and where it stands.`,
  alternates: { canonical: '/work' },
};

const ld = {
  '@context': 'https://schema.org',
  '@type': 'CollectionPage',
  name: 'Write-ups',
  url: `${SITE_URL}/work`,
  author: { '@type': 'Person', name: PERSON.name, url: SITE_URL },
  hasPart: PROJECTS.map((p) => ({ '@type': 'CreativeWork', name: p.name, description: p.tagline, url: `${SITE_URL}/work/${p.id}` })),
};

export default function WorkIndex() {
  return (
    <div className="cs">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, '\\u003c') }} />
      <a className="skip-link" href="#main">Skip to content</a>
      <header className="cs-bar wrap">
        <Link href="/" className="cs-home"><Mark />{PERSON.name}</Link>
        <Link href="/#desk" className="cs-back">Back to the desk</Link>
      </header>

      <main id="main">
        <section className="cs-head wrap">
          <h1 className="cs-title display">Write-ups</h1>
          <p className="cs-lede lede">Each project told at length: what I built, how it works and where it stands.</p>
        </section>

        <ul className="cs-index wrap" role="list">
          {PROJECTS.map((p) => (
            <li key={p.id}>
              <Link href={`/work/${p.id}`} className="cs-pager__link" style={{ '--c': p.hue }}>
                <span>{p.kind}</span>
                <b>{p.name}</b>
                <span className="cs-index__line">{p.tagline}</span>
              </Link>
            </li>
          ))}
        </ul>
      </main>

      <footer className="cs-foot wrap">
        <p>{PERSON.fullName}, {PERSON.location}</p>
        <p className="cs-foot__links">
          <a href={`mailto:${PERSON.email}`}>{PERSON.email}</a>
          <a href={PERSON.resume} target="_blank" rel="noopener">Resume (PDF)</a>
        </p>
      </footer>
    </div>
  );
}
