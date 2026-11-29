# OfferTrust — complete handoff for Muse

Read this first, then `docs/ORIGINAL-PROMPT.md` in full. Continue from the existing code; do not restart the project. The owner has handed further implementation to Muse. This handoff preserves what actually works, what is unfinished, and the owner's final choices.

## Owner intent and final decisions

- Build a real production tool for **public multi-company signup**. The original task was a four-hour Hack2skill hackathon; the owner subsequently expanded the goal to production. The repository is still a synthetic working demo plus production foundations, **not a completed production service**.
- **Cloudflare Workers hosts frontend and backend together**, one application. The owner initially said Pages, then explicitly selected Workers after the full-stack compatibility discussion. Do not switch back to a static Pages export and lose server enforcement.
- **Supabase project:** `https://nerctqankzazczgpiaae.supabase.co`. Only the project URL was provided. No successful live connection, migrations or deployment have occurred.
- **Admin:** the owner supplied an email; it is stored only as `FIRST_ADMIN_EMAIL` in the local gitignored `.env.local`. Ask the owner again if working from another checkout. It is not an authorization rule. Verify the actual account UUID, email ownership and MFA before out-of-band admin provisioning. Never auto-elevate an account merely because its email matches configuration or signup metadata.
- Reply to the owner in **Hinglish**. Continue authorized milestones without asking for approval after each routine step. Request missing credentials privately; never ask for secrets in chat. Do not consume the owner's Hack2skill submission.
- The owner's latest request was to prepare this handoff and push all completed source to GitHub. No additional feature work should be inferred from preparing the handoff.

## Repository and publication

- Local workspace on this host: `/home/ubuntu/poromptwar`.
- Branch: `main`.
- Remote: `https://github.com/dinamsingh/poromptwar`.
- The public repository exists. Prior push attempts failed: `could not read Username for 'https://github.com'`. No GitHub credential was received in the earlier private cards. Verify the result of the current push rather than assuming publication.
- Baseline implementation commits before this handoff:
  - `dcd80c5`: working synthetic demo, tests and deployment instructions.
  - `cddb9a7`: evidence and credential blockers.
  - `b6b3b20`: gated Supabase authentication foundation.
  - `3cc2a35`: Workers runtime, shared persistence and organization-onboarding database rules.
- Final handoff commit will follow those commits. Use `git log -1` for its actual SHA. Do not force-push or discard someone else's remote work if the remote has changed.
- `/home/ubuntu/OfferTrust-source.zip` is a local source-archive fallback. Regenerate from current HEAD if needed: `git archive --format=zip HEAD -o /home/ubuntu/OfferTrust-source.zip`.

## What actually works now

### Synthetic judge experience

`src/app/page.tsx` is the role-based dashboard. A fresh visitor clicks Try demo, receives a random HttpOnly sandbox cookie, and can select fictional Candidate, Recruiter, Issuer, Reviewer, Placement or Other recruiter roles **only inside that sandbox**. Returning preserves state. Restart creates another scenario for that visitor. No live privileges come from this selector.

- Asha / Neem Labs / `OT-DEMO-1042` master: annual INR CTC 1,200,000, fixed 1,000,000, variable 200,000. An approved fictional issuer/master is seeded; this is not a general live issuance screen.
- Original upload verifies using actual server SHA-256, approved issuer/HR, candidate binding, reference, current validity and lifecycle. Salary is always taken from the issuer record.
- Repeat/concurrent uploads return one receipt. Database receipt uniqueness backs serialized local mutations or remote optimistic commits.
- A Kite Works recruiter requests using a candidate-provided code. No grant means generic Consent required. Candidate selects recipient, exact fields and expiry. CTC-only disclosure returns only status and `{ctc:{amount,currency,period}}`, no fixed/variable/PDF. Other recipient, expiry and revocation deny future salary reads. Candidate sees server-recorded request/disclosure/revocation history.
- Changed sample PDF contains annual CTC 1,800,000. It stays Pending Verification; the original receipt/master survive. Reviewer compares source values with exact salary quotes; code computes 600,000 discrepancy. No automatic fraud verdict.
- Reviewer can record a reason for human verification/rejection, open an investigation, dismiss or confirm with a reason. Candidate can appeal a confirmed candidate case; reviewer can overturn and lift its restriction, retaining history.
- A predefined aggregate cohort of five distinct fictional candidates is exposed through the Placement API; smaller groups are suppressed. This is static synthetic data, not a live analytics implementation or general privacy guarantee.
- Verification and employment lifecycle are separate labels. Candidate accepts/declines; issuer withdraws/marks joined via authorized transitions.

