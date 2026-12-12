'use client';

// A short footer: who, where to go, where else to find Jay, and two buttons.

import Link from 'next/link';
import { NAV, PERSON, PROJECTS, SOCIALS } from '@/lib/content';
import { CONSOLE_EVENT } from '@/components/ui/Console';
import { scrollToHash } from '@/lib/scroll';
import './footer.css';

export default function Footer() {
  return (
    <footer className="ft">
      <div className="wrap ft-grid">
        <div className="ft-who">
          <p className="ft-name">{PERSON.fullName}</p>
          <p className="ft-line">© {new Date().getFullYear()}, {PERSON.location}</p>
          <p className="ft-line ft-credit">
            Weather and tide by <a href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer">Open-Meteo.com</a>
          </p>
        </div>

        <nav aria-label="Footer">
          <ul className="ft-list" role="list">
            {NAV.map((n) => (
              <li key={n.href}><a href={n.href}>{n.label}</a></li>
            ))}
          </ul>
        </nav>

        <ul className="ft-list" role="list" aria-label="Write-ups">
          {PROJECTS.map((p) => (
            <li key={p.id}><Link href={`/work/${p.id}`}>{p.short ?? p.name}</Link></li>
          ))}
        </ul>

        <ul className="ft-list" role="list" aria-label="Elsewhere">
          {SOCIALS.map((s) => (
            <li key={s.label}>
              <a href={s.link} target="_blank" rel="noopener noreferrer">
                {s.label}
              </a>
            </li>
          ))}
        </ul>

        <div className="ft-actions">
          <button type="button" className="ft-btn" onClick={() => window.dispatchEvent(new Event(CONSOLE_EVENT))}>
            Open the console
          </button>
          <button type="button" className="ft-btn" onClick={() => scrollToHash('#hero')}>
            Back to the top
          </button>
        </div>
      </div>
    </footer>
  );
}
