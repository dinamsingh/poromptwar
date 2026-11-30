export type EmlSummary = {
  fromAddress: string | null;
  fromDomain: string | null;
  returnPathDomain: string | null;
  replyToDomain: string | null;
  spf: "PASS" | "FAIL" | "SOFTFAIL" | "NONE";
  dkim: "PASS" | "FAIL" | "NONE";
  dmarc: "PASS" | "FAIL" | "NONE";
  anomalies: string[];
};

const FREE_MAIL = new Set([
  "gmail.com",
  "yahoo.com",
  "yahoo.co.in",
  "outlook.com",
  "hotmail.com",
  "proton.me",
  "protonmail.com",
]);

function pickAddress(raw: string | undefined): string | null {
  if (!raw) return null;
  const angled = raw.match(/<([a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,})>/i)?.[1];
  const bare = raw.match(/\b([a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,})\b/i)?.[1];
  return (angled || bare || "").toLowerCase() || null;
}

function domainOf(email: string | null): string | null {
  if (!email) return null;
  const i = email.indexOf("@");
  return i > 0 ? email.slice(i + 1) : null;
}

function authStatus(header: string, mech: "spf" | "dkim" | "dmarc") {
  const m = header.match(
    new RegExp(`${mech}\\s*=\\s*(pass|fail|softfail|permerror)`, "i"),
  );
  const val = m?.[1]?.toLowerCase();
  if (val === "pass") return "PASS" as const;
  if (val === "softfail") return "SOFTFAIL" as const;
  if (val === "fail" || val === "permerror") return "FAIL" as const;
  return "NONE" as const;
}

/** Deterministically parse RFC-5322 headers from raw .eml text (no HTML execution). */
export function parseEmlHeaders(raw: string): EmlSummary {
  if (!raw.trim() || Buffer.byteLength(raw, "utf8") > 2 * 1024 * 1024) {
    throw new Error("Provide non-empty .eml header text up to 2 MiB.");
  }
  const split = raw.search(/\r?\n\r?\n/);
  const head = (split >= 0 ? raw.slice(0, split) : raw).replace(
    /\r?\n([ \t]+)/g,
    " ",
  );
  const headers = new Map<string, string[]>();
  for (const line of head.split(/\r?\n/)) {
    const idx = line.indexOf(":");
    if (idx <= 0) continue;
    const key = line.slice(0, idx).trim().toLowerCase();
    headers.set(key, [...(headers.get(key) || []), line.slice(idx + 1).trim()]);
  }
  if (!headers.get("from")?.[0] && !headers.get("subject")?.[0]) {
    throw new Error("Invalid .eml input: missing From or Subject header.");
  }

  const fromAddress = pickAddress(headers.get("from")?.[0]);
  const fromDomain = domainOf(fromAddress);
  const returnPathDomain = domainOf(
    pickAddress(headers.get("return-path")?.[0]),
  );
  const replyToDomain = domainOf(pickAddress(headers.get("reply-to")?.[0]));
  const spfHeaders = (headers.get("received-spf") || []).map((v) =>
    /^(?:pass|fail|softfail|permerror)\b/i.test(v) ? `spf=${v}` : v,
  );
  const authRaw = [
    ...(headers.get("authentication-results") || []),
    ...spfHeaders,
  ].join(" ; ");

  const spf = authStatus(authRaw, "spf");
  const dkimRaw = authStatus(authRaw, "dkim");
  const dkim = dkimRaw === "SOFTFAIL" ? "FAIL" : dkimRaw;
  const dmarcRaw = authStatus(authRaw, "dmarc");
  const dmarc = dmarcRaw === "SOFTFAIL" ? "FAIL" : dmarcRaw;

  const anomalies: string[] = [];
  if (fromDomain && returnPathDomain && fromDomain !== returnPathDomain) {
    anomalies.push(
      `Return-Path domain (${returnPathDomain}) mismatches From (${fromDomain}).`,
    );
  }
  if (fromDomain && replyToDomain && fromDomain !== replyToDomain) {
    anomalies.push(
      `Reply-To domain (${replyToDomain}) mismatches From (${fromDomain}).`,
    );
  }
  if (spf === "FAIL" || spf === "SOFTFAIL") anomalies.push(`SPF_${spf}`);
  if (dkim === "FAIL") anomalies.push("DKIM_FAIL");
  if (dmarc === "FAIL") anomalies.push("DMARC_FAIL");
  if (fromDomain && FREE_MAIL.has(fromDomain)) {
    anomalies.push(`Free webmail sender (${fromDomain}).`);
  }

  return {
    fromAddress,
    fromDomain,
    returnPathDomain,
    replyToDomain,
    spf,
    dkim,
    dmarc,
    anomalies,
  };
}
