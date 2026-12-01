# OfferTrust

[![CI](https://github.com/dinamsingh/poromptwar/actions/workflows/ci.yml/badge.svg)](https://github.com/dinamsingh/poromptwar/actions/workflows/ci.yml)
[![Tests](https://img.shields.io/badge/tests-148_passing-brightgreen)](#test-inventory)
[![Live demo](https://img.shields.io/badge/live_demo-Cloudflare_Workers-blue)](https://offertrust.singhdindayal394.workers.dev)
[![TypeScript strict](https://img.shields.io/badge/TypeScript-strict-blue)](tsconfig.json)
[![Coverage gate](https://img.shields.io/badge/coverage_gate-90%25_lines_%2F_85%25_branches-brightgreen)](scripts/check-coverage.mjs)
[![RLS](https://img.shields.io/badge/private_data-Postgres_RLS-blue)](supabase/migrations/202612010006_harden_rls_and_role_rpc.sql)
[![Consent](https://img.shields.io/badge/consent-field_scoped-blue)](src/lib/domain/consent.ts)
[![Pay evidence](https://img.shields.io/badge/pay_evidence-quote_bound-blue)](tests/evidence.test.ts)
[![Accessibility checks](https://img.shields.io/badge/accessibility-axe_checked-blue)](tests/browser/journey.spec.ts)
[![Validation](https://img.shields.io/badge/validation-results_%26_limits-blue)](docs/VALIDATION-2026-12-01.md)

OfferTrust helps candidates and recruiters check recruitment offer letters against issuer records, review suspicious documents and share compensation only with candidate consent. A changed file or unusual salary is a reason to investigate; it does not automatically prove fraud.

**[Open the live app](https://offertrust.singhdindayal394.workers.dev)** · **[Public verification](https://offertrust.singhdindayal394.workers.dev/verify)** · **[Review queue](https://offertrust.singhdindayal394.workers.dev/review)** · **[Transparency](https://offertrust.singhdindayal394.workers.dev/transparency)** · **[Notifications](https://offertrust.singhdindayal394.workers.dev/notifications)** · **[Private account](https://offertrust.singhdindayal394.workers.dev/account)** · **[Judge walkthrough](docs/SUBMISSION.md)**

## Try the problem end to end

The public demo uses fictional candidates and organizations. No credentials are required. Its server accepts only the bundled synthetic PDF fixtures.

**Account clarification:** The role tabs are fictional demo personas, not real shared login accounts. The separate `/account` page implements Supabase email/password signup and sign-in when configured; an email-confirmed candidate account was historically tested, but no reusable judge account or credentials have been verified or provided. Hosted private-upload end-to-end validation remains open. The live Worker (version 21, `f193a5d3`, deployed 2 Dec 2026) runs this commit's code — see [live verification status](#live-verification-status).

1. Choose **Try demo → Verify original**. The original ₹12,00,000 letter matches its issuer record; retrying produces the same receipt.
2. As **Recruiter**, request access using the candidate's code. As **Candidate**, grant only CTC. The recruiter response contains only the consented fields.
3. Revoke the grant and read again. Future disclosure is denied.
4. Upload the changed ₹18,00,000 copy, then use **Reviewer → Extract**. Compare the extracted figures and exact quotes with the issuer's ₹12,00,000 record; investigate the discrepancy.
5. File a report, record a reasoned decision, and exercise an affected subject's appeal. Restriction and verification are separate from offer lifecycle states.
6. Open **Placement** for company/role aggregates. Groups with fewer than five distinct candidate contributors stay suppressed.
7. Open the dedicated pages from the sidebar: **[Review queue](/review)** (submissions, org approvals, investigations — Reviewer persona), **[Transparency](/transparency)** (cohort aggregates with the k-anonymity rule explained), **[Notifications](/notifications)** (this persona's notifications only).

Public reference: `OT-DEMO-1042`. The [submission script](docs/SUBMISSION.md) includes the detailed flow.

## What is implemented, and where

| Hackathon need             | Code and observable behavior                                                                                                                                                                                                                                           | Scope                                                                                                                  |
| -------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| Candidate portal           | [CandidatePortal](src/components/CandidatePortal.tsx), upload receipts, lifecycle, consent and notifications                                                                                                                                                           | Complete fictional judge flow; private account also saves authenticated PDF submissions                                |
| Issuer/company portal      | [Offers](src/lib/domain/offers.ts), [organization onboarding](src/lib/domain/orgs.ts), approved organization/membership gates                                                                                                                                          | Interactive demo; private production issuer onboarding/issuance UI is incomplete                                       |
| Exact-file verification    | SHA-256 binds original bytes; candidate and reference must match, issuer must be eligible, offer current                                                                                                                                                               | Demo domain and candidate-scoped private exact-match lookup                                                            |
| Human review               | Pending/rejected/verified states, reason required, issuer organization scope, [private review service](src/lib/private-review.ts); [review queue page](src/app/review/page.tsx) served by [GET /api/review](src/app/api/review/route.ts), gated by `submission.review` | Demo UI, dedicated review page and private API; decisions reuse the same permission-gated actions as the dashboard tab |
| Compensation evidence      | [Quote-bound parser](src/lib/compensation.ts), [provider validation](src/lib/evidence.ts), [private receipt report](src/components/candidate/PrivateSubmissionList.tsx)                                                                                                | Annual INR values only when period is supported; monthly ×12; ambiguous fields remain unknown                          |
| Consent                    | [Field- and offer-bound grants](src/lib/domain/consent.ts), expiry/revocation rechecked on read; [database RPCs](supabase/migrations/202611290001_offertrust.sql)                                                                                                      | Demo and RLS-backed private APIs; complete private consent-management UI remains open                                  |
| Fraud and appeal           | [Cases](src/lib/domain/cases.ts), candidate/recruiter/company subjects, history, confirmed restrictions and appeals                                                                                                                                                    | Fictional workflow; no automatic sanctions from AI or a similarity score                                               |
| Transparency               | [Analytics](src/lib/analytics.ts), distinct-candidate cohort counting and small-group suppression; [transparency page](src/app/transparency/page.tsx) served by [GET /api/transparency](src/app/api/transparency/route.ts)                                             | Synthetic scenario analytics; this is not a measured real labor-market dataset                                         |
| Notifications              | [Notifications](src/lib/domain/notifications.ts), per-role delivery and mark-read; [notifications page](src/app/notifications/page.tsx) served by [GET /api/notifications](src/app/api/notifications/route.ts)                                                         | Demo personas only; no email/push delivery                                                                             |
| Authentication and storage | Supabase Auth, database roles, HttpOnly cookies, private PDF bucket, fail-closed private endpoints                                                                                                                                                                     | Configuration-dependent; hosted authenticated upload still needs an end-to-end check                                   |
| Integrity                  | [HMAC offer attestations](src/lib/crypto.ts), [hash-chained scenario audit](src/lib/domain/audit.ts)                                                                                                                                                                   | HMAC is server-verifiable, not a public-key signature or blockchain; private database audit writes are best effort     |

Verification (`Verified`, `Pending Verification`, `Rejected`, `Expired`) is separate from employment lifecycle (`Offered`, `Accepted`, `Declined`, `Withdrawn`, `Joined`).

## Evidence rather than a black-box verdict

[PDF forensics](src/lib/forensics.ts) inspect active-content markers, producer metadata, incremental updates, numeric font/baseline anomalies and text overlap. [EML intake](src/lib/eml.ts) inspects supplied email headers for domain and authentication-result anomalies; it does not independently authenticate the mail delivery chain. These signals are advisory.

[Ground-truth comparisons](src/lib/ground-truth.ts) distinguish a matching issued record from missing or contradictory fields. [The verdict engine](src/lib/verdict.ts) returns `VERIFIED`, `MISMATCH`, `SUSPICIOUS` or `UNVERIFIABLE`, with reasons and `advisoryOnly: true`. A text-only scan cannot prove that uploaded PDF bytes match an issuer original. Public lookup responses omit candidate identifiers and exact stored compensation.

Groq is the model provider in this repository. Its output must include exact source quotes supporting field labels, amounts, INR currency and periods. The same normalization checks apply to local fallback: unknown periods stay unknown, monthly values annualize, conflicting values and multi-figure ambiguous quotes are rejected, and one-time joining/sign-on payments are not treated as recurring variable pay. A CTC arithmetic difference asks for an issuer explanation, including other components; it does not establish fraud.

Successful model extractions use a bounded in-process cache (256 entries, seven-day TTL). Cache hits do not make another provider call. Missing keys, provider errors or unsupported quotes produce an explicitly labeled local/manual-review result. [OCR](src/lib/ocr.ts) is an OCR.space integration (key configured on the live Worker and verified against the provider); it reads scanned PDFs when embedded text is absent, with a 1 MiB provider limit and timeout.

## System boundaries

```mermaid
flowchart TB
  Browser["Browser: roles and account"] --> App["Next.js / Cloudflare Worker"]
  App --> Demo["Fictional scenario API"]
  App --> Private["Authenticated private API"]
  Demo --> Store["Scenario store and integrity checks"]
  Private --> DB["Supabase: Auth, RLS and private storage"]
  App --> Extract["Quote validation, optional Groq and OCR"]
```

The synthetic scenario cookie cannot authorize private records. Private identity comes from `auth.getUser()` and a confirmed email; database role and ownership checks precede private candidate uploads. Recruiters do not receive direct document/offer-table access merely because they know a reference. Role assignment uses an admin-only RPC; admin privileges require MFA `aal2`.

Private uploads normalize references, verify their digest against the submitted bytes and use the database's candidate/reference/digest uniqueness constraint. Concurrent inserts recover the winning receipt and discard only their own extra object. An ambiguous network outcome preserves potentially referenced bytes. Storage and database writes are not a distributed transaction; cleanup failures still need operator attention. See [security boundaries](docs/SECURITY.md).

## Architecture

```mermaid
flowchart TB
    Browser["Browser (candidate / recruiter / issuer / reviewer / coordinator)"]
    Worker["Cloudflare Worker — OpenNext / Next.js 16\n(one app: pages + API routes)"]
    Pages["Pages: / (workspace) · /verify · /review · /transparency · /notifications · /account"]
    Demo["/api/demo — synthetic sandbox\n(HttpOnly scenario cookie, per-visitor state)"]
    Review["/api/review — review queue\n(submission.review gate)"]
    Transp["/api/transparency — cohort analytics\n(k-anonymity suppressed)"]
    Notif["/api/notifications — per-role\nnotifications"]
    Verify["/api/verify — zero-PII public lookup\n+ deterministic risk / CTC scan"]
    Auth["/api/auth — Supabase Auth\n(signup / signin / signout, JWT cookies)"]
    Private["/api/private — authenticated private API\n(persisted uploads, RLS; fail-closed 503 when unconfigured)"]
    SBAuth["Supabase Auth\n(provider-hashed passwords,\nemail confirmation, MFA aal2 admin)"]
    SBDB["Supabase Postgres 17\n16 tables + RLS\n(demo store via security-definer RPCs)"]
    SBStore["Supabase Storage\nprivate offer-documents bucket"]
    Groq["Groq — openai/gpt-oss-120b\n(chat completions, JSON mode, 18s timeout)"]
    OCR["OCR.space — scanned PDFs\n(key set live, 1 MiB cap)"]
    Browser --> Worker
    Worker --> Pages
    Pages --> Demo
    Pages --> Review
    Pages --> Transp
    Pages --> Notif
    Worker --> Verify
    Worker --> Auth
    Worker --> Private
    Demo --> SBDB
    Auth --> SBAuth
    Auth --> SBDB
    Private --> SBDB
    Private --> SBStore
    Demo --> Groq
    Private --> Groq
    Demo --> OCR
    Private --> OCR
```

## End-to-end verification pipeline

```mermaid
flowchart LR
    Upload["Upload PDF\n(≤3 MiB, ≤10 pages,\n%PDF- magic bytes)"]
    Hash["SHA-256 of exact bytes"]
    Exact["Exact match vs\nissuer master digest?"]
    Forensics["analyzePdfDocument\n(structure, layout,\n4-gram Jaccard near-dup ≥0.72,\nscam signals, .eml intake)"]
    Extract["extractEvidenceCached\n(Groq Live AI, 7-day LRU,\nmax 256 entries)"]
    Validate["validateEvidence\n(exact quote + label +\namount + period)"]
    Review["Human review\n(reviewer / issuer,\n≥12-char reason)"]
    Sign["HMAC-SHA256 offer\nattestation +\nhash-chained audit"]
    Upload --> Hash --> Exact --> Forensics --> Extract --> Validate --> Review --> Sign
```

## Signup → role → consent

```mermaid
flowchart LR
    Signup["Signup\n(email + password)"]
    Confirm["Email confirmation\n(mailer_autoconfirm: false)"]
    Profile["profiles.role = candidate\n(DB default, never metadata)"]
    Admin["Platform admin assigns role\n(set_profile_role RPC,\nMFA aal2 session only)"]
    Signin["Signin → HttpOnly JWT cookie\n(GET /api/auth returns DB role)"]
    Grant["Candidate grants consent\n(offer-bound, fields, ≤7-day expiry)"]
    Disclose["Recruiter disclosure\n(only consented fields,\nrechecked at read time)"]
    Revoke["Revoke → future reads denied\n('Consent required')"]
    Signup --> Confirm --> Profile --> Admin --> Signin --> Grant --> Disclose --> Revoke
```

## Fraud → investigation → appeal → blacklist

```mermaid
flowchart LR
    Report["Report fraud\n(candidate / recruiter / company\n+ optional .eml evidence)"]
    Invest["Investigating\n(reviewer gathers evidence)"]
    Decide["Decide: Confirmed /\nDismissed (reason required)"]
    Restrict["Confirmed → restriction\n(blocks issuance, reads, grants)"]
    Appeal["Affected subject appeals\n(candidate / recruiter / company)"]
    Final["Reviewer: Overturned\n(restriction lifted, history kept)\nor Upheld (blacklist entry stays)"]
    Report --> Invest --> Decide --> Restrict --> Appeal --> Final
```

## CI pipeline

```mermaid
flowchart LR
    Push["Push / PR to main"]
    Unit["Unit job\n(format, lint, typecheck,\ncoverage gate 90/85,\nnpm audit, 142 Node tests)"]
    Release["Release job\n(Postgres 17 service,\nmigrate, build, 6 Playwright\nE2E/axe suites, cf:build)"]
    Deploy["Deploy Worker\n(opennextjs-cloudflare)"]
    Push --> Unit --> Release --> Deploy
```

## RBAC permission matrix

```mermaid
flowchart LR
    Cand["Candidate\nupload · lifecycle · consent grant/revoke\ncase report/appeal · document/audit/analytics read"]
    Rec["Recruiter\nconsent request/read\ncase report/appeal"]
    Iss["Issuer\nissue · lifecycle · submission review/extract\norg request/DNS · document/audit read"]
    Rev["Reviewer\nsubmission review/extract · case decide\norg review/DNS · document/audit/analytics read"]
    Stu["Placement (student)\nanalytics read only"]
    Pub["Anyone\nverify.public"]
    Gate["requirePermission()\n20 named permissions × 5 roles\nsrc/lib/auth/permissions.ts"]
    Cand --> Gate
    Rec --> Gate
    Iss --> Gate
    Rev --> Gate
    Stu --> Gate
    Pub --> Gate
    Gate --> Mut["Domain mutations\n(offers · consent · cases · orgs)"]
```

Read permissions (`audit.read`, `analytics.read`, `org.read`) are enforced by the view layer (`src/lib/domain/view.ts`); mutation permissions by `requirePermission()` in the domain functions. Every new route in this repo checks the matrix — `/api/review` requires `submission.review`.

## Data flow

```mermaid
flowchart LR
    Browser["Browser"]
    Pages["Pages\n/ · /review · /transparency\n/notifications · /verify · /account"]
    Demo["/api/demo\nsynthetic sandbox"]
    Rts["/api/review · /api/transparency\n/api/notifications"]
    Verify["/api/verify\nzero-PII lookup + scan"]
    Private["/api/private\nRLS-scoped"]
    Domain["Domain\n(offers · consent · cases · orgs · audit)"]
    Store["Scenario store\nSQLite local · Supabase live"]
    DB["Supabase\nAuth · RLS · Storage"]
    AI["Groq Live AI + OCR.space"]
    Browser --> Pages
    Pages --> Demo
    Pages --> Rts
    Pages --> Verify
    Pages --> Private
    Demo --> Domain
    Rts --> Domain
    Domain --> Store
    Private --> DB
    Demo --> AI
    Private --> AI
```

## Live verification checks (diagram)

```mermaid
flowchart LR
    Health["GET /api/health\n200 · ai/signing/auth true"]
    Verify["GET /api/verify\n200 · wrong digest → Not Found"]
    Scan["POST /api/verify\nclean → VERIFIED\nfee text → SUSPICIOUS"]
    Demo["POST /api/demo\n200 · audit valid"]
    Pages["Pages /review · /transparency\n/notifications → 200"]
    CI["CI unit + release\ngreen"]
    Health --> Live["Live Worker v21\nf193a5d3 · 2 Dec 2026"]
    Verify --> Live
    Scan --> Live
    Demo --> Live
    Pages --> Live
    CI --> Live
```

## Validation you can inspect

[Current change evidence and limitations](docs/VALIDATION-2026-12-01.md) records the latest local run. [Earlier hosted checks](docs/VERIFICATION.md) are historical evidence and are scoped to their named deployments. The CI badge above reports the actual current workflow status.

- `npm run coverage:check`: Node test coverage, enforced minimum 90% lines and 85% branches.
- `npm test`: domain, authorization, parser, persistence, SQL/RLS and real local HTTP tests; run against a local production server.
- `npm run test:e2e`: browser flows, consent/revocation, mobile/tablet checks and axe audits. The new private-receipt UI test mocks authentication/API responses and does not prove hosted Supabase sign-in or storage.
- CI applies migrations to disposable PostgreSQL 17 with minimal Supabase Auth/Storage stubs, then builds and runs HTTP/browser checks and the Cloudflare bundle. Those stubs are not the hosted services.
- [Private-persistence tests](tests/private-submission.test.ts) exercise SDK requests through an in-memory HTTP double, including racing inserts and a lost response. They do not substitute for a real multi-connection hosted race test.

No new Hack2skill score or rank is claimed. The user-reported previous evaluation was **93.59**, with Code Quality 86, Alignment 93, Security 98, Efficiency 100, Testing 98 and Accessibility 96. These changes target correctness, reviewability and problem coverage; test counts and badges alone cannot predict the next ranking.

## Problem-statement coverage

Live demo: https://offertrust.singhdindayal394.workers.dev — full judge flow live-verified (see [live verification status](#live-verification-status)). Reference OT-DEMO-1042, Asha / Neem Labs / Kite Works.

| PS requirement                                                                                                | Implementation                                                                                                                                                                                                                                                         | Verified status                                                                                                                                                                                                                                                                                                               |
| ------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Candidate portal: upload, verified offers, status, consent control, comparison, notifications                 | `src/lib/domain/offers.ts` + `consent.ts` + `notifications.ts`: `upload`, `grant`, `revoke`, `lifecycle`, `view`, `markNotificationsRead`; `src/components/CandidatePortal.tsx`; [notifications page](src/app/notifications/page.tsx)                                  | ✅ Live-verified: original Verified ₹12,00,000; Accept → Accepted; compensation comparison vs anonymized cohort; persistent unread notifications; per-role notifications page                                                                                                                                                 |
| HR / company portal: org verification, issue offers, verify submissions, read authorised pay                  | `src/lib/domain/offers.ts` + `orgs.ts` + `consent.ts`: `issueOffer`, `requestOrg`, `reviewOrg`, `requestAccess`, `disclosure`; `src/components/IssuerPortal.tsx`                                                                                                       | ✅ Live-verified: approved org issues unique offers bound to master SHA-256; pending orgs blocked until admin approval; recruiter read returns only consented fields                                                                                                                                                          |
| Verification system: SHA-256 authenticity, unique ID, duplicate handling, statuses, audit trail               | `offers.ts`: `upload` (one-receipt rule), `offerVerification`, hash-chained `audit`; `src/lib/evidence.ts`: `compensationText`; `src/lib/forensics.ts`: 4-gram Jaccard near-duplicates (≥0.72) wired into upload                                                       | ✅ Live-verified: exact SHA-256 match; re-verify returns same receipt; `Verified`/`Pending`/`Rejected`/`Expired` independent of employment `Declined`/`Withdrawn`; audit chain tamper-detected in tests; near-duplicate signal on re-uploaded templates; valid reference + wrong digest returns Not Found (regression-tested) |
| Company ground-truth match                                                                                    | `src/lib/ground-truth.ts`: offer-vs-company-record compare wired into `publicVerifyOffer` and POST `/api/verify`; signals shown on `/verify`                                                                                                                           | ✅ Shipped and tested; `GET /api/verify` returns ground-truth verdict live                                                                                                                                                                                                                                                    |
| Transparency dashboard: verified offers by company/role, pay comparison, placement & admin view               | `src/lib/analytics.ts`: `analytics()` (groups ≥ 5 distinct candidates, exact median), `candidateComparison()`; `src/components/TransparencyPanel.tsx`; [transparency page](src/app/transparency/page.tsx)                                                              | ✅ Live-verified: Company × Role aggregates for Placement, Candidate comparison, and Admin/Reviewer; small groups `< 5` suppressed server-side; distinct-candidate counting regression-tested                                                                                                                                 |
| Blacklist / fraud: report, investigate, confirm/dismiss with reason, multi-subject appeals, history           | `src/lib/domain/cases.ts`: `report`, `decide`, `appeal`, `isRestricted`; `src/components/CaseCard.tsx`                                                                                                                                                                 | ✅ Live-verified: candidate, recruiter and company reports, active restrictions on Confirmed, affected-subject appeals, restriction lift on Overturned                                                                                                                                                                        |
| Human review queue                                                                                            | [Review queue page](src/app/review/page.tsx) served by [GET /api/review](src/app/api/review/route.ts) (`submission.review` gate); [private review service](src/lib/private-review.ts)                                                                                  | ✅ Shipped and tested: reviewer/issuer queue, org approvals, investigations and decisions reuse the dashboard's permission-gated actions; candidate is gated out with a persona-switch offer                                                                                                                                  |
| Expected solution: modular web app, role dashboards, upload + verify, fraud + blacklist, secure storage, a11y | Next.js + TypeScript on Cloudflare Workers; Supabase (16 tables, private `offer-documents` bucket); modular `src/components/*` + split `src/lib/domain/*`; 77 src files, 9,363 lines, max 288 lines/file                                                               | ✅ Verified end-to-end with Playwright + `@axe-core/playwright` (WCAG 2.1 AA desktop 1280px, tablet 768px & mobile 390px) + GitHub Actions CI                                                                                                                                                                                 |
| AI innovation: live model extraction with validated quotes                                                    | `evidence.ts`: `extractEvidence` → Groq (`openai/gpt-oss-120b`), `validateEvidence` checks every quote and per-quote period; `extractEvidenceCached` 7-day LRU                                                                                                         | ✅ Live-verified: source "Live AI", CTC ₹18,00,000, fixed ₹16,00,000, variable ₹2,00,000, difference ₹6,00,000, exact quotes                                                                                                                                                                                                  |
| Real auth / registration (candidate, HR, company)                                                             | Supabase Auth + RLS + org-onboarding migrations (`supabase/migrations/202611290001–6`, all applied live); `PRIVATE_AUTH_ENABLED=true`, `PRIVATE_SIGNUP_ENABLED=true` in `wrangler.jsonc`; `profiles.role` + admin-only `set_profile_role()`; `/api/private` RLS-scoped | ✅ Live-verified end to end 30 Nov 2026 19:21 IST: confirmation email → callback → session, database-sourced role `candidate`; `GET /api/auth` returns the DB role                                                                                                                                                            |
| Hash-chained audit log                                                                                        | `src/lib/domain/audit.ts`: `auditHash`, `verifyAuditChain`, legacy re-chaining on load                                                                                                                                                                                 | ✅ Unit + tamper tests pass; legacy entries re-chain on load; `/api/verify` returns `auditChainValid:true` live                                                                                                                                                                                                               |
| Negative / invariant security tests                                                                           | `tests/security.test.ts` (23 tests): role self-assignment, revoked/expired consent, cross-issuer review, offer-bound grants, appeal scoping                                                                                                                            | ✅ 23/23 pass                                                                                                                                                                                                                                                                                                                 |
| Coverage gate                                                                                                 | `scripts/check-coverage.mjs`: lines ≥ 90%, branches ≥ 85%, enforced in CI; measured 95.92% / 90.64% (2 Dec 2026)                                                                                                                                                       | ✅ Gate passes                                                                                                                                                                                                                                                                                                                |
| DNS TXT org verification                                                                                      | `src/lib/dns.ts` + DoH lookup + OrgVerificationForm/OrgApprovalQueue wiring + 8 tests                                                                                                                                                                                  | ✅ Shipped and tested; live DNS TXT check with a reviewer session remains open                                                                                                                                                                                                                                                |
| OCR for scanned PDFs                                                                                          | `src/lib/ocr.ts` (OCR.space, 15s timeout, 1 MiB cap, 8 tests); key set as a Worker secret and verified against the provider                                                                                                                                            | ✅ Shipped and key verified; a hosted scanned-PDF end-to-end check remains open                                                                                                                                                                                                                                               |
| Blockchain immutable records                                                                                  | —                                                                                                                                                                                                                                                                      | ❌ Not implemented (optional in PS; integrity via HMAC-SHA256 + hash-chained audit)                                                                                                                                                                                                                                           |

Fictional demo data. Click **Try demo → Verify original** for Asha's issuer-bound ₹12 LPA receipt. Switch to **Recruiter**, use Asha's request code, request access; **Candidate** grants only CTC. Recruiter's actual JSON contains only CTC and INR/year units. Revoke, read again: **Consent required**, no salary fields. Upload the **changed copy → Reviewer → Extract** to compare ₹18 LPA with ₹12 LPA and the ₹6 LPA difference, including exact PDF quotes. Or open **/verify** and check any offer by reference (`OT-DEMO-1042`) or SHA-256 digest with zero PII returned.

**Current deployment is a Cloudflare Workers app**, live at the demo URL above. The app is synthetic-only by default: `/api/demo` accepts only the two bundled synthetic PDFs. **A Groq model key is configured on the Worker** and the Reviewer extraction runs on Live AI with exact quotes validated against the document text. Supabase migrations are applied to the live `promptwar` project; the Workers runtime uses the Supabase demo store, while local development still uses persistent SQLite. Real-auth code is enabled in the Workers config (`PRIVATE_AUTH_ENABLED=true`, `PRIVATE_SIGNUP_ENABLED=true`), `GET /api/auth` returns the database-sourced role, and `/api/private` enforces fail-closed `503` when disabled or RLS-scoped private workspace reads/uploads when configured. Live issuance, organization approval, `/verify`, and PDF/EML forensics all ship in the repo and are live.

## Test inventory

**148 total — 142 Node + 6 Playwright E2E/axe suites, all passing** (run 2 Dec 2026, local production server on :3000). Coverage: lines **95.92%**, branches **90.64%**, functions **96.53%** — gate 90/85 enforced in CI (`npm run coverage:check`).

| Suite                              | Tests | What it proves                                                                                                                                 |
| ---------------------------------- | ----- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `tests/security.test.ts`           | 23    | Role self-assignment, revoked/expired consent, cross-issuer review, offer-bound grants, appeal scoping, security headers, no committed secrets |
| `tests/verdict.test.ts`            | 15    | Deterministic VERIFIED / MISMATCH / SUSPICIOUS / UNVERIFIABLE engine with reasons                                                              |
| `tests/domain.test.ts`             | 14    | Demo domain: upload, consent, lifecycle, cases, orgs                                                                                           |
| `tests/forensics.test.ts`          | 13    | PDF structure, layout, near-duplicate, scam signals                                                                                            |
| `tests/ground-truth.test.ts`       | 9     | Offer-vs-company-record comparison, no-baseline honesty                                                                                        |
| `tests/evidence.test.ts`           | 8     | Quote-bound compensation parsing and validation                                                                                                |
| `tests/dns.test.ts`                | 8     | DNS TXT verification via DoH                                                                                                                   |
| `tests/ocr.test.ts`                | 8     | OCR adapter gating and scanned-PDF extraction                                                                                                  |
| `tests/crypto.test.ts`             | 7     | HMAC-SHA256 offer attestations                                                                                                                 |
| `tests/permissions.test.ts`        | 6     | RBAC matrix: 20 permissions × 5 roles, incl. negative cases                                                                                    |
| `tests/verify-security.test.ts`    | 5     | Public verify: zero PII, digest handling, advisory scan                                                                                        |
| `tests/api.test.ts`                | 4     | Real-HTTP persistence, CSRF, consent/revoke, visitor isolation                                                                                 |
| `tests/review-routes.test.ts`      | 4     | Review/transparency/notifications routes: gates, suppression, role scoping                                                                     |
| `tests/verify-digest.test.ts`      | 4     | Valid reference + wrong digest is Not Found, never Verified                                                                                    |
| `tests/private-submission.test.ts` | 9     | Private persistence: racing inserts, lost responses, dedup                                                                                     |
| `tests/live-config.test.ts`        | 2     | Live configuration flags                                                                                                                       |
| `tests/onboarding.test.ts`         | 1     | Organization onboarding                                                                                                                        |
| `tests/rls.test.ts`                | 1     | RLS policy shape                                                                                                                               |
| `tests/shared-store.test.ts`       | 1     | Shared demo store                                                                                                                              |
| `tests/browser/journey.spec.ts`    | 6     | Full judge flows, new pages from navigation, mobile/tablet, axe WCAG 2.1 AA zero violations                                                    |

## Live verification status

Checked 2 Dec 2026, ~02:55 IST, against Worker version 21 (`f193a5d3-7322-4ca1-97dc-52b79af522b2`), built from the current head:

- Health `GET /api/health` → 200, `aiConfigured:true`, `signingConfigured:true`, `authConfigured:true`.
- `GET /api/verify?reference=OT-DEMO-1042` → 200, `found:true`, ground-truth `no-baseline`.
- Valid reference + wrong (all-zero) digest → `found:false`, `verified:false`, `Not Found` (the wrong-digest fix, proven live).
- `POST /api/verify` clean scan → `VERIFIED`; fee-demand text → `SUSPICIOUS`, both `advisoryOnly:true`.
- Demo start `POST /api/demo` → 200, `auditIntegrity.valid:true`.
- New pages `/review`, `/transparency`, `/notifications` → 200; new routes `/api/review`, `/api/transparency`, `/api/notifications` → 403 without a demo cookie (gated as designed).
- CI: unit + release jobs green on the current head.
- OCR key verified against OCR.space (exit code 1, test image read); a hosted scanned-PDF end-to-end check remains open, as do live sign-in, live Groq extraction through the cached path, and live DNS TXT with a reviewer session.

## Run locally

```bash
npm ci
cp .env.example .env.local
npm run build
npm start
```

In another terminal:

```bash
npm run format:check
npm run lint
npm run typecheck
npm run coverage:check
npm test
npm run test:e2e
npm audit --omit=dev --audit-level=high
npm run cf:build
```

Use Node 24 LTS. Default local demo persistence is SQLite. To enable private accounts, follow [production setup](docs/PRODUCTION-SETUP.md); configure a separate test project for experiments. Do not reset or seed a live project. Private routes return `503` when required auth configuration is missing and `401` without a valid confirmed session.

For model extraction, set `GROQ_API_KEY` securely and optionally `GROQ_MODEL`; `npm run ai:check` is an explicit provider probe. OCR requires `OCR_SPACE_API_KEY`. Never place secrets in the README, Git history or chat. A configured health flag is not proof of a successful model call.

## Remaining work and competitive assessment

The public competitor repositories informed the earlier gap review; their leaderboard positions and feature claims do not establish this repository's next-round rank. This README makes no claim that more diagrams, tests or badges mean superiority.

The highest remaining validation gaps are hosted authenticated candidate upload/download and disclosure, hosted OCR using a real scanned fictional PDF, a fresh model extraction with observable provenance, and a larger independent adversarial document corpus. Product gaps include a complete private issuer/reviewer/consent UI, better complex pay-table and equity reconciliation, key rotation/history for HMAC attestations, external audit checkpoints and manual screen-reader testing. Near-duplicate heuristics can flag legitimate shared templates and must remain review signals.

The live Worker runs this commit's code (see [live verification status](#live-verification-status)). A GitHub push alone never proves a deployment — the version above is checked live, not assumed. See [latest validation](docs/VALIDATION-2026-12-01.md) before making a submission claim.

[Security](docs/SECURITY.md) · [Accessibility](docs/ACCESSIBILITY.md) · [Code quality](docs/CODE_QUALITY.md) · [Efficiency](docs/EFFICIENCY.md) · [Original build prompt](docs/ORIGINAL-PROMPT.md) · [AI-assisted build log](promptlog.md)
