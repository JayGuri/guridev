'use client';

import { useEffect, useState } from 'react';
import { track } from '@vercel/analytics';
import SmoothScroll from '@/components/effects/SmoothScroll';
import StaggeredMenu from '@/components/ui/StaggeredMenu';
import { ConsoleButton } from '@/components/ui/Console';
import Mark from '@/components/ui/Mark';
import { NAV, SOCIALS, PERSON } from '@/lib/content';

// The sections, then the one page that is not on this one.
const MENU_ITEMS = [...NAV.map((n) => ({ label: n.label, link: n.href })), { label: 'Write-ups', link: '/work' }];

// The section in the middle of the screen, named beside the mark so a long page
// always says where you are. Empty on the hero. Visual only: the mark's link
// carries its own label.
function SectionName() {
  const [label, setLabel] = useState('');
  useEffect(() => {
    const names = new Map(NAV.filter((n) => n.href !== '#hero').map((n) => [n.href.slice(1), n.label]));
    const els = ['hero', ...names.keys()].map((id) => document.getElementById(id)).filter(Boolean);
    const reached = new Set();
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        const id = e.target.id;
        // How far down the page people get: each section once per visit.
        if (!reached.has(id)) { reached.add(id); track('section', { id }); }
        setLabel(names.get(id) ?? '');
        // The address follows the reading, so a copied link opens where you were.
        // Replace, never push: scrolling must not fill the back button. The
        // desk writes its own ?screen= or ?project=; anywhere else drops them.
        const q = new URLSearchParams(location.search);
        if (id !== 'desk') { q.delete('screen'); q.delete('project'); }
        const url = location.pathname + (q.size ? `?${q}` : '') + (id === 'hero' ? '' : `#${id}`);
        if (url !== location.pathname + location.search + location.hash) history.replaceState(history.state, '', url);
      }
    }, { rootMargin: '-50% 0px -50% 0px' });
    els.forEach((el) => io.observe(el));
    // The header's fade matches what sits under it: light over the light band.
    const root = document.documentElement;
    const top = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) root.dataset.band = 'light'; else delete root.dataset.band;
    }, { rootMargin: '0px 0px -92% 0px' });
    // The band's content, not its edge: its edges are a ramp from the dark.
    const band = document.querySelector('.people > .wrap');
    if (band) top.observe(band);
    return () => { io.disconnect(); top.disconnect(); delete root.dataset.band; };
  }, []);
  return (
    <span className="sm-where" aria-hidden="true" data-on={label ? '' : undefined}>
      <span key={label} className="sm-where__text">{label}</span>
    </span>
  );
}

export default function ClientWrapper({ children }) {
  return (
    <>
      <a className="skip-link" href="#main">Skip to content</a>
      <SmoothScroll />
      <StaggeredMenu
        position="right"
        items={MENU_ITEMS}
        socialItems={SOCIALS}
        email={PERSON.email}
        colors={['#1C242A', '#5CC8C4']}
        wordmark={<><Mark /><SectionName /></>}
        wordmarkLabel={`${PERSON.name}, back to the top`}
        headerExtra={<ConsoleButton />}
      />
      <main id="main" className="main-content">
        {children}
      </main>
    </>
  );
}
