# Production rollout — operator setup

Status: deployed 29 Nov 2026 — four migrations applied to the live `promptwar` Supabase project (16 tables + private `offer-documents` bucket), Supabase publishable/service keys and the Groq key set as Worker secrets, and the Workers demo live-verified end to end. Migration 0005 (`profiles.role` + admin-only `set_profile_role`) ships in this repo and is validated against real Postgres semantics in `tests/rls.test.ts`; it is NOT yet applied to the live project — apply it via authenticated CLI/SQL-editor access before relying on database roles. The app falls back to the candidate role until then. Existing public deployment is fictional-only. No genuine PDFs should be admitted until staging authorization/storage/restore tests pass.

## Needed from the owner

1. **Launch scope:** invite-only pilot or public signup; initial admin email; operating countries; approximate companies/users at launch; retention requirements. Confirmed launch scope: public multi-company signup. Company and HR privileges still require platform-admin approval.
2. **Supabase development/staging project:** create a project and retain its database password privately. Supply project URL, anon/publishable client key and server-only service-role key through the private secret card or hosting secret settings, never a chat message. Do not give the application your Supabase account password. Production must use a separate project before real-data launch.
3. **Hosting and domain:** name of the hosting provider/account you already have, desired domain/subdomain, and access through an appropriate connected service or scoped private credential. No provider purchase or paid-plan change will be made without instruction. A stable HTTPS origin is required for auth redirects.
4. **GitHub:** repository contents-write access for `dinamsingh/poromptwar`, preferably a fine-grained token limited to that repository. Current local commits have not been pushed because no GitHub authentication is available.
5. **AI:** server-side `GROQ_API_KEY` for the Groq chat-completions integration (model `openai/gpt-oss-120b`). Set a provider billing/usage cap appropriate to your budget. The app's own quotas do not replace provider spending controls. Groq is the only live model provider; there is no OpenAI integration anywhere in the app.
6. **Email:** configure custom SMTP in Supabase Auth using a sender domain you control. Supply the sender address and verify provider DNS records. SMTP credentials belong in Supabase's settings, not the browser or repository. Default Supabase mail is not a production delivery solution.

## Supabase staging setup

Apply migrations using the Supabase CLI with operator-authenticated access:

```bash
supabase link --project-ref YOUR_STAGING_PROJECT_REF
supabase db push
```

- Enable email confirmation. Use the default PKCE-compatible confirmation redirect flow to `/auth/callback`; do not disable confirmation to make a test pass.
- Set Auth Site URL to the canonical staging HTTPS origin. Allow only its `/auth/callback` redirect and explicitly required localhost development callback. Avoid production wildcards.
- Configure custom SMTP, sender verification, provider rate limits and abuse protection before invitations.
- First administrator provisioning will be out of band after verifying the intended user's Auth UUID. Never set administrator privileges from signup metadata.
- Enable account MFA for infrastructure owners. Admin MFA enforcement in the application is still pending.

## Application environment

```dotenv
APP_ORIGIN=https://YOUR-STAGING-ORIGIN
AUTH_SITE_URL=https://YOUR-STAGING-ORIGIN
NEXT_PUBLIC_SUPABASE_URL=https://YOUR-PROJECT.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=YOUR-CLIENT-KEY
SUPABASE_SERVICE_ROLE_KEY=SERVER-ONLY-SECRET
PRIVATE_AUTH_ENABLED=false
PRIVATE_SIGNUP_ENABLED=false
GROQ_API_KEY=SERVER-ONLY-SECRET
```

Keep auth disabled until migrations and staging provider connectivity are verified. Then enable `PRIVATE_AUTH_ENABLED=true` on staging for login/session tests. The owner selected public signup. Keep `PRIVATE_SIGNUP_ENABLED=false` during setup, then enable it on staging after confirmed-email delivery, abuse controls and onboarding authorization checks pass. A normal signup, when explicitly enabled, can create only a candidate profile. Every sensitive live route will derive identity from verified Auth sessions and roles from trusted database records. Auth is now enabled in `wrangler.jsonc` (`PRIVATE_AUTH_ENABLED=true`, `PRIVATE_SIGNUP_ENABLED=true`) and the app returns the database-sourced role on `GET /api/auth`, but live signup is still blocked by two Supabase dashboard settings that no API token can change: Auth Site URL is `http://localhost:3000` and the redirect allow-list is empty (verified live 30 Nov 2026). Until an operator sets Site URL to the canonical Workers origin and allows only its `/auth/callback` redirect, confirmation emails point at localhost and signup cannot complete — do not claim live signup works before that step and a real confirmed signup test.

