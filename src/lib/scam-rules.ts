export type ForensicSignal = {
  code: string;
  severity: "info" | "low" | "medium" | "high";
  message: string;
  advisoryOnly: true;
};

const FREE_WEBMAIL_DOMAINS = new Set([
  "gmail.com",
  "yahoo.com",
  "yahoo.co.in",
  "outlook.com",
  "hotmail.com",
  "live.com",
  "icloud.com",
  "proton.me",
  "protonmail.com",
]);

const SMALL: Record<string, number> = {
  zero: 0,
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
  thirteen: 13,
  fourteen: 14,
  fifteen: 15,
  sixteen: 16,
  seventeen: 17,
  eighteen: 18,
  nineteen: 19,
};
const TENS: Record<string, number> = {
  twenty: 20,
  thirty: 30,
  forty: 40,
  fifty: 50,
  sixty: 60,
  seventy: 70,
  eighty: 80,
  ninety: 90,
};
const SCALES: Record<string, number> = {
  thousand: 1_000,
  lakh: 100_000,
  lakhs: 100_000,
  lac: 100_000,
  lacs: 100_000,
  million: 1_000_000,
  crore: 10_000_000,
  crores: 10_000_000,
};

export function makeSignal(
  code: string,
  severity: ForensicSignal["severity"],
  message: string,
): ForensicSignal {
  return { code, severity, message, advisoryOnly: true };
}

/** Parse written INR amounts such as "Twelve Lakhs" or "18.5 Lakh". */
export function parseWrittenInrAmount(phrase: string | null): number | null {
  if (!phrase?.trim()) return null;
  const tokens = phrase
    .toLowerCase()
    .replace(/,/g, "")
    .replace(/[^a-z0-9.\s]/g, " ")
    .split(/\s+/)
    .filter(Boolean);
  let total = 0;
  let cur = 0;
  let hit = false;
  for (const tok of tokens) {
    if (/^\d+(?:\.\d+)?$/.test(tok)) {
      cur += Number(tok);
      hit = true;
    } else if (tok in SMALL) {
      cur += SMALL[tok];
      hit = true;
    } else if (tok in TENS) {
      cur += TENS[tok];
      hit = true;
    } else if (tok === "hundred") {
      cur = (cur || 1) * 100;
      hit = true;
    } else if (tok in SCALES) {
      total += (cur || 1) * SCALES[tok];
      cur = 0;
      hit = true;
    }
  }
  return hit ? Math.round(total + cur) : null;
}

/** Verify fixed + variable arithmetic and optional words-vs-numbers consistency. */
export function checkDeterministicCtc(input: {
  ctc: number | null;
  fixed: number | null;
  variable: number | null;
  writtenCtc?: string | null;
}) {
  const sum =
    input.fixed != null && input.variable != null
      ? input.fixed + input.variable
      : null;
  const sumMatches =
    sum !== null && input.ctc !== null
      ? Math.abs(sum - input.ctc) <= 100
      : null;
  const parsedWords = parseWrittenInrAmount(input.writtenCtc ?? null);
  const wordsMatch =
    parsedWords !== null && input.ctc !== null
      ? Math.abs(parsedWords - input.ctc) <= Math.max(100, input.ctc * 0.01)
      : null;
  return { sum, sumMatches, parsedWords, wordsMatch };
}

/** Evaluate deterministic recruitment scam heuristics (always advisory, never conclusive). */
export function evaluateScamSignals(input: {
  text: string;
  ctc?: number | null;
  cohortMedian?: number | null;
  senderEmail?: string | null;
}): ForensicSignal[] {
  const signals: ForensicSignal[] = [];
  const lower = input.text.toLowerCase();
  // Exclude legitimate salary table terms ("fixed pay INR ...") before checking upfront payment demands.
  const feeSurface = lower.replace(
    /\b(?:fixed|variable|basic|gross|annual|monthly|total|base)\s+pay\b/g,
    "compensation",
  );
  const negatedFee =
    /\b(?:never|no|not|do not|does not)\b[^.\n]{0,40}\b(?:fee|fees|deposit|payment|charge)\b/i.test(
      feeSurface,
    );
  if (
    !negatedFee &&
    /\b(security deposit|registration fee|training fee|laptop deposit|processing fee|pay\s+(?:inr|rs\.?|₹))\b/i.test(
      feeSurface,
    )
  ) {
    signals.push(
      makeSignal(
        "UPFRONT_FEE_DEMAND",
        "high",
        "Document text references an upfront deposit or fee request.",
      ),
    );
  }
  if (
    /\b(must accept within 24 hours|immediate (?:wire|payment|transfer)|offer expires in \d+ hours)\b/i.test(
      lower,
    )
  ) {
    signals.push(
      makeSignal(
        "URGENCY_PRESSURE",
        "medium",
        "High-pressure acceptance or payment deadline language detected.",
      ),
    );
  }
  const domain = input.senderEmail?.trim().toLowerCase().split("@")[1];
  if (domain && FREE_WEBMAIL_DOMAINS.has(domain)) {
    signals.push(
      makeSignal(
        "FREE_WEBMAIL_SENDER",
        "high",
        `Recruiter email uses consumer webmail (${domain}) rather than a corporate domain.`,
      ),
    );
  }
  if (
    input.ctc &&
    input.cohortMedian &&
    input.cohortMedian > 0 &&
    input.ctc > input.cohortMedian * 3
  ) {
    signals.push(
      makeSignal(
        "UNREALISTIC_COMPENSATION",
        "medium",
        "Compensation exceeds 3x the verified cohort median.",
      ),
    );
  }
  return signals;
}
