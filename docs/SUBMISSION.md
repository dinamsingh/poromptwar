# Participant handoff — do not auto-submit

Repository: https://github.com/dinamsingh/poromptwar

Temporary public demo: https://participants-football-prostate-assured.trycloudflare.com

Source push is pending GitHub authentication. Authenticate and run `git push -u origin main` before using the repository link as the submission source.

This tunnel depends on the running host. Replace it with your stable HTTPS deployment before submitting if possible. Hack2skill submission is intentionally left to the participant.

## 90-second judge path

1. **0–15 seconds:** Try demo → Candidate → Verify original. The exact bundled bytes match Neem Labs’ master; the receipt is Verified and the annual CTC is ₹12,00,000. Repeat to see the same receipt.
2. **15–40 seconds:** Copy the request code, switch to Recruiter, request access and read. It says Consent required. Switch to Candidate and grant only Total annual CTC. Switch back, read, and inspect the actual JSON: only status and CTC with INR/year units.
3. **40–50 seconds:** Candidate → Revoke access → Recruiter → Read / refresh offer. A fresh response has no salary fields. The candidate history records the disclosure and revocation.
4. **50–75 seconds:** Candidate → Upload changed copy → Reviewer → Extract. The submitted ₹18,00,000 appears beside issuer ₹12,00,000; code computes ₹6,00,000 difference and quotes the PDF. Without a model key this is explicitly LOCAL TEXT / MANUAL REVIEW, not a live AI result.
5. **75–90 seconds:** Open investigation, enter a reason to confirm or dismiss. Candidate may appeal a confirmed decision; reviewer may allow the appeal and lift the restriction. Earlier decisions remain in history.

Placement tab shows one predefined five-candidate verified cohort; the smaller group is suppressed at the API boundary.

## Submission description (81 words)

OfferTrust demonstrates issuer-bound offer verification and candidate-controlled sharing. Asha verifies a fictional ₹12 LPA offer, shares only annual CTC with a named recruiter, and revokes future access. A changed ₹18 LPA PDF enters human review with exact salary quotes and a computed ₹6 LPA difference. Investigations, reasoned decisions and appeals preserve history. Codex helped build and test the app. A server-side generative-AI extractor is integrated; live model execution still requires an API key. The deployed demo currently labels local extraction honestly.

Do not describe local extraction as live generative AI. After configuring the key, run `npm run ai:check`; update this paragraph only after both live synthetic calls pass.
