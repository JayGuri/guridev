'use client';

import { useId } from 'react';
import { EXPERIENCE, EXPERIENCE_GROUPS } from '@/lib/content';
import { Frame, Rail, Panel, Figure, Stack, clamp } from './shared';

// Left monitor: a log viewer with two tabs, internships and leadership. Scroll
// still steps through every entry in order; the tab follows the entry shown, and
// picking a tab jumps to its first entry.
const GROUP_COLOR = { work: '#28C840', lead: '#F4C430' };

export default function ExperienceScreen({ variant = 'monitor', activeIndex = 0, onSelect }) {
  const uid = useId();
  const i = clamp(activeIndex, EXPERIENCE.length);
  const e = EXPERIENCE[i];
  const members = EXPERIENCE.map((x, k) => ({ ...x, k })).filter((x) => x.group === e.group);
  const local = members.findIndex((x) => x.k === i);

  return (
    <Frame id="experience" variant={variant}>
      <div className="xp-side-col" style={{ '--grp': GROUP_COLOR[e.group] }}>
        <div className="xp-groups" role="group" aria-label="Kind of experience">
          {EXPERIENCE_GROUPS.map((g) => {
            const first = EXPERIENCE.findIndex((x) => x.group === g.id);
            const count = EXPERIENCE.filter((x) => x.group === g.id).length;
            return (
              <button
                key={g.id}
                type="button"
                className="xp-group"
                style={{ '--grp': GROUP_COLOR[g.id] }}
                aria-pressed={g.id === e.group}
                onClick={() => g.id !== e.group && onSelect?.(first)}
              >
                {g.label}
                <span className="xp-group__count">{count}</span>
              </button>
            );
          })}
        </div>
        <Rail
          uid={uid}
          label={EXPERIENCE_GROUPS.find((g) => g.id === e.group).label}
          items={members}
          active={local}
          onSelect={(n) => onSelect?.(members[n].k)}
          vertical={variant !== 'flow'}
          className="xp-rail"
          render={(x) => (
            <>
              <span className="xp-rail__kind">{x.kind}</span>
              <span className="xp-rail__org">{x.org}</span>
              <span className="xp-rail__role">{x.role}</span>
              <span className="xp-rail__period">{x.period}</span>
              <span className="xp-rail__teaser">{x.stats[0].value} <small>{x.stats[0].label}</small></span>
            </>
          )}
        />
      </div>
      <Panel key={e.id} uid={uid} active={local} className="xp-panel" style={{ '--grp': GROUP_COLOR[e.group] }}>
        <div className="xp-main">
          <header className="xp-head">
            <p className="xp-role">{e.role}</p>
            <h3 className="xp-org">{e.org}</h3>
            <p className="xp-unit">{e.unit}</p>
            <p className="xp-when">
              <span>{e.period}</span>
              <span>{e.place}</span>
            </p>
          </header>
          <p className="xp-summary">{e.summary}</p>
          <ul className="xp-points">
            {e.points.map((p) => <li key={p}>{p}</li>)}
          </ul>
          {e.status && (
            <p className="xp-status">
              <span className="xp-status__key">{e.group === 'lead' ? 'award' : 'status'}</span>
              <span>{e.status}</span>
            </p>
          )}
        </div>
        <aside className="xp-side">
          <ul className="xp-stats">
            {e.stats.map((s) => <Figure key={s.label} {...s} />)}
          </ul>
          <Stack items={e.stack} />
        </aside>
      </Panel>
    </Frame>
  );
}
