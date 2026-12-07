import Link from 'next/link';
import Mark from '@/components/ui/Mark';
import { ConsoleButton } from '@/components/ui/Console';
import { PERSON } from '@/lib/content';
import './pagebar.css';

// The bar on every page but the home page (which has the menu): the name, the
// places, and search. `desk` is where "The desk" goes (a write-up sends you
// back to its own project); `current` marks the page you are on.
export default function PageBar({ desk = '/#desk', current, overlay = false }) {
  const links = [
    { key: 'desk', href: desk, label: 'The desk' },
    { key: 'work', href: '/work', label: 'Write-ups' },
    { key: 'research', href: '/#research', label: 'Research' },
    { key: 'contact', href: '/#contact', label: 'Contact' },
  ];
  return (
    // Named, so it stays put while the page under it slides (view transitions).
    <header className={`pb wrap${overlay ? ' pb--overlay' : ''}`} style={{ viewTransitionName: 'site-header' }}>
      <Link href="/" className="pb-home"><Mark />{PERSON.name}</Link>
      <nav className="pb-nav" aria-label="Site">
        {links.map((l) => (
          <Link
            key={l.key}
            href={l.href}
            className="pb-link"
            data-key={l.key}
            aria-current={current === l.key ? 'page' : undefined}
          >
            {l.label}
          </Link>
        ))}
      </nav>
      <ConsoleButton label="Search" />
    </header>
  );
}
