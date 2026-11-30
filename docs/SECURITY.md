# Security

Threat model, controls, and what is verified — not assumed. Every claim here
names the code or test that proves it.

## Authentication and roles

- Real accounts use **Supabase Auth**: passwords are hashed by the provider
  (never stored or logged by this app), sessions are JWTs carried in
  HttpOnly, SameSite=lax server cookies via `@supabase/ssr`
  (`src/lib/supabase/server.ts`), and `getUser()` is provider-verified on
  every request.
- Email confirmation is required: signin rejects unconfirmed accounts, and
  signup signs out any session immediately so confirmation must complete
  first (`src/app/api/auth/route.ts`). Supabase is configured with
  `mailer_autoconfirm: false` (verified live 30 Nov 2026).
- **Roles are database records, never metadata.** `profiles.role`
  (`candidate`/`recruiter`/`issuer`/`reviewer`/`coordinator`, default
  `candidate`) is added by migration
  `202611290005_profile_roles.sql`. Registration creates only a candidate
  (the `register_candidate` trigger inserts no role). Roles change only via
  `set_profile_role()`, a security-definer RPC that requires
  `platform_admins` membership **and** an MFA-verified (`aal2`) session,
  validates the role, and writes an audit event.
- `GET /api/auth` returns the database-sourced role; `/account` displays it.
  Before migration 0005 is applied live, the API falls back to the
  candidate role instead of failing sign-in.
- A demo persona (role selector inside a visitor cookie) never confers a
  live role: the HTTP test proves a demo reviewer cookie cannot enable
  private authentication (`tests/api.test.ts`).

## Authorization

- Row Level Security on all 16 public tables; ordinary `authenticated`
  users have select-only grants, and recruiters have **no** direct
  offer-table access. Scoped reads go through security-definer RPCs
  (`request_access`, `grant_access`, `revoke_access`, `read_shared_offer`)
  that recheck recipient, fields, expiry, offer validity and revocation on
  every call.
- The private `offer-documents` bucket is deny-by-default: a restrictive
  storage policy blocks client reads even if another bucket has broad
  policies.
- `/api/private` always returns 503. Private document intake is closed
  until staging authorization, storage and restore tests pass.
- Issuers may review only submissions for offers of an organization they
  belong to with an approved membership (`reviewSubmission()` ownership
  check, `src/lib/domain/offers.ts`); reviewers are unrestricted.
- Server-side role checks exist on reads as well as writes: recruiter
  projections exclude the entire offer record, and `/api/document/:id`
  denies recruiters even with salary consent.

## Abuse controls and lockout

- `authRateLimit` (`src/lib/supabase/server.ts`, Postgres
  `consume_server_limit` RPC): **10 signin/signup attempts per account per
  15 minutes, 200 per hour globally**. Exceeding a limit returns 429
  ("Too many attempts. Try again later."). If the limiter is unreachable,
  auth attempts are denied rather than let through. Supabase Auth adds its
  own email rate limits on top.
- Mutation origins are checked against an exact allowlist (`APP_ORIGIN`);
  cross-origin auth mutation returns 403. Request bodies are bounded
  (4 KiB for auth, 3 MiB uploads, 10 pages / 50,000 characters per PDF).
- No credential or password logging anywhere; auth errors are generic
  ("Unable to sign in. Check credentials and email confirmation.").
- Demo abuse controls: per-visitor scenario cookies (random, hashed before
  lookup), optimistic-concurrency retries (12 attempts), server rate limits
  on scenario creation.

## Audit

- Every demo action writes a **hash-chained** audit entry: each entry
  carries `prevHash` (SHA-256 of the previous entry, `GENESIS` for the
  first) and its own `hash` over
  `[prevHash, actor, action, object, outcome, at]`
  (`src/lib/domain/audit.ts`). `verifyAuditChain()` returns false when any
  link is broken or any entry's content no longer matches its hash.
  Entries written before hash-chaining are re-chained on load, so stored
  legacy logs still verify. The tamper-detection test mutates one entry and
  asserts verification fails (`tests/security.test.ts`).
- Database audit events are written only by security-definer RPCs; direct
  inserts are denied by RLS (proven in `tests/rls.test.ts`).

## Negative / invariant test suite

`tests/security.test.ts` (23 tests) proves the denials, not just the happy
paths: role self-assignment forbidden, revoked/expired consent returns
"Consent required", consent bound to one offer id, cross-issuer review
denied, appeals limited to the affected subject, lifecycle and case
transitions outside the allowed map denied, wrong request codes create no
access, health endpoint reports AI as configured only for Groq, and
notifications are per-role. Total suite: 48 Node tests + 3 Playwright
journeys (see [README.md](../README.md)).

## Not implemented (stated plainly)

- Blockchain immutable records (optional in the problem statement).
- `.eml` email forensics.
- DNS TXT organization verification (org approval currently uses
  reviewer-checked evidence notes; the TXT idea is a follow-up).
- Near-duplicate detection beyond exact SHA-256 (shingling/Jaccard is a
  follow-up, not shipped).
- The live signup flow is **not yet verified end to end**: the Supabase
  dashboard still has Site URL `http://localhost:3000` and an empty
  redirect allow-list (verified live 30 Nov 2026), and migration 0005 is
  not yet applied live. Until an operator fixes those two dashboard
  settings and applies migration 0005, do not claim live signup works.
