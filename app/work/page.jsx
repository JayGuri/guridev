import { ViewTransition } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { PERSON, PROJECTS } from '@/lib/content';
import { SITE_URL } from '@/lib/site';
import BLUR from '@/lib/blur.json';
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
  author: { '@type': 'Person', '@id': `${SITE_URL}/#person`, name: PERSON.name, url: SITE_URL },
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
          <p className="cs-lede lede">Each project told at length: what I built, how it works and where it stands.</p>
        </section>

        <ul className="cs-index wrap" role="list">
          {PROJECTS.map((p, i) => (
            <li key={p.id}>
              <Link href={`/work/${p.id}`} className="cs-pager__link" style={{ '--c': p.hue }}>
                <Frame p={p} eager={i < 3} first={i === 0} />
                <span className="cs-index__kind">{p.kind}</span>
                <ProjectTitle id={p.id}><b>{p.name}</b></ProjectTitle>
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
    </ViewTransition>
  );
}

// What a card opens with: the project's first photograph, or, where there is
// none to show, its first measured number set large in the same frame.
function Frame({ p, eager, first }) {
  const g = p.gallery?.[0];
  if (!g) {
    return (
      <span className="cs-card__frame cs-card__stat">
        <b className="readout">{p.stats[0].value}</b>
        <span>{p.stats[0].label}</span>
      </span>
    );
  }
  return (
    <span className="cs-card__frame">
      {/* alt="" keeps the link's name to the words below it; the photograph is
          described on the write-up. The sizes are the grid's columns. */}
      <Image
        src={g.src}
        alt=""
        fill
        sizes="(max-width: 773px) 100vw, (max-width: 1168px) 50vw, (max-width: 1551px) 33vw, 420px"
        loading={eager ? 'eager' : 'lazy'}
        fetchPriority={first ? 'high' : undefined}
        style={{ objectPosition: g.pos ?? '50% 30%' }}
        {...(BLUR[g.src] && { placeholder: 'blur', blurDataURL: BLUR[g.src] })}
      />
    </span>
  );
}
