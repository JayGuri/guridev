import PageBar from '@/components/ui/PageBar';
import HeroField from '@/components/effects/HeroField';
import '@/components/sections/sections.css';
import './status.css';

// The 404 and error pages: the hero's contour map behind a big code, one line
// on what happened, and the way out. `actions` are the buttons.
export default function StatusPage({ code, title, children, actions }) {
  return (
    <>
      <PageBar overlay />
      <main id="main" className="status" aria-labelledby="status-title">
        <div className="hero-bg" aria-hidden="true">
          <div className="hero-glow" />
          <HeroField className="hero-field" />
        </div>
        <div className="wrap status-inner">
          <p className="status-code" aria-hidden="true">{code}</p>
          <h1 id="status-title" className="status-title">{title}</h1>
          <div className="lede status-body">{children}</div>
          <div className="status-actions">{actions}</div>
        </div>
      </main>
    </>
  );
}