## Implemented in this milestone

- Official `@supabase/ssr` server cookie integration, provider-verified `getUser()` session reads, signin/signout and optional candidate registration at `/api/auth` / `/account`.
- Platform persona roles (`candidate`/`recruiter`/`issuer`/`reviewer`/`coordinator`) live in `profiles.role` (migration 0005). Signup always creates a candidate; `set_profile_role()` is admin-only, validates the role, and writes an audit event. Admin here means a `platform_admins` member with an MFA-verified (`aal2`) session (migration 0003 redefined `is_admin()` to require both). `GET /api/auth` returns the database-sourced role and `/account` displays it. Before migration 0005 is applied live, the API falls back to the candidate role instead of failing sign-in.
- Lockout: `authRateLimit` allows 10 signin/signup attempts per account per 15 minutes and 200 per hour globally (Postgres `consume_server_limit` RPC); exceeding it returns 429 and further attempts are denied until the window resets. Supabase Auth adds its own email rate limits and account protections on top. Failure to reach the limiter denies auth attempts rather than letting them through.
- HttpOnly server auth cookies; confirmation required; fixed operator-configured callback destination; no client-provided redirect target or role trust.
- Atomic PostgreSQL server-only auth rate limiter. Ordinary authenticated and anonymous roles cannot read or call the limiter; service-role access is limited to this backend RPC usage in the auth module. Failure to reach protection denies auth attempts.
- Configured origin checking, bounded request bodies, generic auth errors, no credential logging, no-store responses.
- Live signup/signin/email/cookie refresh/provider error handling still require real staging tests; the Auth Site URL + redirect allow-list dashboard step is still open (see above), and migration 0005 is not yet applied live.

This milestone does **not** open `/api/private`, accept genuine PDFs, or complete production readiness. Organization approval/issuance, storage processing/scanning, organization-specific moderation, operator MFA, password reset, retention/deletion, monitoring and backup restoration are still being implemented/verified.

## Launch evidence required

Verified staging candidate + issuer + recruiter + unrelated user sessions; issuer approval and revocation; valid/wrong-candidate/expired PDFs; RLS and Storage API denial tests; consent read/revoke across independent sessions; real AI success and timeout; audit consistency; backup AND restore exercise (including private storage objects); deployment rollback; health/alerts without salary/document logging. Use synthetic users until these pass. Document a real-data go/no-go decision instead of inferring readiness from a successful build.

