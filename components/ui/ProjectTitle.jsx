import { ViewTransition } from 'react';

// A project's name carries over between pages: the /work card's or the
// pager's title grows into the write-up's heading, and back.
export default function ProjectTitle({ id, children }) {
  return <ViewTransition name={`title-${id}`} share="morph" default="none">{children}</ViewTransition>;
}
