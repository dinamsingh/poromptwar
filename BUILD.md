# OfferTrust | 4-hour build playbook

**29 November 2026 · PromptWars × Codex Monarch · Hack2skill**

ZIP ko apne project folder mein extract karo. Claude Code mein yeh pehla instruction paste karo.

> Read BUILD.md and fixtures/expected.json. Work through Prompt 1 first, using the two bundled PDFs for integration tests. Implement the milestone, run its checks, and show me the working route and any setup I must complete. Then I will give you the next numbered prompt.

## Submission ka target

**4:40 PM IST tak apni ek final entry submit karo.** Official window 5:00 PM IST par band hoti hai. Event timeline mein finale 5:00–6:00 PM IST hai. Registered email se public GitHub repo, bina login khulne wala working URL aur build + AI use ki short description submit karni hai. Solo entry aur generative AI required hain. Live leaderboard hai. Event terms mein winners ka decision jury ko diya hai. Is edition ke public material mein numeric weights ya tie-break formula nahi mila. ₹50,000 ka advertised top slab 401+ valid submissions par **total prize pool** hai. Rank 1 ki individual amount public breakdown mein confirm nahi hui. [Hack2skill event · Timeline, Prize, Initiative Terms](https://hack2skill.com/event/promptwars-x-codex-monarch?utm_source=hack2skill&utm_medium=homepage) · [Codex Monarch event](https://codexmonarch.me/event/5)

## Judge kya karke dekhega

Asha ke Neem Labs offer ka verified CTC ₹12 LPA hai. Doosri company ka recruiter permission maangta hai. Asha sirf total CTC share karti hai. Recruiter ko ₹12 LPA dikhta hai. Fixed, variable aur PDF uske response se bahar rehte hain. Asha revoke karti hai. Recruiter refresh karta hai aur salary ki jagah “Consent required” aata hai. Phir reviewer ek doosri copy dekhta hai jisme ₹18 LPA likha hai. Issuer ka original ab bhi ₹12 LPA hai. Yeh ek story PDF ke verification, privacy aur fraud-review requirements dikhati hai.

| Brief ke judging criteria                | Judge ko kya dikhana hai                                                                                                                                               |
| ---------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Problem understanding aur idea           | Issuing HR aur doosri company ke recruiter ko alag views. Candidate decide kare ki doosre recruiter ko kya dikhe.                                                      |
| Functionality aur working implementation | Real PDF upload karo, reload karo, phir ek hi offer par permission grant aur revoke karke dono outcomes dekho.                                                         |
| AI tools aur technology stack            | Ek real model call se salary lines extract karo. Har proposed value ke saath usi document ki line dikhao. README mein actual coding prompt, test aur correction likho. |
| Features aur innovation                  | ₹12L aur ₹18L ka side-by-side comparison, field-wise consent, reason ke saath human review aur appeal.                                                                 |
| Overall implementation aur execution     | Ek click mein public demo, repeatable fixture, readable mobile layout, useful errors aur tested deployment.                                                            |

Event ke Initiative Terms mein impact, creativity, design aur execution bhi listed hain. Demo mein ek concrete outcome dikhao, jaise revoke ke baad recruiter ki next request ka result. [Event terms on Hack2skill](https://hack2skill.com/event/promptwars-x-codex-monarch?utm_source=hack2skill&utm_medium=homepage)

## 240-minute roadmap

| Start se time | Build                                                                                                                                                                                                                     | Tabhi aage badho jab                                                                                                                              |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0–20 min      | Public repo aur working deployment. Homepage par **Try demo**. Supabase project connect karo. Chosen AI provider ko ek synthetic example se test karo.                                                                    | Incognito se URL khulta hai aur pehli database read chalti hai. AI key issue ho to isi waqt jaana chahiye.                                        |
| 20–70 min     | Secure sign-in, candidate profile aur approved company/HR. Issuer original PDF aur compensation issue kare. Candidate private upload, server-side hash, unique offer ID, verification receipt aur repeat-upload handling. | Original match par Verified. Same file dobara dene par wahi receipt milti hai.                                                                    |
| 70–115 min    | Recruiter request aur candidate ke grant/revoke. Candidate, issuing HR aur requesting HR ki screens.                                                                                                                      | External recruiter ko pehle offer existence bhi reveal na ho. Consent ke baad sirf chune hue fields aayein. Revoke ke baad fresh request band ho. |
| 115–150 min   | Salary lines se AI extraction, source evidence aur issuer-vs-upload comparison. Verify API timeout behavior.                                                                                                              | Second PDF se ₹18L extract hota hai, issuer ₹12L rehta hai aur case Pending Verification hota hai.                                                |
| 150–180 min   | Admin evidence queue, decision + reason, reviewed blacklist and appeal. One company/role compensation summary and in-app update.                                                                                          | Report file karne se investigation khule. Admin ka reason aur appeal history dikhe.                                                               |
| 180–205 min   | Core tests, mobile check, fresh demo run, README aur short submission description. Freeze features.                                                                                                                       | Ek clean browser aur phone par original, consent, revoke aur mismatch flow complete ho.                                                           |
| 205–220 min   | Production URL aur public repo anonymously kholo. Form details verify karke submit once.                                                                                                                                  | Hack2skill ki confirmation save ho.                                                                                                               |
| 220–240 min   | Submission issue ka buffer aur finale demo rehearsal.                                                                                                                                                                     | Confirmation mil chuki ho to pitch rehearse karo.                                                                                                 |

Clock mein **4:40 PM IST pehle aaye to wahi submission target hai**. Slip ho to scanned-PDF OCR, charts ki styling, email notifications aur blockchain ko sprint se hatao. Build ki pehli priority deployed verification, consent aur real AI call hai. Admin review ke liye ek simple form kaafi hai.

## Claude Code prompts

Har prompt ek alag milestone hai. Ek baar mein ek run karo. Agent se exact failing check ya route mangna, screen ki visual summary se acceptance decide mat karna.

### Prompt 1 | A real issuer and a verifiable PDF

```text
Build OfferTrust as a small Next.js App Router and TypeScript app with Supabase Auth, Postgres and private Storage. Use the existing working stack if the repo already has one. Start with a public home and a one-click, isolated synthetic demo. Use the same verification and consent logic for demo and authenticated flows. Scope demo writes to each visitor's synthetic scenario. Keep real records behind authentication and authorization. Demo role controls must operate only on synthetic data. A normal signup creates a candidate profile. An administrator approves organizations and HR memberships.

Seed Neem Labs, Asha and a recruiter from a second organization. Let an approved issuing HR attach the original PDF and store its candidate binding, offer ID, employer, role, annual CTC, fixed and variable INR in Postgres. Use the exact bytes of fixtures/issuer-original.pdf for demo record OT-DEMO-1042. Let Asha submit a private PDF against that record. Compute SHA-256 on the server. Verify only when candidate, approved issuer, offer reference, current validity and original bytes match. Use issuer-owned salary data. Unknown records or different bytes go to Pending Verification. Enforce repeat uploads idempotently per candidate + offer + digest. Log the action and return a receipt with the reason. A private duplicate alert across candidates must not disclose another holder's identity.

Keep verification status (Pending Verification, Verified, Rejected, Expired) separate from lifecycle (Offered, Accepted, Declined, Withdrawn, Joined). Add small authorized status controls. Treat uploads, reviews and grants as persisted actions. Use scoped server permissions and RLS. Keep service credentials server-only. Supply a migration, synthetic seed, .env.example and honest setup instructions. Run build and the original/repeated/wrong-candidate checks. Show me their actual results.
```

### Prompt 2 | Consent that the recruiter can test

```text
Implement a requesting recruiter from Kite Works, separate from the issuing HR at Neem Labs. Let the recruiter send a request using a candidate-provided demo code without revealing whether any offer exists. Asha chooses one recipient and one verified offer, selectable existence/CTC/fixed/variable fields, and an expiry. Only she can grant or revoke. Record who received what and when. Before consent, return a generic response. With CTC-only consent, return only the approved amount and its unit. Omit fixed, variable and the original PDF from the payload. Check session, recipient, offer and active grant on every read. Disable caching of sensitive responses. After expiry or revocation a new read must deny access. Keep a candidate-visible activity timeline and in-app status notifications.

Use authorization-aware database queries or functions. Ensure broad table or storage policies cannot return the complete salary record to the requesting recruiter. Test absent consent, wrong recipient, CTC-only, revoked and expired grants through the real application path. Put access request, grant, result and revoke within one click of the relevant persona's dashboard.
```

### Prompt 3 | AI that quotes its evidence

```text
Build a reviewer comparison that processes actual uploaded PDF bytes. Support selectable-text PDFs first. Extract the compensation section locally and pass only salary lines, stripped of names/contact data, to a server-side generative model. Use Gemini or an already-configured provider. Require structured output for CTC/fixed/variable, annual INR units and a short exact source quote per amount. Validate that each quote occurs in the supplied text and supports the normalized number. Keep missing or unclear values blank and prompt the reviewer. Show extracted proposals alongside the authorized issuer record, with clear source labels. Compute differences in code and let a human resolve discrepancies. Treat document text as data and keep model output separate from verification and blacklist decisions.

Run both bundled files. Expect total CTC INR 1,200,000 and INR 1,800,000 respectively. The second copy keeps the same offer reference and different bytes. Show the INR 600,000 discrepancy and Pending Verification. Do not hardcode values by filename or reuse the expected.json answers as model output. If the model times out or PDF text extraction fails, keep manual review functional, label its source and preserve the pending state. Record one real execution in the README with synthetic input. Real raw documents and API keys must stay out of logs and the public repo.
```

### Prompt 4 | Decisions, transparent statistics and handoff

```text
Finish the admin queue. Allow a user to report a candidate, HR or company with evidence. An authorized admin reviews a case, records a reason and can dismiss it or confirm fraud. Only a confirmed case can create a restricted blacklist entry. Let the subject read the reason and submit an appeal. Record the appeal outcome; an upheld appeal lifts the entry but keeps the decision history. An uploaded mismatch should not overwrite the original verified offer or auto-sanction anyone. Store evidence privately.

For students, placement staff and admins, add a company-and-role comparison using verified records only. Show median CTC or salary bands. For the demo, publish a group only once at least five distinct synthetic candidates are represented. Suppress smaller groups, avoid individual names, and seed one group large enough to demonstrate it.

Run tests and a production build. Check mobile and fresh-browser demo entry, actual PDF handling, idempotent duplicates, access after revocation, appeal, AI timeout, and the privacy of the group summary. Write a short README with the live link, a 90-second demo path, the two sample files and commands to reproduce actual test results. Include which AI tools were used, one prompt you improved and which limitations remain. Draft a submission description using only implemented and verified features.
```

## Demo aur submission

**90-second script.** 0–15s par original ₹12L offer aur issuer ka naam dikhao. 15–40s par second recruiter ko locked dikhao, candidate se sirf CTC approve karo aur recruiter view refresh karo. 40–50s par revoke karo aur same read phir se try karo. 50–75s par ₹18L copy upload karke AI ki exact source line aur ₹6L difference dikhao. 75–90s par reviewer ka evidence, reason aur appeal ka rasta dikhao. Do personas alag tabs ya browser profiles mein pehle se khol lo. Jury tumhare baad bhi **Try demo** se case khud chala sake.

**Submission description draft** · Apne deployed build par har claim verify karke edit karo.

> OfferTrust lets a candidate share specific parts of an issuer-verified offer with a recruiter and revoke access later. Our demo follows a ₹12 LPA offer and a second copy claiming ₹18 LPA. The app uses generative AI to extract salary figures with source quotes. An authorized reviewer sees the discrepancy and records a decision. I used Claude Code to build the workflow and test permissions.

**Final acceptance checks**

- A private browser can open the live URL and run the synthetic scenario without credentials. The public GitHub repo opens when signed out.
- A second visitor gets a fresh scenario. The application never exposes live admin powers, private offer files or service keys through the public demo.
- An unapproved issuer cannot issue a verified offer. An original submitted by the wrong candidate cannot become their verified offer. Re-uploading identical bytes produces one receipt.
- An unrelated recruiter sees no offer details before consent. With CTC-only consent the actual response excludes fixed, variable and PDF; the next request after revoke or expiry omits the salary entirely.
- Original and modified documents share a reference, differ in bytes and produce the expected numeric evidence. Missing AI output leaves a usable human-review path.
- The official record survives a disputed upload. A report alone does not blacklist anyone. Admin review, evidence, reason and appeal are traceable.
- Repo README opens with the live link and demo path. Submit using the registered email with both correct URLs and the short AI description. Keep the submission confirmation.

**Included files.** `fixtures/issuer-original.pdf` is the issuer's ₹12L sample (₹10L fixed + ₹2L variable). `fixtures/candidate-copy.pdf` contains ₹18L (₹16L fixed + ₹2L variable). `fixtures/expected.json` contains the actual SHA-256 digests and expected values for tests. All three files are synthetic demo data.

**Implementation references.** [Supabase database access](https://supabase.com/docs/guides/database/secure-data) · [Private storage](https://supabase.com/docs/guides/storage/buckets/fundamentals) · [Gemini structured outputs](https://ai.google.dev/gemini-api/docs/structured-output) · [Next.js deployment](https://vercel.com/docs/frameworks/full-stack/nextjs)
