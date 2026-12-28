/** @type {import('next').NextConfig} */
const isProd = process.env.NODE_ENV === 'production';

// FE-A4.2: prefer the exact Supabase project host when provided; fall back to the wildcard.
const supabaseHost = process.env.NEXT_PUBLIC_SUPABASE_HOST || '**.supabase.co';

const imageRemotePatterns = [
  { protocol: 'https', hostname: supabaseHost },
  // localhost images only outside production.
  ...(!isProd ? [{ protocol: 'http', hostname: 'localhost' }] : []),
];

// FE-A4.3: baseline security headers for all routes.
const securityHeaders = [
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
  // The Content-Security-Policy needs a new nonce per request, so src/middleware.ts sets it.
];

const nextConfig = {
  // Produces a small self-contained server for the Docker image.
  output: 'standalone',
  eslint: {
    // FE-A4.1 follow-up: flip to false after a lint-cleanup pass (currently many pre-existing
    // warnings would fail the build). Run `npm run lint` in CI as a gate in the meantime.
    ignoreDuringBuilds: true,
  },
  images: {
    // No page uses next/image, so the image-optimizer endpoint (the target of several Next.js
    // security advisories, and unable to write its cache as the non-root container user) is switched off.
    unoptimized: true,
    remotePatterns: imageRemotePatterns,
  },
  async redirects() {
    // the guide was renamed when the site's wording became worldwide rather than Sri Lanka-first
    return [{ source: '/guides/cambridge-edexcel-maths-past-papers-sri-lanka', destination: '/guides/igcse-a-level-maths-past-papers-marked-online', permanent: true }];
  },
  async headers() {
    return [{ source: '/:path*', headers: securityHeaders }];
  },
};

module.exports = nextConfig;
