# Architectural ambiguities: frontend
## Summary
The frontend is a reasonably structured Next.js App Router project, but it has several high-risk gaps: the admin section's authorization model is completely undocumented, and two competing auth mechanisms exist without a clear ownership rule. At scale (119 files in one flat 'src' module), the absence of component placement rules, data-flow contracts, and error-handling conventions will accelerate drift.
## Ambiguities (11 found)
### [HIGH] security
**Locations:** src/app/admin/, src/app/admin/analytics/

The admin section (src/app/admin/) has no documented or evidenced authorization guard. Next.js App Router protects routes via middleware.ts or layout-level auth checks, but neither is mentioned in the spec. A new engineer adding an admin route has no model to follow, and a missing guard would expose analytics data publicly.

**Recommendation:** Create a single src/middleware.ts that intercepts all /admin/* routes and validates the Supabase session. Document this as the canonical auth-enforcement point so every new admin route is automatically covered. Add a layout.tsx under src/app/admin/ as a secondary server-component check with an explicit redirect.
### [HIGH] coupling
**Locations:** src/components/AuthForm.tsx, src/context/AuthContext.tsx, src/services/authService.ts

AuthForm.tsx imports both useAuth (from AuthContext) and login/register (from authService) simultaneously. It is unclear which one owns auth state after a successful call: if authService calls Supabase and updates the session but AuthContext is not re-evaluated, the in-memory auth state becomes stale. This dual-write path will cause subtle bugs (e.g., redirect after login appearing to fail, stale user objects in context).

**Recommendation:** AuthContext should be the single owner of auth state. authService should be a thin Supabase wrapper with no side effects on context. AuthForm should call only the context's login/register methods, which internally call the service and then update their own state. Remove the direct authService import from AuthForm.
### [HIGH] ownership
**Locations:** src/components/, src/app/admin/analytics/components/

Component files exist in two locations—src/app/admin/analytics/components/ (route-collocated) and src/components/ (shared)—with no documented rule governing which location to use. AuthForm, FormattedFeedback live in src/components/ while BarChartCard, DataTable, MetricCard live in the route directory. A new engineer adding a component has no principled basis for the decision, leading to progressive scattering.

**Recommendation:** Document an explicit rule: components used by more than one route live in src/components/; components used by exactly one route live co-located with that route. Add a short ADR or a comment block in each directory README explaining the rule. Consider a linting rule (e.g., no-restricted-imports) to enforce it.
### [HIGH] data-flow
**Locations:** src/app/admin/analytics/tabs/UserAnalyticsTab.tsx, src/services/analyticsService.ts

analyticsService is called directly from client components (UserAnalyticsTab.tsx) but its implementation is not shown. It is ambiguous whether it hits Supabase directly from the browser (leaking service-role keys or requiring RLS to be correct), calls Next.js API routes as a proxy, or does something else. If Supabase is called client-side with an anon key, RLS policy correctness becomes a hard dependency with no fallback.

**Recommendation:** Document the data-flow contract in analyticsService: either (a) all analytics queries go through Next.js Route Handlers that validate the admin session server-side, or (b) they call Supabase directly with RLS policies explicitly listed in the architecture doc. Option (a) is safer for admin data because it centralises authorization.
### [MEDIUM] ownership
**Locations:** src/components/FormattedFeedback.tsx

FormattedFeedback.tsx renders AI-generated feedback with ReactMarkdown, remark-math, and KaTeX. This feature set (AI feedback, math rendering) does not correspond to any described feature in the architecture spec (analytics dashboard, public about page). It is either orphaned code from a removed feature, belongs to an undocumented feature, or was copied from another project. Its dependencies (katex, remark-math, rehype-katex) add bundle weight.

**Recommendation:** Audit where FormattedFeedback is imported. If it has no active consumers, delete it and remove its dependencies. If it belongs to an undocumented feature (e.g., an AI tutoring section), add that feature to the architecture spec and move the component to the appropriate route directory.
### [MEDIUM] error-handling
**Locations:** src/app/admin/analytics/tabs/UserAnalyticsTab.tsx, src/services/analyticsService.ts

UserAnalyticsTab.tsx uses Ant Design's message API for error feedback. There is no documented global error-handling strategy: no error boundaries, no standardised error shape from services, no distinction between transient errors (retry) and fatal errors (redirect). Each developer will invent their own pattern, producing inconsistent UX across admin tabs.

**Recommendation:** Define a project-wide error handling contract: (1) services throw typed errors (e.g., AppError with code and message), (2) each page/tab catches errors and maps them to user-facing messages consistently, (3) add React Error Boundaries at the route-layout level for unexpected failures. Document this in the architecture spec.
### [MEDIUM] naming
**Locations:** core/next.config.js, core/tailwind.config.js, core/postcss.config.js, core/next-env.d.ts

The module named 'core' contains only build and styling configuration files (next.config.js, tailwind.config.js, postcss.config.js, next-env.d.ts). 'Core' conventionally implies shared runtime utilities or domain primitives. A new engineer looking for foundational helpers or shared constants would incorrectly search here, and might also add runtime code to this module thinking it is the right place.

**Recommendation:** Rename the module to 'config' or 'build-config' to accurately reflect its purpose. If shared runtime utilities exist elsewhere (e.g., src/utils/), surface them in the module map as a separate named module.
### [MEDIUM] config
**Locations:** core/next.config.js

ESLint is disabled at build time (ignoreDuringBuilds: true in next.config.js) and TypeScript strictness configuration is not documented. Combined with no evidenced test suite, there is no automated safety net. Lint and type errors can be silently committed, and build success becomes a meaningless signal for code correctness.

**Recommendation:** Re-enable ESLint in the build pipeline or enforce it in CI as a separate step before build. Document the TypeScript compiler options (strict mode, noImplicitAny) in the architecture spec. Add a minimum viable CI step: lint → type-check → build.
### [MEDIUM] coupling
**Locations:** src/app/about/page.tsx, src/app/admin/analytics/components/

Ant Design and Tailwind CSS are both applied throughout the same components without a documented conflict-resolution strategy. Ant Design ships its own CSS custom properties and resets; Tailwind's preflight resets base styles. Applied to the same elements they can produce specificity conflicts that are hard to reproduce and fix without understanding both systems.

**Recommendation:** Document which styling system has priority for which concerns: e.g., 'Ant Design owns component internals; Tailwind handles layout and spacing between components.' Consider disabling Tailwind preflight (corePlugins: { preflight: false }) if Ant Design's reset is canonical. Add this decision to the architecture spec.
### [MEDIUM] data-flow
**Locations:** src/app/admin/analytics/tabs/UserAnalyticsTab.tsx, src/types/analytics.ts

UserAnalytics and DailyUserActivity are imported from @/types/analytics but there is no documented mapping layer between these types and Supabase's returned row shape. If a Supabase schema migration changes a column name, TypeScript will not catch it unless the types are derived from a generated schema (e.g., supabase gen types). Silent shape mismatches will produce runtime undefined access.

**Recommendation:** Use Supabase's CLI to auto-generate TypeScript types from the database schema (supabase gen types typescript) and derive application types from those generated types rather than maintaining them manually. Document the type-generation step in the project README.
### [LOW] ownership
**Locations:** src/

The src module contains 119 files but is treated as a single flat module in the module map, covering pages, route-collocated components, shared components, services, contexts, and types. This makes the module map useless as a navigation aid and obscures which sub-areas have clear ownership boundaries.

**Recommendation:** Break the src module map entry into explicit sub-modules: src/app (routing/pages), src/components (shared UI), src/services (data access), src/context (state management), src/types (domain types). This does not require moving files—just updating the architecture documentation to reflect actual structure.
