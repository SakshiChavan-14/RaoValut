"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Check,
  CheckSquare,
  ChevronRight,
  Copy,
  Download,
  ExternalLink,
  FileText,
  Folder,
  FolderPlus,
  FolderTree,
  Lock,
  Printer,
  Search,
  ShieldCheck,
  Sparkles,
  Square,
  Trash2,
  Upload,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { QuickActionSheet, type QuickActionMode } from "@/components/layout/QuickActionSheet";
import {
  RecordMultiSelectBar,
  type MultiSelectBusyAction,
} from "@/components/features/RecordMultiSelectBar";
import {
  useVaultSession,
  type DecryptedRecordPayload,
} from "@/components/crypto/VaultSessionProvider";
import { InlineUnlockCard } from "@/components/crypto/InlineUnlockCard";
import {
  Badge,
  BottomSheet,
  Button,
  Card,
  CardContent,
  EmptyState,
  ErrorState,
  VaultCycleLoader,
  useToast,
} from "@/components/ui";
import {
  convertDocxBufferToHtml,
  isDocxRecord,
  isEditableRecord,
} from "@/lib/utils/docxExport";
import { writeEditorHandoff } from "@/lib/utils/editorHandoff";
import {
  ensureProformaHtml,
  extractFormattedPlainText,
} from "@/lib/utils/sanitizeRichHtml";
import {
  copySelectedRecordsText,
  getShortRecordTypeLabel,
  shareVaultRecords,
} from "@/lib/utils/shareRecords";
import {
  getTimeBasedGreeting,
  getUserProfileInfo,
  useUserAvatarUrl,
} from "@/lib/utils/profile";
import type { TemplateLoadResult } from "@/lib/templates/loader";
import {
  PROFORMA_PARTS,
  STANDING_ORDER_SECTIONS,
  type VaultFolder,
  type VaultRecord,
} from "@/types/vault";

interface VaultBrowserProps {
  templateResult: TemplateLoadResult;
  initialFolderId?: string | null;
  initialRecordId?: string | null;
}

