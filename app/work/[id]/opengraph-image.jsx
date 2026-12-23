import { ImageResponse } from 'next/og';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { PERSON, PROJECTS } from '@/lib/content';

// The site's typeface (Mona Sans, OFL): ExtraBold for the title, Regular for the rest.
// Literal paths, so the build traces both files into the function that draws
// these on request.
const [bold, regular] = await Promise.all([
  readFile(join(process.cwd(), 'assets/fonts/MonaSans-ExtraBold.ttf')),
  readFile(join(process.cwd(), 'assets/fonts/MonaSans-Regular.ttf')),
]);

// The link preview for a project page: its name large, in its own colour.
const size = { width: 1200, height: 630 };

// One image per project, so its alt can name the project.
export function generateImageMetadata({ params }) {
  const p = PROJECTS.find((x) => x.id === params.id) ?? PROJECTS[0];
  return [{ id: 'card', size, contentType: 'image/png', alt: `${p.name}, a project by ${PERSON.name}` }];
}

export default async function Image({ params }) {
  const { id } = await params;
  const p = PROJECTS.find((x) => x.id === id) ?? PROJECTS[0];
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: '72px 80px', background: '#0F1418', color: '#E6ECEE', fontFamily: 'Mona' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16, fontSize: 28, color: p.hue }}>
          <div style={{ width: 18, height: 18, borderRadius: 4, background: p.hue }} />
          {p.kind}
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 28 }}>
          <div style={{ fontSize: p.name.length > 22 ? 76 : 108, fontWeight: 800, letterSpacing: '-0.03em', lineHeight: 1 }}>{p.name}</div>
          <div style={{ fontSize: 36, lineHeight: 1.3, color: 'rgba(230,236,238,0.74)', maxWidth: 960 }}>{p.tagline}</div>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 26, color: 'rgba(230,236,238,0.56)', borderTop: `3px solid ${p.hue}`, paddingTop: 24 }}>
          <span>{PERSON.name}</span>
          <span>{PERSON.location}</span>
        </div>
      </div>
    ),
    { ...size, fonts: [{ name: 'Mona', data: regular, weight: 400, style: 'normal' }, { name: 'Mona', data: bold, weight: 800, style: 'normal' }] },
  );
}
