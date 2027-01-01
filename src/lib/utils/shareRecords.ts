"use client";

import type { DecryptedRecordPayload } from "@/components/crypto/VaultSessionProvider";
import { formatDateTimeWithWeekday } from "@/lib/utils/calendarDate";
import {
  buildDocxBlobFromHtml,
  convertDocxBufferToHtml,
  isDocxRecord,
  triggerBlobDownload,
} from "@/lib/utils/docxExport";
import {
  ensureProformaHtml,
  extractFormattedPlainText,
} from "@/lib/utils/sanitizeRichHtml";
import {
  buildWhatsAppShareUrl,
  formatSingleNoteForWhatsApp,
  type WhatsAppNoteFormatInput,
} from "@/lib/utils/whatsappNoteFormat";
import { getNoteSectionLabel, type VaultRecord } from "@/types/vault";

export {
  buildWhatsAppShareUrl,
  formatSingleNoteForWhatsApp,
  type WhatsAppNoteFormatInput,
};

const DOCX_MIME =
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

const MIME_TO_EXTENSION: Record<string, string> = {
  "application/pdf": ".pdf",
  "image/jpeg": ".jpg",
  "image/jpg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "image/gif": ".gif",
  "image/heic": ".heic",
  "text/plain": ".txt",
  "text/html": ".html",
  "text/csv": ".csv",
  "application/msword": ".doc",
  [DOCX_MIME]: ".docx",
};

/**
 * Maps a VaultRecord's kind / MIME type into a concise pill-friendly badge label
 * so long Office MIME types never overflow mobile record cards.
 */
export function getShortRecordTypeLabel(
  record: Pick<VaultRecord, "kind" | "mimeType" | "title" | "proformaPart">
): string {
  if (record.kind === "proforma") {
    return getNoteSectionLabel(record.proformaPart) ?? "Note";
  }

  const mime = record.mimeType.toLowerCase();
  const lowerTitle = record.title.toLowerCase();

  if (isDocxRecord(record) || lowerTitle.endsWith(".docx")) {
    return "DOCX";
  }
  if (mime === "application/msword" || lowerTitle.endsWith(".doc")) {
    return "DOC";
  }
  if (mime === "application/pdf" || lowerTitle.endsWith(".pdf")) {
    return "PDF";
  }
  if (mime.startsWith("image/")) {
    return "IMAGE";
  }
  if (mime === "text/html") {
    return "HTML";
  }
  if (mime === "text/plain") {
    return "TEXT";
  }
  if (mime.includes("spreadsheetml") || lowerTitle.endsWith(".xlsx")) {
    return "XLSX";
  }
  if (mime.includes("presentationml") || lowerTitle.endsWith(".pptx")) {
    return "PPTX";
  }
  if (mime === "text/csv" || lowerTitle.endsWith(".csv")) {
    return "CSV";
  }
  return "FILE";
}

