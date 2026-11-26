import Link from 'next/link';

export const metadata = { title: 'Not found: Jay Guri' };

// Any URL that is not the one page. Same type and colours as the site, one
// way back.
export default function NotFound() {
  return (
    <section className="section" style={{ minHeight: '80svh', display: 'flex', alignItems: 'center' }}>
      <div className="wrap">
        <p className="lede">404</p>
        <h1 className="h-section" style={{ marginTop: 12, textWrap: 'balance' }}>This page is not on the desk.</h1>
        <p className="lede" style={{ marginTop: 20, maxWidth: '44ch' }}>
          The site is a single page. Everything is on it, from the monitors to the contact form.
        </p>
        <Link className="btn btn-primary" href="/" style={{ marginTop: 32 }}>Go to the site</Link>
      </div>
    </section>
  );
}
