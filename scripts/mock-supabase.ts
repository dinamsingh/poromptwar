/** LOCAL TEST HARNESS ONLY. A PostgreSQL RPC gateway for workerd integration tests, not a Supabase service. */
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
async function main() {
  const db = new PGlite();
  await db.exec(
    `create role anon;create role authenticated;create role service_role;create schema auth;create table auth.users(id uuid primary key);create function auth.uid() returns uuid language sql stable as $$select null::uuid$$;create schema storage;create table storage.objects(bucket_id text,name text);create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);`,
  );
  for (const file of [
    "202611290001_offertrust.sql",
    "202611290002_server_rate_limits.sql",
    "202611290004_shared_demo_store.sql",
  ])
    await db.exec(await readFile("supabase/migrations/" + file, "utf8"));
  await db.exec("set role service_role");
  const rpc: Record<string, { sql: string; args: string[] }> = {
    consume_server_limit: {
      sql: "select public.consume_server_limit($1,$2,$3) as value",
      args: ["limit_key", "max_count", "window_seconds"],
    },
    create_demo_scenario: {
      sql: "select public.create_demo_scenario($1,$2::jsonb) as value",
      args: ["token_hash", "initial_state"],
    },
    load_demo_scenario: {
      sql: "select public.load_demo_scenario($1) as value",
      args: ["token_hash"],
    },
    save_demo_scenario: {
      sql: "select public.save_demo_scenario($1,$2,$3::jsonb) as value",
      args: ["token_hash", "expected_version", "next_state"],
    },
  };
  const server = createServer(async (req, res) => {
    res.setHeader("Content-Type", "application/json");
    try {
      if (req.headers.authorization !== "Bearer test-only-service-key") {
        res.writeHead(401).end('{"message":"test credential required"}');
        return;
      }
      const name = new URL(req.url || "/", "http://localhost").pathname
        .split("/")
        .at(-1)!;
      const fn = rpc[name];
      if (req.method !== "POST" || !fn) {
        res.writeHead(404).end("{}");
        return;
      }
      const chunks: Buffer[] = [];
      let size = 0;
      for await (const part of req) {
        size += part.length;
        if (size > 1000000) {
          res.writeHead(413).end("{}");
          return;
        }
        chunks.push(part);
      }
      const body = JSON.parse(Buffer.concat(chunks).toString());
      const result = await db.query<{ value: unknown }>(
        fn.sql,
        fn.args.map((k) =>
          typeof body[k] === "object" ? JSON.stringify(body[k]) : body[k],
        ),
      );
      res.writeHead(200).end(JSON.stringify(result.rows[0].value));
    } catch {
      res.writeHead(400).end('{"message":"test RPC failed"}');
    }
  });
  server.listen(54329, "127.0.0.1", () =>
    console.log(
      "Fictional PostgreSQL test RPC gateway listening on 54329. No real Supabase connection.",
    ),
  );
}
void main().catch(() => {
  console.error("Test RPC gateway failed to start.");
  process.exitCode = 1;
});
