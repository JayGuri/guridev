'use client';

import { useId } from 'react';
import { PROJECTS } from '@/lib/content';
import { Frame, Rail, Panel, Figure, Stack, clamp } from './shared';

// Centre monitor: an editor. Explorer sidebar of the six projects, main pane,
// numbers docked below. A project shows a real screenshot when there is one,
// never a drawing standing in for it.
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
        render={(x) => (
          <>
            <span className="pj-rail__name">{x.name}</span>
            <span className="pj-rail__kind">{x.kind}</span>
          </>
        )}
      />
      <Panel key={p.id} uid={uid} active={i} className="pj-panel">
        <div className="pj-main">
          <header className="pj-head">
            <p className="pj-meta">
              <span>{p.kind}</span>
              <span>{p.period}</span>
            </p>
            <h3 className="pj-name" data-long={p.name.length > 14 || undefined}>{p.name}</h3>
          </header>
          <div className="pj-text">
            <p className="pj-tagline">{p.tagline}</p>
            <p className="pj-body">{p.body}</p>
            {p.links.length > 0 && (
              <p className="pj-links">
                {p.links.map((l) => (
                  <a key={l.href} href={l.href} target="_blank" rel="noopener noreferrer">{l.label}</a>
                ))}
              </p>
            )}
            {p.note && <p className="pj-note">{p.note}</p>}
          </div>
          <div className="pj-aside" data-shot={p.shot ? true : undefined}>
            {p.shot && (
              // eslint-disable-next-line @next/next/no-img-element
              <img className="pj-shot" src={p.shot.src} alt={p.shot.alt} loading="lazy" />
            )}
            <Stack items={p.stack} />
          </div>
        </div>
        <ul className="pj-stats">
          {p.stats.map((s) => <Figure key={s.label} {...s} />)}
        </ul>
      </Panel>
    </Frame>
  );
}
