import Hero from '@/components/sections/Hero';
import DevStudio from '@/components/sections/DevStudio';
import Research from '@/components/sections/Research';
import People from '@/components/sections/People';
import Darkroom from '@/components/sections/Darkroom';
import Contact from '@/components/sections/Contact';
import Footer from '@/components/ui/Footer';
import { PERSON, ABOUT, PUBLICATION } from '@/lib/content';
import { SITE_URL } from '@/lib/site';

// For search engines: the site's name, whose page it is, and the published
// paper, tied to one person by @id (the write-ups name the same one).
const me = `${SITE_URL}/#person`;
const profile = ABOUT.find((a) => a.id === 'profile');
const edu = profile?.education?.[0];
const ld = {
  '@context': 'https://schema.org',
  '@graph': [
    { '@type': 'WebSite', name: PERSON.name, alternateName: PERSON.fullName, url: SITE_URL, inLanguage: 'en', publisher: { '@id': me } },
    { '@type': 'ProfilePage', url: SITE_URL, name: PERSON.name, mainEntity: { '@id': me } },
    {
      '@type': 'Person',
      '@id': me,
      name: PERSON.name,
      alternateName: PERSON.fullName,
      url: SITE_URL,
      image: `${SITE_URL}/photos/me/portrait-djsce.jpg`,
      email: `mailto:${PERSON.email}`,
      jobTitle: 'Full-stack developer',
      description: PERSON.intro,
      address: { '@type': 'PostalAddress', addressLocality: 'Mumbai', addressCountry: 'IN' },
      affiliation: { '@type': 'Organization', name: 'IIT Bombay' },
      ...(edu && { alumniOf: { '@type': 'CollegeOrUniversity', name: edu.school } }),
      sameAs: Object.values(PERSON.links),
      knowsAbout: ['Full-stack web development', 'Machine learning', 'Federated learning', 'Formal verification', 'IoT', 'Three.js'],
    },
    {
      '@type': 'ScholarlyArticle',
      headline: PUBLICATION.title,
      // Mine is the person above, so the paper and the person are one entity.
      author: PUBLICATION.authors.map((name) => (name.endsWith('Guri') ? { '@type': 'Person', '@id': me, name: PERSON.name } : { '@type': 'Person', name })),
      datePublished: String(PUBLICATION.year),
      pagination: PUBLICATION.pages,
      url: PUBLICATION.url,
      isPartOf: {
        '@type': 'PublicationIssue',
        issueNumber: PUBLICATION.issue,
        isPartOf: { '@type': 'PublicationVolume', volumeNumber: PUBLICATION.volume, isPartOf: { '@type': 'Periodical', name: PUBLICATION.journal } },
      },
    },
  ],
};

export default function Home() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, '\\u003c') }} />
      <Hero />
      <DevStudio />
      <Research />
      <People />
      <Darkroom />
      <Contact />
      <Footer />
    </>
  );
}
