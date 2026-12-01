import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  compensationText,
  extractEvidence,
  validateEvidence,
} from "../src/lib/evidence";

const fixtureText = async () =>
  compensationText(readFileSync("fixtures/issuer-original.pdf"));

test("Groq extraction accepts validated live quotes (stubbed fetch)", async () => {
  const text = await fixtureText();
  const line = (re: RegExp) => text.split("\n").find((s) => re.test(s))!;
  const amount = (quote: string) =>
    Number(quote.match(/INR\s*([\d,]+)/)![1].replaceAll(",", ""));
  const ctcQuote = line(/^Total cost/);
  const fixedQuote = line(/^Fixed pay/);
  const variableQuote = line(/^Variable pay/);
  const stub = {
    ok: true,
    json: async () => ({
      choices: [
        {
          message: {
            content: JSON.stringify({
              ctc: {
                amount: amount(ctcQuote),
                currency: "INR",
                period: "year",
                quote: ctcQuote,
              },
              fixed: {
                amount: amount(fixedQuote),
                currency: "INR",
                period: "year",
                quote: fixedQuote,
              },
              variable: {
                amount: amount(variableQuote),
                currency: "INR",
                period: "year",
                quote: variableQuote,
              },
            }),
          },
        },
      ],
    }),
  };
  const savedKey = process.env.GROQ_API_KEY;
  const savedFetch = globalThis.fetch;
  process.env.GROQ_API_KEY = "gsk_test_stub";
  globalThis.fetch = (async () => stub) as unknown as typeof fetch;
  try {
    const e = await extractEvidence(text);
    assert.equal(e.source, "Live AI");
    assert.equal(e.ctc, 1200000);
    assert.equal(e.fixed, 1000000);
    assert.equal(e.variable, 200000);
  } finally {
    globalThis.fetch = savedFetch;
    if (savedKey !== undefined) process.env.GROQ_API_KEY = savedKey;
    else delete process.env.GROQ_API_KEY;
  }
});

test("Groq failure falls back to honest local text, never a fabricated result", async () => {
  const text = await fixtureText();
  const savedKey = process.env.GROQ_API_KEY;
  const savedFetch = globalThis.fetch;
  process.env.GROQ_API_KEY = "gsk_test_stub";
  try {
    // Network error.
    globalThis.fetch = (async () => {
      throw new Error("network down");
    }) as unknown as typeof fetch;
    const network = await extractEvidence(text);
    assert.equal(network.source, "Local text • manual review");
    assert.ok(network.note.includes("Model unavailable"));
    assert.equal(network.ctc, 1200000);
    // HTTP error from the provider.
    globalThis.fetch = (async () => ({
      ok: false,
      status: 429,
    })) as unknown as typeof fetch;
    const http = await extractEvidence(text);
    assert.equal(http.source, "Local text • manual review");
    assert.ok(http.note.includes("Model unavailable"));
    // Empty model output.
    globalThis.fetch = (async () => ({
      ok: true,
      json: async () => ({ choices: [] }),
    })) as unknown as typeof fetch;
    const empty = await extractEvidence(text);
    assert.equal(empty.source, "Local text • manual review");
  } finally {
    globalThis.fetch = savedFetch;
    if (savedKey !== undefined) process.env.GROQ_API_KEY = savedKey;
    else delete process.env.GROQ_API_KEY;
  }
});

test("validateEvidence rejects unsupported evidence (amount without a quote)", () => {
  const unknown = { amount: null, currency: null, period: null, quote: null };
  assert.throws(() =>
    validateEvidence(
      {
        ctc: {
          amount: 1200000,
          currency: "INR",
          period: "year",
          quote: null,
        },
        fixed: unknown,
        variable: unknown,
      },
      "Total cost to company (CTC) INR 1,200,000",
    ),
  );
});

import { localEvidence } from "../src/lib/evidence";

const unknownTerm = { amount: null, currency: null, period: null, quote: null };
const validatedCtc = (
  quote: string,
  text: string,
  amount: number,
  period: "month" | "year",
) =>
  validateEvidence(
    {
      ctc: { amount, currency: "INR", period, quote },
      fixed: unknownTerm,
      variable: unknownTerm,
    },
    text,
  );

