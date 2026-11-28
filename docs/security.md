# Security design and audit

I audited Scaniny against an 18-point web-app checklist (secrets, rate limiting, database exposure, admin routes, authentication, CORS, input validation, data isolation, XSS, env vars, password hashing, debug mode, exposed files, dependencies, security headers, unused code, git history). Below is what the app does and what I fixed after the audit.

## Authentication
- Owner login with **bcrypt** password hashes (cost 12).
- Session = **HS256 JWT** in an `httpOnly`, `sameSite=lax`, `secure` cookie, 7-day expiry, algorithm pinned on verify.
- The signing key comes from `SESSION_SECRET` (random 256-bit, generated per restaurant). **Fixed:** the original code fell back to a hard-coded `'dev-secret'` when the variable was missing, which would have let anyone forge an owner session. Now the app refuses to verify or sign anything without a secret of at least 32 characters ([`secret.ts`](../code-samples/secret.ts)).
- `/admin/*` and `/api/admin/*` are gated in middleware ([`middleware.ts`](../code-samples/middleware.ts)), **and** every server action re-checks the session (defence in depth). Unauthenticated API calls get `401`.
- No default admin account: a fresh install without an admin email and a 12+ character password stops instead of shipping a guessable login.

## Abuse protection: added after the audit
[`rateLimit.ts`](../code-samples/rateLimit.ts), in memory (each restaurant is one process):
- **Login:** 20 attempts per IP and 5 failed attempts per account per 15 minutes. Unknown emails are compared against a dummy bcrypt hash, so response time doesn't reveal which accounts exist.
- **Orders:** 10 per minute per IP, 30 per 10 minutes per table. Anyone who sees a printed QR can post orders, so this stops spam.
- Client IP comes from Caddy's `X-Forwarded-For`. The app only listens on `127.0.0.1`, so clients can't reach it directly to fake that header.

## Ordering logic
- Customers never send prices: totals are computed from the **database prices** of available items ([`place-order.route.ts`](../code-samples/api/place-order.route.ts)).
- Quantities are clamped (1–50), notes length-limited, empty or oversized carts rejected, unavailable items refused.
- Order status is only readable with the **matching table token** ([`order-status.route.ts`](../code-samples/api/order-status.route.ts)), so sequential order ids can't be enumerated (no IDOR).

## Browser-side
- React escapes all output; no `dangerouslySetInnerHTML` anywhere. Image uploads are type- and size-allowlisted (no SVG) with safe generated filenames.
- **Headers** ([`next.config.mjs`](../code-samples/next.config.mjs)): Content-Security-Policy (`default-src 'self'`, `frame-ancestors 'none'`, `object-src 'none'`), X-Frame-Options, nosniff, Referrer-Policy, Permissions-Policy, COOP, HSTS. `X-Powered-By` removed. Caddy adds HSTS and strips the `Server` header.
- No CORS headers, so same-origin only.

## Infrastructure
- One container and database per restaurant; containers bound to `127.0.0.1`; UFW allows only SSH/HTTP/HTTPS. When I set up the server, the provider's Docker image had the Docker API ports 2375/2376 open; I closed them.
- Secrets live only in per-restaurant `.env` files on the server and are excluded from git and Docker build context.
- **Dependencies:** upgraded Next.js 14 → 15.5 to clear a critical advisory chain; `npm audit` reports 0 vulnerabilities.

## Known limitations / roadmap
- JWTs can't be revoked before expiry (no server-side session store yet). Next step: a per-user session version.
- `script-src` still needs `'unsafe-inline'` for Next.js bootstrapping. Next step: per-request CSP nonces.
- Upload type is checked from the declared MIME type. Next step: magic-byte sniffing.
- Form validation in admin actions is hand-written. Next step: zod schemas.
