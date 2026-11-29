import { supabaseUrl } from "./supabase/config";
import { createClient } from "@supabase/supabase-js";
import { createHash, randomBytes } from "node:crypto";
import { seed, type State } from "./domain";
function client() {
  const url = supabaseUrl(),
    key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key)
    throw new Error("Shared demo persistence is not configured.");
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (input, init) =>
        fetch(input, { ...init, signal: AbortSignal.timeout(12000) }),
    },
  });
}
const hash = (s: string) => createHash("sha256").update(s).digest("hex");
async function load(token: string) {
  const { data, error } = await client().rpc("load_demo_scenario", {
    token_hash: hash(token),
  });
  if (error) throw new Error("Shared demo persistence is unavailable.");
  return data as { state: State; version: number } | null;
}
export async function read(token: string) {
  return (await load(token))?.state || null;
}
export async function createScenario() {
  const token = randomBytes(32).toString("base64url");
  const { error } = await client().rpc("create_demo_scenario", {
    token_hash: hash(token),
    initial_state: seed(),
  });
  if (error) throw new Error("Unable to create a persistent demo.");
  return token;
}
export async function limit(key: string, max: number, seconds: number) {
  const { data, error } = await client().rpc("consume_server_limit", {
    limit_key: "demo:" + hash(key),
    max_count: max,
    window_seconds: seconds,
  });
  if (error) throw new Error("Abuse protection is unavailable.");
  if (data !== true)
    throw new Error("Rate limit reached. Please try again later.");
}
export async function mutate<T>(
  token: string,
  fn: (s: State) => T,
): Promise<T> {
  for (let n = 0; n < 12; n++) {
    const snapshot = await load(token);
    if (!snapshot) throw new Error("Demo session expired. Start a new demo.");
    const result = fn(snapshot.state);
    const { data, error } = await client().rpc("save_demo_scenario", {
      token_hash: hash(token),
      expected_version: snapshot.version,
      next_state: snapshot.state,
    });
    if (error) throw new Error("Unable to persist demo changes. Please retry.");
    if (data === true) return result;
  }
  throw new Error("Concurrent demo update. Please retry.");
}
