import Link from 'next/link';
import StatusPage from '@/components/ui/StatusPage';

export const metadata = { title: 'Page not found', robots: { index: false } };

export default function NotFound() {
  return (
    <StatusPage
      code="404"
      title="There is nothing at this address."
      actions={<Link className="btn btn-primary" href="/">Go to the home page</Link>}
    >
      <p>The site is one page. The desk, the research, the photographs and the contact form are all on it.</p>
    </StatusPage>
  );
}
