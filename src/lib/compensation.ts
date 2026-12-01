/** Conservative, quote-bound normalization. Unknown periods stay unknown. */
export type PayField = "ctc" | "fixed" | "variable";
const ANNUAL = /\b(?:annual|per year|yearly|per annum|p\.?a\.?|lpa)\b/i;
const MONTHLY = /\b(?:monthly|per month|p\.?m\.?)\b/i;
const LABEL: Record<PayField, RegExp> = {
  ctc: /\b(?:total (?:cost|ctc)|ctc|cost to company|annual compensation)\b/i,
  fixed: /\b(?:fixed(?: pay)?|base salary|basic pay)\b/i,
  variable: /\b(?:variable(?: pay)?|performance bonus|bonus)\b/i,
};
const NONRECURRING =
  /\b(?:joining|sign[ -]?on|one[ -]?time|equity|rsu|stock)\b/i;
const MONEY =
  /(?:\bINR\b|₹|\bRs\.?)\s*([\d,]+(?:\.\d+)?)(?:\s*(crores?|cr\b|lakhs?|lacs?|lpa\b))?/gi;

function periodOf(text: string): "year" | "month" | null {
  const annual = ANNUAL.test(text),
    monthly = MONTHLY.test(text);
  return annual === monthly ? null : annual ? "year" : "month";
}

type PayTerm = { amount: number; period: "year" | "month"; annual: number };
export function supportedPayTerm(
  quote: string,
  text: string,
  field: PayField,
): PayTerm | null {
  return readPayTerm(quote, text, field, true);
}
function readPayTerm(
  quote: string,
  text: string,
  field: PayField,
  checkSourceContext: boolean,
): PayTerm | null {
  if (!text.includes(quote) || !LABEL[field].test(quote)) return null;
  if (NONRECURRING.test(quote)) return null;
  if (Object.values(LABEL).filter((label) => label.test(quote)).length !== 1)
    return null;
  const figures = [...quote.matchAll(MONEY)];
  // A quote with several figures cannot establish which number labels this field.
  if (figures.length !== 1) return null;
  const figure = figures[0];
  // A range or unsupported scale is not a single annual figure. Do not
  // truncate e.g. "INR 12 million" to twelve rupees or keep a range's low end.
  const tail = quote.slice(figure.index! + figure[0].length);
  if (
    /^\s*(?:[-–—/]\s*(?:INR|₹|Rs\.?)?\s*\d|(?:to|millions?|billions?|thousands?|hundreds?|mn|bn|k|m)\b|[eE][+-]?\d|%)/i.test(
      tail,
    )
  )
    return null;
  if (
    !/^(?:\d+|\d{1,3}(?:,\d{3})+|\d{1,2}(?:,\d{2})*,\d{3})(?:\.\d+)?$/.test(
      figure[1],
    )
  )
    return null;
  const multiplier = /^(?:cr|crore)/i.test(figure[2] ?? "")
    ? 10000000
    : figure[2]
      ? 100000
      : 1;
  const amount = Number(figure[1].replaceAll(",", "")) * multiplier;
  if (!Number.isSafeInteger(amount) || amount < 0) return null;
  const lines = text.split("\n").filter((line) => line.includes(quote));
  // All occurrences must agree: a repeated label in mixed-period tables is ambiguous.
  const periods = lines.map((line) => {
    if (ANNUAL.test(line) || MONTHLY.test(line)) return periodOf(line);
    const headers = text
      .split("\n")
      .filter((s) =>
        /^\s*(?:all amounts\b|annual compensation\s*$|monthly compensation\s*$)/i.test(
          s,
        ),
      );
    const headerPeriods = headers.map(periodOf);
    return headerPeriods.length &&
      headerPeriods.every(Boolean) &&
      new Set(headerPeriods).size === 1
      ? headerPeriods[0]
      : null;
  });
  if (!periods.length || periods.some((p) => !p || p !== periods[0]))
    return null;
  const period = periods[0]!;
  // A provider may quote only a prefix, hiding a range or scale word.
  // Validate the complete source line too; a longer context must support
  // exactly the same amount and period. Check context only once to keep work bounded.
  for (const line of checkSourceContext ? lines : []) {
    if (line === quote) continue;
    const full = readPayTerm(line, text, field, false);
    if (!full || full.amount !== amount || full.period !== period) return null;
  }
  const annual = period === "month" ? amount * 12 : amount;
  if (!Number.isSafeInteger(annual)) return null;
  return { amount, period, annual };
}

export function localPayValue(text: string, field: PayField): number | null {
  const relevant = text
    .split("\n")
    .filter(
      (line) => LABEL[field].test(line) && [...line.matchAll(MONEY)].length > 0,
    );
  MONEY.lastIndex = 0;
  if (!relevant.length) return null;
  const terms = relevant.map((line) => supportedPayTerm(line, text, field));
  if (terms.some((t) => !t)) return null;
  const values = new Set(terms.map((t) => t!.annual));
  return values.size === 1 ? terms[0]!.annual : null;
}
