'use client';

import { useEffect, useState } from 'react';
import { track } from '@vercel/analytics';
import SmoothScroll from '@/components/effects/SmoothScroll';
import StaggeredMenu from '@/components/ui/StaggeredMenu';
import { ConsoleButton } from '@/components/ui/Console';
import Mark from '@/components/ui/Mark';
import ThemeToggle from '@/components/ui/ThemeToggle';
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
    // The header matches what sits under it: a part marked data-band sets its
    // scheme (the desk is dark in either theme).
    const root = document.documentElement;
    const under = new Set();
    const top = new IntersectionObserver((entries) => {
      entries.forEach((e) => (e.isIntersecting ? under.add(e.target) : under.delete(e.target)));
      const band = [...under].at(-1)?.dataset.band;
      if (band) root.dataset.band = band; else delete root.dataset.band;
    }, { rootMargin: '0px 0px -92% 0px' });
    // Only inside main: <html> carries data-band too (lib/mumbai.js SKY_SCRIPT,
    // for the first paint), and observing it, which never leaves the screen,
    // kept the header dark over every section.
    document.querySelectorAll('main [data-band]').forEach((el) => top.observe(el));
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
        items={MENU_ITEMS}
        socialItems={SOCIALS}
        email={PERSON.email}
        colors={['var(--bg-elevated)', '#5CC8C4']}
        accentColor="var(--accent-text)"
        wordmark={<><Mark /><SectionName /></>}
        wordmarkLabel={`${PERSON.name}, back to the top`}
        headerExtra={<ConsoleButton />}
        panelExtra={<ThemeToggle className="sm-theme" />}
      />
      <main id="main" className="main-content">
        {children}
      </main>
    </>
  );
}
