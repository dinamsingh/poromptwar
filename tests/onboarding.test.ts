import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
test("public company onboarding: owned clean evidence, pending membership, MFA admin review and tenant isolation", async () => {
  const db = new PGlite();
  await db.exec(
    `create role anon;create role authenticated;create role service_role;create schema auth;create table auth.users(id uuid primary key);create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;create function auth.jwt() returns jsonb language sql stable as $$select jsonb_build_object('aal',current_setting('request.jwt.claim.aal',true))$$;grant usage on schema auth,public to authenticated;grant execute on all functions in schema auth to authenticated;create schema storage;create table storage.objects(id uuid primary key default gen_random_uuid(),bucket_id text,name text);create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);`,
  );
  for (const file of [
    "202611290001_offertrust.sql",
    "202611290002_server_rate_limits.sql",
    "202611290003_organization_onboarding.sql",
  ])
    await db.exec(readFileSync("supabase/migrations/" + file, "utf8"));
  const applicant = "00000000-0000-4000-8000-000000000011",
    outsider = "00000000-0000-4000-8000-000000000012",
    admin = "00000000-0000-4000-8000-000000000013";
  await db.query("insert into auth.users values($1),($2),($3)", [
    applicant,
    outsider,
    admin,
  ]);
  assert.equal(
    (await db.query("select * from public.profiles")).rows.length,
    3,
  );
  assert.equal(
    (await db.query("select * from public.memberships")).rows.length,
    0,
  );
  await db.query("insert into public.platform_admins values($1)", [admin]);
  const receipt = (
    await db.query<{ id: string }>(
      "insert into public.private_upload_receipts(uploader_id,private_path,digest,purpose,scan_status) values($1,'opaque/company-evidence',repeat('b',64),'organization-evidence','Pending') returning id",
      [applicant],
    )
  ).rows[0].id;
  await db.exec(
    "insert into storage.objects(bucket_id,name) values('offer-documents','opaque/company-evidence')",
  );
  const as = async (id: string, aal = "aal1") => {
    await db.exec("reset role");
    await db.query(
      "select set_config('request.jwt.claim.sub',$1,false),set_config('request.jwt.claim.aal',$2,false)",
      [id, aal],
    );
    await db.exec("set role authenticated");
  };
  const request = () =>
    db.query<{ id: string }>(
      "select public.request_organization('Fictional Company',$1,'issuer') as id",
      [receipt],
    );
  await as(applicant);
  await assert.rejects(request);
  await assert.rejects(() =>
    db.query("update public.private_upload_receipts set scan_status='Clean'"),
  );
  await assert.rejects(() =>
    db.query("insert into public.platform_admins values($1)", [applicant]),
  );
  await db.exec("reset role");
  await db.query(
    "update public.private_upload_receipts set scan_status='Clean' where id=$1",
    [receipt],
  );
  await as(outsider);
  await assert.rejects(request);
  await as(applicant);
  const org = (await request()).rows[0].id;
  assert.equal((await request()).rows[0].id, org);
  assert.equal(
    (
      await db.query<{ approved: boolean }>(
        "select approved from public.memberships",
      )
    ).rows[0].approved,
    false,
  );
  assert.equal(
    (
      await db.query<{ yes: boolean }>(
        "select public.issuer_member($1) as yes",
        [org],
      )
    ).rows[0].yes,
    false,
  );
  await assert.rejects(() =>
    db.query(
      "select public.review_organization($1,true,'A detailed reason cannot authorize self approval.')",
      [org],
    ),
  );
  await as(outsider);
  assert.equal(
    (await db.query("select * from public.organizations")).rows.length,
    0,
  );
  await as(admin);
  await assert.rejects(() =>
    db.query(
      "select public.review_organization($1,true,'MFA is still required for an admin.')",
      [org],
    ),
  );
  await as(admin, "aal2");
  await assert.rejects(() =>
    db.query("select public.review_organization($1,true,'short')", [org]),
  );
  await db.query(
    "select public.review_organization($1,true,'Verified the company evidence and requester authority.')",
    [org],
  );
  await as(applicant);
  assert.equal(
    (
      await db.query<{ yes: boolean }>(
        "select public.issuer_member($1) as yes",
        [org],
      )
    ).rows[0].yes,
    true,
  );
  const row = (
    await db.query<{ approved_by: string; verification_state: string }>(
      "select approved_by,verification_state from public.organizations",
    )
  ).rows[0];
  assert.equal(row.approved_by, admin);
  assert.equal(row.verification_state, "Approved");
  await as(admin, "aal2");
  await assert.rejects(() =>
    db.query(
      "select public.review_organization($1,false,'Cannot silently change a completed review.')",
      [org],
    ),
  );
  await db.exec("reset role");
  await db.exec("set role anon");
  await assert.rejects(request);
  await db.close();
});
