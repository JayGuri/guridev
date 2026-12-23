'use client';

import { useId } from 'react';
import { ABOUT } from '@/lib/content';
import { Frame, Rail, Panel, clamp } from './shared';
import TechIcon from './TechIcon';

const PORTRAIT = { src: '/photos/me/portrait-djsce.jpg', alt: 'Jay Guri outside Dwarkadas J. Sanghvi College of Engineering' };

function Profile({ tab }) {
  const ed = tab.education[0];
  return (
    <div className="ab-profile">
      <figure className="ab-portrait">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={PORTRAIT.src} alt={PORTRAIT.alt} width="960" height="1280" loading="lazy" />
        <figcaption>Outside DJ Sanghvi, Mumbai</figcaption>
      </figure>

      <div className="ab-story">
        <h3 className="ab-heading">{tab.heading}</h3>
        <div className="ab-prose">
          {tab.paragraphs.map((p) => <p key={p}>{p}</p>)}
        </div>

        <div className="ab-rows">
          <section className="ab-row">
            <h4>Studying</h4>
            <div className="ab-edu">
              <div>
                <p className="ab-edu__school">{ed.school}</p>
                <p className="ab-edu__detail">{ed.detail}, {ed.meta.toLowerCase()}</p>
                <ul className="ab-facts">
                  {tab.facts.map((f) => <li key={f}>{f}</li>)}
                </ul>
              </div>
              <p className="ab-cgpa readout" aria-label={`CGPA ${ed.cgpa} out of 10`}>
                {ed.cgpa.toFixed(2)}<small>/10 CGPA</small>
              </p>
            </div>
          </section>

          <section className="ab-row">
            <h4>On the bench</h4>
            <ul className="ab-now">
              {tab.now.map((n) => (
                <li key={n.what}>
                  <span>{n.what}</span>
                  <small>{n.where}</small>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
}

function Toolkit({ tab }) {
  return (
    <dl className="ab-kit">
      {tab.groups.map((g) => (
        <div key={g.name} className="ab-kit__row">
          <dt>{g.name}</dt>
          <dd>
            <ul>
              {g.items.map((it) => (
                <li key={it}>
                  <TechIcon name={it} />
                  {it}
                </li>
              ))}
            </ul>
          </dd>
        </div>
      ))}
    </dl>
  );
}

const tier = (place) => (place === 'Winner' ? 'gold' : place === 'Runner-Up' ? 'silver' : /2nd Runner|Third/.test(place) ? 'bronze' : 'other');

function Trophies({ tab }) {
  const wins = tab.awards.filter((a) => a.place === 'Winner');
  const rest = tab.awards.filter((a) => a.place !== 'Winner');
  return (
    <div className="ab-trophies">
      <ul className="ab-wins">
        {wins.map((a) => (
          <li key={a.event} data-tier="gold">
            <span className="ab-wins__place">{a.place}</span>
            <strong>{a.event}</strong>
            <span className="ab-wins__detail">{a.detail}</span>
          </li>
        ))}
      </ul>
      <ul className="ab-list">
        {rest.map((a) => (
          <li key={a.event} data-tier={tier(a.place)}>
            <span className="ab-list__place">{a.place}</span>
            <strong>{a.event}</strong>
            <span className="ab-list__detail">{a.detail}</span>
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
