import type { DecryptedRecordPayload } from "@/components/crypto/VaultSessionProvider";
import {
  addDaysToDateKey,
  formatDateKeyReadable,
  formatDateTimeStamp,
  isValidDateKey,
  toLocalDateKey,
} from "@/lib/utils/calendarDate";
import { ensureProformaHtml } from "@/lib/utils/sanitizeRichHtml";
import { PROFORMA_PARTS, type VaultFolder, type VaultRecord } from "@/types/vault";

export type DateRangePreset = "this_month" | "last_month" | "last_7_days";

export interface CompiledReportNoteEntry {
  record: VaultRecord;
  title: string;
  folderLabel: string;
  partLabel: string | null;
  createdAt: string;
  htmlContent: string;
}

export interface CompiledReportDocument {
  title: string;
  fromDateKey: string;
  toDateKey: string;
  noteCount: number;
  html: string;
}

function escapeHtml(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

/**
 * Computes YYYY-MM-DD bounds for quick-select calendar report presets.
 */
export function getDateRangePresetKeys(
  preset: DateRangePreset,
  now: Date = new Date()
): { fromDateKey: string; toDateKey: string } {
  const year = now.getFullYear();
  const month = now.getMonth();

  if (preset === "this_month") {
    const start = new Date(year, month, 1);
    const end = new Date(year, month + 1, 0);
    return {
      fromDateKey: toLocalDateKey(start) ?? "",
      toDateKey: toLocalDateKey(end) ?? "",
    };
  }

  if (preset === "last_month") {
    const start = new Date(year, month - 1, 1);
    const end = new Date(year, month, 0);
    return {
      fromDateKey: toLocalDateKey(start) ?? "",
      toDateKey: toLocalDateKey(end) ?? "",
    };
  }

  const todayKey = toLocalDateKey(now) ?? "";
  return {
    fromDateKey: addDaysToDateKey(todayKey, -6),
    toDateKey: todayKey,
  };
}

/**
 * Filters vault records down to encrypted notes whose scheduled/created local date
 * falls inclusively within [fromDateKey, toDateKey].
 */
export function filterNotesInDateRange(
  records: VaultRecord[],
  fromDateKey: string,
  toDateKey: string
): VaultRecord[] {
  if (!isValidDateKey(fromDateKey) || !isValidDateKey(toDateKey)) {
    return [];
  }
  if (fromDateKey > toDateKey) {
    return [];
  }

  return records.filter((rec) => {
    if (rec.kind !== "proforma") return false;
    const dateKey = toLocalDateKey(rec.createdAt);
    if (!dateKey) return false;
    return dateKey >= fromDateKey && dateKey <= toDateKey;
  });
}

/**
 * Sorts notes strictly chronologically (oldest to newest) by scheduled/created timestamp.
 */
export function sortNotesChronologically(notes: VaultRecord[]): VaultRecord[] {
  return [...notes].sort((a, b) => {
    const diff =
      new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
    if (diff !== 0) return diff;
    return a.id.localeCompare(b.id);
  });
}

export function buildDefaultReportTitle(
  fromDateKey: string,
  toDateKey: string
): string {
  const fromLabel = formatDateKeyReadable(fromDateKey);
  const toLabel = formatDateKeyReadable(toDateKey);
  if (fromDateKey === toDateKey) {
    return `Notes Report (${fromLabel})`;
  }
  return `Notes Report (${fromLabel} – ${toLabel})`;
}

/**
 * Builds a structured, printable HTML report document from decrypted note entries.
 */
export function buildCompiledReportDocument(input: {
  fromDateKey: string;
  toDateKey: string;
  entries: CompiledReportNoteEntry[];
  reportTitle?: string;
}): CompiledReportDocument {
  const title =
    input.reportTitle?.trim() ||
    buildDefaultReportTitle(input.fromDateKey, input.toDateKey);
  const fromLabel = formatDateKeyReadable(input.fromDateKey);
  const toLabel = formatDateKeyReadable(input.toDateKey);
  const rangeLabel =
    input.fromDateKey === input.toDateKey
      ? fromLabel
      : `${fromLabel} to ${toLabel}`;

  const sections = input.entries.map((entry) => {
    const safeTitle = escapeHtml(entry.title);
    const safeStamp = escapeHtml(formatDateTimeStamp(entry.createdAt));
    const safeFolder = escapeHtml(entry.folderLabel);
    const partSuffix = entry.partLabel
      ? ` · ${escapeHtml(entry.partLabel)}`
      : "";

    return [
      `<h2>${safeTitle}</h2>`,
      `<p><strong>Date &amp; Time:</strong> ${safeStamp} · <strong>Folder:</strong> [${safeFolder}]${partSuffix}</p>`,
      entry.htmlContent,
      `<hr />`,
    ].join("\n");
  });

  const html = [
    `<h1>${escapeHtml(title)}</h1>`,
    `<p><strong>Date Range:</strong> ${escapeHtml(rangeLabel)} · <strong>Total Notes:</strong> ${input.entries.length}</p>`,
    `<hr />`,
    ...sections,
  ].join("\n");

  return {
    title,
    fromDateKey: input.fromDateKey,
    toDateKey: input.toDateKey,
    noteCount: input.entries.length,
    html,
  };
}

/**
 * Filters, chronologically sorts, locally decrypts, and compiles notes into a report.
 */
export async function compileDateRangeReport(input: {
  records: VaultRecord[];
  folders: VaultFolder[];
  fromDateKey: string;
  toDateKey: string;
  decryptRecordContent: (recordId: string) => Promise<DecryptedRecordPayload>;
  reportTitle?: string;
}): Promise<CompiledReportDocument> {
  const matching = sortNotesChronologically(
    filterNotesInDateRange(input.records, input.fromDateKey, input.toDateKey)
  );

  if (matching.length === 0) {
    throw new Error("No notes match the selected date range.");
  }

  const folderById = new Map(input.folders.map((f) => [f.id, f]));

  const entries: CompiledReportNoteEntry[] = await Promise.all(
    matching.map(async (rec) => {
      const folder = folderById.get(rec.folderId);
      const folderLabel = folder
        ? folder.acronym
          ? `${folder.acronym} · ${folder.name}`
          : folder.name
        : "Vault Folder";
      const partLabel = rec.proformaPart
        ? PROFORMA_PARTS.find((p) => p.id === rec.proformaPart)?.label ??
          rec.proformaPart
        : null;

      const payload = await input.decryptRecordContent(rec.id);
      const htmlContent =
        payload.kind === "proforma"
          ? ensureProformaHtml(payload.text, payload.mimeType)
          : `<p>${escapeHtml(payload.title)}</p>`;

      return {
        record: rec,
        title: payload.title,
        folderLabel,
        partLabel,
        createdAt: rec.createdAt,
        htmlContent,
      };
    })
  );

  return buildCompiledReportDocument({
    fromDateKey: input.fromDateKey,
    toDateKey: input.toDateKey,
    entries,
    reportTitle: input.reportTitle,
  });
}
