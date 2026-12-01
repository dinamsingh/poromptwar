# OfferTrust

[![CI](https://github.com/dinamsingh/poromptwar/actions/workflows/ci.yml/badge.svg)](https://github.com/dinamsingh/poromptwar/actions/workflows/ci.yml)
[![TypeScript strict](https://img.shields.io/badge/TypeScript-strict-blue)](tsconfig.json)
[![Coverage gate](https://img.shields.io/badge/coverage_gate-90%25_lines_%2F_85%25_branches-brightgreen)](scripts/check-coverage.mjs)
[![RLS](https://img.shields.io/badge/private_data-Postgres_RLS-blue)](supabase/migrations/202612010006_harden_rls_and_role_rpc.sql)
[![Consent](https://img.shields.io/badge/consent-field_scoped-blue)](src/lib/domain/consent.ts)
[![Pay evidence](https://img.shields.io/badge/pay_evidence-quote_bound-blue)](tests/evidence.test.ts)
[![Accessibility checks](https://img.shields.io/badge/accessibility-axe_checked-blue)](tests/browser/journey.spec.ts)
[![Validation](https://img.shields.io/badge/validation-results_%26_limits-blue)](docs/VALIDATION-2026-12-01.md)

OfferTrust helps candidates and recruiters check recruitment offer letters against issuer records, review suspicious documents and share compensation only with candidate consent. A changed file or unusual salary is a reason to investigate; it does not automatically prove fraud.

**[Open the live app](https://offertrust.singhdindayal394.workers.dev)** · **[Public verification](https://offertrust.singhdindayal394.workers.dev/verify)** · **[Private account](https://offertrust.singhdindayal394.workers.dev/account)** · **[Judge walkthrough](docs/SUBMISSION.md)**

## Try the problem end to end

The public demo uses fictional candidates and organizations. No credentials are required. Its server accepts only the bundled synthetic PDF fixtures.

**Account clarification:** The role tabs are fictional demo personas, not real shared login accounts. The separate `/account` page implements Supabase email/password signup and sign-in when configured; an email-confirmed candidate account was historically tested, but no reusable judge account or credentials have been verified or provided. Hosted private-upload end-to-end validation remains open. The latest repository changes are not confirmed deployed to the live Worker.

1. Choose **Try demo → Verify original**. The original ₹12,00,000 letter matches its issuer record; retrying produces the same receipt.
2. As **Recruiter**, request access using the candidate's code. As **Candidate**, grant only CTC. The recruiter response contains only the consented fields.
3. Revoke the grant and read again. Future disclosure is denied.
4. Upload the changed ₹18,00,000 copy, then use **Reviewer → Extract**. Compare the extracted figures and exact quotes with the issuer's ₹12,00,000 record; investigate the discrepancy.
5. File a report, record a reasoned decision, and exercise an affected subject's appeal. Restriction and verification are separate from offer lifecycle states.
6. Open **Placement** for company/role aggregates. Groups with fewer than five distinct candidate contributors stay suppressed.

Public reference: `OT-DEMO-1042`. The [submission script](docs/SUBMISSION.md) includes the detailed flow.

## What is implemented, and where

| Hackathon need             | Code and observable behavior                                                                                                                                            | Scope                                                                                                              |
| -------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| Candidate portal           | [CandidatePortal](src/components/CandidatePortal.tsx), upload receipts, lifecycle, consent and notifications                                                            | Complete fictional judge flow; private account also saves authenticated PDF submissions                            |
| Issuer/company portal      | [Offers](src/lib/domain/offers.ts), [organization onboarding](src/lib/domain/orgs.ts), approved organization/membership gates                                           | Interactive demo; private production issuer onboarding/issuance UI is incomplete                                   |
| Exact-file verification    | SHA-256 binds original bytes; candidate and reference must match, issuer must be eligible, offer current                                                                | Demo domain and candidate-scoped private exact-match lookup                                                        |
| Human review               | Pending/rejected/verified states, reason required, issuer organization scope, [private review service](src/lib/private-review.ts)                                       | Demo UI and private API; private review queue UI remains incomplete                                                |
| Compensation evidence      | [Quote-bound parser](src/lib/compensation.ts), [provider validation](src/lib/evidence.ts), [private receipt report](src/components/candidate/PrivateSubmissionList.tsx) | Annual INR values only when period is supported; monthly ×12; ambiguous fields remain unknown                      |
| Consent                    | [Field- and offer-bound grants](src/lib/domain/consent.ts), expiry/revocation rechecked on read; [database RPCs](supabase/migrations/202611290001_offertrust.sql)       | Demo and RLS-backed private APIs; complete private consent-management UI remains open                              |
| Fraud and appeal           | [Cases](src/lib/domain/cases.ts), candidate/recruiter/company subjects, history, confirmed restrictions and appeals                                                     | Fictional workflow; no automatic sanctions from AI or a similarity score                                           |
| Transparency               | [Analytics](src/lib/analytics.ts), distinct-candidate cohort counting and small-group suppression                                                                       | Synthetic scenario analytics; this is not a measured real labor-market dataset                                     |
| Authentication and storage | Supabase Auth, database roles, HttpOnly cookies, private PDF bucket, fail-closed private endpoints                                                                      | Configuration-dependent; hosted authenticated upload still needs an end-to-end check                               |
| Integrity                  | [HMAC offer attestations](src/lib/crypto.ts), [hash-chained scenario audit](src/lib/domain/audit.ts)                                                                    | HMAC is server-verifiable, not a public-key signature or blockchain; private database audit writes are best effort |

Verification (`Verified`, `Pending Verification`, `Rejected`, `Expired`) is separate from employment lifecycle (`Offered`, `Accepted`, `Declined`, `Withdrawn`, `Joined`).

## Evidence rather than a black-box verdict

[PDF forensics](src/lib/forensics.ts) inspect active-content markers, producer metadata, incremental updates, numeric font/baseline anomalies and text overlap. [EML intake](src/lib/eml.ts) inspects supplied email headers for domain and authentication-result anomalies; it does not independently authenticate the mail delivery chain. These signals are advisory.

[Ground-truth comparisons](src/lib/ground-truth.ts) distinguish a matching issued record from missing or contradictory fields. [The verdict engine](src/lib/verdict.ts) returns `VERIFIED`, `MISMATCH`, `SUSPICIOUS` or `UNVERIFIABLE`, with reasons and `advisoryOnly: true`. A text-only scan cannot prove that uploaded PDF bytes match an issuer original. Public lookup responses omit candidate identifiers and exact stored compensation.

Groq is the model provider in this repository. Its output must include exact source quotes supporting field labels, amounts, INR currency and periods. The same normalization checks apply to local fallback: unknown periods stay unknown, monthly values annualize, conflicting values and multi-figure ambiguous quotes are rejected, and one-time joining/sign-on payments are not treated as recurring variable pay. A CTC arithmetic difference asks for an issuer explanation, including other components; it does not establish fraud.

Successful model extractions use a bounded in-process cache (256 entries, seven-day TTL). Cache hits do not make another provider call. Missing keys, provider errors or unsupported quotes produce an explicitly labeled local/manual-review result. [OCR](src/lib/ocr.ts) is an optional OCR.space integration, with a 1 MiB provider limit and timeout; no configured OCR means no claim that scanned documents were read.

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

## Validation you can inspect

[Current change evidence and limitations](docs/VALIDATION-2026-12-01.md) records the latest local run. [Earlier hosted checks](docs/VERIFICATION.md) are historical evidence and are scoped to their named deployments. The CI badge above reports the actual current workflow status.

- `npm run coverage:check`: Node test coverage, enforced minimum 90% lines and 85% branches.
- `npm test`: domain, authorization, parser, persistence, SQL/RLS and real local HTTP tests; run against a local production server.
- `npm run test:e2e`: browser flows, consent/revocation, mobile/tablet checks and axe audits. The new private-receipt UI test mocks authentication/API responses and does not prove hosted Supabase sign-in or storage.
- CI applies migrations to disposable PostgreSQL 17 with minimal Supabase Auth/Storage stubs, then builds and runs HTTP/browser checks and the Cloudflare bundle. Those stubs are not the hosted services.
- [Private-persistence tests](tests/private-submission.test.ts) exercise SDK requests through an in-memory HTTP double, including racing inserts and a lost response. They do not substitute for a real multi-connection hosted race test.

No new Hack2skill score or rank is claimed. The user-reported previous evaluation was **93.59**, with Code Quality 86, Alignment 93, Security 98, Efficiency 100, Testing 98 and Accessibility 96. These changes target correctness, reviewability and problem coverage; test counts and badges alone cannot predict the next ranking.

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

The latest repository changes are separate from deployment: a GitHub push and a healthy old Worker do not prove the new code is live. See [latest validation](docs/VALIDATION-2026-12-01.md) before making a submission claim.

[Security](docs/SECURITY.md) · [Accessibility](docs/ACCESSIBILITY.md) · [Code quality](docs/CODE_QUALITY.md) · [Efficiency](docs/EFFICIENCY.md) · [Original build prompt](docs/ORIGINAL-PROMPT.md) · [AI-assisted build log](promptlog.md)
