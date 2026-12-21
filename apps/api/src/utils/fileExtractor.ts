import crypto from "crypto";
import path from "path";
import { extractText } from "unpdf";
import { AppError, BadRequestError } from "./errors.js";

export type SupportedFileType = "txt" | "pdf";

export interface ExtractedUploadResult {
  safeFileName: string;
  fileType: SupportedFileType;
  mimeType: string;
  fileSizeBytes: number;
  checksumSha256: string;
  extractedText: string;
}

const PDF_MAGIC = Buffer.from("%PDF-", "ascii");

const DISALLOWED_BINARY_SIGNATURES: Array<{ label: string; bytes: number[] }> = [
  { label: "PNG", bytes: [0x89, 0x50, 0x4e, 0x47] },
  { label: "JPEG", bytes: [0xff, 0xd8, 0xff] },
  { label: "GIF", bytes: [0x47, 0x49, 0x46, 0x38] },
  { label: "ZIP/DOCX", bytes: [0x50, 0x4b, 0x03, 0x04] },
  { label: "EXE/DLL", bytes: [0x4d, 0x5a] },
  { label: "ELF", bytes: [0x7f, 0x45, 0x4c, 0x46] },
];

function startsWithBytes(buffer: Buffer, signature: number[]): boolean {
  if (buffer.length < signature.length) return false;
  return signature.every((byte, idx) => buffer[idx] === byte);
}

/**
 * Strips directories, path traversal sequences, and unsafe characters from an
 * uploaded filename while keeping a human-readable display name.
 */
export function sanitizeFileName(rawName: string, fallbackExt: SupportedFileType): string {
  const normalized = rawName.replace(/\\/g, "/");
  const base = path.posix.basename(normalized).replace(/\0/g, "").trim();
  const ext = path.posix.extname(base).toLowerCase();
  const stemRaw = ext ? base.slice(0, -ext.length) : base;

  const safeStem = stemRaw
    .replace(/[^a-zA-Z0-9._ -]/g, "_")
    .replace(/\.{2,}/g, "_")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 140);

  const finalStem = safeStem || "project_document";
  return `${finalStem}.${fallbackExt}`;
}

export function computeSha256(buffer: Buffer): string {
  return crypto.createHash("sha256").update(buffer).digest("hex");
}

function validateAndDecodeTxt(buffer: Buffer): string {
  // Reject PDF or known binary formats renamed to .txt
  if (buffer.subarray(0, PDF_MAGIC.length).equals(PDF_MAGIC)) {
    throw new BadRequestError(
      "File content does not match the .txt extension (PDF binary detected).",
    );
  }

  for (const sig of DISALLOWED_BINARY_SIGNATURES) {
    if (startsWithBytes(buffer, sig.bytes)) {
      throw new BadRequestError(
        `File content does not appear to be plain text (${sig.label} signature detected).`,
      );
    }
  }

  if (buffer.includes(0x00)) {
    throw new BadRequestError(
      "Binary content is not allowed in .txt files. Please upload a valid UTF-8 text file.",
    );
  }

  const decoder = new TextDecoder("utf-8", { fatal: true });
  let text: string;
  try {
    text = decoder.decode(buffer);
  } catch {
    throw new BadRequestError(
      "The text file is not valid UTF-8. Please save it with UTF-8 encoding and try again.",
    );
  }

  const cleaned = text.replace(/\r\n/g, "\n").replace(/^\uFEFF/, "").trim();
  if (!cleaned) {
    throw new BadRequestError(
      "The uploaded text file contains no readable text.",
    );
  }

  return cleaned;
}

async function validateAndExtractPdf(buffer: Buffer): Promise<string> {
  // Do not trust browser-provided MIME type; verify %PDF- signature directly
  const headerSlice = buffer.subarray(0, 1024);
  if (headerSlice.indexOf(PDF_MAGIC) === -1) {
    throw new BadRequestError(
      "Invalid PDF file. The file signature does not match a valid PDF document.",
    );
  }

  let extracted: string;
  try {
    const result = await extractText(new Uint8Array(buffer), {
      mergePages: true,
    });
    extracted = Array.isArray(result.text)
      ? result.text.join("\n\n")
      : String(result.text ?? "");
  } catch {
    throw new BadRequestError(
      "The uploaded PDF could not be read because it appears corrupted or unsupported.",
    );
  }

  const cleaned = extracted.replace(/\r\n/g, "\n").trim();
  if (!cleaned) {
    throw new AppError(
      422,
      "PDF_NO_EXTRACTABLE_TEXT",
      "No readable text could be extracted from this PDF. Scanned or image-only PDFs are not supported yet.",
    );
  }

  return cleaned;
}

/**
 * Validates extension, file size, actual file signature/content, extracts text,
 * and computes SHA-256 checksum for an uploaded TXT or text-based PDF file.
 */
export async function validateAndExtractUpload(params: {
  originalName: string;
  buffer: Buffer;
  maxSizeBytes: number;
}): Promise<ExtractedUploadResult> {
  const { originalName, buffer, maxSizeBytes } = params;

  const rawExt = path.posix
    .extname(originalName.replace(/\\/g, "/"))
    .toLowerCase();

  if (rawExt !== ".txt" && rawExt !== ".pdf") {
    throw new BadRequestError(
      "Unsupported file format. Please upload a .txt or text-based .pdf file.",
    );
  }

  if (!buffer || buffer.length === 0) {
    throw new BadRequestError("The uploaded file is empty.");
  }

  if (buffer.length > maxSizeBytes) {
    const maxMb = Math.round(maxSizeBytes / (1024 * 1024));
    throw new AppError(
      413,
      "FILE_TOO_LARGE",
      `File exceeds the maximum allowed size of ${maxMb} MB.`,
    );
  }

  const fileType: SupportedFileType = rawExt === ".pdf" ? "pdf" : "txt";
  const safeFileName = sanitizeFileName(originalName, fileType);
  const checksumSha256 = computeSha256(buffer);

  const extractedText =
    fileType === "pdf"
      ? await validateAndExtractPdf(buffer)
      : validateAndDecodeTxt(buffer);

  const mimeType =
    fileType === "pdf" ? "application/pdf" : "text/plain; charset=utf-8";

  return {
    safeFileName,
    fileType,
    mimeType,
    fileSizeBytes: buffer.length,
    checksumSha256,
    extractedText,
  };
}
