# Efficiency

What the app costs to run and where the limits are. Numbers are measured
from the deployed Worker and the repository; nothing here is a projection.

## Deployment footprint

- One Cloudflare Workers app (OpenNext packaging) serves the whole product
  — frontend, API routes, and the demo store — at
  https://offertrust.singhdindayal394.workers.dev. No separate API server.
- Current live deployment (`371f1c9c-800a-4716-80e9-90913d299f72`, 1 Dec 2026,
  RBAC permission matrix + deterministic verdict engine) runs the same OpenNext Workers packaging; historical
  Worker v10 (`8fc60930`) measured total upload `9,936.72 KiB` / gzip
  `2,081.71 KiB`, dominated by the Next.js server runtime and `unpdf`.
- Static assets are served from the Workers assets binding; the demo store
  is Supabase Postgres (server RPCs), not Worker memory or local disk.
  Local development still uses persistent SQLite.

## Request-path costs

- Demo scenario reads/writes go through Postgres RPCs
  (`load_demo_scenario`, `save_demo_scenario`, `create_demo_scenario`)
  with optimistic version checks and up to 12 retries on conflict; a
  unique constraint on scenario + candidate + reference + digest backs the
  one-receipt rule, so concurrent duplicate uploads converge to one receipt
  (proven by the 6-concurrent-upload HTTP test).
- Supabase fetch calls carry a 12-second abort timeout; Groq extraction
  carries an 18-second timeout.
- AI extraction is capped: 6 extractions per demo scenario and a shared
  daily cap of 100 (`AI_GLOBAL_DAILY_LIMIT`). A missing key, timeout, or
  invalid quote yields a truthfully labeled local-text manual-review
  result — never a fabricated AI answer.
- PDF limits bound the work: ≤3 MiB uploads, ≤10 pages, ≤50,000 extracted
  characters, ≤4,000 compensation characters sent to the model.
- Auth rate limits (10 attempts per account per 15 minutes, 200 per hour
  globally) are enforced by one Postgres RPC call per attempt; see
  [SECURITY.md](SECURITY.md).

## What is cached and what remains open

- **7-day AI extraction cache:** `extractEvidenceCached()` (`src/lib/evidence.ts`)
  maintains a bounded LRU cache (up to `256` entries, 7-day TTL) keyed by
  SHA-256 over document digest, Groq model, and extracted compensation text,
  storing verified `"Live AI"` outputs only (never local fallbacks). Cache hit
  rate is verified by `tests/forensics.test.ts`.
- **Self-hosted build fonts:** Replaced render-blocking `@import` Google Font
  stylesheets with build-time `next/font/google` (`DM_Sans`, `Manrope`).
- **Deterministic pre-checks:** PDF structure scanning, `.eml` header checks,
  INR words-vs-numbers arithmetic, and scam regex heuristics execute locally
  with zero model API cost.
- **Gated OCR (scanned PDFs only):** `extractDocumentText()`
  (`src/lib/ocr.ts`) runs the OCR.space adapter only when embedded text
  extraction finds nothing — never on every upload. Bounded cost: 1 MiB
  input cap, 15s timeout, one provider call per fallback. Without the
  `OCR_SPACE_API_KEY` secret the feature reports "not configured" and costs
  nothing.
- **DNS TXT org check:** `verifyOrgDomain()` (`src/lib/dns.ts`) is a single
  DNS-over-HTTPS fetch per check (5s timeout), rate-limited to 30 checks per
  hour per visitor. No key, no per-call cost beyond one HTTPS request.
- **Open operational items:** Production latency/CPU telemetry and live Supabase
  project spend metrics are read from Cloudflare/Supabase dashboards rather than
  queried by this repository; no custom bundle stripping has been applied to the
  `unpdf`/PDF.js server chunk yet.
