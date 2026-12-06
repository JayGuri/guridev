import { SITE_URL } from '@/lib/site';
import { PROJECTS } from '@/lib/content';

// The one-page site (its sections are anchors), the write-ups index, and a page per project.
export default function sitemap() {
  return [
    { url: SITE_URL, lastModified: new Date(), changeFrequency: 'monthly', priority: 1 },
    { url: `${SITE_URL}/work`, changeFrequency: 'monthly', priority: 0.6 },
    ...PROJECTS.map((p) => ({ url: `${SITE_URL}/work/${p.id}`, changeFrequency: 'monthly', priority: 0.7 })),
  ];
}
