import { supabaseUrl, supabaseClientKey } from "./config";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { createHash } from "node:crypto";
import { liveAuthConfigured } from "../live-config";

export async function sessionClient() {
  if (!liveAuthConfigured())
    throw new Error("Private authentication is not configured.");
  const jar = await cookies();
  return createServerClient(supabaseUrl()!, supabaseClientKey()!, {
    cookieOptions: {
      httpOnly: true,
      sameSite: "lax",
      secure: new URL(process.env.AUTH_SITE_URL!).protocol === "https:",
      path: "/",
    },
    cookies: {
      getAll: () => jar.getAll(),
      setAll: (values) => {
        for (const { name, value, options } of values)
          jar.set(name, value, options);
      },
    },
  });
}

/**
 * Server-only client that bypasses RLS. Only ever called from server code
 * that has already authenticated the user and enforces ownership itself
 * (candidate_id = the signed-in user). Required because the
 * `offer-documents` bucket and the write paths are server-only by policy:
 * no INSERT policy exists for authenticated users, so a session client
 * cannot save a document or a submission row at all.
 */
export function serviceClient() {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!liveAuthConfigured() || !key)
    throw new Error("Private submission storage is not configured.");
  return createClient(supabaseUrl()!, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

/** This service credential is used only for the server-only rate-limit RPC. */
export async function authRateLimit(email: string) {
  if (!liveAuthConfigured())
    throw new Error("Private authentication is not configured.");
  const db = serviceClient();
  const key = createHash("sha256")
    .update(email.trim().toLowerCase())
    .digest("hex");
  for (const args of [
    { limit_key: "auth:global", max_count: 200, window_seconds: 3600 },
    { limit_key: "auth:account:" + key, max_count: 10, window_seconds: 900 },
  ]) {
    const { data, error } = await db.rpc("consume_server_limit", args);
    if (error)
      throw new Error(
        "Authentication protection is unavailable. Try again later.",
      );
    if (data !== true) throw new Error("Too many attempts. Try again later.");
  }
}
