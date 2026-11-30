# Code Quality

How the OfferTrust codebase is organized, what the gates enforce, and what is
still rough. Every number here is counted directly from `src/` and `tests/`; see
[README.md](../README.md) for the evaluation summary.

## Module map

All domain and UI modules under `src/` stay strictly within `<= 300` lines per
file (**65 TS/TSX files, 8,059 lines total, max file 288 lines**, enforced
automatically by `tests/verify-security.test.ts`):

| Module                                                           | Lines | Responsibility                                                     |
| ---------------------------------------------------------------- | ----- | ------------------------------------------------------------------ |
| `src/lib/domain.ts` (barrel)                                     | 18    | Re-exports `types`, `analytics`, `verify`, and domain modules      |
| `src/lib/domain/state.ts`                                        | 188   | Seed data, HMAC offer signing on seed, normalization, `Denied`     |
| `src/lib/domain/audit.ts`                                        | 75    | Hash-chained audit log (`audit`, `verifyAuditChain`)               |
| `src/lib/domain/notifications.ts`                                | 34    | Per-role notifications, mark-as-read                               |
| `src/lib/domain/offers.ts`                                       | 221   | Offer issuance, PDF forensics upload, lifecycle, submission review |
| `src/lib/domain/orgs.ts`                                         | 117   | Organization verification requests and review, DNS TXT recording   |
| `src/lib/domain/consent.ts`                                      | 206   | Access requests, consent grants, scoped disclosure, holding status |
| `src/lib/domain/cases.ts`                                        | 157   | Fraud reports (`.eml` support), decisions, appeals, visibility     |
| `src/lib/domain/verify.ts`                                       | 112   | Zero-PII public verification, audit/signature checks, ground-truth |
| `src/lib/domain/view.ts`                                         | 86    | Role-specific server projections with `auditIntegrity`             |
| `src/lib/dns.ts`                                                 | 104   | DNS-over-HTTPS TXT lookup, `offertrust-verification` marker        |
| `src/lib/ocr.ts`                                                 | 139   | Gated OCR.space adapter, embedded-first document text fallback     |
| `src/lib/ground-truth.ts`                                        | 170   | Company ground-truth offer/submission compare (advisory)           |
| `src/lib/evidence.ts`                                            | 247   | PDF text extraction, Groq extraction + 7-day LRU cache, validation |
| `src/lib/forensics.ts` + `scam-rules.ts` + `eml.ts`              | 518   | PDF structure/layout forensics, deterministic CTC math, EML parser |
| `src/lib/crypto.ts` + `http.ts` + `demo-actions.ts`              | 243   | Canonical JSON, HMAC-SHA256 signing, bounded HTTP readers/origin   |
| `src/lib/types.ts` + `analytics.ts` + `live-config.ts`           | 388   | Shared types, k-anonymity cohort metrics, production auth gating   |
| `src/components/OfferWorkspace.tsx` + `WorkspaceShell`           | 410   | Split workspace layout (269 + 141 lines), semantic nav, announcer  |
| `src/components/CandidatePortal.tsx` + `candidate/*`             | 629   | Split into coordinator (169) + OfferList, DocumentUpload, Consent  |
| `src/components/IssuerPortal.tsx` + `issuer/*`                   | 467   | Split into coordinator (201) + IssueOfferForm, OrgVerificationForm |
| `src/components/ReviewerPortal.tsx` + `reviewer/*`               | 527   | Split into coordinator (209) + SubmissionReviewCard, OrgApproval   |
| `src/app/api/demo`, `private`, `verify`, `auth`, `document/[id]` | 776   | Modular API handlers with shared Zod schemas and HTTP helpers      |

## Gates (all enforced in CI, unit + release jobs)

- `npm run format:check` — Prettier, whole repo.
- `npm run lint` — ESLint.
- `npm run typecheck` — `tsc --noEmit`, strict.
- `npm run coverage:check` — unit coverage gate: lines >= 90%, branches >= 85%
  (unit test suites; `tests/api.test.ts` and Playwright run against a
  live server separately).
- `npm test` — Node tests (domain, security, forensics, HTTP, Postgres RLS,
  evidence, live-config, onboarding, shared-store, verify-security, DNS,
  HMAC, ground-truth, OCR).
- `npm run test:e2e` — 4 Playwright suites (desktop + mobile + tablet + axe
  across landing, 5 workspace roles, `/verify`, and `/account`).
- `npm run cf:build` — OpenNext Cloudflare Workers build.
- `npm audit --omit=dev --audit-level=high` in CI (unit job).

## Conventions

- Errors that mean "not allowed" are `Denied`; validation failures are
  `Error`. HTTP routes map `Denied` to 403 and `Error` to 400.
- Only trusted database records supply roles; user metadata is never an
  authority for roles (see [SECURITY.md](SECURITY.md)).
- No test-count inflation: every test asserts a real behavior; counts are
  reported as run, not as written.
- No competitor code is copied anywhere in this repository; all code is
  original.

## Known rough edges

- CI runs two jobs (`unit` + `release` with a real Postgres 17 service);
  the release job's first GitHub Actions run is unverified until it happens.
  Postgres integration tests also execute against local PGlite.
- `src/lib/domain.ts` and `src/lib/types.ts` report low standalone line coverage
  in Node's test runner because pure type definitions and barrel re-exports
  contain no runtime branches.
