'use client';

import SmoothScroll from '@/components/effects/SmoothScroll';
import StaggeredMenu from '@/components/ui/StaggeredMenu';
import Console, { ConsoleButton } from '@/components/ui/Console';
import { NAV, SOCIALS, PERSON } from '@/lib/content';

const PHOTO = '#E8935A';
const MENU_ITEMS = NAV.map((n) => ({
  label: n.label,
  link: n.href,
  // Personal sections pick up the photography orange on hover.
  accent: n.href === '#photography' || n.href === '#me' ? PHOTO : undefined,
}));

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
        colors={['#7C6FF7', PHOTO]}
        wordmark="JG"
        wordmarkLabel={`${PERSON.name}, back to the top`}
        headerExtra={<ConsoleButton />}
      />
      <Console />
      <main id="main" className="main-content">
        {children}
      </main>
    </>
  );
}
