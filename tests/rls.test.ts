import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
test("Postgres RLS: real SQL policies, direct recruiter denial and scoped RPC revoke/expiry", async () => {
  const db = new PGlite();
  await db.exec(
    `create role anon;create role authenticated;create role service_role;create schema auth;create table auth.users(id uuid primary key);create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;create function auth.jwt() returns jsonb language sql stable as $$select jsonb_build_object('aal','aal1')$$;grant usage on schema auth,public to authenticated;grant execute on function auth.uid() to authenticated;create schema storage;create table storage.objects(id uuid primary key default gen_random_uuid(),bucket_id text,name text);alter table storage.objects enable row level security;grant usage on schema storage to authenticated;grant select,insert on storage.objects to authenticated;create policy broad_existing_policy on storage.objects for all to authenticated using(true) with check(true);create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);`,
  );
  await db.exec(
    readFileSync("supabase/migrations/202611290001_offertrust.sql", "utf8"),
  );
  await db.exec(
    readFileSync(
      "supabase/migrations/202611290002_server_rate_limits.sql",
      "utf8",
    ),
  );
  const candidate = "00000000-0000-4000-8000-000000000001",
    issuer = "00000000-0000-4000-8000-000000000002",
    recruiter = "00000000-0000-4000-8000-000000000003",
    other = "00000000-0000-4000-8000-000000000004",
    org = "00000000-0000-4000-8000-000000000005",
    offer = "00000000-0000-4000-8000-000000000006",
    code = "00000000-0000-4000-8000-000000000007";
  await db.query("insert into auth.users values ($1),($2),($3),($4)", [
    candidate,
    issuer,
    recruiter,
    other,
  ]);
  await db.query("update public.profiles set request_code=$1 where id=$2", [
    code,
    candidate,
  ]);
  await db.query(
    "insert into public.organizations(id,name,requested_by,evidence_path,approved,approved_by,approved_at) values($1,'Neem Labs',$2,'private/evidence',true,$2,now())",
    [org, issuer],
  );
  await db.query(
    "insert into public.memberships values($1,$2,'issuer',true,$2),($1,$3,'recruiter',true,$2),($1,$4,'recruiter',true,$2)",
    [org, issuer, recruiter, other],
  );
  await db.query(
    "insert into public.issued_offers(id,issuer_id,candidate_id,reference,role,ctc,fixed,variable,valid_until,original_path,original_sha256,created_by) values($1,$2,$3,'OT-DEMO-1042','Engineer',1200000,1000000,200000,now()+interval '1 day','private/original',repeat('a',64),$4)",
    [offer, org, candidate, issuer],
  );
  const as = async (id: string) => {
    await db.exec("reset role");
    await db.query("select set_config('request.jwt.claim.sub',$1,false)", [id]);
    await db.exec("set role authenticated");
  };
  await db.exec(
    "insert into storage.objects(bucket_id,name) values('offer-documents','private/original')",
  );
  await db.exec(
    readFileSync(
      "supabase/migrations/202611290003_organization_onboarding.sql",
      "utf8",
    ),
  );
  await as(recruiter);
  await assert.rejects(() =>
    db.query("select public.consume_server_limit('forged',100,60)"),
  );
  await assert.rejects(() =>
    db.query("select * from public.server_rate_limits"),
  );
  assert.equal(
    (await db.query("select * from public.issued_offers")).rows.length,
    0,
  );
  assert.equal(
    (await db.query("select * from storage.objects")).rows.length,
    0,
  );
  assert.equal(
    (await db.query("select * from public.submitted_documents")).rows.length,
    0,
  );
  const disclose = async () =>
    (
      await db.query<{ value: Record<string, unknown> }>(
        "select public.read_shared_offer($1) as value",
        [code],
      )
    ).rows[0].value;
  assert.deepEqual(await disclose(), { status: "Consent required" });
  await db.query("select public.request_access($1)", [code]);
  await as(candidate);
  assert.equal(
    (await db.query("select * from public.issued_offers")).rows.length,
    1,
  );
  const grant = (
    await db.query<{ id: string }>(
      "select public.grant_access($1,$2,array['ctc'],now()+interval '1 hour') as id",
      [offer, recruiter],
    )
  ).rows[0].id;
  await as(recruiter);
  assert.deepEqual(await disclose(), {
    status: "Consent active",
    ctc: { amount: 1200000, currency: "INR", period: "year" },
  });
  assert.equal(
    (await db.query("select * from public.issued_offers")).rows.length,
    0,
  );
  await assert.rejects(() =>
    db.query("update public.issued_offers set ctc=9000000"),
  );
  await assert.rejects(() =>
    db.query(
      "insert into public.audit_events(actor_id,action,outcome) values($1,'forged','Success')",
      [recruiter],
    ),
  );
  await assert.rejects(() =>
    db.query("select public.revoke_access($1)", [grant]),
  );
  await as(other);
  assert.deepEqual(await disclose(), { status: "Consent required" });
  await as(candidate);
  await db.query("select public.revoke_access($1)", [grant]);
  await as(recruiter);
  assert.deepEqual(await disclose(), { status: "Consent required" });
  await db.exec("reset role");
  await db.query(
    "update public.consent_grants set revoked_at=null,expires_at=now()-interval '1 second' where id=$1",
    [grant],
  );
  await as(recruiter);
  assert.deepEqual(await disclose(), { status: "Consent required" });
  await as(candidate);
  assert.equal(
    (await db.query("select * from public.audit_events")).rows.length,
    4,
  );
  await db.exec("reset role");
  await db.exec("set role anon");
  await assert.rejects(() => db.query("select * from public.issued_offers"));
  await db.exec("reset role");
  await db.exec("set role service_role");
  for (const expected of [true, true, false]) {
    const result = await db.query<{ allowed: boolean }>(
      "select public.consume_server_limit('test:key',2,60) as allowed",
    );
    assert.equal(result.rows[0].allowed, expected);
  }
  await db.exec("reset role");
  await db.exec(
    "update public.server_rate_limits set expires_at=now()-interval '1 second'",
  );
  await db.exec("set role service_role");
  assert.equal(
    (
      await db.query<{ allowed: boolean }>(
        "select public.consume_server_limit('test:key',2,60) as allowed",
      )
    ).rows[0].allowed,
    true,
  );
  await db.close();
});