### Upload, file and AI boundaries

- Public demo accepts **only exact hashes of the two bundled fictional PDFs**. Extension, MIME, PDF signature, <=3 MiB streaming body limit, parser validity, <=10 pages and <=50,000 extracted characters are checked. Arbitrary/genuine PDFs are refused.
- `/api/document/[id]` verifies session, scenario and allowed role on every download. Recruiters cannot download even with CTC consent. Public `/samples` assets are intentionally fictional; they are not genuine private documents.
- Original files are `fixtures/issuer-original.pdf` and `fixtures/candidate-copy.pdf`; `fixtures/expected.json` is test-only. `src/lib/fixtures.generated.ts` embeds the exact sample bytes for Workers; hashes are calculated from those bytes at runtime. Tests prove equality to fixture files. Regenerate only when intentionally changing synthetic fixtures: `npm run fixtures:generate`.
- PDF extraction uses `unpdf`'s serverless PDF.js build. Only compensation lines are sent to the model, <=4,000 characters. Personal identifiers/reference are excluded from this input for the bundled files.
- A real server-side OpenAI Responses API structured-output integration exists in `src/lib/evidence.ts`; default model is `gpt-4.1-mini`. Exact quotes, field labels, currency, explicit period and numeric support are validated; monthly annualization is labeled. The model has no tools or authority to modify verification/fraud decisions.
- **No OpenAI key was received and no successful real model call was run.** Current extraction is explicitly `Local text • manual review`. Never describe it as live generative AI. Missing key, invalid quote, provider error or 18-second timeout returns truthful manual review and preserves the issuer master/submission. Quotas: six extractions per scenario plus a shared daily cap (default 100).
- Sensitive API responses are private/no-store; salary is not placed in localStorage or URLs. Revocation stops future disclosures, not copies/screenshots already obtained.

## Architecture and file map

| Area                           | Source / behavior                                                                                                                                                                                 |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| UI                             | `src/app/page.tsx`, `src/app/globals.css`                                                                                                                                                         |
| Demo API and validated actions | `src/app/api/demo/route.ts`                                                                                                                                                                       |
| Business engine                | `src/lib/domain.ts`; **currently contains fictional IDs/single-offer State**. Do not reuse its demo role field as a live identity source.                                                         |
| Store selector                 | `src/lib/store.ts`; async wrapper, explicit `DEMO_STORE_BACKEND`                                                                                                                                  |
| Local store                    | `src/lib/store-local.ts`; SQLite `.data/offertrust.sqlite`, WAL, transaction, unique receipt index. Node development/demo only.                                                                   |
| Shared store                   | `src/lib/store-supabase.ts`; service-only Postgres RPCs, version/CAS retries. Mutation callbacks must remain synchronous and side-effect-free; no network/quota calls inside retryable callbacks. |
| PDF/model                      | `src/lib/evidence.ts`, `src/lib/fixtures.generated.ts`                                                                                                                                            |
| Private file route             | `src/app/api/document/[id]/route.ts`; currently synthetic scenario files only                                                                                                                     |
| Auth UI/API                    | `/account`, `/api/auth`, `/auth/callback`                                                                                                                                                         |
| Supabase session client        | `src/lib/supabase/server.ts`, `config.ts`, `src/lib/live-config.ts`                                                                                                                               |
| Private product endpoint       | `src/app/api/private/route.ts` — **always returns 503**, even if credentials are set. Must be implemented, not simply opened.                                                                     |
| Workers packaging              | `open-next.config.ts`, `wrangler.jsonc`, `npm run cf:build`                                                                                                                                       |
| Provider probes                | `scripts/check-supabase.ts`, `scripts/check-ai.ts`                                                                                                                                                |
| Local RPC harness              | `scripts/mock-supabase.ts` — deliberately fictional loopback gateway, not actual Supabase                                                                                                         |

