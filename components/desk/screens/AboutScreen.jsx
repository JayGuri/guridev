'use client';

import { useId } from 'react';
import { ABOUT, PERSON } from '@/lib/content';
import { Frame, Rail, Panel, clamp } from './shared';
import TechIcon, { techColor } from './TechIcon';

// A ring that fills to the CGPA when the tab opens.
function Gauge({ value, max = 10 }) {
  const r = 52, c = 2 * Math.PI * r;
  return (
    <div className="ab-gauge" style={{ '--c': c, '--to': c * (1 - value / max) }}>
      <svg viewBox="0 0 128 128" aria-hidden="true">
        <circle cx="64" cy="64" r={r} className="ab-gauge__track" />
        <circle cx="64" cy="64" r={r} className="ab-gauge__fill" />
      </svg>
      <span className="ab-gauge__value">{value.toFixed(2)}</span>
      <span className="ab-gauge__label">CGPA out of {max}</span>
    </div>
  );
}

function Profile({ tab }) {
  const ed = tab.education[0];
  return (
    <div className="ab-bento">
      <section className="ab-card ab-card--story">
        <h3 className="ab-heading">{tab.heading}</h3>
        <div className="ab-prose">
          {tab.paragraphs.map((p) => <p key={p}>{p}</p>)}
        </div>
      </section>

      <section className="ab-card ab-card--edu">
        <Gauge value={ed.cgpa} />
        <h4>{ed.school}</h4>
        <p>{ed.detail}</p>
        <p className="ab-edu__meta">{ed.meta}</p>
        <ul className="ab-facts">
          {tab.facts.map((f) => <li key={f}>{f}</li>)}
        </ul>
      </section>

      <section className="ab-card ab-card--now">
        <h4 className="ab-card__title">On the bench now</h4>
        <ul className="ab-now">
          {tab.now.map((n) => (
            <li key={n.what} style={{ '--dot': n.color }}>
              <i aria-hidden="true" />
              <span>{n.what}</span>
              <small>{n.where}</small>
            </li>
          ))}
        </ul>
      </section>

      <section className="ab-card ab-card--question">
        <h4 className="ab-card__title">The question I keep working on</h4>
        <p className="ab-question">
          {PERSON.question}
          <span className="ab-caret" aria-hidden="true" />
        </p>
      </section>
    </div>
  );
}

const KIT_COLORS = ['#61DAFB', '#EE4C2C', '#A99FFA', '#2496ED', '#28C840', '#F4C430'];

function Toolkit({ tab }) {
  return (
    <div className="ab-kitgrid">
      {tab.groups.map((g, k) => (
        <section key={g.name} className="ab-kitcard" style={{ '--kc': KIT_COLORS[k % KIT_COLORS.length] }}>
          <header>
            <h4>{g.name}</h4>
            <span className="ab-kitcard__n">{g.items.length}</span>
          </header>
          <ul>
            {g.items.map((it) => (
              <li key={it} style={{ '--ic': techColor(it) ?? 'var(--kc)' }}>
                <TechIcon name={it} />
                {it}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

// Medal colour by placing.
const MEDAL = {
  Winner: '#F4C430',
  'Runner-Up': '#D7DCE3',
  '2nd Runner-Up': '#D08A55',
  'Top 10': '#A99FFA',
  'Chapter of the Year': '#28C840',
};

function Medal() {
  return (
    <svg viewBox="0 0 64 64" className="ab-medal" aria-hidden="true">
      <path d="M20 4 L32 26 L44 4" className="ab-medal__ribbon" />
      <circle cx="32" cy="40" r="19" className="ab-medal__disc" />
      <circle cx="32" cy="40" r="13" className="ab-medal__ring" />
      <path d="M32 31.5 l2.6 5.3 5.8 .8 -4.2 4.1 1 5.8 -5.2 -2.7 -5.2 2.7 1 -5.8 -4.2 -4.1 5.8 -.8 Z" className="ab-medal__star" />
    </svg>
  );
}

function Trophies({ tab }) {
  const wins = tab.awards.filter((a) => a.place === 'Winner').length;
  return (
    <div className="ab-trophies">
      <p className="ab-tally">
        <strong>{tab.awards.length}</strong> on the shelf, <strong>{wins}</strong> of them wins.
      </p>
      <ul className="ab-shelf">
        {tab.awards.map((a, k) => (
          <li key={a.event} style={{ '--m': MEDAL[a.place] ?? 'var(--accent)', '--k': k }}>
            <Medal />
            <div>
              <strong>{a.place}</strong>
              <span className="ab-shelf__event">{a.event}</span>
              <span className="ab-shelf__detail">{a.detail}</span>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

const BODIES = { profile: Profile, toolkit: Toolkit, trophies: Trophies };

// Right monitor: a notes app with three document tabs.
export default function AboutScreen({ variant = 'monitor', activeIndex = 0, onSelect }) {
  const uid = useId();
  const i = clamp(activeIndex, ABOUT.length);
  const tab = ABOUT[i];
  const Body = BODIES[tab.id];

  return (
    <Frame id="about" variant={variant}>
      <Rail
        uid={uid}
        label="About"
        items={ABOUT}
        active={i}
        onSelect={onSelect}
        className="ab-tabs"
        render={(x) => x.title}
      />
      <Panel key={tab.id} uid={uid} active={i} className={`ab-panel ab-panel--${tab.id}`}>
        {tab.id !== 'profile' && <h3 className="ab-heading ab-heading--tab">{tab.heading}</h3>}
        {Body && <Body tab={tab} />}
      </Panel>
    </Frame>
  );
}
