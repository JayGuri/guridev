'use client';

import { Anek_Latin, Mona_Sans } from 'next/font/google';
import './globals.css';

const anek = Anek_Latin({ subsets: ['latin'], display: 'swap', axes: ['wdth'], variable: '--font-anek' });
const mona = Mona_Sans({ subsets: ['latin'], display: 'swap', variable: '--font-mona' });

// Replaces the root layout when the layout itself throws, so it carries its own
// document, font and styles. Kept free of the site's components on purpose.
export default function GlobalError({ error, retry }) {
  return (
    <html lang="en" data-theme="dark" className={`${anek.variable} ${mona.variable}`}>
      <body className={mona.className}>
        <title>Something went wrong: Jay Guri</title>
        <main className="section" style={{ minHeight: '100svh', display: 'flex', alignItems: 'center' }}>
          <div className="wrap">
            <h1 className="h-section" style={{ textWrap: 'balance', maxWidth: '16ch' }}>The site failed to load.</h1>
            <p className="lede" style={{ marginTop: 20 }}>
              Trying again usually fixes it.
              {error?.digest && <> Error reference: {error.digest}.</>}
            </p>
            <button type="button" className="btn btn-primary" style={{ marginTop: 32 }} onClick={() => retry()}>
              Try again
            </button>
          </div>
        </main>
      </body>
    </html>
  );
}
