# Efficiency

What the app costs to run and where the limits are. Numbers are measured
from the deployed Worker and the repository; nothing here is a projection.

## Deployment footprint

- One Cloudflare Workers app (OpenNext packaging) serves the whole product
  — frontend, API routes, and the demo store — at
  https://offertrust.singhdindayal394.workers.dev. No separate API server.
- Worker v10 (deployed 30 Nov 2026 from GitHub head `8fc60930`): total
  upload 9,936.72 KiB / gzip 2,081.71 KiB. The bundle size is dominated by
  the Next.js server runtime and the PDF.js build in `unpdf`.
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

## What is not optimized yet

- No extraction cache: every Reviewer extraction calls Groq again (a
  7-day cache is a follow-up, not shipped). The 6-per-scenario cap bounds
  the cost in the meantime.
- No near-duplicate detection beyond exact SHA-256.
- The Workers bundle is ~10 MB uncompressed; no bundle-splitting work has
  been done. No latency or CPU-time measurements have been taken, so none
  are claimed here.
- Supabase egress/MAU/storage usage for the live project is not monitored
  by this repo; the Management API has no spend endpoint, so usage figures
  come from the Supabase dashboard.
