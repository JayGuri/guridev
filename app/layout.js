import { Mona_Sans, Geist_Mono } from 'next/font/google';
import './globals.css';
import ClientWrapper from '@/components/effects/ClientWrapper';
import { PERSON } from '@/lib/content';

// Mona Sans is GitHub's variable typeface. The width axis is loaded too, because
// the display type runs wide and the hero name stretches under the cursor.
// Geist Mono is only for readouts (numbers, coordinates, times).
const mona = Mona_Sans({ subsets: ['latin'], display: 'swap', axes: ['wdth'], variable: '--font-mona' });
const mono = Geist_Mono({ subsets: ['latin'], display: 'swap', variable: '--font-geist-mono' });

const title = `${PERSON.name}: ${PERSON.question}`;
const description = `${PERSON.role}, ${PERSON.location}. ${PERSON.intro}`;

export const metadata = {
  title,
  description,
  authors: [{ name: PERSON.fullName, url: PERSON.links.github }],
  openGraph: {
    title,
    description,
    type: 'website',
    locale: 'en_IN',
    siteName: PERSON.name,
  },
  twitter: { card: 'summary_large_image', title, description },
};

export const viewport = {
  themeColor: '#12100E',
  colorScheme: 'dark',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" data-theme="dark" className={`${mona.variable} ${mono.variable}`}>
      <body className={mona.className}>
        <ClientWrapper>{children}</ClientWrapper>
      </body>
    </html>
  );
}
