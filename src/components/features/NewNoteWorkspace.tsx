"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, CalendarClock, Save, X } from "lucide-react";
import { useVaultSession } from "@/components/crypto/VaultSessionProvider";
import { InlineUnlockCard } from "@/components/crypto/InlineUnlockCard";
import { ProformaRichEditor } from "@/components/features/ProformaRichEditor";
import { DestinationFolderPicker } from "@/components/layout/DestinationFolderPicker";
import { BrandMark } from "@/components/layout/BrandMark";
import {
  Badge,
  Button,
  Card,
  CardContent,
  Input,
  VaultCycleLoader,
  useToast,
} from "@/components/ui";
import {
  formatDateKeyWithWeekday,
  isValidDateKey,
} from "@/lib/utils/calendarDate";
import { consumeReportDraftHandoff } from "@/lib/utils/editorHandoff";
import { extractPlainTextFromHtml } from "@/lib/utils/sanitizeRichHtml";
import { proformaSchema } from "@/lib/validation/vault";
import { PROFORMA_PARTS, type ProformaPart } from "@/types/vault";

interface NewNoteWorkspaceProps {
  initialFolderId?: string | null;
  initialDateKey?: string | null;
  draftMode?: string | null;
}

export function NewNoteWorkspace({
  initialFolderId = null,
  initialDateKey = null,
  draftMode = null,
}: NewNoteWorkspaceProps) {
  const router = useRouter();
  const { pushToast } = useToast();
  const {
    vaultStatus,
    folders,
    dataLoading,
    createEncryptedProforma,
  } = useVaultSession();

  const [selectedFolderId, setSelectedFolderId] = React.useState<string | null>(
    initialFolderId
  );
  const [scheduledDateKey, setScheduledDateKey] = React.useState<string | null>(
    () => (isValidDateKey(initialDateKey) ? initialDateKey : null)
  );
  const [pickerExpanded, setPickerExpanded] = React.useState(!initialFolderId);
  const [title, setTitle] = React.useState("");
  const [part, setPart] = React.useState<ProformaPart | null>(null);
  const [content, setContent] = React.useState("");
  const [editorSeq, setEditorSeq] = React.useState(0);
  const [isReportDraft, setIsReportDraft] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [saving, setSaving] = React.useState(false);
  const consumedDraftRef = React.useRef(false);

  React.useEffect(() => {
    if (draftMode !== "report" || consumedDraftRef.current) return;
    consumedDraftRef.current = true;
    const draft = consumeReportDraftHandoff();
    if (draft) {
      setTitle(draft.title);
      setContent(draft.html);
      setIsReportDraft(true);
      setEditorSeq((n) => n + 1);
    }
  }, [draftMode]);

  React.useEffect(() => {
    if (initialFolderId && folders.some((f) => f.id === initialFolderId)) {
      setSelectedFolderId(initialFolderId);
      setPickerExpanded(false);
    }
  }, [initialFolderId, folders]);

  const selectedFolder = React.useMemo(
    () =>
      selectedFolderId
        ? folders.find((f) => f.id === selectedFolderId) ?? null
        : null,
    [folders, selectedFolderId]
  );

  const cameFromCalendar =
    Boolean(!initialFolderId && scheduledDateKey) || isReportDraft;
  const backHref = isReportDraft
    ? "/calendar"
    : cameFromCalendar && scheduledDateKey
      ? `/calendar?date=${encodeURIComponent(scheduledDateKey)}`
      : selectedFolderId
        ? `/vault?folder=${encodeURIComponent(selectedFolderId)}`
        : "/vault";

  const handleSave = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setError(null);

    if (!selectedFolderId) {
      setError("Select a destination folder first.");
      setPickerExpanded(true);
      return;
    }

    const hasBodyContent =
      extractPlainTextFromHtml(content).length > 0 ||
      /<table\b/i.test(content);

    const parsed = proformaSchema.safeParse({
      title,
      part,
      content: hasBodyContent ? content : "",
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Check your note details.");
      return;
    }

    setSaving(true);
    try {
      await createEncryptedProforma({
        folderId: selectedFolderId,
        title: parsed.data.title,
        part: parsed.data.part ?? null,
        content: parsed.data.content,
        mimeType: "text/html",
        targetDateKey: scheduledDateKey,
      });
      pushToast(
        scheduledDateKey
          ? `Encrypted note "${parsed.data.title}" scheduled for ${formatDateKeyWithWeekday(scheduledDateKey)}`
          : `Encrypted note "${parsed.data.title}" saved`,
        "success"
      );
      router.push(
        cameFromCalendar && scheduledDateKey
          ? `/calendar?date=${encodeURIComponent(scheduledDateKey)}`
          : `/vault?folder=${encodeURIComponent(selectedFolderId)}`
      );
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Failed to save encrypted note.";
      setError(msg);
      pushToast(msg, "warning");
    } finally {
      setSaving(false);
    }
  };

  if (vaultStatus === "loading") {
    return (
      <div className="min-h-dvh bg-[var(--bg-surface)] text-[var(--text-primary)] flex items-center justify-center px-4">
        <VaultCycleLoader
          label="Checking vault session..."
          sublabel="Verifying your encrypted session locally."
        />
      </div>
    );
  }

  if (vaultStatus === "locked") {
    return (
      <div className="min-h-dvh bg-[var(--bg-surface)] text-[var(--text-primary)] flex flex-col justify-center px-4 py-8 pt-safe pb-safe">
        <div className="mx-auto w-full max-w-lg space-y-4">
          <div className="flex items-center justify-between gap-3">
            <Link
              href={backHref}
              className="inline-flex items-center gap-1.5 min-h-10 px-3.5 rounded-[var(--radius-md)] bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)]"
            >
              <ArrowLeft className="h-4 w-4" />
              Back to Vault
            </Link>
            <BrandMark compact />
          </div>

          <InlineUnlockCard
            title="Unlock Vault to Add Note"
            description="Unlock with your Master Passphrase or Biometric Passkey to select a folder and save your encrypted note."
          />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-dvh bg-[var(--bg-surface)] text-[var(--text-primary)] flex flex-col">
      {/* Top Action Bar */}
      <header className="sticky top-0 z-30 pt-safe bg-[var(--bg-canvas)]/95 backdrop-blur-md border-b border-[var(--border-subtle)] print:hidden">
        <div className="mx-auto max-w-5xl px-3 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <Link
              href={backHref}
              className="inline-flex items-center gap-1.5 min-h-10 px-3 rounded-[var(--radius-md)] bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-xs sm:text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] shrink-0"
            >
              <ArrowLeft className="h-4 w-4" />
              {cameFromCalendar ? "Back to Calendar" : "Back to Vault"}
            </Link>
            <div className="hidden sm:flex items-center gap-2 min-w-0">
              <span className="text-sm font-bold text-[var(--accent-primary)] truncate">
                New Encrypted Note
              </span>
              <Badge variant="success">AES-256-GCM</Badge>
              {scheduledDateKey && (
                <Badge variant="blue">
                  <CalendarClock className="h-3 w-3" />
                  Scheduled for: {formatDateKeyWithWeekday(scheduledDateKey)}
                </Badge>
              )}
            </div>
          </div>

          {vaultStatus === "unlocked" && !dataLoading && (
            <Button
              type="button"
              variant="primary"
              size="sm"
              isLoading={saving}
              disabled={!selectedFolderId}
              onClick={() => void handleSave()}
            >
              <Save className="h-4 w-4" />
              Save Encrypted Note
            </Button>
          )}
        </div>
      </header>

      {/* Main Workspace */}
      <main className="flex-1 mx-auto w-full max-w-5xl px-3 sm:px-6 py-5 pb-safe">
        {vaultStatus === "signed_out" ? (
          <div className="max-w-md mx-auto pt-6">
            <Card surface="elevated">
              <CardContent className="p-6 text-center space-y-3">
                <h1 className="text-lg font-bold text-[var(--text-primary)]">
                  Sign in to create a note
                </h1>
                <Link
                  href="/login"
                  className="inline-flex items-center justify-center min-h-11 px-5 rounded-[var(--radius-md)] bg-[var(--accent-primary)] text-white text-sm font-semibold"
                >
                  Sign In
                </Link>
              </CardContent>
            </Card>
          </div>
        ) : vaultStatus === "uninitialized" ? (
          <div className="max-w-md mx-auto pt-6">
            <Card surface="elevated">
              <CardContent className="p-6 text-center space-y-3">
                <h1 className="text-lg font-bold text-[var(--text-primary)]">
                  Vault not initialized
                </h1>
                <Link
                  href="/security"
                  className="inline-flex items-center justify-center min-h-11 px-5 rounded-[var(--radius-md)] bg-[var(--accent-primary)] text-white text-sm font-semibold"
                >
                  Setup Vault in Security
                </Link>
              </CardContent>
            </Card>
          </div>
        ) : dataLoading ? (
          <VaultCycleLoader
            label="Loading vault folders..."
            sublabel="Decrypting folder destinations locally in memory."
          />
        ) : (
          <form
            onSubmit={(e) => void handleSave(e)}
            className="space-y-4"
            noValidate
          >
            {/* Destination Folder, Title & Optional Note Section */}
            <div className="max-w-3xl mx-auto rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] p-4 sm:p-5 space-y-4 shadow-[var(--shadow-xs)] print:hidden">
              {scheduledDateKey && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[var(--accent-tint)] border border-[var(--accent-tint-strong)] px-3.5 py-2.5">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--accent-primary)]">
                    <CalendarClock className="h-4 w-4" />
                    Scheduled for: {formatDateKeyWithWeekday(scheduledDateKey)}
                  </span>
                  <button
                    type="button"
                    onClick={() => setScheduledDateKey(null)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent-secondary)] hover:text-[var(--accent-primary)] cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                    Use Today
                  </button>
                </div>
              )}

              <DestinationFolderPicker
                folders={folders}
                activeFolderId={initialFolderId}
                selectedFolderId={selectedFolderId}
                expanded={pickerExpanded}
                onToggleExpanded={() => setPickerExpanded((prev) => !prev)}
                onSelectFolder={(folderId) => {
                  setSelectedFolderId(folderId);
                  setPickerExpanded(false);
                  setError(null);
                }}
              />

              <Input
                label="Note Title"
                placeholder="e.g., Field Briefing & Summary"
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  setError(null);
                }}
                disabled={saving}
                required
              />

              <div className="space-y-1.5">
                <label className="block text-sm font-medium text-[var(--text-primary)]">
                  Note Section (Optional)
                </label>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => setPart(null)}
                    className={`min-h-10 px-3 rounded-[var(--radius-md)] border text-xs font-semibold transition-colors cursor-pointer ${
                      part === null
                        ? "bg-[var(--accent-primary)] text-white border-[var(--accent-primary)]"
                        : "bg-[var(--bg-surface)] text-[var(--text-primary)] border-[var(--border-subtle)] hover:bg-[var(--bg-surface-hover)]"
                    }`}
                  >
                    General Note
                  </button>
                  {PROFORMA_PARTS.map((p) => {
                    const active = part === p.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        disabled={saving}
                        onClick={() => setPart(active ? null : p.id)}
                        className={`min-h-10 px-3 rounded-[var(--radius-md)] border text-xs font-semibold transition-colors cursor-pointer ${
                          active
                            ? "bg-[var(--accent-primary)] text-white border-[var(--accent-primary)]"
                            : "bg-[var(--bg-surface)] text-[var(--text-primary)] border-[var(--border-subtle)] hover:bg-[var(--bg-surface-hover)]"
                        }`}
                      >
                        {p.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Full-Page Word-Style Rich Editor */}
            <ProformaRichEditor
              variant="page"
              label="Note Content"
              value={content}
              onChange={(nextHtml) => {
                setContent(nextHtml);
                setError(null);
              }}
              placeholder="Write your encrypted note with headings, lists, tables, and highlights..."
              error={error ?? undefined}
              disabled={saving}
              editorKey={`new-note-page-editor-${editorSeq}`}
              sheetHeader={
                <div className="mb-5 pb-4 border-b border-[var(--border-subtle)]">
                  <h1 className="text-2xl font-bold tracking-tight text-[var(--accent-primary)]">
                    {title.trim() || "Untitled Note"}
                  </h1>
                  <p className="mt-1 text-xs text-[var(--text-muted)]">
                    {selectedFolder
                      ? `Section ${selectedFolder.section} · ${selectedFolder.name}`
                      : "Select a destination folder above"}
                    {part
                      ? ` · ${PROFORMA_PARTS.find((p) => p.id === part)?.label ?? part}`
                      : ""}
                    {scheduledDateKey
                      ? ` · Scheduled for ${formatDateKeyWithWeekday(scheduledDateKey)}`
                      : ""}
                  </p>
                </div>
              }
            />
          </form>
        )}
      </main>
    </div>
  );
}
