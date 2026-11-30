# Code Quality

How the OfferTrust codebase is organized, what the gates enforce, and what is
still rough. Every number here is counted from the repository; see
[README.md](../README.md) for the evaluation summary.

## Module map

The demo domain was one 842-line file (`src/lib/domain.ts`). It is now split
by concern under `src/lib/domain/`, with `src/lib/domain.ts` kept as a
12-line barrel that re-exports the previous import surface, so every existing
import from `@/lib/domain` keeps working.

| Module                            | Lines | Responsibility                                                     |
| --------------------------------- | ----- | ------------------------------------------------------------------ |
| `src/lib/domain.ts` (barrel)      | 12    | Re-exports `types`, `analytics`, and all domain modules            |
| `src/lib/domain/state.ts`         | 179   | Seed data, state normalization, `Denied`, issuer/validity helpers  |
| `src/lib/domain/audit.ts`         | 75    | Hash-chained audit log (`audit`, `verifyAuditChain`)               |
| `src/lib/domain/notifications.ts` | 34    | Per-role notifications, mark-as-read                               |
| `src/lib/domain/offers.ts`        | 214   | Offer issuance, upload/verification, lifecycle, submission review  |
| `src/lib/domain/orgs.ts`          | 90    | Organization verification requests and review                      |
| `src/lib/domain/consent.ts`       | 156   | Access requests, consent grants, scoped disclosure, revoke         |
| `src/lib/domain/cases.ts`         | 149   | Fraud reports, decisions, appeals, visibility rules                |
| `src/lib/domain/view.ts`          | 73    | Role-specific server projections                                   |
| `src/lib/evidence.ts`             | 192   | PDF text extraction, Groq extraction, quote validation             |
| `src/lib/live-config.ts`          | 41    | Production auth gating and origin allowlist                        |
| `src/lib/types.ts`                | 160   | Shared types (`State`, `AuditEntry`, roles, offers, grants, cases) |

Total TypeScript under `src/`: 4,874 lines. The largest files are UI
components, not domain logic: `src/components/CandidatePortal.tsx` (564
lines) is the remaining god component and the known next split; then
`ReviewerPortal.tsx` (398), `IssuerPortal.tsx` (383),
`OfferWorkspace.tsx` (369), `src/app/api/demo/route.ts` (326).

## Gates (all enforced in CI, single `verify` job)

- `npm run format:check` — Prettier, whole repo.
- `npm run lint` — ESLint.
- `npm run typecheck` — `tsc --noEmit`, strict.
- `npm run coverage:check` — unit coverage gate: lines ≥ 90%, branches ≥ 85%.
  Measured 30 Nov 2026: lines 98.96%, branches 86.58%, functions 89.47%
  (7 unit files; `tests/api.test.ts` and Playwright run separately against a
  live server and are not part of the coverage run).
- `npm test` — 48 Node tests (domain, HTTP, Postgres RLS, security,
  evidence, live-config, onboarding, shared-store) against a running server.
- `npm run test:e2e` — 3 Playwright journeys (desktop + mobile + axe).
- `npm run cf:build` — OpenNext Cloudflare Workers build.
- `npm audit --omit=dev --audit-level=high` in CI.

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

- `CandidatePortal.tsx` (564 lines) still mixes candidate, notification,
  comparison and upload UI; splitting it is the next quality task.
- CI is a single `verify` job; there is no separate release job with a real
  Postgres service yet (unit Postgres coverage comes from PGlite).
- The `src/lib/domain.ts` barrel shows 8.33% line coverage: Node's coverage
  counts `export *` re-export lines as uncovered. The barrel has no logic.
