import { Inter, JetBrains_Mono } from 'next/font/google';
import './globals.css';
import ClientWrapper from '@/components/effects/ClientWrapper';
import { PERSON } from '@/lib/content';

// Both are variable fonts. Under Turbopack the generated families are literally
// "Inter" and "JetBrains Mono", so plain `font-family: 'Inter'` keeps working;
// the CSS variables are what globals.css builds its font tokens on.
const inter = Inter({ subsets: ['latin'], display: 'swap', variable: '--font-inter' });
const mono = JetBrains_Mono({ subsets: ['latin'], display: 'swap', variable: '--font-jetbrains' });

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
  twitter: { card: 'summary', title, description },
};

export const viewport = {
  themeColor: '#080809',
  colorScheme: 'dark',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" data-theme="dark" className={`${inter.variable} ${mono.variable}`}>
      <body className={inter.className}>
        <ClientWrapper>{children}</ClientWrapper>
      </body>
    </html>
  );
}