export function VaultBrowser({
  templateResult,
  initialFolderId = null,
  initialRecordId = null,
}: VaultBrowserProps) {
  const router = useRouter();
  const { pushToast } = useToast();
  const {
    user,
    vaultStatus,
    folders,
    records,
    dataLoading,
    dataError,
    refreshEncryptedData,
    seedStandingOrderFolders,
    decryptRecordContent,
    deleteRecord,
  } = useVaultSession();

  const [greeting, setGreeting] = React.useState("Welcome back");
  React.useEffect(() => {
    setGreeting(getTimeBasedGreeting());
  }, []);
  const profile = React.useMemo(() => getUserProfileInfo(user), [user]);
  const avatarUrl = useUserAvatarUrl(user);

  const [activeFolderId, setActiveFolderId] = React.useState<string | null>(
    initialFolderId
  );
  const [seedingProgress, setSeedingProgress] = React.useState<{
    done: number;
    total: number;
  } | null>(null);

  const [sheetOpen, setSheetOpen] = React.useState(false);
  const [sheetMode, setSheetMode] = React.useState<QuickActionMode>("menu");

  // In-app decrypted viewer state
  const [selectedRecord, setSelectedRecord] = React.useState<VaultRecord | null>(
    null
  );
  const [viewerLoading, setViewerLoading] = React.useState(false);
  const [viewerError, setViewerError] = React.useState<string | null>(null);
  const [decryptedPayload, setDecryptedPayload] =
    React.useState<DecryptedRecordPayload | null>(null);
  const [blobPreviewUrl, setBlobPreviewUrl] = React.useState<string | null>(null);
  const blobPreviewUrlRef = React.useRef<string | null>(null);
  const [documentHtmlPreview, setDocumentHtmlPreview] = React.useState<
    string | null
  >(null);
  const [copiedPreviewText, setCopiedPreviewText] = React.useState(false);
  const [confirmingDelete, setConfirmingDelete] = React.useState(false);
  const [deletingRecord, setDeletingRecord] = React.useState(false);
  const [highlightedRecordId, setHighlightedRecordId] = React.useState<
    string | null
  >(initialRecordId);
  const handledInitialRecordRef = React.useRef<string | null>(null);

  // Multi-select state inside the active folder
  const [selectMode, setSelectMode] = React.useState(false);
  const [selectedIds, setSelectedIds] = React.useState<Set<string>>(() => new Set());
  const [multiActionBusy, setMultiActionBusy] =
    React.useState<MultiSelectBusyAction>(null);
  const [multiCopied, setMultiCopied] = React.useState(false);
  const [multiConfirmingDelete, setMultiConfirmingDelete] = React.useState(false);
  const [canNativeShare, setCanNativeShare] = React.useState(false);

  React.useEffect(() => {
    setCanNativeShare(
      typeof navigator !== "undefined" && typeof navigator.share === "function"
    );
  }, []);

  React.useEffect(() => {
    setSelectMode(false);
    setSelectedIds(new Set());
    setMultiConfirmingDelete(false);
  }, [activeFolderId]);

  React.useEffect(() => {
    if (initialFolderId) {
      setActiveFolderId(initialFolderId);
    }
  }, [initialFolderId]);

  React.useEffect(() => {
    return () => {
      if (blobPreviewUrlRef.current) {
        URL.revokeObjectURL(blobPreviewUrlRef.current);
      }
    };
  }, []);

  const handleInitialize = async () => {
    if (templateResult.status !== "ready") {
      pushToast(
        "Place standing-order-11.json in src/lib/templates/ to seed full hierarchy.",
        "warning"
      );
      return;
    }

    setSeedingProgress({ done: 0, total: templateResult.folders.length });
    try {
      const count = await seedStandingOrderFolders(
        templateResult.folders,
        (done, total) => setSeedingProgress({ done, total })
      );
      pushToast(
        `Encrypted & persisted ${count} Standing Order 11 folders to Supabase`,
        "success"
      );
    } catch (err) {
      pushToast(
        err instanceof Error ? err.message : "Failed to initialize directory",
        "warning"
      );
    } finally {
      setSeedingProgress(null);
    }
  };

  const openRecordViewer = React.useCallback(
    async (record: VaultRecord) => {
      if (blobPreviewUrlRef.current) {
        URL.revokeObjectURL(blobPreviewUrlRef.current);
        blobPreviewUrlRef.current = null;
        setBlobPreviewUrl(null);
      }
      if (isEditableRecord(record)) {
        router.prefetch(`/vault/editor/${encodeURIComponent(record.id)}`);
      }
      setHighlightedRecordId(record.id);
      setSelectedRecord(record);
      setDecryptedPayload(null);
      setDocumentHtmlPreview(null);
      setCopiedPreviewText(false);
      setViewerError(null);
      setConfirmingDelete(false);
      setViewerLoading(true);

      try {
        const payload = await decryptRecordContent(record.id);
        setDecryptedPayload(payload);
        if (payload.kind === "document") {
          const url = URL.createObjectURL(payload.blob);
          blobPreviewUrlRef.current = url;
          setBlobPreviewUrl(url);
          if (
            payload.mimeType.toLowerCase() === "text/html" ||
            payload.mimeType.toLowerCase() === "text/plain"
          ) {
            const rawText = await payload.blob.text();
            setDocumentHtmlPreview(ensureProformaHtml(rawText, payload.mimeType));
          } else if (
            isDocxRecord({ mimeType: payload.mimeType, title: payload.title })
          ) {
            try {
              const converted = await convertDocxBufferToHtml(
                await payload.blob.arrayBuffer()
              );
              setDocumentHtmlPreview(converted);
            } catch {
              // Keep raw download fallback if .docx conversion fails
            }
          }
        }
      } catch (err) {
        setViewerError(
          err instanceof Error ? err.message : "Unable to decrypt record."
        );
      } finally {
        setViewerLoading(false);
      }
    },
    [decryptRecordContent, router]
  );

  React.useEffect(() => {
    if (!initialRecordId) {
      handledInitialRecordRef.current = null;
      setHighlightedRecordId(null);
      return;
    }
    if (
      vaultStatus !== "unlocked" ||
      handledInitialRecordRef.current === initialRecordId
    ) {
      return;
    }

    const target = records.find((r) => r.id === initialRecordId);
    if (!target) return;

    handledInitialRecordRef.current = initialRecordId;
    setActiveFolderId(target.folderId);
    setHighlightedRecordId(target.id);
    void openRecordViewer(target);
  }, [initialRecordId, vaultStatus, records, openRecordViewer]);

  const closeQuickSheet = React.useCallback(() => {
    setSheetOpen(false);
  }, []);

  const closeRecordViewer = React.useCallback(() => {
    if (deletingRecord) return;
    if (blobPreviewUrlRef.current) {
      URL.revokeObjectURL(blobPreviewUrlRef.current);
      blobPreviewUrlRef.current = null;
      setBlobPreviewUrl(null);
    }
    setSelectedRecord(null);
    setDecryptedPayload(null);
    setDocumentHtmlPreview(null);
    setCopiedPreviewText(false);
    setViewerError(null);
    setConfirmingDelete(false);
  }, [deletingRecord]);

  const handleCopyPreviewText = async () => {
    const htmlSource =
      decryptedPayload?.kind === "proforma"
        ? ensureProformaHtml(decryptedPayload.text, decryptedPayload.mimeType)
        : documentHtmlPreview;
    if (!htmlSource) return;

    const plain = extractFormattedPlainText(htmlSource);
    if (!plain) {
      pushToast("No text content to copy.", "info");
      return;
    }

    try {
      await navigator.clipboard.writeText(plain);
      setCopiedPreviewText(true);
      pushToast("Copied clean text to clipboard", "success");
      window.setTimeout(() => setCopiedPreviewText(false), 2000);
    } catch {
      pushToast("Clipboard access unavailable in this browser context.", "warning");
    }
  };

  const handlePrepareEditorHandoff = () => {
    if (!selectedRecord || !decryptedPayload) return;

    const html =
      decryptedPayload.kind === "proforma"
        ? ensureProformaHtml(decryptedPayload.text, decryptedPayload.mimeType)
        : documentHtmlPreview;

    if (html === null) return;

    writeEditorHandoff(selectedRecord.id, {
      title: decryptedPayload.title,
      html,
      folderId: selectedRecord.folderId,
      kind: selectedRecord.kind,
      proformaPart:
        decryptedPayload.kind === "proforma"
          ? decryptedPayload.part ?? selectedRecord.proformaPart
          : undefined,
      mimeType: selectedRecord.mimeType,
    });
  };

  const handleDeleteActiveRecord = async () => {
    if (!selectedRecord) return;
    setDeletingRecord(true);
    try {
      await deleteRecord(selectedRecord.id);
      pushToast(`Deleted "${selectedRecord.title}"`, "info");
      setDeletingRecord(false);
      if (blobPreviewUrlRef.current) {
        URL.revokeObjectURL(blobPreviewUrlRef.current);
        blobPreviewUrlRef.current = null;
        setBlobPreviewUrl(null);
      }
      setSelectedRecord(null);
      setDecryptedPayload(null);
      setDocumentHtmlPreview(null);
      setCopiedPreviewText(false);
      setViewerError(null);
      setConfirmingDelete(false);
    } catch (err) {
      pushToast(
        err instanceof Error ? err.message : "Delete failed",
        "warning"
      );
      setDeletingRecord(false);
    }
  };

  const breadcrumbs = React.useMemo(() => {
    const trail: VaultFolder[] = [];
    let current = folders.find((f) => f.id === activeFolderId) ?? null;
    while (current) {
      trail.unshift(current);
      current = folders.find((f) => f.id === current?.parentId) ?? null;
    }
    return trail;
  }, [folders, activeFolderId]);

  const currentSubfolders = React.useMemo(() => {
    return folders.filter((f) => f.parentId === activeFolderId);
  }, [folders, activeFolderId]);

  const currentRecords = React.useMemo(() => {
    if (!activeFolderId) return [];
    return records.filter((r) => r.folderId === activeFolderId);
  }, [records, activeFolderId]);

  React.useEffect(() => {
    const validIds = new Set(currentRecords.map((r) => r.id));
    setSelectedIds((prev) => {
      let changed = false;
      const next = new Set<string>();
      for (const id of prev) {
        if (validIds.has(id)) {
          next.add(id);
        } else {
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, [currentRecords]);

  const toggleSelectMode = () => {
    setSelectMode((prev) => {
      if (prev) {
        setSelectedIds(new Set());
        setMultiConfirmingDelete(false);
      }
      return !prev;
    });
  };

  const toggleRecordSelection = (recordId: string) => {
    setMultiConfirmingDelete(false);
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

  const allFolderRecordsSelected =
    currentRecords.length > 0 && selectedIds.size === currentRecords.length;

  const handleSelectAllRecords = () => {
    setMultiConfirmingDelete(false);
    if (!selectMode) setSelectMode(true);
    if (allFolderRecordsSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(currentRecords.map((r) => r.id)));
    }
  };

  const selectedFolderRecords = React.useMemo(
    () => currentRecords.filter((r) => selectedIds.has(r.id)),
    [currentRecords, selectedIds]
  );

  const hasSelectedFiles = React.useMemo(
    () => selectedFolderRecords.some((r) => r.kind === "document"),
    [selectedFolderRecords]
  );

  const handleMultiShare = async (channel: "whatsapp" | "native") => {
    if (selectedFolderRecords.length === 0) return;
    setMultiActionBusy(channel === "whatsapp" ? "whatsapp" : "share");
    try {
      const result = await shareVaultRecords({
        selectedRecords: selectedFolderRecords,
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
      setMultiActionBusy(null);
    }
  };

  const handleMultiCopy = async () => {
    if (selectedFolderRecords.length === 0) return;
    setMultiActionBusy("copy");
    try {
      const text = await copySelectedRecordsText(
        selectedFolderRecords,
        decryptRecordContent
      );
      if (!text) {
        pushToast("No text content available to copy.", "warning");
        return;
      }
      await navigator.clipboard.writeText(text);
      setMultiCopied(true);
      pushToast(
        `Copied ${selectedFolderRecords.length} item${
          selectedFolderRecords.length === 1 ? "" : "s"
        } to clipboard`,
        "success"
      );
      window.setTimeout(() => setMultiCopied(false), 2000);
    } catch {
      pushToast("Clipboard access unavailable in this browser context.", "warning");
    } finally {
      setMultiActionBusy(null);
    }
  };

  const handleMultiConfirmDelete = async () => {
    if (selectedIds.size === 0) return;
    setMultiActionBusy("delete");
    const ids = Array.from(selectedIds);
    try {
      await Promise.all(ids.map((id) => deleteRecord(id)));
      pushToast(
        `Deleted ${ids.length} encrypted item${ids.length === 1 ? "" : "s"}`,
        "info"
      );
      setSelectedIds(new Set());
      setMultiConfirmingDelete(false);
      setSelectMode(false);
    } catch (err) {
      pushToast(
        err instanceof Error ? err.message : "Failed to delete selected items.",
        "warning"
      );
    } finally {
      setMultiActionBusy(null);
    }
  };

  const activeFolder = breadcrumbs[breadcrumbs.length - 1] ?? null;

  return (
    <AppShell
      title={activeFolder ? activeFolder.name : "Vault Directory"}
      subtitle={
        activeFolder
          ? activeFolder.parentId === null && activeFolder.isCustom
            ? `Top-Level Folder · ${currentSubfolders.length} subfolders`
            : `Section ${activeFolder.section} · ${currentSubfolders.length} subfolders`
          : "Standing Order 11 · Encrypted Directory"
      }
      activeFolderId={activeFolderId}
      defaultSection={activeFolder?.section ?? "I"}
      onQuickActionInitialize={handleInitialize}
      headerAction={
        <Link
          href="/search"
          aria-label="Search folders"
          className="hidden sm:inline-flex items-center gap-1.5 min-h-9 px-3 rounded-[var(--radius-sm)] bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
        >
          <Search className="h-3.5 w-3.5" />
          Acronym Lookup
        </Link>
      }
    >
      <div className="space-y-5">
        {dataError && (
          <ErrorState
            title="Unable to sync vault data"
            message={dataError}
            onRetry={() => void refreshEncryptedData()}
          />
        )}

        {templateResult.status === "invalid" && (
          <ErrorState
            title="Standing Order 11 template failed validation"
            message={templateResult.error}
          />
        )}

        {/* Vault Loading / Locked / Uninitialized States */}
        {vaultStatus === "loading" || dataLoading ? (
          <VaultCycleLoader
            label={
              vaultStatus === "loading"
                ? "Checking vault session..."
                : "Decrypting vault directory..."
            }
            sublabel="Decrypting Standing Order 11 metadata locally in memory."
          />
        ) : vaultStatus === "signed_out" ? (
          <Card surface="elevated">
            <CardContent className="p-6 text-center space-y-3">
              <h2 className="text-base font-bold text-[var(--text-primary)]">
                Sign in to access your vault
              </h2>
              <p className="text-sm text-[var(--text-secondary)]">
                Your encrypted folders and documents are tied to your authenticated Supabase account.
              </p>
              <Link
                href="/login"
                className="inline-flex items-center justify-center min-h-11 px-5 rounded-[var(--radius-md)] bg-[var(--accent-primary)] text-white text-sm font-semibold"
              >
                Sign In
              </Link>
            </CardContent>
          </Card>
        ) : vaultStatus !== "unlocked" ? (
          <div className="space-y-4">
            {vaultStatus === "locked" ? (
              <InlineUnlockCard />
            ) : (
              <Card surface="tint">
                <CardContent className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <span className="flex h-10 w-10 items-center justify-center rounded-[var(--radius-md)] bg-[var(--accent-primary)] text-white shrink-0">
                      <Lock className="h-5 w-5" />
                    </span>
                    <div>
                      <p className="text-sm font-bold text-[var(--accent-primary)]">
                        Set up your Master Passphrase
                      </p>
                      <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                        Create your PBKDF2 + AES-GCM Master Passphrase &amp; Recovery Key to begin.
                      </p>
                    </div>
                  </div>
                  <Link
                    href="/security"
                    className="inline-flex items-center justify-center min-h-11 px-5 rounded-[var(--radius-md)] bg-[var(--accent-primary)] text-white text-sm font-semibold shrink-0"
                  >
                    Setup Vault
                  </Link>
                </CardContent>
              </Card>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {STANDING_ORDER_SECTIONS.map((sec) => (
                <Card key={sec.section} surface="elevated" className="rounded-2xl">
                  <CardContent className="p-4 flex items-center gap-3.5">
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--accent-primary)] text-white text-sm font-bold shrink-0">
                      {sec.section}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-[var(--text-primary)]">
                        {sec.title}
                      </p>
                      <p className="text-xs text-[var(--text-secondary)] truncate">
                        {sec.subtitle}
                      </p>
                    </div>
                    <Badge variant="blue">Locked</Badge>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        ) : (
          /* Unlocked Vault Workspace */
          <div className="space-y-5">
            {!activeFolderId && (
              <Card
                surface="elevated"
                className="bg-gradient-to-br from-[#172B4D] via-[#1C355E] to-[#11213C] text-white border-none shadow-[var(--shadow-md)]"
              >
                <CardContent className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <Link
                      href="/settings"
                      aria-label="Edit user profile in Settings"
                      className="h-14 w-14 rounded-full overflow-hidden border-2 border-[#D4AF37]/70 bg-white/10 text-white flex items-center justify-center text-base font-bold shrink-0 hover:scale-[1.03] transition-transform"
                    >
                      {avatarUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={avatarUrl}
                          alt={profile.displayName}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <span>{profile.initials}</span>
                      )}
                    </Link>
                    <div className="min-w-0">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-[#F2D16B]">
                        Private Workspace
                      </p>
                      <h2 className="text-lg sm:text-xl font-bold text-white truncate">
                        {greeting}, {profile.firstName}
                      </h2>
                      <p className="text-xs text-white/75 truncate">
                        {profile.email || "Zero-knowledge session active"}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-white/12 border border-white/15 px-3 py-1 text-xs font-semibold text-white tabular-nums">
                      <Folder className="h-3.5 w-3.5 text-[#F2D16B]" />
                      {folders.length} Folders
                    </span>
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-white/12 border border-white/15 px-3 py-1 text-xs font-semibold text-white tabular-nums">
                      <FileText className="h-3.5 w-3.5 text-[#F2D16B]" />
                      {records.length} Notes &amp; Files
                    </span>
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/20 border border-emerald-400/35 px-3 py-1 text-xs font-semibold text-emerald-200">
                      <ShieldCheck className="h-3.5 w-3.5" />
                      AES-256-GCM Active
                    </span>
                  </div>
                </CardContent>
              </Card>
            )}

            {activeFolderId && (
              <nav
                aria-label="Folder breadcrumb"
                className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs font-semibold"
              >
                <button
                  type="button"
                  onClick={() => setActiveFolderId(null)}
                  className="px-2.5 py-1.5 rounded-[var(--radius-sm)] bg-[var(--bg-surface)] text-[var(--accent-secondary)] hover:text-[var(--accent-primary)] shrink-0 cursor-pointer"
                >
                  All Sections
                </button>
                {breadcrumbs.map((crumb, idx) => {
                  const isLast = idx === breadcrumbs.length - 1;
                  return (
                    <React.Fragment key={crumb.id}>
                      <ChevronRight className="h-3.5 w-3.5 text-[var(--text-muted)] shrink-0" />
                      <button
                        type="button"
                        onClick={() => setActiveFolderId(crumb.id)}
                        className={`px-2.5 py-1.5 rounded-[var(--radius-sm)] truncate max-w-[180px] cursor-pointer ${
                          isLast
                            ? "bg-[var(--accent-primary)] text-white"
                            : "bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                        }`}
                      >
                        {crumb.acronym
                          ? `${crumb.acronym} · ${crumb.name}`
                          : crumb.name}
                      </button>
                    </React.Fragment>
                  );
                })}
              </nav>
            )}

            {/* One-Click Seeding when User Has 0 Folders in Postgres */}
            {folders.length === 0 && !activeFolderId ? (
              <div className="space-y-4">
                <Card surface="elevated">
                  <CardContent className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <Sparkles className="h-4 w-4 text-[var(--accent-secondary)]" />
                        <h2 className="text-base font-bold text-[var(--text-primary)]">
                          One-Click Directory Initialization
                        </h2>
                      </div>
                      <p className="text-sm text-[var(--text-secondary)]">
                        {seedingProgress
                          ? `Encrypting & seeding ${seedingProgress.done} / ${seedingProgress.total} folders into PostgreSQL...`
                          : templateResult.status === "ready"
                            ? `Validated template v${templateResult.version} ready (${templateResult.folders.length} folders across Sections I–IV).`
                            : "Place your validated template at src/lib/templates/standing-order-11.json to seed all four sections."}
                      </p>
                    </div>
                    <div className="flex flex-col sm:flex-row gap-2 shrink-0">
                      <Button
                        variant="primary"
                        onClick={handleInitialize}
                        isLoading={Boolean(seedingProgress)}
                        disabled={templateResult.status !== "ready"}
                      >
                        <FolderTree className="h-4 w-4" />
                        Initialize Tree
                      </Button>
                      <Button
                        variant="outline"
                        onClick={() => {
                          setSheetMode("folder");
                          setSheetOpen(true);
                        }}
                      >
                        <FolderPlus className="h-4 w-4" />
                        Custom Folder
                      </Button>
                    </div>
                  </CardContent>
                </Card>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {STANDING_ORDER_SECTIONS.map((sec) => (
                    <Card key={sec.section} surface="elevated" className="rounded-2xl">
                      <CardContent className="p-4 flex items-center gap-3.5">
                        <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--accent-primary)] text-white text-sm font-bold shrink-0">
                          {sec.section}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-semibold text-[var(--text-primary)]">
                            {sec.title}
                          </p>
                          <p className="text-xs text-[var(--text-secondary)] truncate">
                            {sec.subtitle}
                          </p>
                        </div>
                        <Badge variant="neutral">Ready to Seed</Badge>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </div>
            ) : (
              <div className="space-y-5">
                {currentSubfolders.length > 0 && (
                  <section aria-label="Folders" className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                        Folders ({currentSubfolders.length})
                      </h2>
                      <button
                        type="button"
                        onClick={() => {
                          setSheetMode("folder");
                          setSheetOpen(true);
                        }}
                        className="text-xs font-semibold text-[var(--accent-secondary)] hover:text-[var(--accent-primary)] cursor-pointer"
                      >
                        + Add custom folder
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {currentSubfolders.map((folder) => (
                        <button
                          key={folder.id}
                          type="button"
                          onClick={() => setActiveFolderId(folder.id)}
                          className="text-left w-full active:scale-[0.99] transition-transform cursor-pointer"
                        >
                          <Card surface="elevated" interactive>
                            <CardContent className="p-4 flex items-center gap-3.5">
                              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--accent-tint)] text-[var(--accent-primary)] shrink-0">
                                <Folder className="h-5 w-5" />
                              </span>
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-2">
                                  <p className="text-sm font-semibold text-[var(--text-primary)] truncate">
                                    {folder.name}
                                  </p>
                                  {folder.acronym && (
                                    <Badge variant="blue">{folder.acronym}</Badge>
                                  )}
                                  {folder.isCustom && (
                                    <Badge variant="navy">Custom</Badge>
                                  )}
                                </div>
                                <p className="mt-0.5 text-xs text-[var(--text-muted)] tabular-nums">
                                  {folder.parentId === null && folder.isCustom
                                    ? "Top-Level Folder"
                                    : `Section ${folder.section}`}{" "}
                                  · {folder.childCount} subfolders ·{" "}
                                  {folder.itemCount} items
                                </p>
                              </div>
                              <ChevronRight className="h-4 w-4 text-[var(--text-muted)] shrink-0" />
                            </CardContent>
                          </Card>
                        </button>
                      ))}
                    </div>
                  </section>
                )}

                {activeFolderId && (
                  <section aria-label="Encrypted records" className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                        Documents &amp; Notes ({currentRecords.length})
                      </h2>
                      <div className="flex flex-wrap items-center gap-2">
                        {currentRecords.length > 0 && selectMode && (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={handleSelectAllRecords}
                          >
                            {allFolderRecordsSelected ? "Clear All" : "Select All"}
                          </Button>
                        )}
                        {currentRecords.length > 0 && (
                          <Button
                            type="button"
                            size="sm"
                            variant={selectMode ? "primary" : "outline"}
                            onClick={toggleSelectMode}
                          >
                            <CheckSquare className="h-3.5 w-3.5" />
                            {selectMode ? "Done" : "Select"}
                          </Button>
                        )}
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setSheetMode("upload");
                            setSheetOpen(true);
                          }}
                        >
                          <Upload className="h-3.5 w-3.5" />
                          Upload
                        </Button>
                        <Link
                          href={`/vault/notes/new?folder=${encodeURIComponent(
                            activeFolderId
                          )}`}
                          className="inline-flex items-center justify-center gap-1.5 min-h-10 px-3.5 rounded-[var(--radius-sm)] bg-[var(--accent-primary)] text-white text-sm font-semibold hover:bg-[var(--accent-primary-hover)] shadow-[var(--shadow-xs)] transition-colors"
                        >
                          <FileText className="h-3.5 w-3.5" />
                          Add Note
                        </Link>
                      </div>
                    </div>

                    {currentRecords.length === 0 ? (
                      <EmptyState
                        icon={<FileText className="h-5 w-5" />}
                        title="No records in this folder yet"
                        description="Upload an encrypted PDF, image, or Word document, or write a rich encrypted note."
                        action={
                          <Button
                            size="sm"
                            onClick={() => {
                              setSheetMode("menu");
                              setSheetOpen(true);
                            }}
                          >
                            Add First Record
                          </Button>
                        }
                      />
                    ) : (
                      <div className="space-y-2.5">
                        {currentRecords.map((rec) => {
                          const isChecked = selectedIds.has(rec.id);
                          const isActiveHighlight = selectMode
                            ? isChecked
                            : highlightedRecordId === rec.id;

                          return (
                            <button
                              key={rec.id}
                              type="button"
                              aria-pressed={selectMode ? isChecked : undefined}
                              onClick={() => {
                                if (selectMode) {
                                  toggleRecordSelection(rec.id);
                                } else {
                                  void openRecordViewer(rec);
                                }
                              }}
                              className="w-full text-left active:scale-[0.99] transition-transform cursor-pointer"
                            >
                              <Card
                                surface="elevated"
                                interactive
                                className={
                                  isActiveHighlight
                                    ? "ring-2 ring-[var(--accent-primary)] bg-[var(--accent-tint)]/35"
                                    : undefined
                                }
                              >
                                <CardContent className="p-4 flex items-center gap-3.5">
                                  {selectMode && (
                                    <span className="text-[var(--accent-primary)] shrink-0">
                                      {isChecked ? (
                                        <CheckSquare className="h-5 w-5" />
                                      ) : (
                                        <Square className="h-5 w-5 text-[var(--text-muted)]" />
                                      )}
                                    </span>
                                  )}
                                  <span className="flex h-10 w-10 items-center justify-center rounded-[var(--radius-md)] bg-[var(--accent-tint)] text-[var(--accent-primary)] shrink-0">
                                    <FileText className="h-5 w-5" />
                                  </span>
                                  <div className="min-w-0 flex-1">
                                    <p className="text-sm font-semibold text-[var(--text-primary)] truncate">
                                      {rec.title}
                                    </p>
                                    <p className="text-xs text-[var(--text-muted)] tabular-nums truncate">
                                      {getShortRecordTypeLabel(rec)} ·{" "}
                                      {Math.max(1, Math.round(rec.sizeBytes / 1024))}{" "}
                                      KB
                                    </p>
                                  </div>
                                  <Badge variant="success" className="shrink-0">
                                    AES-GCM
                                  </Badge>
                                </CardContent>
                              </Card>
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {selectMode && (
                      <RecordMultiSelectBar
                        selectedCount={selectedIds.size}
                        canNativeShare={canNativeShare}
                        hasSelectedFiles={hasSelectedFiles}
                        confirmingDelete={multiConfirmingDelete}
                        actionBusy={multiActionBusy}
                        copied={multiCopied}
                        onWhatsAppShare={() => void handleMultiShare("whatsapp")}
                        onNativeShare={() => void handleMultiShare("native")}
                        onCopy={() => void handleMultiCopy()}
                        onRequestDelete={() => setMultiConfirmingDelete(true)}
                        onCancelDelete={() => setMultiConfirmingDelete(false)}
                        onConfirmDelete={() => void handleMultiConfirmDelete()}
                      />
                    )}
                  </section>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      <QuickActionSheet
        open={sheetOpen}
        onClose={closeQuickSheet}
        initialMode={sheetMode}
        activeFolderId={activeFolderId}
        defaultSection={activeFolder?.section ?? "I"}
        onInitializeDirectory={handleInitialize}
      />

      {/* In-App Decrypted Document & Proforma Viewer */}
      <BottomSheet
        open={Boolean(selectedRecord)}
        onClose={closeRecordViewer}
        title={selectedRecord?.title ?? "Record Viewer"}
        description="Decrypted locally inside your browser session."
        className={
          decryptedPayload?.kind === "proforma" || documentHtmlPreview
            ? "sm:max-w-2xl"
            : undefined
        }
      >
        {viewerLoading ? (
          <VaultCycleLoader
            label="Decrypting document locally..."
            className="py-8"
          />
        ) : viewerError ? (
          <ErrorState title="Decryption failed" message={viewerError} />
        ) : decryptedPayload?.kind === "proforma" && selectedRecord ? (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              {decryptedPayload.part ? (
                <Badge variant="blue">
                  {PROFORMA_PARTS.find((p) => p.id === decryptedPayload.part)
                    ?.label ?? decryptedPayload.part}
                </Badge>
              ) : (
                <span />
              )}
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleCopyPreviewText}
                >
                  {copiedPreviewText ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-[var(--status-success)]" />
                      Copied!
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      Copy Text
                    </>
                  )}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => window.print()}
                >
                  <Printer className="h-3.5 w-3.5" />
                  Print / PDF
                </Button>
                <Link
                  href={`/vault/editor/${encodeURIComponent(selectedRecord.id)}`}
                  onClick={handlePrepareEditorHandoff}
                  className="inline-flex items-center justify-center gap-1.5 min-h-10 px-3.5 rounded-[var(--radius-sm)] bg-[var(--accent-primary)] text-white text-sm font-semibold hover:bg-[var(--accent-primary-hover)] transition-colors"
                >
                  <FileText className="h-3.5 w-3.5" />
                  Open in Word Editor
                </Link>
              </div>
            </div>

            <div
              className="proforma-prose proforma-print-area rounded-[var(--radius-md)] bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-4 max-h-[50dvh] overflow-y-auto"
              dangerouslySetInnerHTML={{
                __html: ensureProformaHtml(
                  decryptedPayload.text,
                  decryptedPayload.mimeType
                ),
              }}
            />

            <RecordDeleteActions
              title={selectedRecord.title}
              confirming={confirmingDelete}
              deleting={deletingRecord}
              onRequestDelete={() => setConfirmingDelete(true)}
              onCancel={() => setConfirmingDelete(false)}
              onConfirmDelete={handleDeleteActiveRecord}
              secondaryAction={
                <Button
                  type="button"
                  variant="outline"
                  className="flex-1"
                  onClick={closeRecordViewer}
                >
                  Close
                </Button>
              }
            />
          </div>
        ) : decryptedPayload?.kind === "document" && selectedRecord ? (
          <div className="space-y-4">
            {isEditableRecord(selectedRecord) && (
              <div className="flex flex-wrap items-center justify-end gap-2">
                {documentHtmlPreview && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleCopyPreviewText}
                  >
                    {copiedPreviewText ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-[var(--status-success)]" />
                        Copied!
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        Copy Text
                      </>
                    )}
                  </Button>
                )}
                <Link
                  href={`/vault/editor/${encodeURIComponent(selectedRecord.id)}`}
                  onClick={handlePrepareEditorHandoff}
                  className="inline-flex items-center justify-center gap-1.5 min-h-10 px-4 rounded-[var(--radius-sm)] bg-[var(--accent-primary)] text-white text-sm font-semibold hover:bg-[var(--accent-primary-hover)] transition-colors"
                >
                  <FileText className="h-4 w-4" />
                  Open in Word Editor
                </Link>
              </div>
            )}

            {blobPreviewUrl && decryptedPayload.mimeType.startsWith("image/") ? (
              <div className="rounded-[var(--radius-md)] overflow-hidden border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={blobPreviewUrl}
                  alt={decryptedPayload.title}
                  className="w-full max-h-[50dvh] object-contain"
                />
              </div>
            ) : blobPreviewUrl &&
              decryptedPayload.mimeType === "application/pdf" ? (
              <div className="space-y-2.5">
                <Button
                  type="button"
                  variant="secondary"
                  fullWidth
                  onClick={() => window.open(blobPreviewUrl, "_blank")}
                >
                  <ExternalLink className="h-4 w-4" />
                  Open PDF in New Tab
                </Button>
                <iframe
                  src={blobPreviewUrl}
                  title={decryptedPayload.title}
                  className="w-full h-[46dvh] rounded-[var(--radius-md)] border border-[var(--border-subtle)]"
                />
              </div>
            ) : documentHtmlPreview ? (
              <div
                className="proforma-prose proforma-print-area rounded-[var(--radius-md)] bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-4 max-h-[50dvh] overflow-y-auto"
                dangerouslySetInnerHTML={{ __html: documentHtmlPreview }}
              />
            ) : (
              <div className="rounded-[var(--radius-md)] bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-4 text-sm text-[var(--text-secondary)]">
                Decrypted <strong>{decryptedPayload.title}</strong> (
                {decryptedPayload.mimeType}).{" "}
                {isEditableRecord(selectedRecord)
                  ? "Open in the Word Editor to view, edit, copy, or export, or download the raw file below."
                  : "Tap Download below to open in your device viewer."}
              </div>
            )}

            <RecordDeleteActions
              title={selectedRecord.title}
              confirming={confirmingDelete}
              deleting={deletingRecord}
              onRequestDelete={() => setConfirmingDelete(true)}
              onCancel={() => setConfirmingDelete(false)}
              onConfirmDelete={handleDeleteActiveRecord}
              secondaryAction={
                blobPreviewUrl ? (
                  <a
                    href={blobPreviewUrl}
                    download={decryptedPayload.title}
                    className="inline-flex flex-1 items-center justify-center gap-2 min-h-11 px-4 rounded-[var(--radius-md)] bg-[var(--bg-surface)] border border-[var(--border-default)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] text-sm font-semibold"
                  >
                    <Download className="h-4 w-4" />
                    Download File
                  </a>
                ) : null
              }
            />
          </div>
        ) : null}
      </BottomSheet>
    </AppShell>
  );
}

function RecordDeleteActions({
  title,
  confirming,
  deleting,
  onRequestDelete,
  onCancel,
  onConfirmDelete,
  secondaryAction,
}: {
  title: string;
  confirming: boolean;
  deleting: boolean;
  onRequestDelete: () => void;
  onCancel: () => void;
  onConfirmDelete: () => void;
  secondaryAction: React.ReactNode;
}) {
  if (confirming) {
    return (
      <div className="rounded-[var(--radius-md)] bg-[var(--status-danger-bg)] border border-[var(--status-danger-border)] p-3.5 space-y-2.5">
        <p className="text-xs font-semibold text-[var(--status-danger)]">
          Permanently delete &ldquo;{title}&rdquo;? This cannot be undone.
        </p>
        <div className="flex gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="flex-1 bg-[var(--bg-canvas)]"
            disabled={deleting}
            onClick={onCancel}
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="danger"
            size="sm"
            className="flex-1"
            isLoading={deleting}
            onClick={onConfirmDelete}
          >
            Confirm Delete
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex gap-2.5">
      <Button
        type="button"
        variant="danger"
        size="sm"
        onClick={onRequestDelete}
      >
        <Trash2 className="h-4 w-4" />
        Delete
      </Button>
      {secondaryAction}
    </div>
  );
}
