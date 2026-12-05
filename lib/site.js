// The site's public origin. Set NEXT_PUBLIC_SITE_URL once there is a custom
// domain; until then Vercel's production URL is used, and localhost in dev.
const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL;

export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL || (vercel ? `https://${vercel}` : 'http://localhost:3000')
).replace(/\/$/, '');
