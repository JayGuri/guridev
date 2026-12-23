// Here, not in content.js, so the error page and its bar (part of every route's
// first load) can use them without bringing all the content along (21 KB gz).
export const NAME = 'Jay Guri';
export const EMAIL = 'jaymanishguri@gmail.com';

// The site's public origin. Set NEXT_PUBLIC_SITE_URL once there is a custom
// domain; until then Vercel's production URL is used, and localhost in dev.
const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL;

export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL || (vercel ? `https://${vercel}` : 'http://localhost:3000')
).replace(/\/$/, '');
