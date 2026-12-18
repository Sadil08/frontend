# frontend — Architecture

## Overview
This project is a Next.js web application built with the App Router, serving both public-facing pages (e.g., an About page) and a protected admin section with analytics dashboards. It uses Supabase as its backend platform for data persistence and media storage, and is styled with a combination of Ant Design components and Tailwind CSS utility classes.

## Tech stack
| Layer | Technology |
|-------|-----------|
| Language | TypeScript |
| Framework | Next.js (App Router, `src/app/` convention) |
| DB / BaaS | Supabase (inferred from `**.supabase.co` image remote pattern in `next.config.js`) |
| Auth | Supabase Auth (consistent with Supabase BaaS dependency; not independently confirmed in provided files) |
| UI components | Ant Design (`antd`) |
| Data visualisation | Recharts (`BarChart`, `ResponsiveContainer`, etc.) |
| Styling | Tailwind CSS (utility classes observed throughout JSX) |
| Testing | Not evidenced in the provided files |
| Infra | Next.js build pipeline; ESLint disabled at build time (`ignoreDuringBuilds: true`) |

## Module map
| Module | Responsibility |
|--------|---------------|
| `core` | Shared low-level utilities and configuration; 4 files suggest foundational helpers used across the application |
| `src` | All application code: Next.js App Router pages, route-scoped UI components, admin dashboard, and public marketing pages (119 files) |

## Architecture principles
- **App Router with selective client rendering.** Pages and layouts live under `src/app/`. Components that require browser APIs or interactivity are opt-in via the `"use client"` directive (observed in `about/page.tsx`), keeping the default as server components.
- **Route-collocated components.** Feature-specific UI components (e.g., `BarChartCard.tsx`) are co-located inside their route directory (`src/app/admin/analytics/components/`), limiting cross-route coupling.
- **Admin/public surface separation.** The application clearly segments the admin section (`src/app/admin/`) from public pages, enabling independent access control and layout concerns.
- **Supabase as the backend boundary.** Supabase handles storage and data; the frontend treats it as an external service, with trusted image hostnames explicitly whitelisted in `next.config.js`.
- **Utility-first styling composed with a component library.** Tailwind CSS provides layout and spacing; Ant Design supplies interactive and form components. This avoids duplicating low-level component work while retaining flexible layout control.
- **Typed component contracts.** Props interfaces are defined inline per component (e.g., `BarChartCardProps`), enforcing explicit API boundaries at the component level.
- **Lint relaxed in CI/build.** `eslint.ignoreDuringBuilds: true` trades strict build-time enforcement for deployment velocity; code-quality enforcement is expected to occur pre-commit or in a separate lint step.

## Cross-cutting concerns
- **Logging:** No logging utility is evidenced in the provided files; assumed to rely on browser console and Next.js built-in server output.
- **Error handling:** Not evidenced in the provided files; Next.js App Router supports `error.tsx` boundary files per route segment, which may be present in the full `src/` tree.
- **Configuration:** Runtime configuration is managed via `next.config.js` for framework-level options (image domains, ESLint). Environment variables (e.g., Supabase URL and anon key) are expected to follow Next.js conventions (`NEXT_PUBLIC_*` for client-side, unprefixed for server-side), though no `.env` files are included in the provided files.
- **Testing:** No test files, test runner configuration, or testing utilities are evidenced in the provided files.

## Security model
- **Authentication:** Supabase Auth is the implied mechanism, consistent with the Supabase integration observed via image remote patterns. Specific session management strategy (cookie-based SSR auth vs. client-side JWT) is not confirmed in the provided files.
- **Authorisation:** The presence of a dedicated `src/app/admin/` route subtree implies route-level access control; the enforcement mechanism (middleware, layout guard, or server component check) is not evidenced in the provided files.
- **Secrets management:** Supabase credentials and other secrets are expected to be injected as environment variables following Next.js conventions; no secrets appear hardcoded in the provided files.
- **Input validation:** Not evidenced in the provided files; Ant Design form components provide client-side validation primitives, but server-side validation strategy is not confirmed.

## Data flow (top level)
1. **Browser → Next.js server:** The user's browser requests a URL; Next.js routes the request to the matching App Router segment under `src/app/`.
2. **Server component rendering:** Server components fetch data directly from Supabase (via the Supabase client with server-side credentials) and render HTML before sending it to the client.
3. **Client hydration:** Components marked `"use client"` hydrate in the browser, enabling interactive features such as charts (`Recharts`) and Ant Design UI controls.
4. **Client → Supabase:** Client components that require real-time or user-specific data interact with Supabase directly using the browser-safe anon key, scoped by Supabase Row Level Security policies.
5. **Media assets:** Images stored in Supabase Storage are served over HTTPS and validated against the `**.supabase.co` hostname allowlist configured in `next.config.js` before Next.js Image Optimization processes them.