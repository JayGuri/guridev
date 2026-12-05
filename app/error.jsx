'use client';

import { useEffect } from 'react';
import StatusPage from '@/components/ui/StatusPage';
import { PERSON } from '@/lib/content';

export default function Error({ error, retry }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <StatusPage
      code="500"
      title="This page failed to load."
      actions={
        <>
          <button type="button" className="btn btn-primary" onClick={() => retry()}>Try again</button>
          <a className="btn btn-ghost" href={`mailto:${PERSON.email}?subject=${encodeURIComponent('Site error')}`}>Report it by email</a>
        </>
      }
    >
      <p>Something broke while the page was rendering. Trying again usually fixes it. If it does not, an email will get it fixed.</p>
      {error?.digest && <p className="status-digest">Error reference: {error.digest}</p>}
    </StatusPage>
  );
}
