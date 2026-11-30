import { getDocumentProxy } from "unpdf";
import { sha256Hex } from "./crypto";
import {
  evaluateScamSignals,
  makeSignal,
  type ForensicSignal,
} from "./scam-rules";

export {
  checkDeterministicCtc,
  evaluateScamSignals,
  parseWrittenInrAmount,
  type ForensicSignal,
} from "./scam-rules";

export type ForensicSummary = {
  pageCount: number;
  eofMarkers: number;
  hasActiveContent: boolean;
  hasDigitalSignature: boolean;
  designTool: string | null;
  mixedFontNumericLines: number;
  baselineDriftLines: number;
  textShingles: string[];
  nearDuplicateOf: { id: string; similarity: number } | null;
  signals: ForensicSignal[];
};

const DESIGN_TOOL_RE =
  /\/(?:Producer|Creator)\s*\([^)]*(canva|photoshop|illustrator|figma|ilovepdf|smallpdf|sejda|pdfescape|gimp)/i;

/** Inspect raw PDF trailer markers, scripts, digital signatures, and editor tags. */
export function scanPdfStructure(bytes: Buffer) {
  const raw = bytes.toString("latin1");
  const eofMarkers = raw.match(/%%EOF/g)?.length ?? 0;
  const prevMarkers = raw.match(/\/Prev\s+\d+/g)?.length ?? 0;
  const hasDigitalSignature =
    /\/Type\s*\/Sig\b/.test(raw) || /\/ByteRange\s*\[/.test(raw);
  const hasActiveContent =
    /\/JavaScript\b/.test(raw) || /\/JS\b/.test(raw) || /\/Launch\b/.test(raw);
  const designTool = raw.match(DESIGN_TOOL_RE)?.[1]?.toLowerCase() ?? null;
  return {
    eofMarkers,
    prevMarkers,
    hasDigitalSignature,
    hasActiveContent,
    designTool,
  };
}

/** Normalize whitespace/punctuation for near-duplicate shingling. */
export function normalizeForShingles(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Build up to 300 hashed 4-gram word shingles for near-duplicate detection. */
export function buildTextShingles(text: string, size = 4): string[] {
  const words = normalizeForShingles(text).split(" ").filter(Boolean);
  if (words.length < size) return words.length ? [words.join(" ")] : [];
  const seen = new Set<string>();
  for (let i = 0; i <= words.length - size && seen.size < 300; i++) {
    seen.add(sha256Hex(words.slice(i, i + size).join(" ")).slice(0, 16));
  }
  return [...seen];
}

/** Compute Jaccard similarity in [0, 1] between two shingle sets. */
export function jaccardSimilarity(
  a: readonly string[],
  b: readonly string[],
): number {
  if (!a.length || !b.length) return 0;
  const setA = new Set(a);
  const setB = new Set(b);
  let shared = 0;
  for (const item of setA) if (setB.has(item)) shared++;
  const union = setA.size + setB.size - shared;
  return union === 0 ? 0 : Number((shared / union).toFixed(4));
}

/** Run structural PDF + text-layout + duplicate analysis without mutating records. */
export async function analyzePdfDocument(
  bytes: Buffer,
  priorDocs: { id: string; shingles: string[] }[] = [],
): Promise<ForensicSummary> {
  const struct = scanPdfStructure(bytes);
  const pdf = await getDocumentProxy(new Uint8Array(bytes));
  let fullText = "";
  let mixedFontNumericLines = 0;
  let baselineDriftLines = 0;

  try {
    const pages = Math.min(pdf.numPages, 10);
    for (let p = 1; p <= pages; p++) {
      const content = await (await pdf.getPage(p)).getTextContent();
      const rows: {
        y: number;
        digitFonts: Set<string>;
        ys: number[];
        text: string;
      }[] = [];
      for (const item of content.items) {
        if (!("str" in item) || !item.str.trim()) continue;
        const y = Number(item.transform?.[5] ?? 0);
        const font = "fontName" in item ? String(item.fontName || "") : "";
        let row = rows.find((r) => Math.abs(r.y - y) <= 3.2);
        if (!row) {
          row = { y, digitFonts: new Set(), ys: [], text: "" };
          rows.push(row);
        }
        row.text += (row.text ? " " : "") + item.str;
        if (font && /\d/.test(item.str)) row.digitFonts.add(font);
        row.ys.push(y);
      }
      for (const row of rows) {
        fullText += row.text + "\n";
        if (/\d/.test(row.text)) {
          if (row.digitFonts.size >= 2) mixedFontNumericLines++;
          const spread = Math.max(...row.ys) - Math.min(...row.ys);
          if (spread >= 0.9 && spread <= 3.2) baselineDriftLines++;
        }
      }
    }
  } finally {
    await pdf.loadingTask.destroy();
  }

  const textShingles = buildTextShingles(fullText);
  let nearDuplicateOf: ForensicSummary["nearDuplicateOf"] = null;
  for (const prev of priorDocs) {
    const sim = jaccardSimilarity(textShingles, prev.shingles);
    if (sim >= 0.72 && (!nearDuplicateOf || sim > nearDuplicateOf.similarity)) {
      nearDuplicateOf = { id: prev.id, similarity: sim };
    }
  }

  const signals: ForensicSignal[] = [
    ...evaluateScamSignals({ text: fullText }),
  ];
  if (struct.hasActiveContent)
    signals.push(
      makeSignal(
        "ACTIVE_PDF_SCRIPT",
        "high",
        "PDF contains JavaScript or Launch action markers.",
      ),
    );
  if (struct.designTool)
    signals.push(
      makeSignal(
        "DESIGN_TOOL_PRODUCER",
        "low",
        `PDF metadata references editor tool (${struct.designTool}).`,
      ),
    );
  if (struct.eofMarkers > 1 || struct.prevMarkers > 0)
    signals.push(
      makeSignal(
        "INCREMENTAL_PDF_UPDATES",
        "info",
        "PDF contains incremental revision trailers; could be a re-saved copy.",
      ),
    );
  if (mixedFontNumericLines > 0)
    signals.push(
      makeSignal(
        "MIXED_FONT_NUMERIC_LINE",
        "medium",
        `${mixedFontNumericLines} numeric line(s) combine multiple font faces.`,
      ),
    );
  if (baselineDriftLines > 0)
    signals.push(
      makeSignal(
        "BASELINE_DRIFT",
        "medium",
        `${baselineDriftLines} numeric line(s) show vertical baseline jitter.`,
      ),
    );
  if (nearDuplicateOf)
    signals.push(
      makeSignal(
        "NEAR_DUPLICATE_TEMPLATE",
        "medium",
        `Shares ${(nearDuplicateOf.similarity * 100).toFixed(0)}% 4-gram text overlap with submission ${nearDuplicateOf.id.slice(0, 8)}.`,
      ),
    );

  return {
    pageCount: pdf.numPages,
    eofMarkers: struct.eofMarkers,
    hasActiveContent: struct.hasActiveContent,
    hasDigitalSignature: struct.hasDigitalSignature,
    designTool: struct.designTool,
    mixedFontNumericLines,
    baselineDriftLines,
    textShingles,
    nearDuplicateOf,
    signals,
  };
}
