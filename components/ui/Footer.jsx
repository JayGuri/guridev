'use client';

// A short footer: who, where to go, where else to find Jay, and two buttons.

import { NAV, PERSON, SOCIALS } from '@/lib/content';
import { CONSOLE_EVENT } from '@/components/ui/Console';
import { scrollToHash } from '@/lib/scroll';
import './footer.css';

export default function Footer() {
  return (
    <footer className="ft">
      <div className="wrap ft-grid">
        <div className="ft-who">
          <p className="ft-name">{PERSON.fullName}</p>
          <p className="ft-line">© {new Date().getFullYear()}. Built by hand in {PERSON.location.split(',')[0]}.</p>
        </div>

        <nav aria-label="Footer">
          <ul className="ft-list" role="list">
            {NAV.map((n) => (
              <li key={n.href}><a href={n.href}>{n.label}</a></li>
            ))}
          </ul>
        </nav>

        <ul className="ft-list" role="list" aria-label="Elsewhere">
          {SOCIALS.map((s) => (
            <li key={s.label}>
              <a href={s.link} target="_blank" rel="noopener noreferrer">
                {s.label}
                <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M5 11 11 5M6 5h5v5" /></svg>
              </a>
            </li>
          ))}
        </ul>

        <div className="ft-actions">
          <button type="button" className="ft-btn" onClick={() => window.dispatchEvent(new Event(CONSOLE_EVENT))}>
            <span className="ft-btn__prompt" aria-hidden="true">&gt;_</span> Open the console
          </button>
          <button type="button" className="ft-btn" onClick={() => scrollToHash('#hero')}>
            Back to the top
            <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 13V3M3.5 7.5 8 3l4.5 4.5" /></svg>
          </button>
        </div>
      </div>
    </footer>
  );
}
