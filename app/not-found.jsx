import { Fragment } from 'react';
import Link from 'next/link';
import { PROJECTS } from '@/lib/content';
import StatusPage from '@/components/ui/StatusPage';

export const metadata = { title: 'Page not found', robots: { index: false } };

export default function NotFound() {
  const last = PROJECTS.length - 1;
  return (
    <StatusPage
      code="404"
      title="There is nothing at this address."
      actions={<Link className="btn btn-primary" href="/">Go to the home page</Link>}
    >
      <p>Everything lives on the home page: the desk, the research, the photographs and the contact form.</p>
      <p>
        Each project also has a page of its own:{' '}
        {PROJECTS.map((p, i) => (
          <Fragment key={p.id}>
            {i === 0 ? '' : i === last ? ' and ' : ', '}
            <Link className="text-link" href={`/work/${p.id}`}>{p.short ?? p.name}</Link>
          </Fragment>
        ))}
        .
      </p>
    </StatusPage>
  );
}
