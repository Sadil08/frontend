# Security specification: frontend
**Risk level:** critical  **Score:** 0.15
## Summary
The frontend codebase contains several high and critical security vulnerabilities centred around its authentication and session-management architecture. JWTs are stored in localStorage (XSS-stealable), decoded client-side without signature verification to derive user roles, and admin route guards exist exclusively in client-side React components — meaning any attacker who can manipulate localStorage or React state bypasses all access control. Compound this with pervasive debug-level console.log statements leaking JWT payloads and API internals, raw backend error messages surfaced to end-users, and ESLint suppressed at build time (masking further issues), and the application presents a broad, exploitable attack surface for authentication bypass, token theft, and information disclosure.
## Known vulnerabilities and required remediations
### [CRITICAL] auth — src/context/AuthContext.tsx:38-45
The JWT is decoded entirely on the client using `atob(token.split('.')[1])` and the resulting `payload.role` is used directly to populate the `user` state that drives access-control decisions. No signature verification occurs. An attacker can craft an arbitrary base64-encoded JSON payload, store it as the middle segment of a token-like string in localStorage (e.g., `x.<base64({role:'ADMIN'})>.x`), and the application will treat them as an ADMIN without any server validation. The `ProtectedRoute` component then allows navigation to admin screens based solely on this forged role.

**Fix:** Never derive authorization state by decoding a JWT on the client. The backend should expose a `/api/auth/me` (or equivalent) endpoint that validates the token server-side and returns the authenticated user's profile. Call this endpoint on app load and trust only its response. Example: `const res = await apiClient.get('/api/auth/me'); setUser(res.data);`
### [CRITICAL] auth — src/components/ProtectedRoute.tsx:1-40
All admin route protection (`role === 'ADMIN'` check) is implemented purely in a client-side React component. There is no middleware, no server-side session check, and no Next.js `middleware.ts` enforcing authentication at the edge. An attacker can: (1) directly navigate to `/admin/*` routes via the address bar before React mounts; (2) manually set `localStorage.token` to a crafted JWT and reload; or (3) simply disable JavaScript. The guard is cosmetic and trivially bypassed.

**Fix:** Implement a Next.js `middleware.ts` at the project root that runs on the Edge runtime. Validate the JWT (using `jose` or similar) for every `/admin/*` request before the page is served. Example: `export { default } from 'next-auth/middleware'; export const config = { matcher: ['/admin/:path*'] };` or a custom Edge JWT verification. Client-side guards can remain as UX enhancements only.
### [HIGH] auth — src/utils/apiClient.ts:8-12, src/context/AuthContext.tsx:33
The JWT bearer token is persisted in `localStorage`. `localStorage` is readable by any JavaScript executing in the same origin. If any XSS vector exists — including a third-party script, a malicious npm package, or a future XSS bug in content rendering — an attacker can exfiltrate the token with a single `document.cookie`-equivalent call (`localStorage.getItem('token')`) and then impersonate the victim against the API from a remote server, entirely bypassing the SPA-layer guards.

**Fix:** Store tokens in `HttpOnly`, `Secure`, `SameSite=Strict` cookies. The backend should set the cookie on login response. The Axios client should then use `withCredentials: true` instead of reading from localStorage. This makes the token inaccessible to JavaScript entirely.
### [HIGH] exposure — src/context/AuthContext.tsx:42, src/utils/apiClient.ts:20,27,31,35, src/components/ProtectedRoute.tsx:15,20,25,29
Numerous `console.log` statements print sensitive data to the browser DevTools console in production: the full decoded JWT payload (including user id, role, email, referralCode), every API request method and URL, API error response bodies, and internal routing decisions. Browser console output is readable by any browser extension, injected script, or collaborating user on a shared machine. This constitutes sensitive data exposure and provides an attacker with a detailed map of the API surface and authenticated user attributes.