test("pay normalization: unknown period stays unknown; monthly annualizes; lakh units retain precision", () => {
  assert.equal(localEvidence("Total CTC INR 1,200,000").ctc, null);
  assert.equal(localEvidence("Fixed pay INR 80,000 per month").fixed, 960000);
  assert.equal(localEvidence("Total CTC INR 12.5 lakh per annum").ctc, 1250000);
  assert.equal(
    localEvidence("Total CTC INR 1.2 crore per annum").ctc,
    12000000,
  );
  assert.equal(localEvidence("Variable pay INR 0 per annum").variable, 0);
});

test("pay normalization: another field's annual period cannot turn unknown pay into annual pay", () => {
  const text =
    "Fixed pay INR 80,000 per month\nTotal CTC INR 1,200,000\nVariable pay INR 100,000 per annum";
  const e = localEvidence(text);
  assert.equal(e.fixed, 960000);
  assert.equal(e.ctc, null);
  assert.equal(e.variable, 100000);
  assert.throws(() =>
    validatedCtc("Total CTC INR 1,200,000", text, 1200000, "year"),
  );
});

test("pay normalization: document-wide amounts header is explicit support but conflicting periods fail closed", () => {
  assert.equal(
    localEvidence("Fixed pay INR 100,000\nAll amounts per month.").fixed,
    1200000,
  );
  assert.equal(
    localEvidence("Total CTC INR 1,000\nAll amounts per month and per year.")
      .ctc,
    null,
  );
  assert.equal(
    localEvidence("Total CTC INR 1,000 per month or per annum").ctc,
    null,
  );
  assert.equal(
    localEvidence(
      "Total CTC INR 1,000 per month\nTotal CTC INR 1,000 per annum",
    ).ctc,
    null,
  );
  assert.equal(
    localEvidence(
      "Total CTC INR 1,000 per annum\nTotal CTC INR 2,000 per annum",
    ).ctc,
    null,
  );
});

test("pay normalization: multiple amounts and one-time bonus cannot masquerade as recurring variable pay", () => {
  assert.equal(
    localEvidence("CTC INR 1,200,000 fixed INR 1,000,000 per annum").ctc,
    null,
  );
  assert.equal(
    localEvidence("Joining bonus INR 100,000 per annum").variable,
    null,
  );
  assert.equal(
    localEvidence("One-time performance bonus INR 100,000 per annum").variable,
    null,
  );
  assert.equal(
    localEvidence("Total CTC INR 999999999999999999 per annum").ctc,
    null,
  );
  for (const line of [
    "CTC INR 12 million per annum",
    "CTC INR 12 thousand per annum",
    "CTC INR 12k per annum",
    "CTC INR 1e6 per annum",
    "CTC INR 12% per annum",
    "Total CTC offers 1200000 per annum",
    "CTC INR 12,3,4 per annum",
    "CTC INR 1200000-1800000 per annum",
    "CTC INR 12 lakh to 18 lakh per annum",
  ]) {
    assert.equal(localEvidence(line).ctc, null, line);
  }
  assert.throws(() =>
    validatedCtc(
      "CTC INR 1,200,000 fixed INR 1,000,000 per annum",
      "CTC INR 1,200,000 fixed INR 1,000,000 per annum",
      1200000,
      "year",
    ),
  );
});

test("live evidence uses the same quote-bound amount and period checks as fallback", () => {
  assert.equal(
    localEvidence("CTC includes fixed pay INR 1,200,000 per annum").ctc,
    null,
  );
  for (const text of [
    "Total CTC INR 12 million per annum",
    "Total CTC INR 12 lakh per annum",
    "Total CTC INR 12-18 per annum",
    "Total CTC INR 12 fixed pay INR 10 per annum",
  ]) {
    assert.throws(
      () => validatedCtc("Total CTC INR 12", text, 12, "year"),
      text,
    );
  }
  const quote = "Total CTC INR 100,000 per month";
  assert.equal(validatedCtc(quote, quote, 100000, "month").ctc, 1200000);
  assert.throws(() => validatedCtc(quote, quote, 100000, "year"));
  assert.throws(() => validatedCtc(quote, quote, 200000, "month"));
  assert.throws(() => validatedCtc(quote, "Different source", 100000, "month"));
});
