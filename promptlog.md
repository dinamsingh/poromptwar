# Prompt log — OfferTrust

Codex was the primary development tool for this project, as the PromptWars
rules require. This log records every prompt and iteration that the project
files actually document. It does not invent verbatim prompt text.

**Scope note (read first):** the source supplied for this continuation
(`OfferTrust-source.zip`, 29 Nov 2026) contained no verbatim Codex session
transcript. The entries below are reconstructed from the files that were in
that source: `docs/ORIGINAL-PROMPT.md` (the full supplied prompt and kit),
the "AI-assisted build record" in `README.md`, `docs/VERIFICATION.md`, and
`MUSE-HANDOFF.md`. Where the exact wording of a prompt is not in those
files, the log says what the prompt asked for and what changed — it does not
quote words that were never recorded.

## 1. Original prompt (Codex)

- **Prompt:** the complete supplied prompt in `docs/ORIGINAL-PROMPT.md`,
  with its kit — the fictional offer scenario (Asha / Neem Labs, ₹12 LPA),
  the changed-copy review case (₹18 LPA, ₹6 LPA difference), the
  candidate-controlled consent model, and the 90-second judge path.
- **Instruction emphasis (from README):** server allowlists and
  evidence-backed extraction, rather than hiding fields in React.
- **Response:** the full synthetic demo — Next.js App Router + TypeScript,
  role dashboard (Candidate / Recruiter / Issuer / Reviewer / Placement),
  HttpOnly sandbox cookie, issuer-bound verification, CTC-only consent
  grant/revoke, changed-copy extraction with exact PDF quotes, and
  investigations / appeals with reasons.

## 2. Build iterations (Codex)

1. **First tests found a proxy-origin mismatch** and a legacy PDF
   parser/runtime failure.
   - **Fix:** configured exact origins and current PDF.js, followed by
     passing HTTP/browser checks.
2. **Extraction instruction refined:** the model instruction was changed to
   require the field label as well as the INR amount in every exact quote;
   code rejects unsupported figures.
   - **Guard:** `fixtures/expected.json` is consumed only by tests, never
     as model output.
3. **Verification recorded in `docs/VERIFICATION.md`:** 16/16 automated
   tests (HTTP routes, domain/PDF, PostgreSQL RLS/RPC via PGlite) and 2/2
   Playwright browser journeys; build, lint, typecheck and format checks
   pass. Supabase and AI checks were blocked at that point — no key, no
   live connection — and were recorded as blocked, not passed.

## 3. Production-upgrade work (recorded in MUSE-HANDOFF.md)

The handoff records the following work after the synthetic demo, in order:
gated Supabase auth foundation, approved company-onboarding database rules
(migrations `202611290001`–`202611290004`), and Cloudflare Workers
packaging with a shared Supabase demo store (`wrangler.jsonc`,
`DEMO_STORE_BACKEND=supabase`). The owner confirmed one Cloudflare
Workers app for frontend + backend together, and public multi-company
signup as the launch scope. Private document/product routes remain closed
(`/api/private` returns 503) until live service tests pass.

## 4. Continuation on 29 Nov 2026 (Muse, with the owner)

- **Prompt (owner, Hinglish):** read `MUSE-HANDOFF.md` and
  `docs/ORIGINAL-PROMPT.md` in full, continue production work from the
  existing code, connect GitHub and push all code to
  `dinamsingh/poromptwar`, then complete the handoff's remaining tasks.
- **GitHub push:** 58 text files pushed (commit
  `fa239c40f5407d709d3b316927e198b29f973b4e`), then the 4 synthetic
  fixture PDFs (commits `691bc07`, `d8b203a`). Repository now holds all
  62 files; the PDFs were verified byte-for-byte by blob SHA.
- **Local re-verification (no source changes):** `npm ci`, build, lint,
  typecheck, format check, 16/16 tests, 2/2 e2e (after installing
  Playwright Chromium 1255). `supabase:check` and `ai:check` exited 2 —
  credentials absent — recorded as blocked, not passed.
- **Supabase, live (29 Nov, 14:51–15:02 IST):** project `promptwar`
  (`nerctqankzazczgpiaae`, Tokyo) inspected read-only — healthy but
  empty; all 4 migrations then applied in order via the SQL Editor.
  Result: 16 tables + the private `offer-documents` bucket (3 MB, PDF
  only). No other project touched.
