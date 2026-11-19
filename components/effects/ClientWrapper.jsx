'use client';

import SmoothScroll from '@/components/effects/SmoothScroll';
import StaggeredMenu from '@/components/ui/StaggeredMenu';
import Console, { ConsoleButton } from '@/components/ui/Console';
import { NAV, SOCIALS, PERSON } from '@/lib/content';

const MENU_ITEMS = NAV.map((n) => ({ label: n.label, link: n.href }));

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
        colors={['#221E1A', '#FF6A2B']}
        wordmark="JG"
        wordmarkLabel={`JG, ${PERSON.name}, back to the top`}
        headerExtra={<ConsoleButton />}
      />
      <Console />
      <main id="main" className="main-content">
        {children}
      </main>
    </>
  );
}
