import { createClient } from "@supabase/supabase-js";

/** In-memory HTTP double, not a live Supabase or database concurrency test. */
export function privateClientDouble(
  options: {
    role?: string;
    lookupError?: boolean;
    insertError?: string;
    race?: boolean;
    uncertainCommit?: boolean;
  } = {},
) {
  let row: Record<string, unknown> | null = null;
  let lookups = 0;
  let release: () => void;
  const barrier = new Promise<void>((resolve) => {
    release = resolve;
  });
  const uploaded: string[] = [],
    removed: string[] = [];
  let audits = 0;
  const respond = (data: unknown, status = 200) =>
    new Response(JSON.stringify(data), {
      status,
      headers: { "content-type": "application/json" },
    });
  const fetchImpl: typeof fetch = async (input, init) => {
    const url = new URL(String(input));
    const method = init?.method || "GET";
    if (url.pathname.endsWith("/profiles"))
      return respond({ role: options.role ?? "candidate" });
    if (url.pathname.endsWith("/issued_offers")) return respond(null);
    if (url.pathname.endsWith("/submitted_documents")) {
      if (method === "GET") {
        if (options.lookupError)
          return respond({ code: "PGRST000", message: "unavailable" }, 503);
        const snapshot = row;
        lookups++;
        if (options.race && lookups <= 2) {
          if (lookups === 2) release!();
          await barrier;
        }
        return respond(snapshot);
      }
      if (row || options.insertError)
        return respond(
          { code: options.insertError ?? "23505", message: "constraint" },
          409,
        );
      row = { ...JSON.parse(String(init?.body)), id: "receipt-1" };
      if (options.uncertainCommit)
        return respond({ code: "", message: "response lost" }, 503);
      return respond({ id: "receipt-1" });
    }
    if (url.pathname.endsWith("/audit_events")) {
      audits++;
      return respond(null, 201);
    }
    if (url.pathname.startsWith("/storage/v1/object/offer-documents")) {
      if (method === "DELETE") {
        removed.push(...JSON.parse(String(init?.body)).prefixes);
        return respond([]);
      }
      uploaded.push(url.pathname.split("/offer-documents/")[1]);
      return respond({ Key: uploaded.at(-1) });
    }
    throw new Error(`Unexpected test request: ${method} ${url.pathname}`);
  };
  const client = createClient(
    "https://supabase.invalid",
    "fictional-test-only",
    {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { fetch: fetchImpl },
    },
  );
  return { client, uploaded, removed, row: () => row, audits: () => audits };
}