- **Cloudflare, live (29 Nov, 15:02–15:04 IST):** account
  `singhdindayal394@gmail.com`, Free plan, no `offertrust` Worker yet.
  Account ID recorded in `MUSE-HANDOFF.md` follow-up notes; deploy is
  pending a scoped API token (Workers Scripts:Edit + Account
  Settings:Read) and Supabase keys as runtime secrets.
- **This file + README/SUBMISSION fixes (29 Nov):** this prompt log
  created; stale "publication pending" wording and the dead temporary
  tunnel demo link removed from `README.md` and `docs/SUBMISSION.md`.
- **Groq adapter (29 Nov, owner decision: Groq only for AI):** the
  OpenAI Responses call in `src/lib/evidence.ts` cannot take a Groq key
  directly (different endpoint and response format), so a Groq
  chat-completions branch was added (`api.groq.com/openai/v1/chat/completions`,
  `llama-3.3-70b-versatile` default, temperature 0, JSON object mode),
  reusing the same strict `validateEvidence`. Groq takes priority when a
  Groq key is set; the OpenAI path stays in code but is not used then.
  `scripts/check-ai.ts` accepts either key. Verified: typecheck, lint,
  format, build, 16/16 tests; a fake Groq key falls back to local text
  with no false "Live AI" claim. A live Groq call still needs a real key
  (secure entry pending).

## 5. AI tools used

- **Codex** — primary development tool: implementation, tests, and the
  extraction instruction, per §1–§2.
- **Muse** — continuation on 29 Nov 2026: GitHub push, re-verification,
  Supabase/Cloudflare inspection, migrations, this prompt log, and the
  Hack2skill submission draft. No submission was made by either agent;
  the final Hack2skill submission is the participant's responsibility.

## 6. What AI did not decide

Owner decisions, not AI decisions: one Cloudflare Workers app (not Pages),
public multi-company signup, the fictional scenario and figures, and the
Hack2skill submission itself. No real candidate data, no genuine PDF, and
no live model call have been involved at any point in this log: the
server-side OpenAI Responses integration exists in `src/lib/evidence.ts`
but no key was ever configured, so extraction in the demo is explicitly
labelled local text / manual review.

## 29 Nov 2026 — Muse continuation (deploy + live verification)

- Groq-only decision by the participant: AI extraction uses Groq, not OpenAI. `src/lib/evidence.ts` was adapted to call Groq's OpenAI-compatible chat completions endpoint when `GROQ_API_KEY` is set (Groq takes priority); the OpenAI Responses path stays in code but is unused then. Default model corrected live from `llama-3.3-70b-versatile` (no longer exists) to `openai/gpt-oss-120b`.
- Live Groq check passed the same day: both synthetic PDFs extracted via Groq and passed the app's strict `validateEvidence` — original CTC ₹12,00,000 (fixed ₹10,00,000 + variable ₹2,00,000), copy CTC ₹18,00,000 (fixed ₹16,00,000 + variable ₹2,00,000), source "Live AI" both. This supersedes the earlier "no live model call" statement above for the local run only.
- Deployed to Cloudflare Workers at https://offertrust.singhdindayal394.workers.dev (one app, frontend + backend). `APP_ORIGIN`/`AUTH_SITE_URL` set to the Workers URL. Supabase publishable + service-role keys set as Worker secrets; the four migrations were already applied to the live `promptwar` Supabase project (16 tables + private `offer-documents` bucket).
- Full 90-second judge flow verified live on the deployed demo, all steps passed: Try demo → Verify original ₹12,00,000 (exact SHA-256 match) → CTC-only consent grant, recruiter read shows only status + CTC → revoke, read denied → changed copy ₹18,00,000 with ₹6,00,000 difference → investigation confirmed, appeal filed, second case dismissed.
- Note: the Groq key was then set as a Worker secret by the participant (15:45 IST), and the `aiConfigured` flag was fixed to honour `GROQ_API_KEY` as well as `OPENAI_API_KEY` (it had only checked OpenAI). After redeploy, `/api/health` reports `aiConfigured: true`, and Live AI extraction was verified on the deployed demo itself at ~15:49 IST: changed copy extracted as "Live AI" with CTC ₹18,00,000 / fixed ₹16,00,000 / variable ₹2,00,000 and exact quotes validated. The earlier local-only Groq proof is therefore no longer the only evidence — the deployed demo runs Live AI.
