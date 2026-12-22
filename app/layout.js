import { Anek_Latin, Mona_Sans, Geist_Mono } from 'next/font/google';
import { Analytics } from '@vercel/analytics/next';
import { SpeedInsights } from '@vercel/speed-insights/next';
import Console from '@/components/ui/Console';
import Shortcuts from '@/components/ui/Shortcuts';
import ScrollDepth from '@/components/effects/ScrollDepth';
import './globals.css';
import { PERSON, ABOUT, PUBLICATION } from '@/lib/content';
import { SITE_URL } from '@/lib/site';
import { THEME_SCRIPT } from '@/lib/theme';
import { SKY_SCRIPT } from '@/lib/mumbai';

// Headings are Anek, drawn in Mumbai by Ek Type for ten Indian scripts. Its width
// axis runs from condensed to wide, which is what the hero name does under the cursor.
// Mona Sans is for reading.
// Geist Mono is only for readouts (numbers, coordinates, times).
const anek = Anek_Latin({ subsets: ['latin'], display: 'swap', axes: ['wdth'], variable: '--font-anek' });
const mona = Mona_Sans({ subsets: ['latin'], display: 'swap', variable: '--font-mona' });
// Not preloaded: no readout is above the fold, and the hero font needs the bandwidth.
const mono = Geist_Mono({ subsets: ['latin'], display: 'swap', preload: false, variable: '--font-geist-mono' });

// Search results get the plain title; link previews get the question, which is
// what the OG image shows anyway.
const title = `${PERSON.name}: full-stack developer and ML researcher, Mumbai`;
const shareTitle = `${PERSON.name}: ${PERSON.question}`;
const description = `${PERSON.name} is a full-stack developer and research intern at IIT Bombay. Projects, research, photographs and a way to get in touch, on a desk you can click through.`;

export const metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: title, template: `%s: ${PERSON.name}` },
  description,
  applicationName: PERSON.name,
  authors: [{ name: PERSON.fullName, url: PERSON.links.github }],
  creator: PERSON.fullName,
  keywords: [PERSON.name, PERSON.fullName, 'full-stack developer', 'machine learning', 'IIT Bombay', 'Next.js', 'Three.js', 'Mumbai', 'portfolio'],
  alternates: { canonical: '/' },
  robots: { index: true, follow: true },
  openGraph: {
    title: shareTitle,
    description,
    url: '/',
    type: 'profile',
    firstName: 'Jay',
    lastName: 'Guri',
    locale: 'en_IN',
    siteName: PERSON.name,
  },
  twitter: { card: 'summary_large_image', title: shareTitle, description },
};

const edu = ABOUT.find((a) => a.id === 'profile')?.education?.[0];
const personLd = {
  '@context': 'https://schema.org',
  '@type': 'Person',
  name: PERSON.name,
  alternateName: PERSON.fullName,
  url: SITE_URL,
  image: `${SITE_URL}/opengraph-image.png`,
  email: `mailto:${PERSON.email}`,
  jobTitle: 'Full-stack developer',
  description: PERSON.intro,
  address: { '@type': 'PostalAddress', addressLocality: 'Mumbai', addressCountry: 'IN' },
  affiliation: { '@type': 'Organization', name: 'IIT Bombay' },
  ...(edu && { alumniOf: { '@type': 'CollegeOrUniversity', name: edu.school } }),
  sameAs: Object.values(PERSON.links),
  knowsAbout: ['Full-stack web development', 'Machine learning', 'Federated learning', 'Formal verification', 'IoT', 'Three.js'],
};
// The published paper, so search engines can tie it to the person.
const paperLd = {
  '@context': 'https://schema.org',
  '@type': 'ScholarlyArticle',
  headline: PUBLICATION.title,
  // Mine carries the ORCID record, so the paper and the person are one entity.
  author: PUBLICATION.authors.map((name) => ({ '@type': 'Person', name, ...(name.endsWith('Guri') && { sameAs: PERSON.links.orcid }) })),
  datePublished: String(PUBLICATION.year),
  pagination: PUBLICATION.pages,
  url: PUBLICATION.url,
  isPartOf: {
    '@type': 'PublicationIssue',
    issueNumber: PUBLICATION.issue,
    isPartOf: { '@type': 'PublicationVolume', volumeNumber: PUBLICATION.volume, isPartOf: { '@type': 'Periodical', name: PUBLICATION.journal } },
  },
};

export const viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#ECEEEA' },
    { media: '(prefers-color-scheme: dark)', color: '#101214' },
  ],
  colorScheme: 'dark light',
};

export default function RootLayout({ children }) {
  return (
    // data-theme is set by the head script before React runs, hence the warning switch.
    <html lang="en" className={`${anek.variable} ${mona.variable} ${mono.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
        <script dangerouslySetInnerHTML={{ __html: SKY_SCRIPT }} />
      </head>
      <body className={mona.className}>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify([personLd, paperLd]).replace(/</g, '\\u003c') }}
        />
        {children}
        {/* On every page, so Ctrl + K searches the site from a write-up too. */}
        <Console />
        <Shortcuts />
        {/* Cookieless page views and real visitors' Core Web Vitals. Production
            on Vercel only: anywhere else their scripts are not served. */}
        {process.env.VERCEL_ENV === 'production' && <><Analytics /><SpeedInsights /><ScrollDepth /></>}
      </body>
    </html>
  );
}
