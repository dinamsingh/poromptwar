-- Repeatable synthetic seed for an explicitly isolated development project.
-- Real user UUIDs must be created through Supabase Auth, never fabricated in production.
-- Synthetic runtime demo seed is src/lib/domain.ts::seed() and runs per visitor.
-- To exercise SQL authorization without cloud credentials: npm test (PGlite integration).
select 'OfferTrust uses fictional-only runtime seeds; no genuine records inserted.' as seed_status;
