import { SITE_URL } from '@/lib/site';
import { PROJECTS } from '@/lib/content';

// The one-page site (its sections are anchors), the write-ups index, and a page
// per project with its pictures. No dates or priorities: Google ignores
// priorities, and a date that is only the build's teaches it to ignore dates.
export default function sitemap() {
  return [
    { url: SITE_URL },
    { url: `${SITE_URL}/work` },
    ...PROJECTS.map((p) => ({
      url: `${SITE_URL}/work/${p.id}`,
      images: (p.gallery ?? []).map((g) => `${SITE_URL}${g.src}`),
    })),
  ];
}