References: [Supabase SSR](https://supabase.com/docs/guides/auth/server-side/creating-a-client?framework=nextjs), [custom SMTP](https://supabase.com/docs/guides/auth/auth-smtp), [production security](https://supabase.com/docs/guides/security/production-checklist).

## Latest local verification

Auth-foundation milestone: production build, lint, typecheck, formatter and **51/51 automated tests** (48 Node + 3 Playwright journeys) passed (30 Nov 2026 gap-fill: 51 total, was 14/14 at the milestone). The new HTTP test proves that a public demo reviewer cookie cannot enable private authentication; missing configuration returns 503 and cross-origin auth mutation returns 403. PostgreSQL integration proves server-limit ACLs, quota exhaustion and expiry reset. The credential card timed out with no values received. Real provider signin/signup, confirmation delivery, cookie refresh and staging storage checks remain unrun.

## Confirmed owner choices and current blockers

- Public multi-company signup is the requested launch scope. Candidate registration does not authorize company/HR operations.
- Supabase project URL is saved in the gitignored local environment; API keys have not been received. `npm run supabase:check` currently exits 2 with a missing-credentials message. No remote migrations or live-user tests have run.
- First-admin email was supplied and stored only in the private local environment. It is not an authorization rule and is not committed. Provisioning needs an actual verified Auth UUID and MFA; email matching cannot grant admin.
- Hosting preference: Cloudflare Pages. The current app has server routes and a local disk-backed demo. [Cloudflare's current Next.js guide](https://developers.cloudflare.com/pages/framework-guides/nextjs/) directs full-stack deployments to Workers and Pages deployments to static export. The owner subsequently confirmed **one Cloudflare Workers application for frontend and backend**. OpenNext packaging and a shared Supabase persistence adapter are now implemented; the local Node demo still uses SQLite for development.

## Organization onboarding data layer

Migration `202611290003_organization_onboarding.sql` introduces server-only upload receipts, company-request idempotency, pending memberships and transactional reasoned admin review. Only an owned, clean-scanned receipt referencing an actual private storage object can support an application. Clients cannot forge receipt ownership or scan status. Ordinary applicants cannot approve themselves. Platform-admin RLS privileges require provider-verified `aal2` MFA. Approval records actor/reason and approves only the original applicant's requested membership.

This is tested database behavior, not a completed live upload/onboarding screen. The private upload processor/scanner, additional HR membership requests, app MFA enrollment and production UI integration remain pending. No genuine documents are accepted yet.

After privately configuring project keys, run `npm run supabase:check`. It checks required schema/bucket metadata and email-confirmation settings without reading user rows or printing keys. The probe does not apply migrations, send email, create users or claim production readiness. If migrations are absent, authenticated database/CLI access or an operator SQL-editor action will still be required; API keys alone do not grant a SQL migration endpoint.

## Cloudflare Workers target (confirmed)

Frontend, App Router server handlers and private APIs remain in one app. Existing Next.js is packaged using the official OpenNext adapter. Current Cloudflare guidance recommends vinext for new projects; this implementation retains the existing tested Next.js stack via the supported adapter rather than rewriting it during onboarding. See [Cloudflare OpenNext guide](https://developers.cloudflare.com/workers/framework-guides/web-apps/opennext/).

`wrangler.jsonc` sets `DEMO_STORE_BACKEND=supabase`. Demo state and quotas use server-only Postgres RPCs from migration 004. Optimistic version checks retry conflicts; database uniqueness and atomic transactions prevent duplicate receipts or partial state. A missing key/database never falls back to ephemeral Worker memory or local disk. The Node development driver remains SQLite. Synthetic PDF bytes are embedded as a generated module, with tests proving byte equality against the original fixture files. PDF extraction uses the serverless PDF.js build in `unpdf`, verified inside workerd.

### Required Cloudflare access

Provide Account ID and a scoped API token privately. For this plain Worker/static-assets deployment, scope to the selected account with Workers Scripts:Edit and Account Settings:Read. Do not provide the account password or a global API key. Additional permissions, if ever needed for custom domains or other bindings, must be scoped to that action. No Cloudflare credentials were received in the private card; it timed out.

### Build and deployment

```bash
npm ci
npm run cf:build
npx wrangler deploy --dry-run --outdir /tmp/offertrust-worker-bundle
# After Cloudflare authentication and remote secrets are configured:
npm run cf:deploy
```

Before sharing the URL, set `APP_ORIGIN` and `AUTH_SITE_URL` to the actual canonical Workers/custom-domain origin. Set `SUPABASE_URL` to the supplied project URL and configure `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SERVICE_ROLE_KEY` and `GROQ_API_KEY` as runtime secrets (never in committed Wrangler vars). Apply all five migrations via authenticated CLI/SQL-editor access first. Retain `PRIVATE_AUTH_ENABLED=false` and `PRIVATE_SIGNUP_ENABLED=false` until the required live checks pass; then enable public candidate signup explicitly. Runtime-only Supabase names take precedence over legacy NEXT_PUBLIC names so a build cannot freeze the server's project choice.

No token, secret, actual deployment, remote migration, billing change or custom-domain DNS change has occurred. Account plan and real Workers CPU quotas remain unverified. Dry-run upload size was 9,901.83 KiB uncompressed / 2,075.18 KiB gzip.

### Reproduce local Workers integration without cloud credentials

All users/documents in this harness are fictional. It uses a local PGlite PostgreSQL gateway implementing only the service RPC transport; it is **not a real Supabase service test**. Run in separate terminals after `npm run cf:build`:

```bash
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

Do not supply real service/model keys to this isolated harness. The checked run had no model credential; evidence was explicitly local text/manual review. The CLI service key shown above is a deliberately invalid, fictional test value accepted only by the loopback test gateway.

### Latest evidence

- **16/16** Node/API/domain/Postgres tests pass after the async storage/runtime changes.
- Actual local **workerd: 3/3 HTTP tests, 2/2 browser journeys** pass, including PDF parsing, six concurrent retries, consent/revoke, document denial and appeals.
- Production Next.js build, OpenNext Workers build, Wrangler dry-run, lint and typecheck passed.
- Live Supabase/Cloudflare deployment, real email/session/MFA integration and AI provider execution are still unrun because credentials are absent. Upload scanning and the live organization/issuance UI remain unfinished.
