import { PERSON } from '@/lib/content';

export default function manifest() {
  return {
    name: PERSON.name,
    short_name: PERSON.name,
    description: PERSON.intro,
    start_url: '/',
    display: 'browser',
    background_color: '#12100E',
    theme_color: '#12100E',
    icons: [{ src: '/icon.svg', sizes: 'any', type: 'image/svg+xml' }],
  };
}
