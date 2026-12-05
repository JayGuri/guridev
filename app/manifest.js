import { PERSON } from '@/lib/content';

export default function manifest() {
  return {
    name: PERSON.name,
    short_name: PERSON.name,
    description: PERSON.intro,
    start_url: '/',
    display: 'browser',
    background_color: '#0F1418',
    theme_color: '#0F1418',
    icons: [{ src: '/icon.svg', sizes: 'any', type: 'image/svg+xml' }],
  };
}
