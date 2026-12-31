"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  CalendarRange,
  Download,
  Eye,
  FileSpreadsheet,
  FileText,
  FileType2,
  Printer,
} from "lucide-react";
import type { DecryptedRecordPayload } from "@/components/crypto/VaultSessionProvider";
import {
  Badge,
  BottomSheet,
  Button,
  Input,
  useToast,
} from "@/components/ui";
import {
  buildDefaultReportTitle,
  compileDateRangeReport,
  filterNotesInDateRange,
  getDateRangePresetKeys,
  type CompiledReportDocument,
  type DateRangePreset,
} from "@/lib/export/compileDateRangeReport";
import { isValidDateKey } from "@/lib/utils/calendarDate";
import {
  buildDocxBlobFromHtml,
  buildPlainTextBlob,
  sanitizeDownloadBaseName,
  triggerBlobDownload,
} from "@/lib/utils/docxExport";
import { writeReportDraftHandoff } from "@/lib/utils/editorHandoff";
import type { VaultFolder, VaultRecord } from "@/types/vault";

export interface DateRangeReportSheetProps {
  open: boolean;
  onClose: () => void;
  records: VaultRecord[];
  folders: VaultFolder[];
  decryptRecordContent: (recordId: string) => Promise<DecryptedRecordPayload>;
}

const PRESET_OPTIONS: ReadonlyArray<{ id: DateRangePreset; label: string }> = [
  { id: "this_month", label: "This Month" },
  { id: "last_month", label: "Last Month" },
  { id: "last_7_days", label: "Last 7 Days" },
] as const;

