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
  Migrations `202611290005_profile_roles.sql` and
  `202612010006_harden_rls_and_role_rpc.sql` are applied live (revoking
  `public`/`anon` `EXECUTE` on `set_profile_role()` and caching `(select auth.uid())`
  across all 11 `public` RLS policies), while the API also keeps a safe
  `candidate` fallback if `profiles.role` is ever absent.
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
- `/api/private` fails closed with `503` whenever `PRIVATE_AUTH_ENABLED !== "true"`
  or live Supabase credentials are absent (`tests/api.test.ts` +
  `tests/verify-security.test.ts`). When configured with live Supabase Auth +
  RLS, `/api/private` executes authenticated sessionClient queries/RPCs and
  runs PDF forensics + AI extraction on authorized uploads without bypassing RLS.
- `/api/verify` exposes zero-PII offer status (`GET ?reference|digest`, no CTC
  or candidate email/identity fields) and an advisory deterministic risk/CTC
  scanner (`POST`) validated by `tests/verify-security.test.ts`.
- Issuers may review only submissions for offers of an organization they
  belong to with an approved membership (`reviewSubmission()` ownership
  check, `src/lib/domain/offers.ts`); reviewers are unrestricted.
- Server-side role checks exist on reads as well as writes: recruiter
  projections exclude the entire offer record, and `/api/document/:id`
  denies recruiters even with salary consent.
- **Formal RBAC permission matrix (`src/lib/auth/permissions.ts`, 1 Dec 2026):**
  20 named permissions (`offer.upload`, `offer.issue`, `offer.lifecycle`,
  `submission.review`, `submission.extract`, `consent.request`,
  `consent.grant`, `consent.revoke`, `consent.read`, `case.report`,
  `case.decide`, `case.appeal`, `org.request`, `org.review`, `org.dnsCheck`,
  `document.read`, `audit.read`, `analytics.read`, `org.read`,
  `verify.public`) mapped per role over the app's five roles (candidate,
  recruiter, issuer, reviewer, coordinator-as-placement). `can(role,
permission)` is the single check; `requirePermission(session,
permission)` throws the same `Denied` error as the old `requireRole` and
  is wired into every domain mutation (`offers.ts`, `consent.ts`,
  `cases.ts`, `orgs.ts`) and the API route gates (`/api/demo` upload and
  extract, `/api/document/:id`). Read permissions are enforced by the
  existing view-layer gating (`src/lib/domain/view.ts`); the demo role-tab
  flow is unchanged. `other-recruiter` stays an isolation-test persona
  (request/read only, no document access). Proven by
  `tests/permissions.test.ts` (6 tests: matrix completeness, per-role
  `can()`, denied combinations, wiring regression).

## Deterministic verdict engine (advisory only)

- `src/lib/verdict.ts` (`determineVerdict`, pure function, 1 Dec 2026)
  turns the verification signals already computed into one of
  `VERIFIED` / `MISMATCH` / `SUSPICIOUS` / `UNVERIFIABLE` plus
  human-readable reasons. Ordered rules: `MISMATCH` on any hard
  contradiction (ground-truth mismatch, any compared field false, CTC sum
  or words mismatch); `SUSPICIOUS` on any high-severity scam signal, ≥2
  medium signals, or forensic flags (active content / near-duplicate);
  `VERIFIED` only when ground truth is `match`, arithmetic holds, zero
  medium+ signals, DNS marker found if DNS was run, and OCR not failed /
  not-configured if OCR was needed; otherwise `UNVERIFIABLE` with reasons
  naming what is missing. Signals not computed are passed as `null` and
  mean "not part of this check", never "failed" — OCR "not configured"
  (no key yet) is therefore honest, not a pass or a failure.
- Wired into `POST /api/verify` (adds `verdict` + `verdictReasons`, every
  existing field unchanged) and surfaced on the `/verify` page as a verdict
  pill + reasons + an "Advisory only" note. The engine never replaces
  human review. Proven by `tests/verdict.test.ts` (15 tests: all four
  verdicts reachable, DNS/OCR caps, determinism, MISMATCH outranks
  SUSPICIOUS) and the `/verify` Playwright journey.

## Cryptographic Integrity, Forensics, and Headers

- **HMAC-SHA256 Offer Attestations (`src/lib/crypto.ts`):** Issued and seeded
  offers are signed over canonical JSON (`canonicalJson`) and verified in
  constant time (`timingSafeEqual`). Uses `OFFER_SIGNING_SECRET` when
  configured (>= 32 chars) or an isolated ephemeral demo key otherwise.
