# Participant handoff — do not auto-submit

Repository: https://github.com/dinamsingh/poromptwar

Live demo: https://offertrust.singhdindayal394.workers.dev — Cloudflare Workers deployment backed by Supabase shared demo store and Groq (`openai/gpt-oss-120b`). Hack2skill / Google Form final submission is intentionally left to the participant.

The judge demo uses fictional role personas and requires no login. A separate Supabase-backed private account flow exists, but no reusable judge account or credentials have been verified. Hosted private-upload end-to-end testing remains open. The latest GitHub source is not confirmed deployed to the Worker.

## 90-second judge path

1. **0–15 seconds:** Try demo → Candidate → Verify original. The exact bundled bytes match Neem Labs’ master; the receipt is Verified and the annual CTC is ₹12,00,000. Repeat to see the same receipt.
2. **15–35 seconds:** Switch to Issuer → Issue official offer (`OT-DEMO-2099`) and inspect Organization verification status; switch to Reviewer to approve pending organizations (e.g., Apex Systems) with a documented reason.
3. **35–55 seconds:** Candidate copies the request code → Recruiter requests access and reads (Consent required) → Candidate grants only Total annual CTC → Recruiter reads `{ status, ctc }` JSON → Candidate revokes access → Recruiter fresh read returns `Consent required` with zero salary fields.
4. **55–75 seconds:** Candidate uploads the changed copy → Reviewer runs **Extract** and checks the displayed extraction source and quotes (`₹18,00,000` vs `₹12,00,000`, computed `₹6,00,000` difference). If the provider is unavailable, the UI reports local/manual-review fallback.
5. **75–90 seconds:** Open investigation on candidate, recruiter or company → confirm with reason (restriction enforced) → affected subject appeals → reviewer overturns to lift restriction while retaining history. Check Candidate compensation comparison, Placement snapshot, and Notifications.

## Submission description

OfferTrust demonstrates issuer-bound offer verification, zero-PII public verification (`/verify`), PDF structure & `.eml` forensics, live HR issuance with organization approval, candidate-controlled consent sharing, and evidence-backed multi-subject governance. Asha verifies a fictional ₹12 LPA offer against exact SHA-256 issuer bytes and HMAC-SHA256 offer signatures, shares only annual CTC with a named recruiter (with consent-gated multi-offer holding checks), and revokes future access. A changed ₹18 LPA PDF enters human review with cached live Groq extraction (`openai/gpt-oss-120b`), deterministic Indian Lakhs/Crores CTC checks, validated source quotes, and a computed ₹6 LPA difference. Candidate, recruiter, and company investigations support `.eml` header forensics (`SPF`/`DKIM`/`DMARC`), enforce restrictions only after reasoned confirmation, and preserve appeal/decision history in a hash-chained audit log. Built with modular Next.js TypeScript components (all `<= 300` lines per file, max 288), a formal RBAC permission matrix (20 permissions × 5 roles) and a deterministic 4-verdict engine (`VERIFIED` / `MISMATCH` / `SUSPICIOUS` / `UNVERIFIABLE`, advisory only) on Cloudflare Workers, PostgreSQL RLS/RPCs (migrations `0001`–`0006` live), 138 automated unit/HTTP/security/forensics/SQL tests (CI lines `95.87%`, branches `90.51%`), and 5 Playwright + `@axe-core/playwright` browser scenarios across desktop, tablet, and 390px mobile.
