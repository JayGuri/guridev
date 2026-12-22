import { ImageResponse } from 'next/og';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { PERSON, PROJECTS } from '@/lib/content';

// The site's typefaces (both OFL): Anek Latin at the headings' weight and width, and Mona Sans.
// Literal paths, so the build traces both files into the function that draws
// these on request.
const [sign, regular] = await Promise.all([
  readFile(join(process.cwd(), 'assets/fonts/AnekLatin-Sign.ttf')),
  readFile(join(process.cwd(), 'assets/fonts/MonaSans-Regular.ttf')),
]);

// The link preview for a project page: its name large, on its own colour.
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
      <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: '56px 64px', background: p.hue, color: '#16130A', fontFamily: 'Mona' }}>
        <div style={{ display: 'flex', fontSize: 28 }}>{p.kind}</div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
          <div style={{ fontFamily: 'Anek', fontSize: p.name.length > 22 ? 124 : 220, letterSpacing: '-0.015em', lineHeight: 0.86 }}>{p.name}</div>
          <div style={{ fontSize: 36, lineHeight: 1.3, maxWidth: 960 }}>{p.tagline}</div>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 28, borderTop: '4px solid #16130A', paddingTop: 20 }}>
          <span>{PERSON.name}</span>
          <span>{PERSON.location}</span>
        </div>
      </div>
    ),
    { ...size, fonts: [{ name: 'Mona', data: regular, weight: 400, style: 'normal' }, { name: 'Anek', data: sign, weight: 400, style: 'normal' }] },
  );
}
