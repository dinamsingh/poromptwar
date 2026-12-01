# Validation: private uploads and compensation evidence

Executed on 1 December 2026 using Node 24. Fictional local data only; no live database was seeded, reset or modified, and no production secret was read. The preceding main source was `1153589`, whose [CI run](https://github.com/dinamsingh/poromptwar/actions/runs/46526244485) passed. The final source `710aff1` passed its [own CI run](https://github.com/dinamsingh/poromptwar/actions/runs/46610376379).

## Actual local results

| Check                                              | Observed result                                                                                                                                                                                                                                  |
| -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `npm test`, against a local production Next server | 138 passed, zero failed/skipped, including four real local HTTP tests and SQL/RLS tests                                                                                                                                                          |
| `npm run coverage:check`                           | Passed: 95.92% lines, 90.64% branches, 96.53% functions; thresholds unchanged at 90/85                                                                                                                                                           |
| `npm run build`                                    | Passed                                                                                                                                                                                                                                           |
| `npm run cf:build`                                 | Passed; `.open-next/worker.js` created                                                                                                                                                                                                           |
| TypeScript / ESLint                                | Passed after correcting a test-double type and a JSX lint error                                                                                                                                                                                  |
| Prettier                                           | Passed                                                                                                                                                                                                                                           |
| `npm audit --omit=dev --audit-level=high`          | Zero vulnerabilities reported                                                                                                                                                                                                                    |
| Local Playwright                                   | Not executed successfully: bundled Chromium absent; official download was unavailable in this runtime, and the system Chromium launcher has no executable. No local browser or axe pass is claimed for this source. CI installs its own browser. |
| Existing hosted health endpoint                    | HTTP 200; synthetic-only, AI/signing/auth configured. This proves health/configuration only, not new-code deployment or provider extraction.                                                                                                     |

The 138-test local run preceded the final range/unsupported-unit guard; the follow-up pay suite (eight tests) and full coverage gate passed after that guard. Current main CI is authoritative for the final source.

The local HTTP tests run with an isolated scratch SQLite directory. The server and test processes must share a network namespace. Initial separate-process attempts could not connect; the successful run launched the server and tests together. The Node test scripts now use `node --import tsx --test`, avoiding the tsx CLI's extra IPC listener in constrained runtimes.

## Behaviors added and checked

- Five pay-evidence regression tests cover unknown versus explicit monthly/annual periods, lakh/crore conversion, zero pay, conflicting repeated terms, ambiguous multi-figure/multi-field quotes, unsafe numeric values, salary ranges, malformed grouping, unsupported numeric scales and currency-token boundary errors, one-time bonuses and unsupported provider claims, including cropped quotes that hide a range or scale. No model call is made by these tests.
- Five private-persistence regressions use the real Supabase SDK with an in-memory HTTP double: normalized retry, concurrent unique-conflict winner recovery, storage cleanup after known constraint failure, lookup outage, lost insert response, role denial and byte/digest mismatch. This is not a real hosted multi-connection race test.
- The private account refreshes saved submissions after upload, displays the actual receipt/status and renders source quotes plus annual arithmetic. The new browser scenario mocks auth/API responses; even a CI pass will validate UI behavior rather than hosted Supabase storage/sign-in.
- Candidate role checks precede multipart processing and protect the persistence function. Existing RLS boundaries remain unchanged. No database migration is required by this follow-up.

## Rollout and limitations

No new Worker deploy was performed during this follow-up. Automatic approval review rejected `wrangler whoami`, citing local Cloudflare authentication access without clear authorization for the repository task. The check was not retried or bypassed. Repository code/build work continued independently.

A GitHub push is not proof of Worker deployment. Confirm Cloudflare account authorization and deploy the reviewed source separately, then use authorized fictional identities to validate private upload, saved receipt/readback and storage access. Do not copy/reset production data to create a test environment.

Still open: full private issuer/reviewer/consent interfaces, hosted authenticated end-to-end checks, hosted scanned-PDF OCR, a fresh provider call with proven extraction provenance, an independent adversarial corpus, complex pay-table/equity reconciliation, signing-key history, independent audit checkpoints and manual screen-reader testing. Private audit writes remain best effort. Storage cleanup is compensating action, not a distributed transaction. No next-round score, rank or competitor superiority is asserted.

## Hosted CI evidence for the main change

[Run 46609204978](https://github.com/dinamsingh/poromptwar/actions/runs/46609204978) completed successfully on `c75e88d`. Both unit and release jobs passed, including formatting, lint, TypeScript, coverage, dependency audit, PostgreSQL 17 migration checks, Node/HTTP tests, the five browser/axe scenarios and the OpenNext Cloudflare build. Local browser startup remained unavailable, as recorded above; GitHub CI supplied the browser verification. The subsequent parser guards passed [run 46610376379](https://github.com/dinamsingh/poromptwar/actions/runs/46610376379) on `710aff1`: 138 Node tests, five Playwright scenarios, PostgreSQL migration checks, and the Cloudflare build passed. CI coverage was 95.87% lines and 90.51% branches. The live Worker has not been confirmed redeployed by this follow-up.