Use integer annual INR internally. Keep candidate, organization, membership, issued offer, submission, grant, report, appeal, restriction and audit distinguishable in the live schema. One Supabase database is intended for the live tables and server-only demo tables.

### Auth foundation (gated and not live-verified)

- Official `@supabase/ssr` with HttpOnly cookies, `auth.getUser()` for a provider-verified session, confirmed-email check, signin/signout and optional candidate signup.
- Signup payload cannot supply trusted roles. Database Auth trigger creates only a profile.
- `PRIVATE_AUTH_ENABLED=false` and `PRIVATE_SIGNUP_ENABLED=false` by default. Public signup is the desired release behavior, but enabling flags before staging checks is not a fix for missing product logic.
- Runtime-only `SUPABASE_URL` / `SUPABASE_PUBLISHABLE_KEY` take precedence over legacy `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_ANON_KEY`. Service/model keys are never public variables.
- Exact configured origin allowlist, bounded body, generic auth errors and shared server-only Postgres rate limits. Limiter/provider unavailability denies auth attempts.
- Fixed canonical auth callback destination; no user-supplied redirect target. Real confirmation delivery, cross-browser confirmation, session refresh, password recovery and logout behavior need staging tests.

### Migrations (apply in order, after inspecting the target database)

1. `202611290001_offertrust.sql`: normalized domain tables, FK/indexes/RLS, private bucket guard, candidate trigger, request/grant/revoke/scoped disclosure RPCs. Recruiters cannot directly SELECT complete offer rows even with salary consent. Direct ordinary audit/table writes are denied.
2. `202611290002_server_rate_limits.sql`: atomic quotas, callable only by backend `service_role`.
3. `202611290003_organization_onboarding.sql`: server-only private-upload receipts; only owned, clean-scanned evidence referencing an actual private storage object supports an application. Company and applicant membership start pending. Reasoned admin review approves only the applicant membership. Self-approval is denied. `is_admin()` requires trusted Auth JWT `aal2` MFA. App MFA enrollment/login UX still needs implementation/testing.
4. `202611290004_shared_demo_store.sql`: persistent server-only fictional scenarios and receipt uniqueness; versioned atomic saves, seven-day expiry. Anonymous and authenticated clients cannot access these tables/RPCs directly.

**None was applied to the supplied live project.** API/service keys alone do not provide a generic DDL endpoint. Use operator-authenticated Supabase CLI/database access or SQL Editor after inspecting existing schema/data. Do not overwrite an existing database blindly. The production private bucket intentionally has no client download/write policy; its restrictive guard prevents broad unrelated policies from exposing it. Build authorized server upload/streaming paths rather than adding a blanket client policy.

## Actual verification evidence

Latest recorded checks on code through `3cc2a35`:

- `npm test`: **16/16 passed**, including actual Node HTTP routes, real fixture parsing, domain authorization, PostgreSQL RLS/RPC tests via PGlite, org approval/MFA isolation and shared-store conflict/uniqueness rollback tests.
- `npm run test:e2e`: two Chromium journeys cover original/retry, consent/CTC JSON, revoke/fresh read, changed PDF evidence, persistence, keyboard entry and 390px mobile overflow/visitor isolation.
- Actual local **workerd** against the fictional Postgres RPC harness: **3/3 HTTP integration tests and 2/2 browser journeys passed**. This verifies runtime compatibility and remote-adapter transport, **not deployed Supabase Auth/Storage correctness**.
- Production `next build`, `npm run cf:build`, lint, typecheck and formatter passed.
- `wrangler deploy --dry-run` passed: approximately 9,901.83 KiB uncompressed / 2,075.18 KiB gzip. Dry-run is not a Cloudflare deployment; account CPU/plan quotas remain unverified.
- Earlier temporary public-tunnel Node deployment also passed HTTP/browser journeys. Do not substitute that historical demo URL for a stable Workers production URL.
- `npm run supabase:check` currently exits 2 (missing credentials). `npm run ai:check` currently exits 2 (missing model key). No real user/SMTP/MFA/storage/provider calls were accepted as passed.

