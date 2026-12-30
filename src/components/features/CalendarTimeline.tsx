"use client";

import * as React from "react";
import Link from "next/link";
import {
  Calendar as CalendarIcon,
  Check,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Copy,
  FileText,
  FileUp,
  Lock,
  MessageCircle,
  RotateCcw,
  Share2,
  Square,
  Trash2,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { useVaultSession } from "@/components/crypto/VaultSessionProvider";
import { InlineUnlockCard } from "@/components/crypto/InlineUnlockCard";
import {
  Badge,
  Button,
  Card,
  CardContent,
  EmptyState,
  VaultCycleLoader,
  useToast,
} from "@/components/ui";
import {
  convertDocxBufferToHtml,
  isDocxRecord,
  isEditableRecord,
} from "@/lib/utils/docxExport";
import {
  ensureProformaHtml,
  extractFormattedPlainText,
} from "@/lib/utils/sanitizeRichHtml";
import { PROFORMA_PARTS, type VaultRecord } from "@/types/vault";

const WEEKDAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

function toLocalDateKey(isoString: string | undefined): string | null {
  if (!isoString) return null;
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return null;
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function formatDateTimeStamp(isoString: string): string {
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return isoString;
  const datePart = new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(d);
  const timePart = new Intl.DateTimeFormat("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(d);
  return `${datePart}, ${timePart}`;
}

function formatDateKeyReadable(dateKey: string): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  if (!y || !m || !d) return dateKey;
  const date = new Date(y, m - 1, d);
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}

function getFriendlyTypeLabel(record: VaultRecord): string {
  if (record.kind === "proforma") {
    const partInfo = PROFORMA_PARTS.find((p) => p.id === record.proformaPart);
    return partInfo ? `Note · ${partInfo.shortLabel}` : "Note";
  }
  const lower = record.mimeType.toLowerCase();
  if (lower === "application/pdf") return "PDF";
  if (
    lower ===
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
  ) {
    return "DOCX";
  }
  if (lower === "application/msword") return "DOC";
  if (lower.startsWith("image/")) {
    return lower.slice("image/".length).toUpperCase();
  }
  if (lower === "text/html" || lower === "text/plain") return "Document";
  return "File";
}

export function CalendarTimeline() {
  const { pushToast } = useToast();
  const {
    vaultStatus,
    folders,
    records,
    dataLoading,
    decryptRecordContent,
    deleteRecord,
  } = useVaultSession();

  const [todayKey] = React.useState<string>(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(
      now.getDate()
    ).padStart(2, "0")}`;
  });

  const [viewMonth, setViewMonth] = React.useState<{
    year: number;
    month: number;
  }>(() => {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  });

  const [selectedDateKey, setSelectedDateKey] = React.useState<string | null>(null);
  const [selectMode, setSelectMode] = React.useState(false);
  const [selectedIds, setSelectedIds] = React.useState<Set<string>>(() => new Set());

  const [actionBusy, setActionBusy] = React.useState<
    "whatsapp" | "share" | "copy" | "delete" | null
  >(null);
  const [copied, setCopied] = React.useState(false);
  const [confirmingDelete, setConfirmingDelete] = React.useState(false);
  const [canNativeShare, setCanNativeShare] = React.useState(false);

  React.useEffect(() => {
    setCanNativeShare(
      typeof navigator !== "undefined" && typeof navigator.share === "function"
    );
  }, []);

  const folderById = React.useMemo(
    () => new Map(folders.map((f) => [f.id, f])),
    [folders]
  );

  // Map local YYYY-MM-DD -> count of unique records active on that day
  const recordCountByDateKey = React.useMemo(() => {
    const daySetMap = new Map<string, Set<string>>();
    for (const rec of records) {
      const updatedKey = toLocalDateKey(rec.updatedAt);
      const createdKey = toLocalDateKey(rec.createdAt);
      for (const k of [updatedKey, createdKey]) {
        if (!k) continue;
        let set = daySetMap.get(k);
        if (!set) {
          set = new Set<string>();
          daySetMap.set(k, set);
        }
        set.add(rec.id);
      }
    }
    const counts = new Map<string, number>();
    for (const [k, set] of daySetMap.entries()) {
      counts.set(k, set.size);
    }
    return counts;
  }, [records]);

  const sortedRecords = React.useMemo(() => {
    return [...records].sort(
      (a, b) =>
        new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
    );
  }, [records]);

  const visibleRecords = React.useMemo(() => {
    if (!selectedDateKey) return sortedRecords;
    return sortedRecords.filter(
      (rec) =>
        toLocalDateKey(rec.updatedAt) === selectedDateKey ||
        toLocalDateKey(rec.createdAt) === selectedDateKey
    );
  }, [sortedRecords, selectedDateKey]);

  // Keep selectedIds synced with currently visible/existing records
  React.useEffect(() => {
    const visibleSet = new Set(visibleRecords.map((r) => r.id));
    setSelectedIds((prev) => {
      let changed = false;
      const next = new Set<string>();
      for (const id of prev) {
        if (visibleSet.has(id)) {
          next.add(id);
        } else {
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, [visibleRecords]);

  const calendarCells = React.useMemo(() => {
    const firstDay = new Date(viewMonth.year, viewMonth.month, 1);
    const startOffset = firstDay.getDay();
    const daysInMonth = new Date(
      viewMonth.year,
      viewMonth.month + 1,
      0
    ).getDate();

    const cells: Array<{
      day: number | null;
      dateKey: string | null;
    }> = [];

    for (let i = 0; i < startOffset; i += 1) {
      cells.push({ day: null, dateKey: null });
    }
    for (let d = 1; d <= daysInMonth; d += 1) {
      const mStr = String(viewMonth.month + 1).padStart(2, "0");
      const dStr = String(d).padStart(2, "0");
      cells.push({
        day: d,
        dateKey: `${viewMonth.year}-${mStr}-${dStr}`,
      });
    }
    return cells;
  }, [viewMonth]);

  const monthTitle = React.useMemo(() => {
    const date = new Date(viewMonth.year, viewMonth.month, 1);
    return new Intl.DateTimeFormat("en-US", {
      month: "long",
      year: "numeric",
    }).format(date);
  }, [viewMonth]);

  const goPrevMonth = () => {
    setViewMonth((prev) =>
      prev.month === 0
        ? { year: prev.year - 1, month: 11 }
        : { year: prev.year, month: prev.month - 1 }
    );
  };

  const goNextMonth = () => {
    setViewMonth((prev) =>
      prev.month === 11
        ? { year: prev.year + 1, month: 0 }
        : { year: prev.year, month: prev.month + 1 }
    );
  };

  const jumpToToday = () => {
    const now = new Date();
    setViewMonth({ year: now.getFullYear(), month: now.getMonth() });
    setSelectedDateKey(null);
  };

  const toggleSelectMode = () => {
    setSelectMode((prev) => {
      if (prev) {
        setSelectedIds(new Set());
        setConfirmingDelete(false);
      }
      return !prev;
    });
  };

  const toggleRecordSelection = (recordId: string) => {
    setConfirmingDelete(false);
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(recordId)) {
        next.delete(recordId);
      } else {
        next.add(recordId);
      }
      return next;
    });
  };

  const allVisibleSelected =
    visibleRecords.length > 0 && selectedIds.size === visibleRecords.length;

  const handleSelectAll = () => {
    setConfirmingDelete(false);
    if (!selectMode) setSelectMode(true);
    if (allVisibleSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(visibleRecords.map((r) => r.id)));
    }
  };

  const buildSelectedSummary = React.useCallback(async (): Promise<string> => {
    const chosen = visibleRecords.filter((r) => selectedIds.has(r.id));
    const blocks = await Promise.all(
      chosen.map(async (rec) => {
        const stamp = formatDateTimeStamp(rec.updatedAt);
        const folder = folderById.get(rec.folderId);
        const folderTag = folder
          ? folder.acronym
            ? `${folder.acronym} · ${folder.name}`
            : folder.name
          : "";

        try {
          const payload = await decryptRecordContent(rec.id);
          let body = "";

          if (payload.kind === "proforma") {
            body = extractFormattedPlainText(
              ensureProformaHtml(payload.text, payload.mimeType)
            );
          } else if (
            payload.mimeType.toLowerCase() === "text/html" ||
            payload.mimeType.toLowerCase() === "text/plain"
          ) {
            const rawText = await payload.blob.text();
            body = extractFormattedPlainText(
              ensureProformaHtml(rawText, payload.mimeType)
            );
          } else if (
            isDocxRecord({ mimeType: payload.mimeType, title: payload.title })
          ) {
            const html = await convertDocxBufferToHtml(
              await payload.blob.arrayBuffer()
            );
            body = extractFormattedPlainText(html);
          } else {
            body = `[Encrypted Attachment: ${payload.mimeType}]`;
          }

          const headerLines = [
            `*${payload.title}*`,
            `${stamp}${folderTag ? ` · ${folderTag}` : ""}`,
          ];
          return body ? `${headerLines.join("\n")}\n\n${body}` : headerLines.join("\n");
        } catch {
          return `*${rec.title}*\n${stamp}\n[Unable to decrypt content]`;
        }
      })
    );

    return blocks.join("\n\n---\n\n");
  }, [visibleRecords, selectedIds, folderById, decryptRecordContent]);

  const handleWhatsAppShare = async () => {
    if (selectedIds.size === 0) return;
    setActionBusy("whatsapp");
    try {
      const summary = await buildSelectedSummary();
      const url = `https://wa.me/?text=${encodeURIComponent(summary)}`;
      window.open(url, "_blank", "noopener,noreferrer");
    } catch (err) {
      pushToast(
        err instanceof Error ? err.message : "Unable to prepare WhatsApp share.",
        "warning"
      );
    } finally {
      setActionBusy(null);
    }
  };

  const handleNativeShare = async () => {
    if (selectedIds.size === 0 || !canNativeShare) return;
    setActionBusy("share");
    try {
      const summary = await buildSelectedSummary();
      await navigator.share({
        title: "RAO VAULT Encrypted Notes",
        text: summary,
      });
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") return;
      pushToast("Share cancelled or unavailable.", "info");
    } finally {
      setActionBusy(null);
    }
  };

  const handleCopySelected = async () => {
    if (selectedIds.size === 0) return;
    setActionBusy("copy");
    try {
      const summary = await buildSelectedSummary();
      await navigator.clipboard.writeText(summary);
      setCopied(true);
      pushToast(
        `Copied ${selectedIds.size} item${selectedIds.size === 1 ? "" : "s"} to clipboard`,
        "success"
      );
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      pushToast("Clipboard access unavailable in this browser context.", "warning");
    } finally {
      setActionBusy(null);
    }
  };

  const handleConfirmDeleteSelected = async () => {
    if (selectedIds.size === 0) return;
    setActionBusy("delete");
    const ids = Array.from(selectedIds);
    try {
      await Promise.all(ids.map((id) => deleteRecord(id)));
      pushToast(
        `Deleted ${ids.length} encrypted item${ids.length === 1 ? "" : "s"}`,
        "info"
      );
      setSelectedIds(new Set());
      setConfirmingDelete(false);
      setSelectMode(false);
    } catch (err) {
      pushToast(
        err instanceof Error ? err.message : "Failed to delete selected items.",
        "warning"
      );
    } finally {
      setActionBusy(null);
    }
  };

  return (
    <AppShell
      title="Activity Calendar"
      subtitle="Chronological timeline of encrypted notes & documents"
    >
      <div className="space-y-5">
        {vaultStatus === "loading" || dataLoading ? (
          <VaultCycleLoader
            label={
              vaultStatus === "loading"
                ? "Checking vault session..."
                : "Decrypting activity timeline..."
            }
            sublabel="Decrypting timestamps and record titles locally."
          />
        ) : vaultStatus === "locked" ? (
          <InlineUnlockCard
            title="Unlock Vault to View Calendar"
            description="Record titles and activity dates are end-to-end encrypted. Unlock with your Master Passphrase or Biometric Passkey."
          />
        ) : vaultStatus !== "unlocked" ? (
          <EmptyState
            icon={<Lock className="h-5 w-5" />}
            title={
              vaultStatus === "signed_out"
                ? "Sign in to view your activity calendar"
                : "Set up your Master Passphrase first"
            }
            description={
              vaultStatus === "signed_out"
                ? "Authenticate your account before accessing encrypted activity."
                : "Initialize your Master Passphrase & Recovery Key in Security."
            }
            action={
              <Link
                href={vaultStatus === "signed_out" ? "/login" : "/security"}
                className="inline-flex items-center justify-center min-h-10 px-4 rounded-[var(--radius-md)] bg-[var(--accent-primary)] text-white text-sm font-semibold"
              >
                {vaultStatus === "signed_out" ? "Sign In" : "Setup in Security"}
              </Link>
            }
          />
        ) : (
          <>
            {/* Compact Monthly Calendar Card */}
            <Card surface="elevated">
              <CardContent className="p-4 sm:p-5 space-y-3.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="flex h-9 w-9 items-center justify-center rounded-[var(--radius-sm)] bg-[var(--accent-tint)] text-[var(--accent-primary)]">
                      <CalendarIcon className="h-4 w-4" />
                    </span>
                    <h2 className="text-base font-bold text-[var(--text-primary)]">
                      {monthTitle}
                    </h2>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={jumpToToday}
                    >
                      Today
                    </Button>
                    <button
                      type="button"
                      onClick={goPrevMonth}
                      aria-label="Previous month"
                      className="inline-flex h-9 w-9 items-center justify-center rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)] hover:text-[var(--text-primary)] cursor-pointer"
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={goNextMonth}
                      aria-label="Next month"
                      className="inline-flex h-9 w-9 items-center justify-center rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)] hover:text-[var(--text-primary)] cursor-pointer"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {/* Weekday Header */}
                <div className="grid grid-cols-7 text-center text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  {WEEKDAY_LABELS.map((day) => (
                    <span key={day} className="py-1">
                      {day}
                    </span>
                  ))}
                </div>

                {/* Day Grid */}
                <div className="grid grid-cols-7 gap-1">
                  {calendarCells.map((cell, idx) => {
                    if (!cell.day || !cell.dateKey) {
                      return <div key={`empty-${idx}`} className="h-11" />;
                    }
                    const count = recordCountByDateKey.get(cell.dateKey) ?? 0;
                    const isSelected = selectedDateKey === cell.dateKey;
                    const isToday = todayKey === cell.dateKey;

                    return (
                      <button
                        key={cell.dateKey}
                        type="button"
                        onClick={() =>
                          setSelectedDateKey((prev) =>
                            prev === cell.dateKey ? null : cell.dateKey
                          )
                        }
                        aria-label={`${formatDateKeyReadable(cell.dateKey)}${
                          count > 0 ? `, ${count} items` : ""
                        }`}
                        aria-pressed={isSelected}
                        className={`h-11 rounded-[var(--radius-sm)] flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer ${
                          isSelected
                            ? "bg-[var(--accent-primary)] text-white shadow-[var(--shadow-xs)]"
                            : isToday
                              ? "bg-[var(--accent-tint)] text-[var(--accent-primary)] border border-[var(--accent-secondary)] font-bold"
                              : "hover:bg-[var(--bg-surface)] text-[var(--text-primary)]"
                        }`}
                      >
                        <span className="text-xs font-semibold tabular-nums leading-none">
                          {cell.day}
                        </span>
                        <span className="h-1.5 flex items-center gap-0.5">
                          {count > 0 &&
                            Array.from({ length: Math.min(count, 3) }).map(
                              (_, dotIdx) => (
                                <span
                                  key={dotIdx}
                                  className={`h-1.5 w-1.5 rounded-full ${
                                    isSelected
                                      ? "bg-[#F5D07A]"
                                      : "bg-[var(--accent-secondary)]"
                                  }`}
                                />
                              )
                            )}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </CardContent>
            </Card>

            {/* Timeline Controls */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] tabular-nums">
                  {selectedDateKey
                    ? `${formatDateKeyReadable(selectedDateKey)} (${visibleRecords.length})`
                    : `All Activity (${visibleRecords.length})`}
                </h2>
                {selectedDateKey && (
                  <button
                    type="button"
                    onClick={() => setSelectedDateKey(null)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[var(--accent-tint)] text-[var(--accent-primary)] text-xs font-semibold hover:bg-[var(--accent-tint-strong)] cursor-pointer"
                  >
                    <RotateCcw className="h-3 w-3" />
                    Show All Dates
                  </button>
                )}
              </div>

              {visibleRecords.length > 0 && (
                <div className="flex items-center gap-2">
                  {selectMode && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={handleSelectAll}
                    >
                      {allVisibleSelected ? "Clear All" : "Select All"}
                    </Button>
                  )}
                  <Button
                    type="button"
                    variant={selectMode ? "secondary" : "outline"}
                    size="sm"
                    onClick={toggleSelectMode}
                  >
                    <CheckSquare className="h-3.5 w-3.5" />
                    {selectMode ? "Done" : "Select"}
                  </Button>
                </div>
              )}
            </div>

            {/* Chronological Date & Time List */}
            {visibleRecords.length === 0 ? (
              <EmptyState
                icon={<CalendarIcon className="h-5 w-5" />}
                title={
                  selectedDateKey
                    ? `No activity on ${formatDateKeyReadable(selectedDateKey)}`
                    : "No encrypted notes or uploads yet"
                }
                description={
                  selectedDateKey
                    ? "Select another highlighted date above or show all dates."
                    : "Create a note or upload an encrypted document to track your timeline here."
                }
                action={
                  selectedDateKey ? (
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => setSelectedDateKey(null)}
                    >
                      Show All Dates
                    </Button>
                  ) : (
                    <Link
                      href="/vault/notes/new"
                      className="inline-flex items-center justify-center min-h-10 px-4 rounded-[var(--radius-md)] bg-[var(--accent-primary)] text-white text-sm font-semibold"
                    >
                      Add First Note
                    </Link>
                  )
                }
              />
            ) : (
              <div className="space-y-2.5 pb-4">
                {visibleRecords.map((rec) => {
                  const parentFolder = folderById.get(rec.folderId);
                  const isChecked = selectedIds.has(rec.id);
                  const typeLabel = getFriendlyTypeLabel(rec);
                  const targetHref = isEditableRecord(rec)
                    ? `/vault/editor/${encodeURIComponent(rec.id)}`
                    : `/vault?folder=${encodeURIComponent(
                        rec.folderId
                      )}&record=${encodeURIComponent(rec.id)}`;

                  const cardBody = (
                    <Card
                      surface="elevated"
                      interactive
                      className={
                        isChecked
                          ? "ring-2 ring-[var(--accent-primary)] bg-[var(--accent-tint)]/35"
                          : undefined
                      }
                    >
                      <CardContent className="p-4 flex items-start gap-3">
                        {selectMode && (
                          <span className="pt-0.5 text-[var(--accent-primary)] shrink-0">
                            {isChecked ? (
                              <CheckSquare className="h-5 w-5" />
                            ) : (
                              <Square className="h-5 w-5 text-[var(--text-muted)]" />
                            )}
                          </span>
                        )}

                        <span className="flex h-10 w-10 items-center justify-center rounded-[var(--radius-md)] bg-[var(--accent-tint)] text-[var(--accent-primary)] shrink-0">
                          {rec.kind === "proforma" ? (
                            <FileText className="h-5 w-5" />
                          ) : (
                            <FileUp className="h-5 w-5" />
                          )}
                        </span>

                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <p className="text-sm font-semibold text-[var(--text-primary)] truncate">
                              {rec.title}
                            </p>
                            <Badge
                              variant={rec.kind === "proforma" ? "navy" : "blue"}
                            >
                              {typeLabel}
                            </Badge>
                            {parentFolder && (
                              <Badge variant="neutral">
                                {parentFolder.acronym ?? parentFolder.name}
                              </Badge>
                            )}
                          </div>
                          <p className="text-xs text-[var(--text-muted)] tabular-nums">
                            {formatDateTimeStamp(rec.updatedAt)}
                            {parentFolder && parentFolder.acronym
                              ? ` · ${parentFolder.name}`
                              : ""}
                          </p>
                        </div>
                      </CardContent>
                    </Card>
                  );

                  if (selectMode) {
                    return (
                      <button
                        key={rec.id}
                        type="button"
                        onClick={() => toggleRecordSelection(rec.id)}
                        aria-pressed={isChecked}
                        className="w-full text-left cursor-pointer"
                      >
                        {cardBody}
                      </button>
                    );
                  }

                  return (
                    <Link key={rec.id} href={targetHref} className="block">
                      {cardBody}
                    </Link>
                  );
                })}
              </div>
            )}

            {/* Sticky Multi-Select Action Bar */}
            {selectMode && selectedIds.size > 0 && (
              <div
                role="region"
                aria-label="Selected items actions"
                className="sticky bottom-[calc(var(--bottomnav-height)+env(safe-area-inset-bottom,0px)+10px)] md:bottom-4 z-20 rounded-[var(--radius-lg)] bg-[#172B4D] text-white p-3.5 shadow-[var(--shadow-modal)] border border-white/15 animate-sheet-up"
              >
                {confirmingDelete ? (
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                    <p className="text-xs font-semibold text-white">
                      Permanently delete {selectedIds.size} selected encrypted{" "}
                      {selectedIds.size === 1 ? "item" : "items"}?
                    </p>
                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={actionBusy === "delete"}
                        onClick={() => setConfirmingDelete(false)}
                        className="bg-white/10 text-white border-white/25 hover:bg-white/20 flex-1 sm:flex-initial"
                      >
                        Cancel
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="danger"
                        isLoading={actionBusy === "delete"}
                        onClick={() => void handleConfirmDeleteSelected()}
                        className="flex-1 sm:flex-initial"
                      >
                        Confirm Delete
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold tracking-wide px-1 tabular-nums">
                      {selectedIds.size} selected
                    </span>

                    <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        isLoading={actionBusy === "whatsapp"}
                        disabled={Boolean(actionBusy)}
                        onClick={() => void handleWhatsAppShare()}
                        className="bg-[#25D366] text-[#0B2B17] hover:bg-[#22C35E]"
                      >
                        <MessageCircle className="h-3.5 w-3.5" />
                        WhatsApp
                      </Button>

                      {canNativeShare && (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          isLoading={actionBusy === "share"}
                          disabled={Boolean(actionBusy)}
                          onClick={() => void handleNativeShare()}
                          className="bg-white/10 text-white border-white/20 hover:bg-white/20"
                        >
                          <Share2 className="h-3.5 w-3.5" />
                          More Apps
                        </Button>
                      )}

                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        isLoading={actionBusy === "copy"}
                        disabled={Boolean(actionBusy)}
                        onClick={() => void handleCopySelected()}
                        className="bg-white text-[var(--accent-primary)] border-white hover:bg-white/90"
                      >
                        {copied ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-[var(--status-success)]" />
                            Copied!
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" />
                            Copy
                          </>
                        )}
                      </Button>

                      <Button
                        type="button"
                        size="sm"
                        variant="danger"
                        disabled={Boolean(actionBusy)}
                        onClick={() => setConfirmingDelete(true)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Delete
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </AppShell>
  );
}
