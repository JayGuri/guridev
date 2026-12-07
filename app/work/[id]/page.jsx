import Link from 'next/link';
import Image from 'next/image';
import { notFound } from 'next/navigation';
import { PERSON, PROJECTS, PUBLICATION, BIBTEX } from '@/lib/content';
import { SITE_URL } from '@/lib/site';
import { repoFacts } from '@/lib/github';
import Mark from '@/components/ui/Mark';
import { ConsoleButton } from '@/components/ui/Console';
import CopyCite from '@/components/ui/CopyCite';
import TechIcon from '@/components/desk/screens/TechIcon';
import '../work.css';

// One page per project: the monitor's story with room to breathe, for links
// that should land on one project rather than on the desk.
export const dynamicParams = false;
export function generateStaticParams() {
  return PROJECTS.map((p) => ({ id: p.id }));
}

const find = (id) => PROJECTS.findIndex((p) => p.id === id);

export async function generateMetadata({ params }) {
  const { id } = await params;
  const p = PROJECTS[find(id)];
  if (!p) return {};
  return {
    title: p.name,
    description: p.tagline,
    alternates: { canonical: `/work/${p.id}` },
    // Both replace the root's objects whole, so each names this project.
    openGraph: { title: `${p.name}: ${PERSON.name}`, description: p.tagline, url: `/work/${p.id}`, type: 'article', locale: 'en_IN', siteName: PERSON.name },
    twitter: { card: 'summary_large_image', title: `${p.name}: ${PERSON.name}`, description: p.tagline },
  };
}

const Rich = ({ text }) => text.split('**').map((t, i) => (i % 2 ? <strong key={i}>{t}</strong> : t));
const day = (iso) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

