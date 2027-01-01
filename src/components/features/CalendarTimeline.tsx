"use client";

import * as React from "react";
import Link from "next/link";
import {
  Calendar as CalendarIcon,
  CalendarClock,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  FileSpreadsheet,
  FileText,
  FileUp,
  Lock,
  Plus,
  RotateCcw,
  Square,
  Upload,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import type { QuickActionMode } from "@/components/layout/QuickActionSheet";
import { useVaultSession } from "@/components/crypto/VaultSessionProvider";
import { InlineUnlockCard } from "@/components/crypto/InlineUnlockCard";
import { DateRangeReportSheet } from "@/components/features/DateRangeReportSheet";
import {
  RecordMultiSelectBar,
  type MultiSelectBusyAction,
} from "@/components/features/RecordMultiSelectBar";
import {
  Badge,
  BottomSheet,
  Button,
  Card,
  CardContent,
  EmptyState,
  VaultCycleLoader,
  useToast,
} from "@/components/ui";
import {
  addDaysToDateKey,
  formatDateKeyReadable,
  formatDateKeyWithWeekday,
  formatDateTimeStamp,
  isValidDateKey,
  toLocalDateKey,
} from "@/lib/utils/calendarDate";
import { isEditableRecord } from "@/lib/utils/docxExport";
import {
  copySelectedRecordsText,
  getShortRecordTypeLabel,
  shareVaultRecords,
} from "@/lib/utils/shareRecords";

const WEEKDAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

interface CalendarTimelineProps {
  initialDateKey?: string | null;
}

export function CalendarTimeline({
  initialDateKey = null,
}: CalendarTimelineProps) {
  const { pushToast } = useToast();
  const {
    vaultStatus,
    folders,
    records,
    dataLoading,
    decryptRecordContent,
    deleteRecord,
    moveRecordsToDate,
  } = useVaultSession();

  const validInitialDateKey = isValidDateKey(initialDateKey)
    ? initialDateKey
    : null;

  const [todayKey] = React.useState<string>(() => {
    const now = new Date();
    return (
      toLocalDateKey(now) ??
      `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(
        now.getDate()
      ).padStart(2, "0")}`
    );
  });

  const [viewMonth, setViewMonth] = React.useState<{
    year: number;
    month: number;
  }>(() => {
    if (validInitialDateKey) {
      const [y, m] = validInitialDateKey.split("-").map(Number);
      return { year: y, month: m - 1 };
    }
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  });

  const [selectedDateKey, setSelectedDateKey] = React.useState<string | null>(
    validInitialDateKey
  );
  const [selectMode, setSelectMode] = React.useState(false);
  const [selectedIds, setSelectedIds] = React.useState<Set<string>>(() => new Set());

  const [actionBusy, setActionBusy] = React.useState<MultiSelectBusyAction>(null);
  const [copied, setCopied] = React.useState(false);
  const [confirmingDelete, setConfirmingDelete] = React.useState(false);
  const [canNativeShare, setCanNativeShare] = React.useState(false);

  const [shellActionRequest, setShellActionRequest] = React.useState<{
    mode: QuickActionMode;
    nonce: number;
  } | null>(null);

  const [moveRecordIds, setMoveRecordIds] = React.useState<string[]>([]);
  const [moveTargetDateKey, setMoveTargetDateKey] = React.useState<string>(() =>
    addDaysToDateKey(toLocalDateKey(new Date()) ?? "2026-12-30", 1)
  );
  const [movingRecords, setMovingRecords] = React.useState(false);
  const [reportSheetOpen, setReportSheetOpen] = React.useState(false);

  React.useEffect(() => {
    if (validInitialDateKey) {
      setSelectedDateKey(validInitialDateKey);
      const [y, m] = validInitialDateKey.split("-").map(Number);
      setViewMonth({ year: y, month: m - 1 });
    }
  }, [validInitialDateKey]);

  React.useEffect(() => {
    setCanNativeShare(
      typeof navigator !== "undefined" && typeof navigator.share === "function"
    );
  }, []);

  const folderById = React.useMemo(
    () => new Map(folders.map((f) => [f.id, f])),
    [folders]
  );

  // Map local YYYY-MM-DD (based strictly on record.createdAt) -> count of records
  const recordCountByDateKey = React.useMemo(() => {
    const counts = new Map<string, number>();
    for (const rec of records) {
      const createdKey = toLocalDateKey(rec.createdAt);
      if (!createdKey) continue;
      counts.set(createdKey, (counts.get(createdKey) ?? 0) + 1);
    }
    return counts;
  }, [records]);

  const sortedRecords = React.useMemo(() => {
    return [...records].sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }, [records]);

  const visibleRecords = React.useMemo(() => {
    if (!selectedDateKey) return sortedRecords;
    return sortedRecords.filter(
      (rec) => toLocalDateKey(rec.createdAt) === selectedDateKey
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

  const selectedRecords = React.useMemo(
    () => visibleRecords.filter((r) => selectedIds.has(r.id)),
    [visibleRecords, selectedIds]
  );

  const hasSelectedFiles = React.useMemo(
    () => selectedRecords.some((r) => r.kind === "document"),
    [selectedRecords]
  );

  const handleShare = async (channel: "whatsapp" | "native") => {
    if (selectedRecords.length === 0) return;
    setActionBusy(channel === "whatsapp" ? "whatsapp" : "share");
    try {
      const result = await shareVaultRecords({
        selectedRecords,
        decryptRecordContent,
        channel,
      });
      if (result.outcome === "downloaded" && result.message) {
        pushToast(result.message, "info");
      } else if (result.outcome === "empty" && result.message) {
        pushToast(result.message, "warning");
      }
    } catch (err) {
      pushToast(
        err instanceof Error ? err.message : "Unable to share selected items.",
        "warning"
      );
    } finally {
      setActionBusy(null);
    }
  };

  const handleCopySelected = async () => {
    if (selectedRecords.length === 0) return;
    setActionBusy("copy");
    try {
      const text = await copySelectedRecordsText(
        selectedRecords,
        decryptRecordContent
      );
      if (!text) {
        pushToast("No text content available to copy.", "warning");
        return;
      }
      await navigator.clipboard.writeText(text);
      setCopied(true);
      pushToast(
        `Copied ${selectedRecords.length} item${
          selectedRecords.length === 1 ? "" : "s"
        } to clipboard`,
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

  const openUploadForSelectedDate = () => {
    setShellActionRequest({
      mode: "upload",
      nonce: Date.now(),
    });
  };

  const openMoveDateModal = (recordIds: string[], currentIso?: string) => {
    if (recordIds.length === 0) return;
    const currentDateKey = currentIso ? toLocalDateKey(currentIso) : null;
    const tomorrowKey = addDaysToDateKey(todayKey, 1);
    setMoveTargetDateKey(
      selectedDateKey && selectedDateKey !== currentDateKey
        ? selectedDateKey
        : currentDateKey === todayKey || !currentDateKey
          ? tomorrowKey
          : currentDateKey
    );
    setMoveRecordIds(recordIds);
  };

  const handleConfirmMoveDate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (moveRecordIds.length === 0) return;
    if (!isValidDateKey(moveTargetDateKey)) {
      pushToast("Choose a valid calendar date.", "warning");
      return;
    }

    setMovingRecords(true);
    setActionBusy(selectMode ? "move" : null);
    try {
      await moveRecordsToDate(moveRecordIds, moveTargetDateKey);
      const count = moveRecordIds.length;
      const [y, m] = moveTargetDateKey.split("-").map(Number);
      setViewMonth({ year: y, month: m - 1 });
      setSelectedDateKey(moveTargetDateKey);
      setMoveRecordIds([]);
      if (selectMode) {
        setSelectedIds(new Set());
        setConfirmingDelete(false);
        setSelectMode(false);
      }
      pushToast(
        `Moved ${count} item${count === 1 ? "" : "s"} to ${formatDateKeyWithWeekday(
          moveTargetDateKey
        )}`,
        "success"
      );
    } catch (err) {
      pushToast(
        err instanceof Error ? err.message : "Unable to move items to new date.",
        "warning"
      );
    } finally {
      setMovingRecords(false);
      setActionBusy(null);
    }
  };

  return (
    <AppShell
      title="Calendar"
      subtitle="Notes & files by date"
      targetDateKey={selectedDateKey}
      actionRequest={shellActionRequest}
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
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="flex h-9 w-9 items-center justify-center rounded-[var(--radius-sm)] bg-[var(--accent-tint)] text-[var(--accent-primary)] shrink-0">
                      <CalendarIcon className="h-4 w-4" />
                    </span>
                    <h2 className="whitespace-nowrap text-base sm:text-lg font-semibold text-[var(--text-primary)]">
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

            {/* Selected-Date Action Banner */}
            {selectedDateKey && (
              <Card surface="elevated" className="border-[var(--accent-tint-strong)]">
                <CardContent className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-0.5 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-bold text-[var(--accent-primary)]">
                        {formatDateKeyWithWeekday(selectedDateKey)}
                      </span>
                      <Badge variant="blue">
                        {visibleRecords.length}{" "}
                        {visibleRecords.length === 1 ? "item" : "items"}
                      </Badge>
                    </div>
                    <p className="text-xs text-[var(--text-secondary)]">
                      Create an encrypted note or upload a file directly on this date.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <Link
                      href={`/vault/notes/new?date=${encodeURIComponent(
                        selectedDateKey
                      )}`}
                      className="inline-flex items-center justify-center gap-1.5 min-h-10 px-3.5 rounded-xl bg-[var(--accent-primary)] text-white text-xs sm:text-sm font-semibold hover:bg-[var(--accent-primary-hover)] shadow-[var(--shadow-xs)] active:scale-[0.98] transition-all"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Add Note for This Date
                    </Link>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={openUploadForSelectedDate}
                    >
                      <Upload className="h-3.5 w-3.5" />
                      Upload File for This Date
                    </Button>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Timeline Controls */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] tabular-nums">
                  {selectedDateKey
                    ? `${formatDateKeyWithWeekday(selectedDateKey)} (${visibleRecords.length})`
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

              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setReportSheetOpen(true)}
                  aria-label="Generate Date-Range Notes Report"
                >
                  <FileSpreadsheet className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                  Generate Report
                </Button>
                {visibleRecords.length > 0 && (
                  <>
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
                  </>
                )}
              </div>
            </div>

            {/* Chronological Date & Time List */}
            {visibleRecords.length === 0 ? (
              <EmptyState
                icon={<CalendarIcon className="h-5 w-5" />}
                title={
                  selectedDateKey
                    ? `No activity on ${formatDateKeyWithWeekday(selectedDateKey)}`
                    : "No encrypted notes or uploads yet"
                }
                description={
                  selectedDateKey
                    ? "Schedule a note or encrypted file on this date, or reset to view all dates."
                    : "Create a note or upload an encrypted document to track your timeline here."
                }
                action={
                  selectedDateKey ? (
                    <div className="flex flex-wrap items-center justify-center gap-2">
                      <Link
                        href={`/vault/notes/new?date=${encodeURIComponent(
                          selectedDateKey
                        )}`}
                        className="inline-flex items-center justify-center gap-1.5 min-h-10 px-4 rounded-xl bg-[var(--accent-primary)] text-white text-sm font-semibold"
                      >
                        <Plus className="h-4 w-4" />
                        Add Note for This Date
                      </Link>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={openUploadForSelectedDate}
                      >
                        <Upload className="h-4 w-4" />
                        Upload File for This Date
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => setSelectedDateKey(null)}
                      >
                        Show All Dates
                      </Button>
                    </div>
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
                  const typeLabel = getShortRecordTypeLabel(rec);
                  const targetHref = isEditableRecord(rec)
                    ? `/vault/editor/${encodeURIComponent(rec.id)}`
                    : `/vault?folder=${encodeURIComponent(
                        rec.folderId
                      )}&record=${encodeURIComponent(rec.id)}`;

                  if (selectMode) {
                    return (
                      <button
                        key={rec.id}
                        type="button"
                        onClick={() => toggleRecordSelection(rec.id)}
                        aria-pressed={isChecked}
                        className="w-full text-left active:scale-[0.99] transition-transform cursor-pointer"
                      >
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
                            <span className="pt-0.5 text-[var(--accent-primary)] shrink-0">
                              {isChecked ? (
                                <CheckSquare className="h-5 w-5" />
                              ) : (
                                <Square className="h-5 w-5 text-[var(--text-muted)]" />
                              )}
                            </span>

                            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--accent-tint)] text-[var(--accent-primary)] shrink-0">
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
                                {formatDateTimeStamp(rec.createdAt)}
                                {parentFolder && parentFolder.acronym
                                  ? ` · ${parentFolder.name}`
                                  : ""}
                              </p>
                            </div>
                          </CardContent>
                        </Card>
                      </button>
                    );
                  }

                  return (
                    <Card key={rec.id} surface="elevated" interactive>
                      <CardContent className="p-4 flex items-center gap-2.5 sm:gap-3">
                        <Link
                          href={targetHref}
                          className="min-w-0 flex-1 flex items-start gap-3 active:scale-[0.99] transition-transform"
                        >
                          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--accent-tint)] text-[var(--accent-primary)] shrink-0">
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
                            <p className="text-xs text-[var(--text-muted)] tabular-nums truncate">
                              {formatDateTimeStamp(rec.createdAt)}
                              {parentFolder && parentFolder.acronym
                                ? ` · ${parentFolder.name}`
                                : ""}
                            </p>
                          </div>
                        </Link>

                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => openMoveDateModal([rec.id], rec.createdAt)}
                          aria-label={`Move ${rec.title} to another date`}
                          className="shrink-0"
                        >
                          <CalendarClock className="h-3.5 w-3.5" />
                          <span className="hidden sm:inline">Move</span>
                        </Button>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            )}

            {/* Sticky Multi-Select Action Bar */}
            {selectMode && (
              <RecordMultiSelectBar
                selectedCount={selectedIds.size}
                selectedRecords={selectedRecords}
                decryptRecordContent={decryptRecordContent}
                canNativeShare={canNativeShare}
                hasSelectedFiles={hasSelectedFiles}
                confirmingDelete={confirmingDelete}
                actionBusy={actionBusy}
                copied={copied}
                onWhatsAppShare={() => void handleShare("whatsapp")}
                onNativeShare={() => void handleShare("native")}
                onCopy={() => void handleCopySelected()}
                onMoveDate={() => openMoveDateModal(Array.from(selectedIds))}
                onRequestDelete={() => setConfirmingDelete(true)}
                onCancelDelete={() => setConfirmingDelete(false)}
                onConfirmDelete={() => void handleConfirmDeleteSelected()}
              />
            )}

            {/* Move Items to Target Date Sheet */}
            <BottomSheet
              open={moveRecordIds.length > 0}
              onClose={() => {
                if (!movingRecords) setMoveRecordIds([]);
              }}
              title={
                moveRecordIds.length === 1
                  ? "Move Item to Another Date"
                  : `Move ${moveRecordIds.length} Items to Another Date`
              }
              description="Updates each item's calendar date while keeping its time-of-day and encryption intact."
            >
              <form onSubmit={handleConfirmMoveDate} className="space-y-4">
                <div className="space-y-1.5">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                    Quick Pick
                  </p>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { label: "Today", key: todayKey },
                      { label: "Tomorrow", key: addDaysToDateKey(todayKey, 1) },
                      { label: "Next Week", key: addDaysToDateKey(todayKey, 7) },
                    ].map((preset) => {
                      const active = moveTargetDateKey === preset.key;
                      return (
                        <button
                          key={preset.label}
                          type="button"
                          onClick={() => setMoveTargetDateKey(preset.key)}
                          className={`min-h-11 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                            active
                              ? "bg-[var(--accent-primary)] text-white border-[var(--accent-primary)]"
                              : "bg-[var(--bg-surface)] text-[var(--text-primary)] border-[var(--border-subtle)] hover:bg-[var(--bg-surface-hover)]"
                          }`}
                        >
                          <span className="block">{preset.label}</span>
                          <span
                            className={`block text-[10px] font-normal mt-0.5 ${
                              active ? "text-white/80" : "text-[var(--text-muted)]"
                            }`}
                          >
                            {formatDateKeyReadable(preset.key)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="move-record-date-input"
                    className="block text-sm font-medium text-[var(--text-primary)]"
                  >
                    Or Choose Any Date
                  </label>
                  <input
                    id="move-record-date-input"
                    type="date"
                    value={moveTargetDateKey}
                    onChange={(e) => setMoveTargetDateKey(e.target.value)}
                    required
                    className="min-h-12 w-full rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)] px-3.5 text-base text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--border-focus)]"
                  />
                </div>

                <div className="flex gap-2.5 pt-1">
                  <Button
                    type="button"
                    variant="outline"
                    className="flex-1"
                    disabled={movingRecords}
                    onClick={() => setMoveRecordIds([])}
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    className="flex-1"
                    isLoading={movingRecords}
                    disabled={!isValidDateKey(moveTargetDateKey)}
                  >
                    <CalendarClock className="h-4 w-4" />
                    Move to{" "}
                    {isValidDateKey(moveTargetDateKey)
                      ? formatDateKeyReadable(moveTargetDateKey)
                      : "Date"}
                  </Button>
                </div>
              </form>
            </BottomSheet>

            <DateRangeReportSheet
              open={reportSheetOpen}
              onClose={() => setReportSheetOpen(false)}
              records={records}
              folders={folders}
              decryptRecordContent={decryptRecordContent}
            />
          </>
        )}
      </div>
    </AppShell>
  );
}
