---
module: core
affects: []
files: ['next-env.d.ts', 'next.config.js', 'postcss.config.js', 'tailwind.config.js']
---

# Core Module

## Purpose
This module provides the foundational build and styling configuration for a Next.js (App Router) TypeScript project. It establishes global type references, framework behaviour, CSS processing, and the design token system consumed by all UI components.

## Public interfaces
- **`nextConfig`** (`next.config.js`): Exported Next.js configuration object; exposes `eslint.ignoreDuringBuilds` and `images.remotePatterns` settings to the framework.
- **Tailwind content paths** (`tailwind.config.js`): Scans `src/pages/**`, `src/components/**`, and `src/app/**` for utility class usage — this is the contract that all source directories must honour.
- **Design tokens** (`tailwind.config.js`): Extends the default palette with `primary` (indigo-based, 50–950) and `secondary` (slate-based, 50–950) colour scales, and begins a `success` scale (truncated in the provided source).

## Data flow
- Next.js reads `next.config.js` at build/dev start to configure the runtime (image optimisation, ESLint).
- PostCSS processes CSS files in the order: import resolution (`postcss-import`) → utility generation (`tailwindcss`) → vendor prefixing (`autoprefixer`).
- Tailwind scans the declared content globs at build time to produce a purged CSS bundle; no runtime data flow occurs.

## Architecture principles
- ESLint errors are suppressed during CI/production builds (`ignoreDuringBuilds: true`), meaning linting must be run as a separate pipeline step if enforcement is required.
- Remote image sources are allowlisted by hostname pattern: any `*.supabase.co` subdomain over HTTPS, and `localhost` over HTTP — no other origins are permitted by `next/image`.
- All application source must reside under `src/` to be included in Tailwind's content scan; files outside this path will not have their utility classes retained.
- The `next-env.d.ts` file must not be manually edited; it is auto-managed by Next.js to inject global type augmentations for images and the framework itself.

## Dependencies
- Internal: none — this module is the root configuration layer with no imports from other project modules.
- External: `next`, `tailwindcss`, `postcss`, `postcss-import`, `autoprefixer`

## Known gaps / TODOs
- The `success` colour scale in `tailwind.config.js` is truncated in the provided source; it is unclear how many stops are defined or whether `warning`/`error` scales also exist.
- No `typescript` or `paths` configuration is present in `next.config.js`; path aliases (if any) would need to be confirmed in `tsconfig.json`, which was not provided.
- No Content Security Policy or security headers are configured in `next.config.js`.