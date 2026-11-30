import { createClient } from "@supabase/supabase-js";
/** No user/offer rows, keys or raw provider bodies are printed by this readiness probe. */
async function main() {
  const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL,
    clientKey =
      process.env.SUPABASE_PUBLISHABLE_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    serverKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !clientKey || !serverKey) {
    console.error(
      "BLOCKED: Supabase project URL, client key and server-only key are required. Configure credentials privately.",
    );
    process.exitCode = 2;
    return;
  }
  const server = createClient(url, serverKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (input, init) =>
        fetch(input, { ...init, signal: AbortSignal.timeout(10000) }),
    },
  });
  let failed = false;
  for (const table of [
    "profiles",
    "organizations",
    "memberships",
    "issued_offers",
    "server_rate_limits",
    "private_upload_receipts",
  ]) {
    const { error } = await server.from(table).select("*").limit(0);
    console.log(`${error ? "FAIL" : "PASS"}: required table ${table}`);
    failed ||= Boolean(error);
  }
  const { error: roleError } = await server
    .from("profiles")
    .select("role")
    .limit(0);
  console.log(
    `${roleError ? "FAIL" : "PASS"}: profiles.role column (migration 0005)`,
  );
  failed ||= Boolean(roleError);
  const { data: bucket, error: bucketError } =
    await server.storage.getBucket("offer-documents");
  const privateBucket = !bucketError && bucket?.public === false;
  console.log(
    `${privateBucket ? "PASS" : "FAIL"}: private offer-documents bucket`,
  );
  failed ||= !privateBucket;
  const response = await fetch(new URL("/auth/v1/settings", url), {
    headers: { apikey: clientKey },
    signal: AbortSignal.timeout(10000),
  });
  const settings = response.ok ? await response.json() : null;
  const confirmationRequired = settings?.mailer_autoconfirm === false;
  console.log(
    `${confirmationRequired ? "PASS" : "FAIL"}: email confirmation required`,
  );
  failed ||= !confirmationRequired;
  console.log(
    "UNRUN: real user login/refresh, email delivery, Storage isolation, admin MFA and backup restore. A readiness probe alone does not enable production.",
  );
  if (failed) process.exitCode = 1;
}
void main().catch(() => {
  console.error(
    "FAIL: Supabase connectivity probe did not complete. No credentials or provider response logged.",
  );
  process.exitCode = 1;
});