Do not rerun or claim checks merely from this document; preserve pass/failed/unrun distinctions when you make new changes. Older README/verification records describe earlier milestones; this handoff and the final section of `docs/PRODUCTION-SETUP.md` explain the latest topology.

## Run / reproduce

Node 24 LTS, npm. Use a separate checkout or test-only environment when adding real keys: the local Workers harness must never accidentally call real providers.

```bash
npm ci
cp .env.example .env.local
# Local fictional demo uses DEMO_STORE_BACKEND=sqlite.
npm run build
npm start
```

In another terminal:

```bash
npm run lint
npm run typecheck
npm run format:check
npm test
npx playwright install chromium
npm run test:e2e
```

For actual workerd (separate terminals; no real model key in this harness):

```bash
npm run cf:build
npx tsx scripts/mock-supabase.ts
```

```bash
npx wrangler dev --ip 127.0.0.1 --port 8787 \
  --var APP_ORIGIN:http://localhost:8787 \
  --var SUPABASE_URL:http://127.0.0.1:54329 \
  --var SUPABASE_SERVICE_ROLE_KEY:test-only-service-key
```

```bash
TEST_URL=http://localhost:8787 npx tsx --test tests/api.test.ts
TEST_URL=http://localhost:8787 npm run test:e2e
```

The visible service key above is a deliberately invalid test value recognized only by the loopback harness. Never deploy `scripts/mock-supabase.ts` or treat it as a real authentication provider.

### Current host only

- The Node synthetic demo was installed as user service `offertrust.service`; `systemctl --user status offertrust.service` inspects it. Its Node binary path/workspace are specific to this machine.
- The temporary tunnel was `https://participants-football-prostate-assured.trycloudflare.com`; availability depends on its host/process. The handoff-time HTTP check returned **530**, so it must currently be treated as unavailable. Verify it afresh. It is not a permanent deployment or proof of production readiness.
- Local workerd and mock RPC test processes were stopped after tests. Start them with the commands above if needed.
- `.env.local`, `.data`, `.dev.vars*`, `.open-next`, `.wrangler`, node_modules and test reports are not in Git. Do not copy local private config into a public handoff or commit it.

## Credentials and owner actions still needed

No key/token/password was received in the prior private cards; they expired. Never ask the owner to paste secrets into chat.

| Need                                     | Purpose / restriction                                                                                    |
| ---------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| Supabase publishable/anon key            | Session/Auth client; preferred env `SUPABASE_PUBLISHABLE_KEY`                                            |
| Supabase secret/service-role key         | Server-only scoped operations/storage; `SUPABASE_SERVICE_ROLE_KEY`                                       |
| Authenticated migration access           | Supabase CLI/database connection or operator SQL Editor; service key is not DDL access                   |
| Cloudflare Account ID + scoped API token | Workers deployment; selected account, Workers Scripts:Edit + Account Settings:Read for current bindings  |
| GitHub repo contents-write access        | Push this repo; fine-grained token limited to `dinamsingh/poromptwar`, not an account password           |
| OpenAI API key                           | Real synthetic model calls and provider cap                                                              |
| SMTP/sender setup in Supabase            | Verified sender/domain, email confirmation/recovery delivery; keep SMTP credentials in provider settings |
| Stable canonical origin                  | Configure actual Workers/custom-domain URL in `APP_ORIGIN`, `AUTH_SITE_URL` and provider redirects       |
| Operational decisions                    | Budget/Workers plan, countries, retention/deletion, expected scale and support/incident ownership        |

Custom domain is optional for an initial stable workers.dev deployment. No provider purchase, paid-plan change, DNS mutation or actual Cloudflare deployment has occurred.

## Remaining implementation — priority order