**Fix:** Remove all `console.log` calls or gate them behind a `process.env.NODE_ENV === 'development'` guard. Use a structured logging library (e.g., `pino-browser`) that can be silenced at build time. Ensure CI linting rules (e.g., `no-console` ESLint rule) are enforced — which is currently blocked by `ignoreDuringBuilds: true`.
### [MEDIUM] exposure — src/utils/apiClient.ts:33
`message.error(error.response?.data?.message || 'An error occurred')` renders raw backend error messages directly in the UI. If the backend ever returns a stack trace, SQL error, internal path, or other diagnostic detail (common in Spring Boot default error responses), that information is displayed verbatim to the end-user and potentially to an attacker probing the API.

**Fix:** Map backend errors to a fixed set of user-friendly messages on the client. Only use `error.response?.data?.message` if the backend is guaranteed to sanitize error messages at source. Add a fallback: `message.error('An unexpected error occurred. Please try again.');` for all non-2xx responses.
### [MEDIUM] auth — src/services/authService.ts:1-17
The `login`, `register`, `forgotPassword`, and `resetPassword` functions have no client-side rate-limiting, debouncing, or back-off logic. The `forgotPassword` and `resetPassword` endpoints are particularly sensitive: repeated calls to `/api/auth/forgot-password` can be used to enumerate valid email addresses (if the response differs) or to spam users with reset emails. The `resetPassword` endpoint accepts an OTP via plain POST with no evidence of attempt throttling on the client side.

**Fix:** Implement server-side rate limiting (e.g., 5 requests/min per IP on auth endpoints). On the client, disable the submit button after the first click until the request completes, and add a cooldown UI for resend actions. Use a CAPTCHA (e.g., hCaptcha) on register and forgot-password flows.
### [MEDIUM] config — next.config.js:5-7
`eslint: { ignoreDuringBuilds: true }` suppresses all ESLint errors during `next build`, meaning security-relevant lint rules (e.g., `no-console`, `no-eval`, dependency audit rules) will never fail the CI pipeline. This allows insecure code patterns to ship silently.

**Fix:** Remove `ignoreDuringBuilds: true`. Fix underlying lint errors rather than suppressing them. In CI, run `next lint` as a separate mandatory gate before the build step. Enable `eslint-plugin-security` to catch common security anti-patterns automatically.
### [MEDIUM] config — next.config.js:12-14
The Next.js Image `remotePatterns` allows any subdomain of `supabase.co` via the `**` wildcard (`**.supabase.co`). If an attacker can influence the `src` prop of a `<Image>` component anywhere in the application (e.g., via user-supplied profile picture URLs stored in the database), they may be able to load images from attacker-controlled Supabase projects, enabling content injection or user tracking. Additionally, `http://localhost` is allowed, which is a development setting that should not be present in a production build.

**Fix:** Restrict `hostname` to the specific project subdomain(s): e.g., `{ hostname: 'abcdefghijklmnop.supabase.co' }`. Remove the `http://localhost` entry from the production config, or use environment-specific `next.config.js` to include it only in development.
### [LOW] config — next.config.js:1-18
No HTTP security headers (Content-Security-Policy, X-Frame-Options, X-Content-Type-Options, Referrer-Policy, Permissions-Policy, Strict-Transport-Security) are configured in `next.config.js`. Without a CSP in particular, the risk surface for XSS attacks is significantly larger, and there is no defence-in-depth if an XSS vulnerability is introduced.

**Fix:** Add a `headers()` async function in `next.config.js` returning security headers for all routes. Minimally: `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`. Implement a strict `Content-Security-Policy` that whitelists only required script/style/connect sources, blocking exfiltration even if XSS is present.

## Security NFRs (auto-enforced by speckit)
- All endpoints must validate and sanitize input
- No hardcoded credentials — all secrets via environment variables
- Auth required on all non-public endpoints
- Rate limiting on all public-facing endpoints
- All SQL via parameterised queries or ORM — no string interpolation
- Errors must not expose stack traces or internal paths in responses
