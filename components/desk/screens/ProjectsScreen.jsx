'use client';

import { useId } from 'react';
import Link from 'next/link';
import { PROJECTS } from '@/lib/content';
import { Frame, Rail, Panel, Figure, Stack, Rich, Gallery, clamp } from './shared';

// Centre monitor: an editor. Explorer sidebar of the projects, each with
// its own colour; the story and what I built on the left; photos (real ones
// only, never a drawing standing in), the numbers and the stack on the right.
export default function ProjectsScreen({ variant = 'monitor', activeIndex = 0, onSelect }) {
  const uid = useId();
  const i = clamp(activeIndex, PROJECTS.length);
  const p = PROJECTS[i];

  return (
    <Frame id="projects" variant={variant}>
      <Rail
        uid={uid}
        label="Projects"
        items={PROJECTS}
        active={i}
        onSelect={onSelect}
        vertical={variant !== 'flow'}
        className="pj-rail"
        style={{ '--hue': p.hue }}
        render={(x) => (
          <>
            <span className="pj-rail__name"><i className="pj-dot" style={{ '--c': x.hue }} aria-hidden="true" />{x.name}</span>
            <span className="pj-rail__kind">{x.kind}</span>
          </>
        )}
      />
      <Panel key={p.id} uid={uid} active={i} className="pj-panel" style={{ '--hue': p.hue }}>
        <div className="pj-main">
          <header className="pj-head">
            <p className="pj-meta">
              <span>{p.kind}</span>
              <span>{p.period}</span>
            </p>
            <h3 className="pj-name" data-long={p.name.length > 14 || undefined}>{p.name}</h3>
            <p className="pj-tagline">{p.tagline}</p>
          </header>
          <p className="pj-body"><Rich text={p.body} /></p>
          {/* Up here, not last: a monitor doesn't scroll, and a long story would push them off it. */}
          <p className="pj-links">
            {p.links.map((l) => (
              <a key={l.href} href={l.href} target="_blank" rel="noopener noreferrer">{l.label}</a>
            ))}
            <Link href={`/work/${p.id}`}>Full write-up</Link>
          </p>
          {p.points && (
            <ul className="pj-points">
              {p.points.map((x) => <li key={x}><Rich text={x} /></li>)}
            </ul>
          )}
          {p.note && <p className="pj-note">{p.note}</p>}
        </div>
        <aside className="pj-aside" data-gallery={p.gallery || p.flow ? true : undefined}>
          {p.gallery && <Gallery items={p.gallery} />}
          {!p.gallery && p.flow && (
            <ol className="pj-flow" aria-label="How it works">
              {p.flow.map(([k, v], n) => (
                <li key={k} style={{ '--n': n }}><b>{k}</b><span>{v}</span></li>
              ))}
            </ol>
          )}
          <ul className="pj-stats">
            {p.stats.map((s) => <Figure key={s.label} {...s} />)}
          </ul>
          <Stack items={p.stack} />
        </aside>
      </Panel>
    </Frame>
  );
}
