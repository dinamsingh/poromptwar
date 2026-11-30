import { test } from "node:test";
import assert from "node:assert/strict";
import {
  extractDocumentText,
  extractTextWithOcr,
  ocrConfigured,
} from "../src/lib/ocr";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

function ocrSuccess(text: string) {
  return async () =>
    jsonResponse({
      ParsedResults: [{ ParsedText: text }],
      OCRExitCode: 1,
      IsErroredOnProcessing: false,
    });
}

test("OCR returns provider text on a successful parse", async () => {
  let seenUrl = "";
  let seenMethod = "";
  const result = await extractTextWithOcr(Buffer.from("%PDF-fake"), {
    apiKey: "test-key",
    fetchImpl: async (url, init) => {
      seenUrl = url;
      seenMethod = init?.method ?? "";
      return ocrSuccess("Total CTC INR 12,00,000")();
    },
  });
  assert.equal(seenUrl, "https://api.ocr.space/parse/image");
  assert.equal(seenMethod, "POST");
  assert.equal(result.text, "Total CTC INR 12,00,000");
  assert.equal(result.provider, "ocr-space");
  assert.equal(result.error, null);
});

test("OCR reports not configured when no key is present", async () => {
  const previous = process.env.OCR_SPACE_API_KEY;
  try {
    delete process.env.OCR_SPACE_API_KEY;
    let called = false;
    const result = await extractTextWithOcr(Buffer.from("%PDF-fake"), {
      fetchImpl: async () => {
        called = true;
        return jsonResponse({});
      },
    });
    assert.equal(called, false);
    assert.equal(result.text, null);
    assert.match(result.error ?? "", /not configured/);
    assert.equal(ocrConfigured(), false);
    assert.equal(ocrConfigured("any-key"), true);
  } finally {
    if (previous === undefined) delete process.env.OCR_SPACE_API_KEY;
    else process.env.OCR_SPACE_API_KEY = previous;
  }
});

test("OCR reports a provider processing error", async () => {
  const result = await extractTextWithOcr(Buffer.from("%PDF-fake"), {
    apiKey: "test-key",
    fetchImpl: async () =>
      jsonResponse({
        ParsedResults: [],
        OCRExitCode: 2,
        IsErroredOnProcessing: true,
        ErrorMessage: ["File failed validation"],
      }),
  });
  assert.equal(result.text, null);
  assert.match(result.error ?? "", /File failed validation/);
});

test("OCR reports an HTTP failure", async () => {
  const result = await extractTextWithOcr(Buffer.from("%PDF-fake"), {
    apiKey: "test-key",
    fetchImpl: async () => jsonResponse({ error: "boom" }, 500),
  });
  assert.equal(result.text, null);
  assert.match(result.error ?? "", /500/);
});

test("OCR rejects documents over the 1 MiB limit without calling the provider", async () => {
  let called = false;
  const result = await extractTextWithOcr(Buffer.alloc(1024 * 1024 + 1), {
    apiKey: "test-key",
    fetchImpl: async () => {
      called = true;
      return jsonResponse({});
    },
  });
  assert.equal(called, false);
  assert.match(result.error ?? "", /1 MiB/);
});

test("Document text uses embedded text and never calls OCR", async () => {
  let called = false;
  const result = await extractDocumentText(Buffer.from("%PDF-fake"), {
    extractEmbedded: async () => "Total CTC INR 12,00,000",
    apiKey: "test-key",
    fetchImpl: async () => {
      called = true;
      return jsonResponse({});
    },
  });
  assert.equal(called, false);
  assert.equal(result.source, "embedded");
  assert.equal(result.text, "Total CTC INR 12,00,000");
  assert.equal(result.ocrError, null);
});

test("Document text falls back to OCR when embedded extraction throws", async () => {
  const result = await extractDocumentText(Buffer.from("%PDF-fake"), {
    extractEmbedded: async () => {
      throw new Error(
        "No selectable compensation text. Manual review required.",
      );
    },
    apiKey: "test-key",
    fetchImpl: ocrSuccess("Total CTC INR 12,00,000"),
  });
  assert.equal(result.source, "ocr");
  assert.equal(result.text, "Total CTC INR 12,00,000");
  assert.equal(result.ocrError, null);
});

test("Document text reports none when embedded text and OCR both fail", async () => {
  const result = await extractDocumentText(Buffer.from("%PDF-fake"), {
    extractEmbedded: async () => {
      throw new Error(
        "No selectable compensation text. Manual review required.",
      );
    },
    apiKey: "test-key",
    fetchImpl: async () =>
      jsonResponse({
        ParsedResults: [],
        OCRExitCode: 2,
        IsErroredOnProcessing: true,
        ErrorMessage: ["Unable to process"],
      }),
  });
  assert.equal(result.source, "none");
  assert.equal(result.text, null);
  assert.match(result.ocrError ?? "", /Unable to process/);
});
