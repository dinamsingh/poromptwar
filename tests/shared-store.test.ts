import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash, randomUUID } from "node:crypto";
import { PGlite } from "@electric-sql/pglite";
import { seed, upload, ORIGINAL_HASH } from "../src/lib/domain";
test("shared demo persistence: service-only RPC, version conflicts and receipt uniqueness are atomic", async () => {
  const db = new PGlite();
  await db.exec(
    `create role anon;create role authenticated;create role service_role;create schema auth;create table auth.users(id uuid primary key);create function auth.uid() returns uuid language sql stable as $$select null::uuid$$;create function auth.jwt() returns jsonb language sql stable as $$select '{}'::jsonb$$;create schema storage;create table storage.objects(bucket_id text,name text);create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);`,
  );
  for (const file of [
    "202611290001_offertrust.sql",
    "202611290002_server_rate_limits.sql",
    "202611290003_organization_onboarding.sql",
    "202611290004_shared_demo_store.sql",
  ])
    await db.exec(readFileSync("supabase/migrations/" + file, "utf8"));
  const token = createHash("sha256").update("fictional-session").digest("hex"),
    s = seed();
  await db.exec("set role authenticated");
  await assert.rejects(() => db.query("select * from public.demo_scenarios"));
  await assert.rejects(() =>
    db.query("select public.load_demo_scenario($1)", [token]),
  );
  await db.exec("reset role");
  await db.exec("set role service_role");
  await db.query("select public.create_demo_scenario($1,$2::jsonb)", [
    token,
    JSON.stringify(s),
  ]);
  const load = async () =>
    (
      await db.query<{ value: { version: number; state: typeof s } }>(
        "select public.load_demo_scenario($1) as value",
        [token],
      )
    ).rows[0].value;
  const first = await load(),
    second = await load();
  assert.equal(first.version, second.version);
  upload(first.state, ORIGINAL_HASH, "issuer-original.pdf", "OT-DEMO-1042");
  const save = async (version: number, state: typeof s) =>
    (
      await db.query<{ ok: boolean }>(
        "select public.save_demo_scenario($1,$2,$3::jsonb) as ok",
        [token, version, JSON.stringify(state)],
      )
    ).rows[0].ok;
  assert.equal(await save(first.version, first.state), true);
  second.state.role = "reviewer";
  assert.equal(await save(second.version, second.state), false);
  const persisted = await load();
  assert.equal(persisted.version, 1);
  assert.equal(persisted.state.submissions.length, 1);
  assert.equal(persisted.state.role, "candidate");
  const duplicate = structuredClone(persisted.state);
  duplicate.submissions.push({ ...duplicate.submissions[0], id: randomUUID() });
  await assert.rejects(() => save(1, duplicate));
  assert.equal((await load()).version, 1);
  assert.equal((await load()).state.submissions.length, 1);
  await db.exec("reset role");
  await db.query(
    "update public.demo_scenarios set expires_at=now()-interval '1 second' where token_hash=$1",
    [token],
  );
  await db.exec("set role service_role");
  assert.equal(await load(), null);
  assert.equal(await save(1, persisted.state), false);
  await db.close();
});