1. **Connect and inspect staging safely.** Inspect current project/schema first, apply migrations via authorized access, configure SMTP/email confirmation/allowed redirects, run `supabase:check`. Do not enable real document intake on a credential-only health probe.
2. **Complete public Auth/onboarding.** Signup/email confirmation/session refresh/recovery, abuse/CAPTCHA controls appropriate to public signup, MFA enrollment/challenge for admins, secure first-admin UUID provisioning. Owner chose public signup, not automatic company privileges.
3. **Finish company/HR screens and APIs.** Hook verified sessions to the tested org RPCs. Implement private evidence upload/scanning so server receipts can legitimately become Clean. Build admin queue, reason display, additional HR membership requests, approvals/revocations and tenant-scoped reads. SQL groundwork alone is not this feature's UI/product completion.
4. **Implement live issuer/candidate offer product.** Issuer creation UI/API, exact original bytes/private storage, candidate binding/ref/validity/compensation, generic candidate upload, server hashes and idempotency, audit/file-write consistency and orphan cleanup. Auth must come from verified session and trusted memberships. Current demo `State` has hardcoded Asha/Neem IDs and cannot simply be opened to real accounts.
5. **Connect live consent and file access.** Wire named-recipient request/grant/read/revoke RPCs into authenticated dashboards, exact projection/expiry checks on every read, private streaming with fresh authorization, no full salary record to recruiter UI. Reuse/refactor business invariants carefully; do not regard the demo and unfinished live endpoints as already sharing a finished product engine.
6. **Complete general investigations/appeals.** Live private evidence, tenant-specific reviewer queue, candidate/recruiter/company subjects, reasoned decisions, restriction enforcement and appeal outcomes. The demo's complete appeal path is candidate-specific; it is not a generic production multi-subject moderation system. Investigations or different hashes must not automatically blacklist anyone.
7. **Prove real AI execution.** Configure key/cap, run both actual synthetic PDFs through `ai:check`, validate quotes/period/amounts, preserve manual review on failures, then test live reviewer integration. No model determines fraud or changes master amounts.
8. **Complete real aggregate analytics.** Current cohort is fixed fictional seed. Design meaningful live cohort suppression/aggregation without an offer directory or individual leakage; do not call the five-person demo threshold a general privacy guarantee.
9. **Verify actual cloud deployment.** Apply remote secrets/config and shared-store schema, deploy with `cf:deploy`, verify actual Workers URL with independent test sessions, RLS + direct data API + Storage authorization, expiry/revoke/downloads, model timeout, mobile and keyboard. Keep real data closed until this passes.
10. **Production operations and review.** Worker-enforced arbitrary-PDF resource bounds/scanning, retention/deletion, backups AND restore of database/storage, monitoring without sensitive logs, alerting, rollback, quota/cost tests, vulnerability/dependency and independent access/security review, accessibility review. No uptime/compliance/fraud-accuracy claims without evidence.

## Non-negotiable boundaries

- Do not enable `/api/private` by deleting its 503 gate without implementing and testing the actual authorized paths.
- Do not make buckets public, grant ordinary table writes, expose service/model keys, trust role metadata, or disable MFA/RLS/email confirmation to make the app appear to work.
- Do not deploy local SQLite as distributed Workers persistence. `wrangler.jsonc` deliberately selects the Supabase driver. CAS mutation callbacks must not contain external side effects.
- Do not turn the fictional persona switch into live membership selection.
- Do not send genuine PDFs to public demo paths or include them in the generated fixture module.
- Do not claim a live model call, live Supabase test, cloud deployment or successful GitHub push unless it actually succeeded.
- Preserve the owner's final Hack2skill submission for the owner. Update submission copy only with verified features; existing copy explicitly says the model key is missing.

## Suggested first instruction to Muse

> Read MUSE-HANDOFF.md and docs/ORIGINAL-PROMPT.md in full. Continue this repository toward a public multi-company OfferTrust product on one Cloudflare Workers app backed by the supplied Supabase project. Preserve the functioning isolated synthetic demo, verify recorded checks, inspect the live schema before migrations, and obtain missing credentials privately. Complete verified-session onboarding, approved org/HR workflows, private issuer/candidate documents, consent/revocation and human review with real service integration tests. Keep genuine-data routes closed until the actual authorization/storage checks pass. Do not represent local text extraction as live AI or submit to Hack2skill. Report in Hinglish and do not restart the project.
