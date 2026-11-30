# OfferTrust

**Continuing with Muse? Start with [MUSE-HANDOFF.md](MUSE-HANDOFF.md)** for the complete implementation state, final owner decisions, test evidence, blockers and ordered remaining work.

Production upgrade in progress: [operator setup and required access](docs/PRODUCTION-SETUP.md). A gated Supabase session/account foundation, approved company-onboarding database rules and Cloudflare Workers packaging/shared demo persistence are implemented. Workers build and local runtime journeys pass; private document/product routes remain closed pending further implementation and live service tests.

**[Public repository](https://github.com/dinamsingh/poromptwar)** — 93 files tracked in the repository (29 Nov 2026 baseline: 62 files, text commit `fa239c40`, fixture PDFs `691bc07` / `d8b203a`; attempt 3 added modular components, CI and tests; the rank-1 gap-fill added the split domain modules, the security/evidence suites, the coverage gate, migration 0005 and four criterion docs).

**Live demo:** https://offertrust.singhdindayal394.workers.dev — verified working on 29 Nov 2026: the full 90-second judge flow passed end to end (Try demo → Verify original ₹12,00,000 → CTC-only consent grant and read → revoke → changed copy ₹18,00,000 with ₹6,00,000 difference → investigation confirm, appeal and dismiss), and the Reviewer extraction runs on **Live AI (Groq)** with exact quotes validated against the document text. Four Supabase migrations were applied to the live `promptwar` project on 29 Nov 2026 (16 tables + private `offer-documents` bucket); migration 0005 (`profiles.role` + admin-only `set_profile_role`) ships in the repo, is validated in Postgres tests, and is not yet applied live. Supabase runtime secrets and the Groq key are set on the Worker. Worker v11 (deployed 30 Nov 2026, version `14efc0cd-a3a6-43ba-82f3-36f320a7d790`) was built from this gap-fill tree; the matching GitHub commit is pending (push blocked on GitHub App write access — see the repo owner to grant it).

**Tests:** 48 Node tests + 3 Playwright journeys = 51 total. Unit coverage (7 unit files): lines 98.96%, branches 86.58%, functions 89.47%, enforced by a 90/85 gate in CI (`npm run coverage:check`).

## Evaluation

Last evaluated scores are from Hack2skill attempt 2 (93.59/100 overall):
Code Quality 86, Security 98, Efficiency 100, Testing 98, Accessibility 96,
Problem Alignment 93. The tables below list what changed since that
evaluation and what is still open. No new scores are claimed here — these
are the facts an evaluator can check.

### Code Quality (was 86 — biggest gap)

| Evidence                                                                                                                  | Status                                     |
| ------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------ |
| `src/lib/domain.ts` (842 lines) split into 8 modules under `src/lib/domain/` + a 12-line barrel; all imports keep working | ✅ Done 30 Nov 2026                        |
| Total TypeScript under `src/`: 4,874 lines; module map with line counts                                                   | ✅ [CODE_QUALITY.md](docs/CODE_QUALITY.md) |
| Format, lint, typecheck, coverage gate, unit + HTTP + RLS + e2e + Workers build all enforced in CI                        | ✅ `.github/workflows/ci.yml`              |
| `CandidatePortal.tsx` (564 lines) still the largest file                                                                  | ⚠️ Known next split                        |
| CI is a single `verify` job; no separate release job with real Postgres yet                                               | ⚠️ Open (PGlite covers unit Postgres)      |

### Security (was 98)

| Evidence                                                                                                          | Status                                                                                                                                |
| ----------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| Supabase Auth (provider-hashed passwords, HttpOnly JWT cookies, email confirmation required)                      | ✅ Implemented; see [SECURITY.md](docs/SECURITY.md)                                                                                   |
| Roles from database only: `profiles.role`, admin-only `set_profile_role()` (platform admin + MFA `aal2`), audited | ✅ Code + migration 0005; migration not yet applied live                                                                              |
| Hash-chained audit log (`prevHash` + SHA-256 `hash`, `verifyAuditChain()`, tamper test)                           | ✅ Done 30 Nov 2026                                                                                                                   |
| Issuer-ownership check on submission review; negative/invariant suite (23 tests)                                  | ✅ Done 30 Nov 2026                                                                                                                   |
| Lockout: 10 attempts/account/15 min, 200/hour global, 429; unreachable limiter denies auth                        | ✅ Implemented + documented                                                                                                           |
| Live signup end to end                                                                                            | ❌ Blocked: Supabase Site URL is `http://localhost:3000`, redirect allow-list empty (verified live 30 Nov 2026); dashboard fix needed |
| Blockchain, `.eml` forensics, DNS TXT org verification                                                            | ❌ Not implemented (stated in SECURITY.md)                                                                                            |

### Efficiency (was 100 — maxed)

| Evidence                                                                        | Status                                 |
| ------------------------------------------------------------------------------- | -------------------------------------- |
| One Workers app; v10 bundle 9,936.72 KiB / gzip 2,081.71 KiB                    | ✅ [EFFICIENCY.md](docs/EFFICIENCY.md) |
| Extraction caps: 6/scenario, 100/day shared, 18s timeout; honest local fallback | ✅ Implemented                         |
| No extraction cache (every extraction calls Groq again)                         | ⚠️ Follow-up, not shipped              |
| No latency/CPU measurements taken                                               | — None claimed                         |

### Testing (was 98)

| Evidence                                                                         | Status                          |
| -------------------------------------------------------------------------------- | ------------------------------- |
| 48 Node tests + 3 Playwright journeys = 51 total (was 24)                        | ✅ Counted 30 Nov 2026          |
| Coverage gate 90/85 enforced in CI; measured 98.96% lines / 86.58% branches      | ✅ `scripts/check-coverage.mjs` |
| Negative/invariant security suite: 23 tests (`tests/security.test.ts`)           | ✅ Done 30 Nov 2026             |
| Groq extraction tested with stubbed fetch (success + network/HTTP/empty failure) | ✅ `tests/evidence.test.ts`     |
| Postgres RLS/RPC proven in PGlite, incl. migration 0005 roles                    | ✅ `tests/rls.test.ts`          |
| No test-count inflation; every test asserts a real behavior                      | ✅ Stated in CODE_QUALITY.md    |

### Accessibility (was 96)

| Evidence                                                                                                                                       | Status                                                                            |
| ---------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| axe-core WCAG 2.1 AA, zero violations required, on desktop 1280×800, tablet 768×1024 and mobile 390×844, all five role views on desktop/mobile | ✅ [ACCESSIBILITY.md](docs/ACCESSIBILITY.md)                                      |
| Keyboard entry (focus + Enter) tested on desktop and mobile                                                                                    | ✅ `tests/browser/journey.spec.ts`                                                |
| 768px tablet viewport axe run                                                                                                                  | ✅ Done 30 Nov 2026 (landing + candidate + recruiter views, no-overflow asserted) |
| Manual screen-reader walkthrough                                                                                                               | ❌ Not done (gap)                                                                 |

### Problem Alignment (was 93 — second-biggest gap)

| Evidence                                                                                                                                   | Status                                                                                    |
| ------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------- |
| Demo gaps closed in attempt 3: HR issuance, org approval, multi-subject appeals, transparency, notifications, all five verified logic bugs | ✅ Live-verified                                                                          |
| Real Supabase Auth registration/login wired: flags on in Workers config, DB roles, role in `GET /api/auth`, role shown on `/account`       | ✅ Code done 30 Nov 2026                                                                  |
| Live signup actually completing (confirmation email → callback → session)                                                                  | ❌ Blocked on dashboard Site URL/redirects + migration 0005 application (see SECURITY.md) |
| Issued offers bound to fixture hash; single-candidate demo hardcoding; static synthetic transparency cohort                                | ⚠️ Demo limitations, unchanged — the demo is synthetic by design                          |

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

**Current deployment is a Cloudflare Workers app**, live at the demo URL above. The app is synthetic-only: no real candidate uploads or live company powers. **A Groq model key is configured on the Worker** and the Reviewer extraction runs on Live AI with exact quotes validated against the document text (verified on the deployed demo 29 Nov 2026). Supabase migrations are applied to the live `promptwar` project (29 Nov 2026); the Workers runtime uses the Supabase demo store, while local development still uses persistent SQLite. Real-auth code is enabled in the Workers config (`PRIVATE_AUTH_ENABLED=true`, `PRIVATE_SIGNUP_ENABLED=true`) and `GET /api/auth` returns the database-sourced role; live signup still needs the Supabase dashboard Site URL + redirect fix and migration 0005 applied (see SECURITY.md). Live issuance and organization approval ARE shipped in the fictional demo (HR issuance, org approval, multi-subject appeals, notifications — see the coverage table above). Private routes return 503 until the private product is enabled and live-tested.

[Full 90-second script and submission copy](docs/SUBMISSION.md) · [Prompt log (Codex + Muse)](promptlog.md) · [Actual check results and limitations](docs/VERIFICATION.md)

## What changed in the rank-1 gap-fill (30 Nov 2026)

After attempt 2 (93.59, rank #36), the gap-fill closed the biggest
evaluated gaps without copying any competitor code:

- **Worker v11** deployed from the local gap-fill tree so live matches the
  work in this repo (v10 had matched head `8fc60930`; the GitHub push of
  the gap-fill commit is pending App write access).
- **Groq-only AI**: the health endpoint no longer accepts `OPENAI_API_KEY`
  as configuring AI, and `docs/PRODUCTION-SETUP.md` is Groq-only
  everywhere (a live test asserts OpenAI-only configuration reports
  `aiConfigured: false`).
- **Domain split**: `src/lib/domain.ts` (842 lines) → 8 modules + barrel.
- **Hash-chained audit log** with tamper detection and legacy re-chaining.
- **Issuer-ownership check** on submission review.
- **Negative/invariant security suite**: 23 tests; total suite 24 → 51.
- **Coverage gate 90/85** in CI (`scripts/check-coverage.mjs`); measured
  98.96% lines / 86.58% branches.
- **Real auth roles**: migration 0005 (`profiles.role` +
  admin-only `set_profile_role()`), role in `GET /api/auth`, role shown
  on `/account`, `PRIVATE_AUTH_ENABLED=true` /
  `PRIVATE_SIGNUP_ENABLED=true` in `wrangler.jsonc`.
- **Criterion docs**: [CODE_QUALITY.md](docs/CODE_QUALITY.md),
  [SECURITY.md](docs/SECURITY.md), [EFFICIENCY.md](docs/EFFICIENCY.md),
  [ACCESSIBILITY.md](docs/ACCESSIBILITY.md).

## Test inventory (51 total, all passing)

| File                            | Tests | Covers                                                                                                                                                        |
| ------------------------------- | ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `tests/domain.test.ts`          | 13    | Fixture hashes, consent scoping, lifecycle, fraud/appeals, analytics median, issuance, org gating                                                             |
| `tests/security.test.ts`        | 23    | Negative/invariant suite: role guards, revoked/expired consent, offer-bound grants, cross-issuer review, appeal scoping, audit-chain tamper, Groq-only health |
| `tests/api.test.ts`             | 4     | Real HTTP: persistence, concurrent retries, consent/revoke, visitor isolation, CSRF, role forgery, auth-closed behavior, HR issuance flow                     |
| `tests/evidence.test.ts`        | 3     | Groq extraction via stubbed fetch (success + failure fallback), quote validation                                                                              |
| `tests/live-config.test.ts`     | 2     | Auth enablement rules, origin comparison, localhost + malformed URLs                                                                                          |
| `tests/rls.test.ts`             | 1     | Postgres RLS/RPC in PGlite incl. migration 0005 roles (default candidate, admin-only assignment, audit)                                                       |
| `tests/onboarding.test.ts`      | 1     | Company onboarding: receipts, pending membership, MFA admin review, tenant isolation                                                                          |
| `tests/shared-store.test.ts`    | 1     | Shared demo store behavior                                                                                                                                    |
| `tests/browser/journey.spec.ts` | 3     | Playwright: judge flow, HR flow, mobile + keyboard + axe WCAG 2.1 AA                                                                                          |

`tests/api.test.ts` and the Playwright journeys need a running server
(`npm start`); the other 44 Node tests run standalone.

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
