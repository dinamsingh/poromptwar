# Build OfferTrust for PromptWars

You are the senior full-stack engineer responsible for shipping OfferTrust in a four-hour solo hackathon. Implement the application in this repository. Deliver a working judge experience, server-enforced privacy, and reproducible evidence that the core workflow works. Inspect the repo, its instructions, the supplied OfferTrust problem statement and any fixtures first. Make a short implementation plan, then immediately execute it. Continue across milestones without waiting for me to approve each one. If I need to supply credentials, tell me the variable names and setup steps, continue independent work, and never ask me to paste a secret into chat.

## What the judge should experience in the first 90 seconds

1. Open the live URL in a fresh browser and press **Try demo**. No registration, password, deployment-provider login or setup. Start with a visible label “Fictional demo data”. Create an isolated scenario for this visitor. Returning to the page preserves their work. “Restart demo” resets only their scenario.
2. As Asha, upload the sample letter from Neem Labs, an approved fictional issuer. Display the verified issuer, offer reference, verified amount and the reason for the match. Provide the sample PDFs directly in the demo. Re-uploading the same file returns the existing receipt.
3. As a recruiter at Kite Works, request access using Asha’s candidate-provided request code. Before permission, show a neutral request state. As Asha, grant only total annual CTC to this recruiter. Switch back and show ₹12 LPA. The API response contains only permitted fields, including the unit. Fixed pay, variable pay and the PDF remain private.
4. As Asha, revoke the grant. Refresh the same recruiter screen. Its next read shows “Consent required”. Also provide an accurate candidate-facing activity history of the request, disclosure and revocation.
5. Upload the second sample against the same offer reference. Its annual CTC is ₹18 lakh. An authorized reviewer sees the issued ₹12 lakh next to the submitted ₹18 lakh, the ₹6 lakh difference, and a quoted line from the uploaded document. The disputed submission enters review. The original verified record survives. Show how an admin can record a reason and how the subject can appeal.

Treat those actions as the acceptance contract. Build real reads, writes, file processing and permission checks. Use the same business logic in the demo and authenticated product. A demo role control may select a fictional participant within the visitor’s own sandbox. It must never grant a role in a live organization. Design for two judges opening the demo at once.

## Architecture and domain rules

- Prefer an existing working stack. For an empty repo use Next.js App Router, TypeScript, Supabase Auth, Postgres and private Storage. Use the official server auth integration. Use one application and one database. Keep the first hosted build simple. Use integer annual INR internally and format amounts using Indian numbering in the UI.
- Keep candidate, organization, membership, issued offer, submitted document, consent grant, fraud report/appeal and audit event distinguishable in the data model. Add migrations, foreign keys, useful indexes and a repeatable synthetic seed. Model verification status independently from the employment lifecycle. Verification values are Pending Verification, Verified, Rejected and Expired. Lifecycle values are Offered, Accepted, Declined, Withdrawn and Joined. Enforce who can make each transition.
- Ordinary registration creates a candidate profile. Let a company request organization verification with evidence. An authorized admin approves the organization and its HR membership. Record who approved it. An approved issuer can create an official offer with a unique reference, candidate binding, role, annual CTC, fixed pay, variable pay, validity and an original PDF. A company dashboard shows its own issued records. A candidate dashboard shows their own uploads, verified offers, status, grants and in-app updates.
- Store the exact issuer-supplied bytes and compute SHA-256 server-side. Exact-match verification requires a valid issuer record, the correct candidate and reference, a current validity period, and matching original bytes. Take verified compensation from the issuer record. A changed PDF, unknown issuer or absent match stays pending for authorized manual verification. A different hash can result from simply re-saving a genuine PDF. Keep suspected duplicates and confirmed fraud distinct.
- For repeat uploads, enforce uniqueness for candidate + offer reference + digest in the database. Concurrent retries must converge on one submission. The issuer master copy and the candidate’s first matching submission are expected to share bytes. An attempt by another candidate cannot claim the offer or learn the rightful holder’s identity. Keep the verification decision, audit and case transitions consistent on retries and partial failures. Clean up orphaned uploads when a write fails.
- Support grants for one candidate, one verified offer, one named requesting recruiter, explicit fields and expiry. Support existence-only and CTC-only sharing. Distinguish authorized “no current offer” from an unauthorized lookup, without exposing an offer directory. Enforce expiry at read time. A review queue for an issuer must be limited to its own records.
- Fraud reports may concern candidates, recruiters or companies. Require private evidence, record an investigation, and allow an authorized admin to dismiss or confirm with a reason. Only a confirmed fraud decision can activate a restricted blacklist entry. Let the affected party see the decision and appeal it; a successful appeal lifts the restriction while retaining the decision history. Keep the blacklist out of public search.
- Add a compact placement and student dashboard. Show verified offers by company and role and compare compensation in groups. For the demo, use predefined groups of at least five distinct candidates; suppress smaller groups, provide one populated group, and expose only grouped results through the API. Label the sample size and INR period. Five is a demo choice, not a general privacy guarantee.