export function DateRangeReportSheet({
  open,
  onClose,
  records,
  folders,
  decryptRecordContent,
}: DateRangeReportSheetProps) {
  const router = useRouter();
  const { pushToast } = useToast();

  const [fromDateKey, setFromDateKey] = React.useState<string>(
    () => getDateRangePresetKeys("this_month").fromDateKey
  );
  const [toDateKey, setToDateKey] = React.useState<string>(
    () => getDateRangePresetKeys("this_month").toDateKey
  );
  const [customTitle, setCustomTitle] = React.useState("");
  const [busyAction, setBusyAction] = React.useState<
    "preview" | "editor" | "docx" | "pdf" | "txt" | null
  >(null);
  const [previewDoc, setPreviewDoc] =
    React.useState<CompiledReportDocument | null>(null);
  const [printReportHtml, setPrintReportHtml] = React.useState<string | null>(
    null
  );

  // Reset compiled preview whenever bounds or custom title change
  React.useEffect(() => {
    setPreviewDoc(null);
  }, [fromDateKey, toDateKey, customTitle]);

  React.useEffect(() => {
    if (!open) {
      setPreviewDoc(null);
      setBusyAction(null);
    }
  }, [open]);

  const invalidOrder =
    isValidDateKey(fromDateKey) &&
    isValidDateKey(toDateKey) &&
    fromDateKey > toDateKey;
  const validRange =
    isValidDateKey(fromDateKey) && isValidDateKey(toDateKey) && !invalidOrder;

  const matchingNotes = React.useMemo(
    () =>
      validRange
        ? filterNotesInDateRange(records, fromDateKey, toDateKey)
        : [],
    [records, fromDateKey, toDateKey, validRange]
  );

  const defaultTitle = validRange
    ? buildDefaultReportTitle(fromDateKey, toDateKey)
    : "Notes Report";

  const activePreset = React.useMemo(() => {
    for (const option of PRESET_OPTIONS) {
      const bounds = getDateRangePresetKeys(option.id);
      if (
        bounds.fromDateKey === fromDateKey &&
        bounds.toDateKey === toDateKey
      ) {
        return option.id;
      }
    }
    return null;
  }, [fromDateKey, toDateKey]);

  const handleSelectPreset = (preset: DateRangePreset) => {
    const bounds = getDateRangePresetKeys(preset);
    setFromDateKey(bounds.fromDateKey);
    setToDateKey(bounds.toDateKey);
  };

  const buildReport = async (): Promise<CompiledReportDocument> => {
    if (previewDoc) return previewDoc;
    const compiled = await compileDateRangeReport({
      records,
      folders,
      fromDateKey,
      toDateKey,
      decryptRecordContent,
      reportTitle: customTitle,
    });
    setPreviewDoc(compiled);
    return compiled;
  };

  const handlePreview = async () => {
    if (!validRange || matchingNotes.length === 0) return;
    setBusyAction("preview");
    try {
      await buildReport();
    } catch (err) {
      pushToast(
        err instanceof Error ? err.message : "Unable to compile report preview.",
        "warning"
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handleOpenInEditor = async () => {
    if (!validRange || matchingNotes.length === 0) return;
    setBusyAction("editor");
    try {
      const compiled = await buildReport();
      writeReportDraftHandoff({
        title: compiled.title,
        html: compiled.html,
      });
      onClose();
      router.push("/vault/notes/new?draft=report");
    } catch (err) {
      pushToast(
        err instanceof Error ? err.message : "Unable to open draft report.",
        "warning"
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handleDownloadDocx = async () => {
    if (!validRange || matchingNotes.length === 0) return;
    setBusyAction("docx");
    try {
      const compiled = await buildReport();
      const blob = await buildDocxBlobFromHtml(compiled.html, compiled.title);
      const base = sanitizeDownloadBaseName(compiled.title);
      triggerBlobDownload(blob, `${base}.docx`);
      pushToast(`Exported "${base}.docx"`, "success");
    } catch (err) {
      pushToast(
        err instanceof Error ? err.message : "Failed to export .docx report.",
        "warning"
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handleDownloadTxt = async () => {
    if (!validRange || matchingNotes.length === 0) return;
    setBusyAction("txt");
    try {
      const compiled = await buildReport();
      const blob = buildPlainTextBlob(compiled.html, compiled.title);
      const base = sanitizeDownloadBaseName(compiled.title);
      triggerBlobDownload(blob, `${base}.txt`);
      pushToast(`Exported "${base}.txt"`, "info");
    } catch (err) {
      pushToast(
        err instanceof Error ? err.message : "Failed to export .txt report.",
        "warning"
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handlePrintPdf = async () => {
    if (!validRange || matchingNotes.length === 0) return;
    setBusyAction("pdf");
    try {
      const compiled = await buildReport();
      setPrintReportHtml(compiled.html);
      window.setTimeout(() => {
        window.print();
        setBusyAction(null);
      }, 80);
    } catch (err) {
      pushToast(
        err instanceof Error ? err.message : "Failed to prepare PDF report.",
        "warning"
      );
      setBusyAction(null);
    }
  };

  const actionsDisabled =
    !validRange || matchingNotes.length === 0 || Boolean(busyAction);

  return (
    <>
      <BottomSheet
        open={open}
        onClose={() => {
          if (!busyAction) onClose();
        }}
        title="Generate Notes Report"
        description="Decrypts matching notes locally in chronological order (oldest to newest) with zero server plaintext."
        className="sm:max-w-2xl"
      >
        <div className="space-y-4">
          {/* Quick Presets */}
          <div className="space-y-1.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Quick Presets
            </p>
            <div className="grid grid-cols-3 gap-2">
              {PRESET_OPTIONS.map((preset) => {
                const isActive = activePreset === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handleSelectPreset(preset.id)}
                    className={`min-h-10 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                      isActive
                        ? "bg-[var(--accent-primary)] text-white border-[var(--accent-primary)]"
                        : "bg-[var(--bg-surface)] text-[var(--text-primary)] border-[var(--border-subtle)] hover:bg-[var(--bg-surface-hover)]"
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* From & To Date Inputs */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label
                htmlFor="report-from-date"
                className="block text-sm font-medium text-[var(--text-primary)]"
              >
                From Date
              </label>
              <input
                id="report-from-date"
                type="date"
                value={fromDateKey}
                onChange={(e) => setFromDateKey(e.target.value)}
                className="min-h-12 w-full rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)] px-3.5 text-base text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--border-focus)]"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="report-to-date"
                className="block text-sm font-medium text-[var(--text-primary)]"
              >
                To Date
              </label>
              <input
                id="report-to-date"
                type="date"
                value={toDateKey}
                onChange={(e) => setToDateKey(e.target.value)}
                className="min-h-12 w-full rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)] px-3.5 text-base text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--border-focus)]"
              />
            </div>
          </div>

          <Input
            label="Report Title (Optional)"
            placeholder={defaultTitle}
            value={customTitle}
            onChange={(e) => setCustomTitle(e.target.value)}
            maxLength={120}
          />

          {/* Live Match Counter */}
          <div
            className={`rounded-xl border px-3.5 py-2.5 flex items-center justify-between gap-2 ${
              invalidOrder
                ? "bg-[var(--status-danger-bg)] border-[var(--status-danger-border)] text-[var(--status-danger)]"
                : matchingNotes.length > 0
                  ? "bg-[var(--accent-tint)] border-[var(--accent-tint-strong)] text-[var(--accent-primary)]"
                  : "bg-[var(--bg-surface)] border-[var(--border-subtle)] text-[var(--text-secondary)]"
            }`}
          >
            <span className="inline-flex items-center gap-2 text-xs font-semibold">
              <CalendarRange className="h-4 w-4 shrink-0" />
              {invalidOrder
                ? "From Date must be on or before To Date."
                : `${matchingNotes.length} ${
                    matchingNotes.length === 1
                      ? "encrypted note matches"
                      : "encrypted notes match"
                  } this date range`}
            </span>
            {validRange && matchingNotes.length > 0 && (
              <Badge variant="blue">Oldest → Newest</Badge>
            )}
          </div>

          {/* Optional Compiled Preview */}
          {previewDoc && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  Compiled Report Preview
                </span>
                <button
                  type="button"
                  onClick={() => setPreviewDoc(null)}
                  className="text-xs font-semibold text-[var(--accent-secondary)] hover:text-[var(--accent-primary)] cursor-pointer"
                >
                  Hide Preview
                </button>
              </div>
              <div
                className="proforma-prose rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 max-h-56 overflow-y-auto text-sm"
                dangerouslySetInnerHTML={{ __html: previewDoc.html }}
              />
            </div>
          )}

          {/* Primary Actions: Edit in Word Editor or Preview */}
          <div className="flex flex-col sm:flex-row gap-2.5">
            <Button
              type="button"
              variant="primary"
              className="flex-1"
              disabled={actionsDisabled}
              isLoading={busyAction === "editor"}
              onClick={() => void handleOpenInEditor()}
            >
              <FileText className="h-4 w-4" />
              Open in Word Editor
            </Button>

            {!previewDoc && (
              <Button
                type="button"
                variant="outline"
                disabled={actionsDisabled}
                isLoading={busyAction === "preview"}
                onClick={() => void handlePreview()}
              >
                <Eye className="h-4 w-4" />
                Preview
              </Button>
            )}
          </div>

          {/* Direct Download Formats */}
          <div className="pt-2 border-t border-[var(--border-subtle)] space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] flex items-center gap-1.5">
              <Download className="h-3.5 w-3.5" />
              Download Directly
            </p>
            <div className="grid grid-cols-3 gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={actionsDisabled}
                isLoading={busyAction === "docx"}
                onClick={() => void handleDownloadDocx()}
              >
                <FileSpreadsheet className="h-3.5 w-3.5 text-[#172B4D]" />
                DOCX
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={actionsDisabled}
                isLoading={busyAction === "pdf"}
                onClick={() => void handlePrintPdf()}
              >
                <Printer className="h-3.5 w-3.5 text-[#B91C1C]" />
                PDF
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={actionsDisabled}
                isLoading={busyAction === "txt"}
                onClick={() => void handleDownloadTxt()}
              >
                <FileType2 className="h-3.5 w-3.5 text-[var(--text-secondary)]" />
                TXT
              </Button>
            </div>
          </div>
        </div>
      </BottomSheet>

      {/* Print-only Full Report Surface outside modal scroll bounds */}
      {printReportHtml && (
        <div
          aria-hidden="true"
          className="pointer-events-none opacity-0 fixed inset-x-0 top-0 -z-50 print:opacity-100 print:static print:z-auto proforma-prose proforma-print-area"
          dangerouslySetInnerHTML={{ __html: printReportHtml }}
        />
      )}
    </>
  );
}