export default async function WorkPage({ params }) {
  const { id } = await params;
  const i = find(id);
  if (i < 0) notFound();
  const p = PROJECTS[i];
  const prev = PROJECTS[(i - 1 + PROJECTS.length) % PROJECTS.length];
  const next = PROJECTS[(i + 1) % PROJECTS.length];
  const source = p.links.find((l) => l.label === 'Source');
  const repo = await repoFacts(source?.href);
  const [lead, ...more] = p.gallery ?? [];

  const ld = {
    '@context': 'https://schema.org',
    '@type': 'CreativeWork',
    name: p.name,
    description: p.tagline,
    url: `${SITE_URL}/work/${p.id}`,
    author: { '@type': 'Person', name: PERSON.name, url: SITE_URL },
    keywords: p.stack.join(', '),
    ...(source && { codeRepository: source.href }),
  };

  return (
    <div className="cs" style={{ '--hue': p.hue }}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, '\\u003c') }} />
      <a className="skip-link" href="#main">Skip to content</a>
      <header className="cs-bar wrap">
        <Link href="/" className="cs-home"><Mark />{PERSON.name}</Link>
        <span className="cs-bar__end">
          <Link href={`/?project=${p.id}#desk`} className="cs-back">Back to the desk</Link>
          <ConsoleButton label="Search" />
        </span>
      </header>

      <main id="main">
        <section className="cs-head wrap">
          <p className="cs-meta"><span>{p.kind}</span>{!p.kind.includes(p.period) && <span>{p.period}</span>}</p>
          <h1 className="cs-title display">{p.name}</h1>
          <p className="cs-lede lede">{p.tagline}</p>
          {p.links.length > 0 && (
            <p className="cs-actions">
              {p.links.map((l, n) => (
                <a key={l.href} className={`btn ${n ? 'btn-ghost' : 'cs-btn'}`} href={l.href} target="_blank" rel="noopener noreferrer">{l.label}</a>
              ))}
            </p>
          )}
          {repo && (
            <p className="cs-repo">
              <span>Last pushed {day(repo.pushedAt)}</span>
              {repo.language && <span>Mostly {repo.language}</span>}
              {repo.stars > 0 && <span>{repo.stars} {repo.stars === 1 ? 'star' : 'stars'} on GitHub</span>}
            </p>
          )}
        </section>

        {lead ? (
          <section className="cs-media wrap" aria-label="Photographs">
            {/* Resized per screen by next/image: a phone gets a phone-sized file.
                The width and height only seed the sizes; the CSS sets the shape. */}
            <figure className="cs-shot cs-shot--lead">
              <Image src={lead.src} alt={lead.alt} width={1600} height={900} sizes="(max-width: 1824px) 100vw, 1680px" preload style={{ objectPosition: lead.pos ?? '50% 0%' }} />
              {lead.caption && <figcaption>{lead.caption}</figcaption>}
            </figure>
            {more.map((g) => (
              <figure key={g.src} className="cs-shot">
                <Image src={g.src} alt={g.alt} width={1200} height={800} sizes="(max-width: 760px) 100vw, 50vw" style={{ objectPosition: g.pos ?? '50% 30%' }} />
                {g.caption && <figcaption>{g.caption}</figcaption>}
              </figure>
            ))}
          </section>
        ) : p.flow && (
          <section className="cs-media wrap" aria-labelledby="cs-flow">
            <h2 id="cs-flow" className="cs-h">How it works</h2>
            <Flow steps={p.flow} />
          </section>
        )}

        <section className="cs-body wrap">
          <div className="cs-row">
            <h2 className="cs-h">Overview</h2>
            {/* The research text is the longer telling of the same story. */}
            <p className="cs-prose">{p.research?.body ?? p.body}</p>
          </div>

          <div className="cs-row">
            <h2 className="cs-h">What I built</h2>
            <ul className="cs-points">
              {p.points.map((x) => <li key={x}><Rich text={x} /></li>)}
            </ul>
          </div>

          {lead && p.flow && (
            <div className="cs-row">
              <h2 className="cs-h">How it works</h2>
              <Flow steps={p.flow} />
            </div>
          )}

          <div className="cs-row">
            <h2 className="cs-h">In numbers</h2>
            <ul className="cs-stats">
              {p.stats.map((s) => (
                <li key={s.label}><b className="readout">{s.value}</b><span>{s.label}</span></li>
              ))}
            </ul>
          </div>

          <div className="cs-row">
            <h2 className="cs-h">Built with</h2>
            <ul className="cs-stack">
              {p.stack.map((s) => <li key={s}><TechIcon name={s} />{s}</li>)}
            </ul>
          </div>

          {p.note && (
            <div className="cs-row">
              <h2 className="cs-h">Where it stands</h2>
              <p className="cs-note">{p.note}</p>
            </div>
          )}

          {PUBLICATION.project === p.id && (
            <div className="cs-row">
              <h2 className="cs-h">Cite the paper</h2>
              <div className="cs-cite">
                <p className="cs-note">{PUBLICATION.cite}</p>
                <p className="cs-actions">
                  <CopyCite text={PUBLICATION.cite} label="Copy citation" copied="Citation copied" />
                  <CopyCite text={BIBTEX} label="BibTeX" copied="BibTeX copied" />
                  <a className="text-link cs-orcid" href={PERSON.links.orcid} target="_blank" rel="noopener noreferrer">My ORCID record</a>
                </p>
              </div>
            </div>
          )}
        </section>

        <nav className="cs-pager wrap" aria-label="More projects">
          <Link href={`/work/${prev.id}`} className="cs-pager__link" style={{ '--c': prev.hue }}>
            <span>Previous project</span><b>{prev.name}</b>
          </Link>
          <Link href={`/work/${next.id}`} className="cs-pager__link cs-pager__link--next" style={{ '--c': next.hue }}>
            <span>Next project</span><b>{next.name}</b>
          </Link>
        </nav>
      </main>

      <footer className="cs-foot wrap">
        <p>{PERSON.fullName}, {PERSON.location}</p>
        <p className="cs-foot__links">
          <Link href="/work">All write-ups</Link>
          <a href={`mailto:${PERSON.email}`}>{PERSON.email}</a>
          <a href={PERSON.resume} target="_blank" rel="noopener">Resume (PDF)</a>
        </p>
      </footer>
    </div>
  );
}

function Flow({ steps }) {
  return (
    <ol className="cs-flow">
      {steps.map(([k, v]) => (
        <li key={k}><b>{k}</b><span>{v}</span></li>
      ))}
    </ol>
  );
}