## Security requirements that change actual behavior

1. Derive user identity, organization, membership and role from a verified session and trusted server records at every sensitive entry point. Use deny-by-default authorization on offer, consent, file, moderation, analytics and demo operations. Enable and test row-level security on exposed tables and storage. A recruiter’s direct database/API access must enforce the same restrictions as the UI. Never ship a service-role key or model credential to the browser. Keep privileged operations narrowly scoped.
2. Project an allowlist of fields on the server for each authorized read. Never send the full record and hide fields in React. Check the active grant every time. Mark sensitive responses private and no-store. Avoid salary values in client persistence, shared caches, analytics and URLs. Revocation stops future disclosures; describe that behavior accurately.
3. Keep documents and evidence in private storage with opaque server-generated paths. Check uploader permissions, extension, MIME type, PDF signature and parser validity. Apply a configurable upload limit compatible with the hosting path, for example 3 MiB, and bound page count, parser time and extracted text. Return actionable errors for oversized, unsupported or unreadable files. Stream downloads through an authorized route where immediate revocation is required. Public sample assets must be deliberately synthetic.
4. Keep database mutations validated and parameterized. Enforce framework-appropriate origin/CSRF protection on cookie-authenticated mutations. Rate-limit anonymous demo creation, uploads, access requests and AI extraction, using a shared limit that works in the deployed environment. Cap public AI usage per demo session and globally. On quota exhaustion, let the user continue to human review. Protect operational logs from document text, compensation, credentials and raw personal data. Protect audit writes from ordinary users and log actor, action, object, outcome and time.
5. Keep genuine data outside the public demo. Only allow demo uploads of the bundled synthetic fixtures on anonymous paths; use authenticated private upload for other PDFs. If credentials are missing, keep private routes closed, clearly identify any synthetic-only mode, and report which live checks are blocked. Never weaken authorization to recover a build.

## Generative AI with evidence

Use a real server-side generative model through an available provider. Test one real synthetic call early. The model’s job is to extract salary terms for a reviewer. Parse selectable PDF text, take just the compensation lines, strip personal identifiers and send that minimum text. Treat document content as untrusted input. Give the extractor no tools or authority to change records. Request structured output with amount, currency, annual/monthly period and an exact source quote for each field. Validate the schema, confirm each quote appears in the source, and check that it supports the normalized amount. Preserve unknown values as unknown. A monthly figure may be annualized only when the period is explicit, with the conversion clearly labeled. Show the reviewer the actual compared values and their provenance.

Calculate discrepancies in code. The model can propose evidence; it cannot verify an issuer, determine fraud, sanction a person or change an offer. On a scan, timeout, invalid quote or missing key, show a truthful manual-review state and retain the submission. A fixture answer, deterministic parser or prerecorded result must never be presented as a live model call.

If present, use fixtures/issuer-original.pdf, fixtures/candidate-copy.pdf and fixtures/expected.json from the companion kit. If missing, generate two plainly fictional, selectable-text PDFs with reference OT-DEMO-1042 and the same candidate. Use ₹10L fixed + ₹2L variable for the issuer original, and ₹16L fixed + ₹2L variable for the changed copy. Save the original bytes once. Use expected values only in tests. Calculate live results from uploaded bytes and issuer records.

