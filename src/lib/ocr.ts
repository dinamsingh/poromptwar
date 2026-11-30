import { compensationText } from "./evidence";

/**
 * HTTP OCR fallback for scanned/image-only PDFs, where embedded-text
 * extraction finds nothing. Gated by the OCR_SPACE_API_KEY Worker secret:
 * without the key the feature reports "not configured" and scanned
 * documents keep the truthful manual-review label — nothing is faked.
 * OCR sends document bytes to the OCR provider, so it only runs when
 * embedded text is missing, never on every upload.
 */
export const OCR_TIMEOUT_MS = 15000;

/** OCR.space free tier rejects larger files; bigger uploads keep manual review. */
export const MAX_OCR_BYTES = 1024 * 1024;

export type OcrResult = {
  text: string | null;
  provider: "ocr-space" | null;
  error: string | null;
};

export type OcrFetch = (url: string, init?: RequestInit) => Promise<Response>;

export function ocrConfigured(apiKey?: string): boolean {
  return Boolean(apiKey ?? process.env.OCR_SPACE_API_KEY);
}

type OcrSpaceResponse = {
  ParsedResults?: { ParsedText?: string }[];
  OCRExitCode?: number;
  IsErroredOnProcessing?: boolean;
  ErrorMessage?: string[];
};

export async function extractTextWithOcr(
  bytes: Buffer,
  opts?: { apiKey?: string; fetchImpl?: OcrFetch; timeoutMs?: number },
): Promise<OcrResult> {
  const key = opts?.apiKey ?? process.env.OCR_SPACE_API_KEY;
  if (!key) {
    return {
      text: null,
      provider: null,
      error: "OCR is not configured (OCR_SPACE_API_KEY is not set).",
    };
  }
  if (bytes.length > MAX_OCR_BYTES) {
    return {
      text: null,
      provider: null,
      error: "Document exceeds the 1 MiB OCR limit.",
    };
  }
  const fetchFn = opts?.fetchImpl ?? fetch;
  try {
    const body = new URLSearchParams({
      apikey: key,
      base64Image: `data:application/pdf;base64,${bytes.toString("base64")}`,
      isOverlayRequired: "false",
      scale: "true",
      OCREngine: "2",
    });
    const res = await fetchFn("https://api.ocr.space/parse/image", {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body,
      signal: AbortSignal.timeout(opts?.timeoutMs ?? OCR_TIMEOUT_MS),
    });
    if (!res.ok) {
      return {
        text: null,
        provider: null,
        error: `OCR request failed (HTTP ${res.status}).`,
      };
    }
    const json = (await res.json()) as OcrSpaceResponse;
    if (json.IsErroredOnProcessing || json.OCRExitCode !== 1) {
      return {
        text: null,
        provider: null,
        error: json.ErrorMessage?.join("; ") ?? "OCR processing failed.",
      };
    }
    const text = json.ParsedResults?.[0]?.ParsedText?.trim() ?? "";
    if (!text) {
      return {
        text: null,
        provider: "ocr-space",
        error: "OCR returned no text.",
      };
    }
    return { text, provider: "ocr-space", error: null };
  } catch (e) {
    return {
      text: null,
      provider: null,
      error: e instanceof Error ? e.message : "OCR request failed.",
    };
  }
}

export type EmbeddedExtractor = (bytes: Buffer) => Promise<string>;

export type DocumentTextResult = {
  text: string | null;
  source: "embedded" | "ocr" | "none";
  ocrError: string | null;
};

/**
 * Document text with the OCR fallback: embedded compensation text first;
 * only when it throws (scanned/image-only PDF) is OCR tried. OCR text is
 * raw provider output — the caller's Groq quote validation still applies
 * before any figure is trusted.
 */
export async function extractDocumentText(
  bytes: Buffer,
  opts?: {
    extractEmbedded?: EmbeddedExtractor;
    apiKey?: string;
    fetchImpl?: OcrFetch;
    timeoutMs?: number;
  },
): Promise<DocumentTextResult> {
  const extractEmbedded = opts?.extractEmbedded ?? compensationText;
  try {
    const embedded = await extractEmbedded(bytes);
    if (embedded.trim()) {
      return { text: embedded, source: "embedded", ocrError: null };
    }
  } catch {
    // No selectable text — fall through to OCR below.
  }
  const ocr = await extractTextWithOcr(bytes, opts);
  if (ocr.text) {
    return { text: ocr.text, source: "ocr", ocrError: null };
  }
  return { text: null, source: "none", ocrError: ocr.error };
}
