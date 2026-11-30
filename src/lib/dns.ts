/**
 * DNS-over-HTTPS TXT lookup for organization domain verification.
 * Cloudflare Workers have no node:dns, so public DoH resolvers are used
 * over fetch. No key is needed. Results are advisory only: a missing or
 * failed lookup never blocks a human approval decision.
 */
export type DnsTxtCheck = {
  domain: string;
  checked: boolean;
  txtRecords: string[];
  markerFound: boolean;
  error: string | null;
  checkedAt: string;
};

/** TXT marker an organization publishes to prove domain control. */
export const DNS_MARKER = "offertrust-verification";

const DOMAIN_RE = /^(?!-)[a-z0-9-]{1,63}(?<!-)(\.[a-z0-9-]{1,63})*\.[a-z]{2,}$/;

function normalizeDomain(domain: string): string {
  const clean = domain
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/\/.*$/, "")
    .replace(/\.$/, "");
  if (!DOMAIN_RE.test(clean)) {
    throw new Error("Provide a valid organization domain.");
  }
  return clean;
}

type DohJson = {
  Status?: number;
  Answer?: { type?: number; data?: string }[];
};

/**
 * Join Google DoH TXT answer segments: each data string is quoted, and one
 * record may arrive as several quoted parts that concatenate with no
 * separator (per DNS character-string rules).
 */
export function parseTxtRecords(body: unknown): string[] {
  const answer = (body as DohJson)?.Answer ?? [];
  const records: string[] = [];
  for (const entry of answer) {
    if (entry?.type !== 16 || typeof entry.data !== "string") continue;
    const joined = entry.data
      .split(/"\s*"/)
      .map((part) => part.replace(/^"|"$/g, ""))
      .join("");
    if (joined) records.push(joined);
  }
  return records;
}

export type DnsFetch = (url: string, init?: RequestInit) => Promise<Response>;

export async function verifyOrgDomain(
  domain: string,
  opts?: { fetchImpl?: DnsFetch; timeoutMs?: number },
): Promise<DnsTxtCheck> {
  const clean = normalizeDomain(domain);
  const checkedAt = new Date().toISOString();
  const fetchFn = opts?.fetchImpl ?? fetch;
  try {
    const res = await fetchFn(
      `https://dns.google/resolve?name=${encodeURIComponent(clean)}&type=TXT`,
      {
        headers: { accept: "application/json" },
        signal: AbortSignal.timeout(opts?.timeoutMs ?? 5000),
      },
    );
    if (!res.ok) {
      return {
        domain: clean,
        checked: false,
        txtRecords: [],
        markerFound: false,
        error: `DNS lookup failed (HTTP ${res.status}).`,
        checkedAt,
      };
    }
    const records = parseTxtRecords(await res.json());
    return {
      domain: clean,
      checked: true,
      txtRecords: records,
      markerFound: records.some((r) => r.includes(DNS_MARKER)),
      error: null,
      checkedAt,
    };
  } catch (e) {
    return {
      domain: clean,
      checked: false,
      txtRecords: [],
      markerFound: false,
      error: e instanceof Error ? e.message : "DNS lookup failed.",
      checkedAt,
    };
  }
}
