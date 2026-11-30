# OfferTrust

**Continuing with Muse? Start with [MUSE-HANDOFF.md](MUSE-HANDOFF.md)** for the complete implementation state, final owner decisions, test evidence, blockers and ordered remaining work.

Production upgrade in progress: [operator setup and required access](docs/PRODUCTION-SETUP.md). A gated Supabase session/account foundation, approved company-onboarding database rules and Cloudflare Workers packaging/shared demo persistence are implemented. Workers build and local runtime journeys pass; private document/product routes remain closed pending further implementation and live service tests.

**[Public repository](https://github.com/dinamsingh/poromptwar)** — all 62 files published 29 Nov 2026 (text commit `fa239c40`, fixture PDFs `691bc07` / `d8b203a`).

**Live demo:** https://offertrust.singhdindayal394.workers.dev — verified working on 29 Nov 2026: the full 90-second judge flow passed end to end (Try demo → Verify original ₹12,00,000 → CTC-only consent grant and read → revoke → changed copy ₹18,00,000 with ₹6,00,000 difference → investigation confirm, appeal and dismiss), and the Reviewer extraction runs on **Live AI (Groq)** with exact quotes validated against the document text. The four Supabase migrations were applied to the live `promptwar` project on 29 Nov 2026 (16 tables + private `offer-documents` bucket); Supabase runtime secrets and the Groq key are set on the Worker.

## Problem-statement coverage

Live demo: https://offertrust.singhdindayal394.workers.dev — full judge flow live-verified 29 Nov 2026 (extension + cloud browser). Reference OT-DEMO-1042, Asha / Neem Labs / Kite Works.

| PS requirement                                                                                                | Implementation                                                                                                                                   | Verified status                                                                                                                                                      |
| ------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Candidate portal: upload, verified offers, status, consent control, comparison, notifications                 | `src/lib/domain.ts`: `upload`, `grant`, `revoke`, `lifecycle`, `view`, `markNotificationsRead`; `src/components/CandidatePortal.tsx`             | ✅ Live-verified: original Verified ₹12,00,000; Accept → Accepted; compensation comparison vs anonymized cohort; persistent unread notifications                     |
| HR / company portal: org verification, issue offers, verify submissions, read authorised pay                  | `domain.ts`: `issueOffer`, `requestOrg`, `reviewOrg`, `requestAccess`, `disclosure`; `src/components/IssuerPortal.tsx`                           | ✅ Live-verified: approved org issues unique offers bound to master SHA-256; pending orgs blocked until admin approval; recruiter read returns only consented fields |
| Verification system: SHA-256 authenticity, unique ID, duplicate handling, statuses, audit trail               | `domain.ts`: `upload` (one-receipt rule), `offerVerification`, `audit`; `src/lib/evidence.ts`: `compensationText`                                | ✅ Live-verified: exact SHA-256 match; re-verify returns same receipt; `Verified`/`Pending`/`Rejected`/`Expired` independent of employment `Declined`/`Withdrawn`    |
| Transparency dashboard: verified offers by company/role, pay comparison, placement & admin view               | `src/lib/analytics.ts`: `analytics()` (groups ≥ 5, exact median), `candidateComparison()`; `src/components/TransparencyPanel.tsx`                | ✅ Live-verified: Company × Role aggregates for Placement, Candidate comparison, and Admin/Reviewer; small groups `< 5` suppressed server-side                       |
| Blacklist / fraud: report, investigate, confirm/dismiss with reason, multi-subject appeals, history           | `domain.ts`: `report`, `decide`, `appeal`, `isRestricted`; `src/components/CaseCard.tsx`                                                         | ✅ Live-verified: candidate, recruiter and company reports, active restrictions on Confirmed, affected-subject appeals, restriction lift on Overturned               |
| Expected solution: modular web app, role dashboards, upload + verify, fraud + blacklist, secure storage, a11y | Next.js + TypeScript on Cloudflare Workers; Supabase (16 tables, private `offer-documents` bucket); modular `src/components/*`                   | ✅ Verified end-to-end with Playwright + `@axe-core/playwright` (WCAG 2.1 AA desktop & 390px mobile) + GitHub Actions CI                                             |
| AI innovation: live model extraction with validated quotes                                                    | `evidence.ts`: `extractEvidence` → Groq (`openai/gpt-oss-120b`), `validateEvidence` checks every quote and per-quote period                      | ✅ Live-verified: source "Live AI", CTC ₹18,00,000, fixed ₹16,00,000, variable ₹2,00,000, difference ₹6,00,000, exact quotes                                         |
| Real auth / registration (candidate, HR, company)                                                             | Supabase Auth + RLS + org-onboarding migrations (`supabase/migrations/202611290001–4`); `PRIVATE_AUTH_ENABLED=false`, `/api/private` returns 503 | ⚠️ Foundation ready, demo is synthetic: no real signup in the demo; personas switch inside a per-visitor sandbox cookie                                              |
| Blockchain immutable records                                                                                  | —                                                                                                                                                | ❌ Not implemented (optional in PS)                                                                                                                                  |

Fictional demo data. Click **Try demo → Verify original** for Asha’s issuer-bound ₹12 LPA receipt. Switch to **Recruiter**, use Asha’s request code, request access; **Candidate** grants only CTC. Recruiter’s actual JSON contains only CTC and INR/year units. Revoke, read again: **Consent required**, no salary fields. Upload the **changed copy → Reviewer → Extract** to compare ₹18 LPA with ₹12 LPA and the ₹6 LPA difference, including exact PDF quotes.

**Current deployment is a Cloudflare Workers app**, live at the demo URL above. The app is synthetic-only: no real candidate uploads or live company powers. **A Groq model key is configured on the Worker** and the Reviewer extraction runs on Live AI with exact quotes validated against the document text (verified on the deployed demo 29 Nov 2026). Supabase migrations are applied to the live `promptwar` project (29 Nov 2026); the Workers runtime uses the Supabase demo store, while local development still uses persistent SQLite. Authenticated onboarding, live issuance and organization approval are not shipped. Private routes return 503 even if Supabase keys are added.

[Full 90-second script and submission copy](docs/SUBMISSION.md) · [Prompt log (Codex + Muse)](promptlog.md) · [Actual check results and limitations](docs/VERIFICATION.md)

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
npx playwright install chromium
npm run test:e2e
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

## Supabase groundwork / genuine-data boundary

`supabase/migrations/202611290001_offertrust.sql` models profiles, organizations, approved memberships, issuer records, submissions, requests, grants, reports, appeals, restricted entries and audit events with foreign keys, indexes and RLS. Ordinary Supabase registration creates a candidate profile through an Auth trigger. Recruiters have no direct offer-table access; the security-definer disclosure RPC only returns allowed fields, checks revocation/expiry and writes an audit event. Direct table writes and audit forgery are denied. A restrictive private-bucket policy prevents broad existing policies from making offer PDFs client-readable.

For a new development Supabase project, set `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` and server-only `SUPABASE_SERVICE_ROLE_KEY`, link the Supabase CLI and apply:

```bash
supabase link --project-ref YOUR_PROJECT_REF
supabase db push
```

**This is schema groundwork, not an enabled private product.** Adding keys does not open `/api/private`. Live Auth UI/session integration, organization approval, issuer creation, arbitrary private PDF upload/streaming and storage cleanup need implementation plus real Supabase testing before genuine data is admitted. The existing schema is tested in a local PostgreSQL engine; deployed Supabase Auth/Storage/RLS checks are unrun. Do not deploy this as a service for real candidate data.

## Stable deployment

The current tunnel URL is checked, but is not durable hosting. Deploy the included Docker image on a persistent Node host/VPS, attach the volume and use an HTTPS reverse proxy. Serverless ephemeral filesystems and multiple replicas with separate SQLite files are unsupported. Database-backed rate limits are shared by all workers using the same file, not by disconnected replicas.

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
