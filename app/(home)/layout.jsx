import ClientWrapper from '@/components/effects/ClientWrapper';

// The one-page site: menu, console and smooth scroll live here, because their
// links are anchors on this page. The project pages under /work have their own.
export default function HomeLayout({ children }) {
  return <ClientWrapper>{children}</ClientWrapper>;
}