- **PDF & `.eml` Forensics (`src/lib/forensics.ts`, `src/lib/scam-rules.ts`, `src/lib/eml.ts`):**
  Detects active PDF markers (`/JavaScript`, `/JS`, `/Launch`), editor
  producers (e.g. Canva/Illustrator tags), incremental trailers (`%%EOF`/`/Prev`),
  same-line mixed-font digit segments, vertical baseline drift, 4-gram Jaccard
  near-duplicate templates, Indian Lakhs/Crores CTC sum mismatches, fee/urgency
  scam patterns, and RFC-5322 `.eml` `SPF`/`DKIM`/`DMARC` + domain-mismatch
  anomalies. Forensic flags remain strictly advisory.
- **DNS TXT organization verification (`src/lib/dns.ts`):** Cloudflare
  Workers have no `node:dns`, so the check uses DNS-over-HTTPS
  (`dns.google`, 5s timeout) for the `offertrust-verification` TXT marker.
  Rate-limited to 30 checks/hour per visitor, runnable from the issuer
  `OrgVerificationForm` and the reviewer `OrgApprovalQueue`. The result is
  advisory only — a missing or failed lookup never blocks a human approval.
- **Gated OCR for scanned PDFs (`src/lib/ocr.ts`):** OCR.space adapter
  (15s timeout, 1 MiB input cap, engine 2) that runs only when embedded
  text extraction finds nothing. Without the `OCR_SPACE_API_KEY` Worker
  secret it reports "not configured" and scanned documents keep the
  truthful manual-review label. Document bytes leave the app for OCR only
  in that fallback path, never on every upload.
- **Company ground-truth compare (`src/lib/ground-truth.ts`):** An issued
  offer is compared against its org record plus the org's earlier issued
  offers (role match + CTC range); a submission is compared field-by-field
  against the issued record for its reference. With no sibling offers
  there is no CTC baseline and the result says so instead of inventing a
  match. Advisory only — it never changes the `Verified` definition.
- **Prompt Injection Hardening (`src/lib/evidence.ts`):** Untrusted PDF
  compensation slices are wrapped in `<UNTRUSTED_DOCUMENT_TEXT>` delimiters
  before model extraction and rejected unless quoted verbatim from the PDF.
- **Bounded Streaming & Strict Security Headers (`src/lib/http.ts`, `next.config.ts`):**
  Streaming `readBoundedBody()` enforces byte limits even when
  `Content-Length` is spoofed or absent. Responses include strict CSP
  (`default-src 'self'`, `frame-ancestors 'none'`, `object-src 'none'`),
  `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`,
  `Cross-Origin-Opener-Policy: same-origin`, `X-DNS-Prefetch-Control: off`,
  and production HSTS.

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

`tests/security.test.ts` (23 tests), `tests/forensics.test.ts` (12 tests),
`tests/permissions.test.ts` (6 tests), `tests/verdict.test.ts` (15 tests),
and `tests/verify-security.test.ts` (5 tests) prove security invariants and
denials: role self-assignment forbidden, revoked/expired consent returns
"Consent required", consent bound to one offer id, cross-issuer review
denied, appeals limited to the affected subject, lifecycle and case
transitions outside the allowed map denied, wrong request codes create no
access, health endpoint reports AI as configured only for Groq, zero-PII
public `/api/verify` responses, HMAC tamper detection, and closed
`/api/private` `503` guard. Total suite: 117 Node tests +
4 Playwright E2E/axe suites (see [README.md](../README.md)).

## Not implemented (stated plainly)

- Blockchain immutable records (optional in the problem statement; integrity is
  provided via HMAC-SHA256 offer signatures + SHA-256 hash-chained audit logs).
- Live signup is verified end to end: migration 0005 was applied live
  30 Nov 2026 19:03–19:07 IST, Auth Site URL and `/auth/callback` redirect
  were set the same evening, and signup was verified 19:21 IST
  (confirmation email → callback → session, database-sourced role
  `candidate`).
- Live Supabase database (`nerctqankzazczgpiaae`) has migrations `0001`–`0006`
  applied (`0` `anon_security_definer_function_executable` and `0`
  `auth_rls_initplan` advisor warnings), `edge_logs` confirmed signup +
  `/auth/callback` `303` redirect, and the owner completed Supabase Dashboard
  URL/Auth setup. What remains unprovisioned/unwired for real-data launch:
  `platform_admins` currently has `0` admins / `0` MFA factors, custom SMTP
  is not configured, and genuine-document Storage upload/scanning + live
  org/issuance UI remain gated in `synthetic-only` mode.
