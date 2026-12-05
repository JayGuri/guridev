import { SITE_URL } from '@/lib/site';

// One page; the sections are anchors on it.
export default function sitemap() {
  return [{ url: SITE_URL, lastModified: new Date(), changeFrequency: 'monthly', priority: 1 }];
}
