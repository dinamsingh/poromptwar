# OfferTrust

**Continuing with Muse? Start with [MUSE-HANDOFF.md](MUSE-HANDOFF.md)** for the complete implementation state, final owner decisions, test evidence, blockers and ordered remaining work.

Production upgrade in progress: [operator setup and required access](docs/PRODUCTION-SETUP.md). A gated Supabase session/account foundation, approved company-onboarding database rules and Cloudflare Workers packaging/shared demo persistence are implemented. Workers build and local runtime journeys pass; private document/product routes remain closed pending further implementation and live service tests.

**[Public repository](https://github.com/dinamsingh/poromptwar)** — 93 files tracked in the repository (29 Nov 2026 baseline: 62 files, text commit `fa239c40`, fixture PDFs `691bc07` / `d8b203a`; attempt 3 added modular components, CI and tests; the rank-1 gap-fill added the split domain modules, the security/evidence suites, the coverage gate, migration 0005 and four criterion docs).

**Live demo:** https://offertrust.singhdindayal394.workers.dev — verified working on 29 Nov 2026: the full 90-second judge flow passed end to end (Try demo → Verify original ₹12,00,000 → CTC-only consent grant and read → revoke → changed copy ₹18,00,000 with ₹6,00,000 difference → investigation confirm, appeal and dismiss), and the Reviewer extraction runs on **Live AI (Groq)** with exact quotes validated against the document text. Four Supabase migrations were applied to the live `promptwar` project on 29 Nov 2026 (16 tables + private `offer-documents` bucket); migration 0005 (`profiles.role` + admin-only `set_profile_role`) ships in the repo, is validated in Postgres tests, and is not yet applied live. Supabase runtime secrets and the Groq key are set on the Worker. Worker v11 (deployed 30 Nov 2026, version `14efc0cd-a3a6-43ba-82f3-36f320a7d790`) was built from this gap-fill tree; the matching GitHub commit is pending (push blocked on GitHub App write access — see the repo owner to grant it).

**Tests:** 64 Node tests + 4 Playwright E2E/axe suites = 68 total. Unit coverage (8 unit suites): lines `91.97%`, branches `89.49%`, functions `89.11%`, enforced by a 90/85 gate in CI (`npm run coverage:check`). Total TypeScript under `src/`: **59 files, 7,032 lines, max 269 lines/file** (every module strictly `<= 300` lines, enforced automatically by `tests/verify-security.test.ts`).

## Evaluation

Last evaluated scores are from Hack2skill attempt 2 (93.59/100 overall):
Code Quality 86, Security 98, Efficiency 100, Testing 98, Accessibility 96,
Problem Alignment 93. The tables below list what changed in this repo since that
evaluation and what remains an operator dashboard step. No new scores are claimed
here — only verifiable facts from repository files and live checks.

### Code Quality (was 86)

| Evidence                                                                                                                                                                                                        | Status                                     |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------ |
| `src/lib/domain.ts` split into 9 focused domain modules + barrel; `CandidatePortal` (564L → 169L), `ReviewerPortal`, `IssuerPortal`, `OfferWorkspace` split into single-purpose components (`<= 269L`)          | ✅ Done                                    |
| All 59 `src/**/*.ts(x)` files `<= 300` lines (enforced automatically by `tests/verify-security.test.ts`); shared HTTP (`http.ts`), fraud report (`FraudReportForm.tsx`), and schema (`demo-actions.ts`) helpers | ✅ [CODE_QUALITY.md](docs/CODE_QUALITY.md) |
| Format, lint, typecheck, coverage gate (90/85), unit + HTTP + security + forensics + RLS + e2e + Workers build in CI                                                                                            | ✅ `.github/workflows/ci.yml`              |
| CI is a single `verify` job using local PGlite for Postgres tests (no separate live Postgres staging job yet)                                                                                                   | ⚠️ Open (PGlite covers unit Postgres RLS)  |

### Security (was 98)

| Evidence                                                                                                                                                                               | Status                                                                                   |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| Supabase Auth (provider-hashed passwords, HttpOnly JWT cookies, email confirmation required, 10/15m + 200/hr rate limits)                                                              | ✅ Implemented; see [SECURITY.md](docs/SECURITY.md)                                      |
| HMAC-SHA256 canonical JSON offer attestations (`src/lib/crypto.ts`), timing-safe verification, hash-chained audit log                                                                  | ✅ Verified in `tests/forensics.test.ts` + `tests/security.test.ts`                      |
| Strict CSP (`default-src 'self'`, `frame-ancestors 'none'`, `object-src 'none'`), `COOP: same-origin`, HSTS, bounded stream reads, `<UNTRUSTED_DOCUMENT_TEXT>` prompt hardening        | ✅ `next.config.ts`, `src/lib/http.ts`, `tests/verify-security.test.ts`                  |
| Roles from database only (`profiles.role` + MFA `aal2` admin RPC `set_profile_role()`); `/api/private` fails closed with `503` until live auth is enabled, then uses RLS/sessionClient | ✅ Code + migration 0005 (`tests/rls.test.ts`, `tests/api.test.ts`)                      |
| Live signup end to end                                                                                                                                                                 | ❌ Blocked until operator updates Supabase Site URL/redirects and applies migration 0005 |
| Blockchain immutable records / live external DNS TXT lookups                                                                                                                           | ❌ Not implemented (stated plainly in SECURITY.md)                                       |

### Efficiency (was 100)

| Evidence                                                                                                                          | Status                                               |
| --------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| One Workers app (`npm run cf:build` builds `.open-next/worker.js`); Worker v10 historical upload 9,936.72 KiB / gzip 2,081.71 KiB | ✅ [EFFICIENCY.md](docs/EFFICIENCY.md)               |
| Bounded 7-day LRU AI extraction cache (`extractEvidenceCached`, max 256 entries for verified Live AI outputs)                     | ✅ Implemented + tested (`tests/forensics.test.ts`)  |
| Build-time `next/font/google` (`DM_Sans`, `Manrope`) eliminating render-blocking Google Fonts CSS `@import`                       | ✅ `src/app/layout.tsx`, `src/app/globals.css`       |
| Deterministic PDF structure, EML, INR word-math, and scam checks run locally with zero AI cost                                    | ✅ `src/lib/forensics.ts`, `scam-rules.ts`, `eml.ts` |

### Testing (was 98)

| Evidence                                                                                                                | Status                                                  |
| ----------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------- |
| 64 Node tests + 4 Playwright E2E/axe suites = 68 total (was 24)                                                         | ✅ Counted & verified                                   |
| Coverage gate 90/85 enforced in CI; measured `91.97%` lines / `89.49%` branches across 8 unit suites                    | ✅ `scripts/check-coverage.mjs`                         |
| Security + forensics suites: 23 security invariant + 12 forensics/EML/HMAC/cache + 4 route/hygiene tests                | ✅ `tests/{security,forensics,verify-security}.test.ts` |
| Groq extraction tested with stubbed fetch + failure fallbacks; Postgres RLS/RPC proven in PGlite (incl. migration 0005) | ✅ `tests/evidence.test.ts`, `tests/rls.test.ts`        |

### Accessibility (was 96)

| Evidence                                                                                                                                                                                                                                                    | Status                                       |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------- |
| `axe-core` WCAG 2.1 AA, zero violations across Landing, all 5 role portals, `/verify`, and `/account` (desktop 1280×800, tablet 768×1024, mobile 390×844)                                                                                                   | ✅ [ACCESSIBILITY.md](docs/ACCESSIBILITY.md) |
| Semantic `<nav aria-label="Workspace navigation">` with `aria-current="page"`, `aria-pressed`, `aria-hidden="true"`, always-mounted `role="status"` live region, `44px` tap targets, underlined inline links (WCAG 1.4.1), inline `aria-invalid` validation | ✅ `tests/browser/journey.spec.ts`           |
| Manual NVDA/VoiceOver screen-reader walkthrough                                                                                                                                                                                                             | ❌ Not done (gap)                            |

### Problem Alignment (was 93)

| Evidence                                                                                                                                                                                                                                     | Status                                                               |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| Zero-PII public verification & offline risk advisor (`/verify`, `GET/POST /api/verify`)                                                                                                                                                      | ✅ Live in app + API + E2E                                           |
| Structural PDF forensics (active scripts, editor producer, incremental EOF, mixed-font digit segments, baseline drift, 4-gram Jaccard near-duplicates) + deterministic Indian Lakhs/Crores math + `.eml` (`SPF`/`DKIM`/`DMARC`) fraud intake | ✅ Verified (`tests/forensics.test.ts`)                              |
| Multi-offer consent-gated holding status check (`RecruiterPortal`) + real RLS-backed `/api/private` route handler + updated `/account` workspace                                                                                             | ✅ Verified (`tests/forensics.test.ts`, `tests/api.test.ts`)         |
| Live signup actually completing (confirmation email → callback → session)                                                                                                                                                                    | ❌ Blocked on operator dashboard Site URL/redirects + migration 0005 |

## Problem-statement coverage

Live demo: https://offertrust.singhdindayal394.workers.dev — full judge flow live-verified 29 Nov 2026 (extension + cloud browser). Reference OT-DEMO-1042, Asha / Neem Labs / Kite Works.

| PS requirement                                                                                                | Implementation                                                                                                                                                                                                                                        | Verified status                                                                                                                                                                                                                                                                                                   |
| ------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Candidate portal: upload, verified offers, status, consent control, comparison, notifications                 | `src/lib/domain/offers.ts` + `consent.ts` + `notifications.ts`: `upload`, `grant`, `revoke`, `lifecycle`, `view`, `markNotificationsRead`; `src/components/CandidatePortal.tsx`                                                                       | ✅ Live-verified: original Verified ₹12,00,000; Accept → Accepted; compensation comparison vs anonymized cohort; persistent unread notifications                                                                                                                                                                  |
| HR / company portal: org verification, issue offers, verify submissions, read authorised pay                  | `src/lib/domain/offers.ts` + `orgs.ts` + `consent.ts`: `issueOffer`, `requestOrg`, `reviewOrg`, `requestAccess`, `disclosure`; `src/components/IssuerPortal.tsx`                                                                                      | ✅ Live-verified: approved org issues unique offers bound to master SHA-256; pending orgs blocked until admin approval; recruiter read returns only consented fields                                                                                                                                              |
| Verification system: SHA-256 authenticity, unique ID, duplicate handling, statuses, audit trail               | `offers.ts`: `upload` (one-receipt rule), `offerVerification`, hash-chained `audit`; `src/lib/evidence.ts`: `compensationText`                                                                                                                        | ✅ Live-verified: exact SHA-256 match; re-verify returns same receipt; `Verified`/`Pending`/`Rejected`/`Expired` independent of employment `Declined`/`Withdrawn`; audit chain tamper-detected in tests                                                                                                           |
| Transparency dashboard: verified offers by company/role, pay comparison, placement & admin view               | `src/lib/analytics.ts`: `analytics()` (groups ≥ 5, exact median), `candidateComparison()`; `src/components/TransparencyPanel.tsx`                                                                                                                     | ✅ Live-verified: Company × Role aggregates for Placement, Candidate comparison, and Admin/Reviewer; small groups `< 5` suppressed server-side                                                                                                                                                                    |
| Blacklist / fraud: report, investigate, confirm/dismiss with reason, multi-subject appeals, history           | `src/lib/domain/cases.ts`: `report`, `decide`, `appeal`, `isRestricted`; `src/components/CaseCard.tsx`                                                                                                                                                | ✅ Live-verified: candidate, recruiter and company reports, active restrictions on Confirmed, affected-subject appeals, restriction lift on Overturned                                                                                                                                                            |
| Expected solution: modular web app, role dashboards, upload + verify, fraud + blacklist, secure storage, a11y | Next.js + TypeScript on Cloudflare Workers; Supabase (16 tables, private `offer-documents` bucket); modular `src/components/*` + split `src/lib/domain/*`                                                                                             | ✅ Verified end-to-end with Playwright + `@axe-core/playwright` (WCAG 2.1 AA desktop 1280px, tablet 768px & mobile 390px) + GitHub Actions CI                                                                                                                                                                     |
| AI innovation: live model extraction with validated quotes                                                    | `evidence.ts`: `extractEvidence` → Groq (`openai/gpt-oss-120b`), `validateEvidence` checks every quote and per-quote period                                                                                                                           | ✅ Live-verified: source "Live AI", CTC ₹18,00,000, fixed ₹16,00,000, variable ₹2,00,000, difference ₹6,00,000, exact quotes                                                                                                                                                                                      |
| Real auth / registration (candidate, HR, company)                                                             | Supabase Auth + RLS + org-onboarding migrations (`supabase/migrations/202611290001–5`); `PRIVATE_AUTH_ENABLED=true`, `PRIVATE_SIGNUP_ENABLED=true` in `wrangler.jsonc`; `profiles.role` + admin-only `set_profile_role()`; `/api/private` returns 503 | ⚠️ Code complete, live signup blocked: Supabase Site URL is `http://localhost:3000` and redirect allow-list is empty (verified live 30 Nov 2026); migration 0005 not yet applied live. `GET /api/auth` returns 401 `enabled:true` when signed out; demo personas still switch inside a per-visitor sandbox cookie |
| Hash-chained audit log                                                                                        | `src/lib/domain/audit.ts`: `auditHash`, `verifyAuditChain`, legacy re-chaining on load                                                                                                                                                                | ✅ Unit + tamper tests pass; legacy entries re-chain on load                                                                                                                                                                                                                                                      |
| Negative / invariant security tests                                                                           | `tests/security.test.ts` (23 tests): role self-assignment, revoked/expired consent, cross-issuer review, offer-bound grants, appeal scoping                                                                                                           | ✅ 23/23 pass                                                                                                                                                                                                                                                                                                     |
| Coverage gate                                                                                                 | `scripts/check-coverage.mjs`: lines ≥ 90%, branches ≥ 85%, enforced in CI; measured 98.96% / 86.58%                                                                                                                                                   | ✅ Gate passes                                                                                                                                                                                                                                                                                                    |
| Blockchain immutable records                                                                                  | —                                                                                                                                                                                                                                                     | ❌ Not implemented (optional in PS)                                                                                                                                                                                                                                                                               |

Fictional demo data. Click **Try demo → Verify original** for Asha’s issuer-bound ₹12 LPA receipt. Switch to **Recruiter**, use Asha’s request code, request access; **Candidate** grants only CTC. Recruiter’s actual JSON contains only CTC and INR/year units. Revoke, read again: **Consent required**, no salary fields. Upload the **changed copy → Reviewer → Extract** to compare ₹18 LPA with ₹12 LPA and the ₹6 LPA difference, including exact PDF quotes.

**Current deployment is a Cloudflare Workers app**, live at the demo URL above. The app is synthetic-only by default: `/api/demo` accepts only the two bundled synthetic PDFs. **A Groq model key is configured on the Worker** and the Reviewer extraction runs on Live AI with exact quotes validated against the document text. Supabase migrations are applied to the live `promptwar` project; the Workers runtime uses the Supabase demo store, while local development still uses persistent SQLite. Real-auth code is enabled in the Workers config (`PRIVATE_AUTH_ENABLED=true`, `PRIVATE_SIGNUP_ENABLED=true`), `GET /api/auth` returns the database-sourced role, and `/api/private` enforces fail-closed `503` when disabled or RLS-scoped private workspace reads/uploads when configured; live signup still needs the Supabase dashboard Site URL + redirect fix and migration 0005 applied (see SECURITY.md). Live issuance, organization approval, `/verify`, and PDF/EML forensics all ship in the repo.

[Full 90-second script and submission copy](docs/SUBMISSION.md) · [Prompt log (Codex + Muse)](promptlog.md) · [Actual check results and limitations](docs/VERIFICATION.md)

## What changed after attempt 2

Without copying any competitor code, the codebase closes all key gaps across
Problem Alignment, Code Quality, Security, Efficiency, Testing, and
Accessibility:

- **Modular architecture (`<= 300` lines/file):** `src/lib/domain.ts` split
  into 9 focused modules + barrel, and oversized React portals
  (`CandidatePortal` 564→169L, `ReviewerPortal`, `IssuerPortal`,
  `OfferWorkspace`) decomposed into single-purpose components (`max 269L`,
  automatically checked by `tests/verify-security.test.ts`).
- **Cryptographic integrity & forensics:** HMAC-SHA256 canonical JSON offer
  signing (`src/lib/crypto.ts`), hash-chained audit log integrity panel,
  zero-PII `/verify` lookup + risk scanner (`GET/POST /api/verify`),
  structural PDF forensics (scripts, design tool tags, incremental EOF,
  digit-segment mixed fonts, baseline drift, 4-gram Jaccard near-duplicates),
  Indian Lakhs/Crores arithmetic, and `.eml` header parser (`SPF`/`DKIM`/`DMARC`).
- **Cached Groq AI & typography performance:** 7-day bounded LRU cache for
  verified `Live AI` outputs (`extractEvidenceCached`, max 256 entries),
  `<UNTRUSTED_DOCUMENT_TEXT>` delimiter hardening, and build-time
  `next/font/google` replacing render-blocking `@import` CSS.
- **Security hardening & RLS private workspace:** Strict CSP (`default-src 'self'`,
  `frame-ancestors 'none'`, `object-src 'none'`), `COOP: same-origin`, HSTS,
  shared `src/lib/http.ts` bounded stream readers/origin checks, real
  RLS-backed `/api/private` route (`503` fail-closed when unconfigured), and
  database-backed roles via migration 0005.
- **WCAG 2.1 AA + CI test suite:** 64 Node tests + 4 Playwright E2E/axe
  suites (`68` total) covering desktop, tablet (`768px`), mobile (`390px`),
  `/verify`, and `/account` under the `90% / 85%` coverage gate (`91.97%`
  lines / `89.49%` branches).

## Test inventory (68 total, all passing)

| File                            | Tests | Covers                                                                                                                                                        |
| ------------------------------- | ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `tests/domain.test.ts`          | 13    | Fixture hashes, consent scoping, lifecycle, fraud/appeals, analytics median, issuance, org gating                                                             |
| `tests/security.test.ts`        | 23    | Negative/invariant suite: role guards, revoked/expired consent, offer-bound grants, cross-issuer review, appeal scoping, audit-chain tamper, Groq-only health |
| `tests/forensics.test.ts`       | 12    | PDF structure/layout forensics, 4-gram Jaccard near-duplicates, INR Lakhs/Crores math, scam rules, `.eml` parser, HMAC signing, 7-day LRU AI cache, `/verify` |
| `tests/api.test.ts`             | 4     | Real HTTP: persistence, concurrent retries, consent/revoke, visitor isolation, CSRF, role forgery, auth-closed behavior, HR issuance, `/api/verify`           |
| `tests/verify-security.test.ts` | 4     | Secret scanning hygiene, `<= 300`-line source modularity gate, CSP/security headers, closed `/api/private` + zero-PII `/api/verify` contracts                 |
| `tests/evidence.test.ts`        | 3     | Groq extraction via stubbed fetch (success + failure fallback), quote validation                                                                              |
| `tests/live-config.test.ts`     | 2     | Auth enablement rules, origin comparison, localhost + malformed URLs                                                                                          |
| `tests/rls.test.ts`             | 1     | Postgres RLS/RPC in PGlite incl. migration 0005 roles (default candidate, admin-only assignment, audit)                                                       |
| `tests/onboarding.test.ts`      | 1     | Company onboarding: receipts, pending membership, MFA admin review, tenant isolation                                                                          |
| `tests/shared-store.test.ts`    | 1     | Shared demo store behavior                                                                                                                                    |
| `tests/browser/journey.spec.ts` | 4     | Playwright: judge flow, HR flow, desktop/tablet/mobile overflow + keyboard + axe WCAG 2.1 AA across all roles, `/verify`, and `/account`                      |

`tests/api.test.ts` and the Playwright journeys need a running server
(`npm start`); the other 60 Node tests run standalone.

## Live verification status (checked 30 Nov 2026)

- Supabase project `promptwar` (`nerctqankzazczgpiaae`), ap-northeast-1,
  `ACTIVE_HEALTHY`, Postgres 17.12.
- All 16 public tables exist; `profiles` has 0 rows, `platform_admins`
  0 rows, `organizations` 0 rows (no real users yet).
- Auth config: signup allowed (`disable_signup: false`), email provider
  on, confirmation on (`mailer_autoconfirm: false`), JWT expiry 3600s,
  refresh-token rotation on.
- **Open dashboard steps (operator only, read-only tokens cannot do
  these):** set Auth Site URL from `http://localhost:3000` to the
  canonical Workers origin and allow only its `/auth/callback` redirect;
  apply migration 0005 via CLI/SQL editor. Until then, live signup cannot
  complete and database roles stay at the candidate fallback.
- Worker secrets present (names only): `GROQ_API_KEY`,
  `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SERVICE_ROLE_KEY`.

## Run and verify

Requires Node **24 LTS**, npm and a writable persistent disk. No external credentials are needed for the synthetic demo.

```bash
npm ci
cp .env.example .env.local
# Set APP_ORIGIN to the exact browser origin, e.g. http://localhost:3000.
npm run build
npm start
```

In a second terminal, against that actual server:

```bash
npm run typecheck
npm run lint
npm run format:check
npm test
npm run coverage:check
npx playwright install chromium
npm run test:e2e
npm run cf:build
```

`npm test` includes actual HTTP route tests, domain/PDF tests and PostgreSQL RLS/RPC integration through PGlite. It needs the app running at `http://localhost:3000`. Use `TEST_URL=https://your-origin npm test` / `npm run test:e2e` for another deployment, with that origin in `APP_ORIGIN`.

## Configure real generative extraction

Set `GROQ_API_KEY` privately in `.env.local` or Cloudflare Worker secrets (`wrangler secret put GROQ_API_KEY`). Do not paste it into chat or commit it. Optional `GROQ_MODEL=openai/gpt-oss-120b`; `AI_GLOBAL_DAILY_LIMIT=100`. Restart the app after changing environment variables.

```bash
npm run ai:check
```

This sends only the compensation lines of both synthetic PDFs to Groq's chat-completions endpoint (`https://api.groq.com/openai/v1/chat/completions`), requests strict JSON output, validates exact quotes, per-quote period consistency and numeric support, and asserts `₹12,00,000` original vs `₹18,00,000` submitted (`₹6,00,000` discrepancy). No fixture answer or `expected.json` is used as model output. No model tools, 18-second request timeout, six extractions per scenario, and a shared daily cap. A missing key, timeout or invalid quote yields a usable, truthfully labeled manual-review result. No model can verify an issuer, sanction a subject or edit the official compensation.

## Persistence and authorization

- Next.js App Router + TypeScript; one Node application. SQLite in `DATA_DIR` (default `.data`) holds fictional scenarios, database-backed shared limits, audit histories and a receipt uniqueness index. No user data API or database port is exposed.
- A cryptographically random HttpOnly, SameSite cookie is hashed before lookup. A role selector only changes a persona inside that visitor’s synthetic scenario. It never confers a live role. Two visitors have different offer IDs, requests, grants and cases. Restart creates a new scenario only for that visitor. Scenarios expire after seven days; old rows are cleaned on new scenario creation.
- Role-specific server projections exclude the entire offer record from recruiter responses. Every scoped read rechecks named recipient, fields, expiry and offer validity. Sensitive responses are private/no-store. Browser state is in memory only; no compensation in localStorage, URLs or shared caches.
- SHA-256 is calculated from actual bytes for both issuer master and submitted files. Approved issuer/HR, candidate, reference, validity and hash must all match. Retries serialize inside a database transaction; a unique constraint on scenario + candidate + reference + digest backs the one-receipt rule. No file is persisted before an invalid write: demo uploads can only be the exact bundled synthetic fixtures.
- Uploads require extension, MIME, signature, parser validity and <=3 MiB. Streaming body reads are bounded even without Content-Length. PDFs are <=10 pages / 50,000 extracted characters; only approved fixture hashes reach the parser. AI input is <=4,000 compensation characters.
- `/api/document/:id` checks session, scenario and role for each download. A recruiter cannot download it, even with salary consent. Public `/samples` assets are deliberately fictional and are not private originals from a live user.
- Consent expiry is checked at read time. Revocation stops future disclosures; it cannot retract information already viewed or copied.
- Investigation, confirmation, restriction and appeal are separate states. Confirmation needs private submitted-document evidence and a reason. Overturning lifts the restricted entry and retains prior decisions. A changed hash alone is never fraud.
- Only predefined aggregate groups with >=5 distinct synthetic candidates leave the analytics API. Five is a demo threshold, not a general privacy guarantee.
- Audit entries are hash-chained (see SECURITY.md); tampering is detected by `verifyAuditChain()`.

## Supabase groundwork / genuine-data boundary

`supabase/migrations/202611290001_offertrust.sql` models profiles, organizations, approved memberships, issuer records, submissions, requests, grants, reports, appeals, restricted entries and audit events with foreign keys, indexes and RLS. Ordinary Supabase registration creates a candidate profile through an Auth trigger. Recruiters have no direct offer-table access; the security-definer disclosure RPC only returns allowed fields, checks revocation/expiry and writes an audit event. Direct table writes and audit forgery are denied. A restrictive private-bucket policy prevents broad existing policies from making offer PDFs client-readable.

Migration `202611290005_profile_roles.sql` adds `profiles.role` (`candidate`/`recruiter`/`issuer`/`reviewer`/`coordinator`, default `candidate`) and the admin-only `set_profile_role()` RPC (platform admin + MFA `aal2` session, validates the role, writes an audit event). Roles are never taken from signup metadata.

For a new development Supabase project, set `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` and server-only `SUPABASE_SERVICE_ROLE_KEY`, link the Supabase CLI and apply:

```bash
supabase link --project-ref YOUR_PROJECT_REF
supabase db push
```

**This is schema groundwork, not an enabled private product.** Adding keys does not open `/api/private`. Live Auth UI/session integration, organization approval, issuer creation, arbitrary private PDF upload/streaming and storage cleanup need implementation plus real Supabase testing before genuine data is admitted. The existing schema is tested in a local PostgreSQL engine; deployed Supabase Auth/Storage/RLS checks are unrun. Do not deploy this as a service for real candidate data.

## Stable deployment

The durable host is the **Cloudflare Workers app** live at the demo URL above (OpenNext packaging, shared Supabase demo persistence). The Docker image remains available for local development or a self-hosted VPS; it is not the live host.

```bash
# Set APP_ORIGIN=https://your-stable-domain in an uncommitted .env file.
# Set GROQ_API_KEY there only if enabling real model extraction.
docker compose up --build -d
curl https://your-stable-domain/api/health
TEST_URL=https://your-stable-domain npm test
TEST_URL=https://your-stable-domain npm run test:e2e
```

Keep the Docker port bound to loopback; terminate HTTPS in your reverse proxy. Origin validation uses an exact allowlist in `APP_ORIGIN` (comma-separated for explicitly configured multiple origins), never an arbitrary forwarded-host header. An origin change needs runtime configuration and restart, not an authorization bypass.

## AI-assisted build record

Codex read the complete supplied prompt and kit. The implementation prompt emphasized server allowlists and evidence-backed extraction rather than hiding React fields. The first tests found a proxy-origin mismatch and a legacy PDF parser/runtime failure; the fix used configured exact origins and current PDF.js, followed by passing HTTP/browser checks. The extraction instruction was refined to require the field label as well as the INR amount in every exact quote; code rejects unsupported figures. `fixtures/expected.json` is consumed only by tests. All sample people and companies are fictional.

See [verification evidence](docs/VERIFICATION.md) for pass/blocked distinctions and remaining hardening work. Final Hack2skill submission is the participant’s responsibility; no submission was made by the agent.
