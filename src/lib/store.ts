import type { State } from "./domain";
/** Explicit driver prevents a Workers instance from silently using ephemeral local state. */
async function driver() {
  const mode = process.env.DEMO_STORE_BACKEND || "sqlite";
  if (mode === "supabase") return import("./store-supabase");
  if (mode === "sqlite") return import("./store-local");
  throw new Error("Unknown demo persistence backend.");
}
export async function read(token: string): Promise<State | null> {
  return (await driver()).read(token);
}
export async function createScenario(): Promise<string> {
  return (await driver()).createScenario();
}
export async function limit(
  key: string,
  max: number,
  seconds: number,
): Promise<void> {
  await (await driver()).limit(key, max, seconds);
}
/** Callbacks must be synchronous and side-effect-free: remote CAS may retry them. */
export async function mutate<T>(
  token: string,
  fn: (s: State) => T,
): Promise<T> {
  return (await driver()).mutate(token, fn);
}
