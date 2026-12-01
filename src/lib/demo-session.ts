import { NextRequest } from "next/server";
import { read } from "./store";
import { Denied } from "./domain/state";
import type { State } from "./types";

/**
 * Read the demo scenario bound to the visitor's HttpOnly `ot_demo` cookie.
 * Shared by the demo-scoped API routes so each one enforces the same
 * "start a demo first" boundary as `/api/demo` itself.
 */
export async function demoState(req: NextRequest): Promise<State> {
  const t = req.cookies.get("ot_demo")?.value;
  const s = t ? await read(t) : null;
  if (!s) throw new Denied("Start a demo first.");
  return s;
}
