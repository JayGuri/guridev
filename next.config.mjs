import { fileURLToPath } from 'node:url';
import { dirname } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactCompiler: true,
  // Pin the workspace root so Turbopack ignores the stray lockfile in the
  // Windows home directory instead of inferring the wrong project root.
  turbopack: {
    root: __dirname,
  },
  poweredByHeader: false,
  experimental: {
    // One page, mostly first visits, 26 KB of CSS (brotli): inlining it removes
    // six render-blocking requests from the critical path.
    inlineCss: true,
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
        ],
      },
      // Photo names hash the source file, not the encode, so a re-encode keeps
      // its name: cache for a month, not forever.
      {
        source: '/(models|photos)/:file*',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=2592000, stale-while-revalidate=86400' }],
      },
    ];
  },
  images: {
    // AVIF first, about a fifth smaller than WebP; slower only on the first request.
    formats: ['image/avif', 'image/webp'],
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'res.cloudinary.com',
      },
    ],
  },
};

export default nextConfig;
