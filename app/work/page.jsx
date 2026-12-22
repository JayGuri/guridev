import { ViewTransition } from 'react';
import Link from 'next/link';
import { PERSON, PROJECTS } from '@/lib/content';
import { SITE_URL } from '@/lib/site';
import PageBar from '@/components/ui/PageBar';
import ProjectTitle from '@/components/ui/ProjectTitle';
import './work.css';

// /work on its own: every write-up, for anyone who trims the URL.
const description = `Every project ${PERSON.name} has a write-up for: what was built, how it works and where it stands.`;
export const metadata = {
  title: 'Write-ups',
  description,
  alternates: { canonical: '/work' },
  // A page's openGraph replaces the root's whole object, so the image comes back by hand.
  openGraph: {
    title: `Write-ups: ${PERSON.name}`,
    description,
    url: '/work',
    locale: 'en_IN',
    siteName: PERSON.name,
    images: [{ url: '/opengraph-image.png', width: 1200, height: 630, alt: `${PERSON.name}, in large type` }],
  },
  twitter: { card: 'summary_large_image', title: `Write-ups: ${PERSON.name}`, description },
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
    <ViewTransition enter="page" exit="page" default="none">
    <div className="cs">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, '\\u003c') }} />
      <a className="skip-link" href="#main">Skip to content</a>
      <PageBar current="work" />

      <main id="main">
        <section className="cs-head wrap">
          <h1 className="cs-title display">Write-ups</h1>
          <p className="cs-lede lede">Seven projects. For each, one number I stand by and what it has not shown yet.</p>
        </section>

        <ul className="cs-index wrap" role="list">
          {PROJECTS.map((p) => (
            <li key={p.id}>
              <Link href={`/work/${p.id}`} className="cs-verdict" style={{ '--c': p.hue }}>
                <span className="cs-verdict__what">
                  <ProjectTitle id={p.id}><b>{p.short ?? p.name}</b></ProjectTitle>
                  <span>{p.tagline}</span>
                </span>
                <span className="cs-verdict__number"><b>{p.stats[0].value}</b> <span>{p.stats[0].label}</span></span>
                <span className="cs-verdict__open"><b>Not shown yet</b> <span>{p.open}</span></span>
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
    </ViewTransition>
  );
}