function buildExactFilename(title: string, mimeType: string): string {
  const cleanTitle =
    title.replace(/[<>:"/\\|?*\x00-\x1f]+/g, "-").trim() || "rao-vault-file";
  if (/\.[a-z0-9]{2,6}$/i.test(cleanTitle)) {
    return cleanTitle;
  }
  const ext = MIME_TO_EXTENSION[mimeType.toLowerCase()] ?? "";
  return `${cleanTitle}${ext}`;
}

async function buildShareableFile(
  record: VaultRecord,
  payload: Extract<DecryptedRecordPayload, { kind: "document" }>
): Promise<File> {
  const mime = payload.mimeType || "application/octet-stream";

  // If a .docx document was edited in the Word editor (saved as text/html),
  // convert it back to a real .docx binary before sharing so recipients get a .docx file.
  if (
    mime.toLowerCase() === "text/html" &&
    record.title.toLowerCase().endsWith(".docx")
  ) {
    const html = await payload.blob.text();
    const docxBlob = await buildDocxBlobFromHtml(html, payload.title);
    const filename = buildExactFilename(payload.title, DOCX_MIME);
    return new File([docxBlob], filename, { type: DOCX_MIME });
  }

  const filename = buildExactFilename(payload.title, mime);
  return new File([payload.blob], filename, { type: mime });
}

function extractCleanNoteText(
  payload: Extract<DecryptedRecordPayload, { kind: "proforma" }>
): string {
  return extractFormattedPlainText(
    ensureProformaHtml(payload.text, payload.mimeType)
  ).trim();
}

export interface ShareRecordsResult {
  outcome: "shared" | "whatsapp_url" | "downloaded" | "cancelled" | "empty";
  message?: string;
}

export type DecryptRecordFn = (
  recordId: string
) => Promise<DecryptedRecordPayload>;

/**
 * Extracts clean decrypted text across selected records for clipboard copy.
 * Notes return only their clean body text without folder/timestamp wrappers.
 */
export async function copySelectedRecordsText(
  selectedRecords: VaultRecord[],
  decryptRecordContent: DecryptRecordFn
): Promise<string> {
  const chunks: string[] = [];

  for (const rec of selectedRecords) {
    const payload = await decryptRecordContent(rec.id);
    if (payload.kind === "proforma") {
      const clean = extractCleanNoteText(payload);
      if (clean) chunks.push(clean);
      continue;
    }

    const mime = payload.mimeType.toLowerCase();
    if (mime === "text/html" || mime === "text/plain") {
      const raw = await payload.blob.text();
      const clean = extractFormattedPlainText(
        ensureProformaHtml(raw, payload.mimeType)
      ).trim();
      if (clean) chunks.push(clean);
    } else if (
      isDocxRecord({ mimeType: payload.mimeType, title: payload.title })
    ) {
      const html = await convertDocxBufferToHtml(
        await payload.blob.arrayBuffer()
      );
      const clean = extractFormattedPlainText(html).trim();
      if (clean) chunks.push(clean);
    } else {
      chunks.push(payload.title);
    }
  }

  return chunks.join("\n\n---\n\n");
}

export interface WhatsAppQueueItem {
  id: string;
  title: string;
  sectionLabel: string | null;
  dateWithWeekday: string;
  bodyText: string;
  formattedMessage: string;
}

/**
 * Decrypts selected notes individually into standalone WhatsApp queue items
 * so multiple notes can be forwarded one-by-one rather than merged together.
 */
export async function buildWhatsAppForwardQueue(
  selectedRecords: VaultRecord[],
  decryptRecordContent: DecryptRecordFn
): Promise<WhatsAppQueueItem[]> {
  const notesOnly = selectedRecords.filter((rec) => rec.kind === "proforma");

  return Promise.all(
    notesOnly.map(async (rec) => {
      const payload = await decryptRecordContent(rec.id);
      const sectionLabel =
        payload.kind === "proforma"
          ? getNoteSectionLabel(payload.part ?? rec.proformaPart)
          : getNoteSectionLabel(rec.proformaPart);
      const bodyText =
        payload.kind === "proforma"
          ? extractCleanNoteText(payload)
          : "";
      const dateWithWeekday = formatDateTimeWithWeekday(rec.createdAt);

      return {
        id: rec.id,
        title: payload.title,
        sectionLabel,
        dateWithWeekday,
        bodyText,
        formattedMessage: formatSingleNoteForWhatsApp({
          title: payload.title,
          sectionLabel,
          createdAt: rec.createdAt,
          bodyText,
        }),
      };
    })
  );
}

/**
 * Shares decrypted notes as clean plain text and decrypted files (PDF, JPG/PNG, DOCX)
 * as real browser File objects preserving original filename and exact MIME type.
 */
export async function shareVaultRecords(options: {
  selectedRecords: VaultRecord[];
  decryptRecordContent: DecryptRecordFn;
  channel: "whatsapp" | "native";
}): Promise<ShareRecordsResult> {
  const { selectedRecords, decryptRecordContent, channel } = options;
  if (selectedRecords.length === 0) {
    return { outcome: "empty", message: "Select at least one item to share." };
  }

  const noteTexts: string[] = [];
  const files: File[] = [];

  for (const rec of selectedRecords) {
    const payload = await decryptRecordContent(rec.id);
    if (payload.kind === "proforma") {
      const clean = extractCleanNoteText(payload);
      if (clean) {
        noteTexts.push(clean);
      } else if (payload.title.trim()) {
        noteTexts.push(payload.title.trim());
      }
    } else {
      files.push(await buildShareableFile(rec, payload));
    }
  }

  const combinedNoteText = noteTexts.join("\n\n---\n\n");

  // File sharing path: real File objects via Web Share API Level 2 (falls back to download)
  if (files.length > 0) {
    const canShareFiles =
      typeof navigator !== "undefined" &&
      typeof navigator.share === "function" &&
      typeof navigator.canShare === "function" &&
      navigator.canShare({ files });

    if (canShareFiles) {
      try {
        const shareData: ShareData = { files };
        if (combinedNoteText) {
          shareData.text = combinedNoteText;
        }
        await navigator.share(shareData);
        return { outcome: "shared" };
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") {
          return { outcome: "cancelled" };
        }
        // Fall through to local file download if the OS share call failed
      }
    }

    for (const file of files) {
      triggerBlobDownload(file, file.name);
    }

    if (combinedNoteText && typeof navigator !== "undefined" && navigator.clipboard) {
      try {
        await navigator.clipboard.writeText(combinedNoteText);
      } catch {
        // Ignore clipboard failure during download fallback
      }
    }

    return {
      outcome: "downloaded",
      message:
        files.length === 1
          ? `Direct file sharing is unsupported in this browser — downloaded "${files[0].name}" locally.`
          : `Direct file sharing is unsupported in this browser — downloaded ${files.length} decrypted files locally.`,
    };
  }

  // Notes-only path: clean decrypted text without wrappers or metadata
  if (!combinedNoteText) {
    return {
      outcome: "empty",
      message: "Selected notes have no text content to share.",
    };
  }

  if (
    channel === "native" &&
    typeof navigator !== "undefined" &&
    typeof navigator.share === "function"
  ) {
    try {
      await navigator.share({ text: combinedNoteText });
      return { outcome: "shared" };
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") {
        return { outcome: "cancelled" };
      }
    }
  }

  const url = `https://wa.me/?text=${encodeURIComponent(combinedNoteText)}`;
  window.open(url, "_blank", "noopener,noreferrer");
  return { outcome: "whatsapp_url" };
}
