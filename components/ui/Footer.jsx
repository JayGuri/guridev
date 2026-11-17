'use client';

import { NAV, PERSON, SOCIALS } from '@/lib/content';
import { CONSOLE_EVENT } from '@/components/ui/Console';
import { scrollToHash } from '@/lib/scroll';
import '@/components/sections/sections.css';
import '@/components/sections/contact.css';

// The wordmark is outlined; a light that follows the cursor fills it in.
function light(e) {
  const r = e.currentTarget.getBoundingClientRect();
  e.currentTarget.style.setProperty('--fx', `${e.clientX - r.left}px`);
  e.currentTarget.style.setProperty('--fy', `${e.clientY - r.top}px`);
}

export default function Footer() {
  return (
    <footer className="footer ft">
      <div className="wrap">
        <div className="ft-top">
          <nav aria-label="Footer">
            <ul className="ft-nav" role="list">
              {NAV.map((n) => (
                <li key={n.href}><a href={n.href}>{n.label}</a></li>
              ))}
            </ul>
          </nav>
          <ul className="ft-social" role="list">
            {SOCIALS.map((s) => (
              <li key={s.label}>
                <a href={s.link} target="_blank" rel="noopener noreferrer">{s.label}</a>
              </li>
            ))}
          </ul>
        </div>

        <div className="ft-mark" onPointerMove={light} aria-hidden="true">
          <span>{PERSON.name}</span>
        </div>

        <div className="ft-bottom">
          <p>© {new Date().getFullYear()} {PERSON.fullName}. Built by hand in {PERSON.location.split(',')[0]}.</p>
          <button type="button" className="ft-console" onClick={() => window.dispatchEvent(new Event(CONSOLE_EVENT))}>
            <span aria-hidden="true">&gt;_</span> Open the console <kbd>Ctrl</kbd><kbd>`</kbd>
          </button>
          <button type="button" className="ft-top-btn" onClick={() => scrollToHash('#hero')}>
            Back to the top
            <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 13V3M3.5 7.5 8 3l4.5 4.5" /></svg>
          </button>
        </div>
      </div>
    </footer>
  );
}
