import { SITE_URL } from '@/lib/site';
import { PROJECTS } from '@/lib/content';

// The one-page site (its sections are anchors), plus a page per project.
export default function sitemap() {
  return [
    { url: SITE_URL, lastModified: new Date(), changeFrequency: 'monthly', priority: 1 },
    ...PROJECTS.map((p) => ({ url: `${SITE_URL}/work/${p.id}`, changeFrequency: 'monthly', priority: 0.7 })),
  ];
}