## Interaction design

Build a concise work surface for each role. Start on a useful action. A reviewer should be able to tell who issued the offer, what changed, where the figures came from, and what decision is required without scrolling on a laptop. On mobile, stack the issuer and submitted values with explicit labels. Add loading, empty, permission-denied, upload-error and retry states. Use semantic controls, visible focus, keyboard-operable dialogs, form labels, good contrast and text alongside status colors. Display verification and lifecycle as separate labels. Give the candidate plain-language consent copy listing the recipient, fields and expiry. Keep the visual design restrained and consistent.

## Four-hour execution budget

| Elapsed | Deliverable |
|---|---|
| 0–20 min | Inspect repo and fixtures, get a public landing route running, connect persistent storage, check model credentials with one synthetic request. Start a preview deployment if authorized access exists. |
| 20–75 min | Issuer/candidate records, original document, private upload, verification receipt and duplicate behavior. Get one real workflow green. |
| 75–120 min | Second organization, grant/read/revoke, data-layer permissions, isolated demo. Prove the whole consent flow with an actual fresh request. |
| 120–155 min | Evidence extraction, side-by-side comparison, discrepancy handling and graceful model failure. |
| 155–185 min | Minimal admin review, appeals, status notifications and aggregate dashboard. |
| 185–215 min | Freeze features. Run authorization and integration checks, production build, fresh-browser walkthrough and mobile check. Fix failures affecting the demo or data exposure first. |
| 215–240 min | Deliver the stable commit, checked links, README and submission copy. Reserve time for the participant’s single submission before 5 PM IST. |

If the deadline is closer, cut scanned-PDF OCR, charts, animation and external email first. Keep the real AI path, issuer-bound verification, consent enforcement and human review. Do not consume the participant’s single Hack2skill submission. If deployment access is unavailable, provide exact environment names and commands, and clearly mark the live URL as pending.

## Definition of done and evidence

Run the following against this project with synthetic test users. Use integration tests for permissions and persistence, including the normal server route and a direct data-layer read wherever the client can access a data API. Unit tests alone cannot demonstrate the authorization boundary. Run at least one browser journey against the actual app.

| Check | Expected result |
|---|---|
| Original, repeat and concurrent repeat | Correct candidate gets Verified and ₹12L. Repeats converge on one receipt. |
| Wrong candidate, wrong organization, inactive issuer or expired offer | No unauthorized verification or disclosure. Expired offers cannot be shared as current. |
| Unapproved HR or ordinary candidate attempts privileged actions | Membership approval, issue and moderation operations stay restricted. |
| No grant, CTC-only grant, other recruiter, expired and revoked grants | Hidden before approval. Only total CTC and its unit on the scoped read. The other recruiter and fresh revoked/expired reads receive zero salary fields. |
| Download, public demo and visitor isolation | An unrelated user cannot retrieve a private PDF. Two fresh demo sessions start separately. Public personas can affect only their own synthetic records. |
| Changed copy and model failure | Real synthetic extraction surfaces ₹18L and ₹6L discrepancy with quotes. On failure the app enters manual review and preserves the issuer original. |
| Fraud and appeal | Report opens a case. Confirmation requires evidence and reason. Successful appeal lifts the restriction and preserves history. |
| Public analytics, mobile and keyboard | Small cohorts suppressed server-side. Primary journey works on a narrow screen and by keyboard. |

Run the repo’s formatter/linter, typecheck, tests and production build. Fix actionable failures. If an external service prevents a test, distinguish passed, failed and unrun checks and explain why. Do not claim production readiness, fraud accuracy, uptime or compliance without evidence. Keep hardening gaps for real candidate data separate from demo claims, including retention/deletion, recovery testing, monitoring, independent access review and document scanning where still pending.

Finish with (1) the live URL and repository URL if verified, (2) exact setup and verification commands with an .env.example containing placeholders, (3) actual check results, (4) a reproducible 90-second demo path, (5) a 60–90-word Hack2skill description naming the actual use of AI, and (6) outstanding deployment or security limitations. Make the README’s first screen enough for a judge to open the app and reproduce the main result. Report what really shipped.
