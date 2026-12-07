import { PROJECTS } from '../lib/content.js';

// Every page the sitemap lists, plus the 404.
export const ROUTES = ['/', '/work', ...PROJECTS.map((p) => `/work/${p.id}`)];
export const MISSING = '/no-such-page';
export const PROJECT_IDS = PROJECTS.map((p) => p.id);
