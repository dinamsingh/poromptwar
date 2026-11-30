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
