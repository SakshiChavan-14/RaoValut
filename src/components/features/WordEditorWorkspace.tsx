"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Check,
  ChevronDown,
  Copy,
  Download,
  FileCode2,
  FileText,
  FileType2,
  Printer,
  RotateCcw,
  Save,
} from "lucide-react";
import { useVaultSession } from "@/components/crypto/VaultSessionProvider";
import { InlineUnlockCard } from "@/components/crypto/InlineUnlockCard";
import { ProformaRichEditor } from "@/components/features/ProformaRichEditor";
import { BrandMark } from "@/components/layout/BrandMark";
import {
  Badge,
  Button,
  Card,
  CardContent,
  ErrorState,
  VaultCycleLoader,
  useToast,
} from "@/components/ui";
import {
  buildDocxBlobFromHtml,
  buildPlainTextBlob,
  buildStandaloneHtmlBlob,
  convertDocxBufferToHtml,
  isDocxRecord,
  isEditableRecord,
  sanitizeDownloadBaseName,
  triggerBlobDownload,
} from "@/lib/utils/docxExport";
import { consumeEditorHandoff } from "@/lib/utils/editorHandoff";
import {
  ensureProformaHtml,
  extractFormattedPlainText,
  extractPlainTextFromHtml,
} from "@/lib/utils/sanitizeRichHtml";
import {
  PROFORMA_PARTS,
  type ProformaPart,
  type VaultRecordKind,
} from "@/types/vault";

interface WordEditorWorkspaceProps {
  recordId: string;
}

interface LoadedDocMeta {
  folderId: string;
  kind: VaultRecordKind;
  mimeType: string;
}

export function WordEditorWorkspace({ recordId }: WordEditorWorkspaceProps) {
  const { pushToast } = useToast();
  const {
    vaultStatus,
    isKeyReady,
    folders,
    decryptSingleRecordDirect,
    updateEncryptedRecordDocument,
  } = useVaultSession();

  const [docMeta, setDocMeta] = React.useState<LoadedDocMeta | null>(null);
  const [loadingDoc, setLoadingDoc] = React.useState(false);
  const [docReady, setDocReady] = React.useState(false);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [unsupported, setUnsupported] = React.useState(false);
  const [retryNonce, setRetryNonce] = React.useState(0);

  const [title, setTitle] = React.useState("");
  const [part, setPart] = React.useState<ProformaPart | null>(null);
  const [content, setContent] = React.useState("");
  const [editorSeq, setEditorSeq] = React.useState(0);
  const [dirty, setDirty] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [saveError, setSaveError] = React.useState<string | null>(null);
  const [copied, setCopied] = React.useState(false);
  const [exportOpen, setExportOpen] = React.useState(false);
  const [exportingDocx, setExportingDocx] = React.useState(false);

  const loadedRecordKeyRef = React.useRef<string | null>(null);
  const activeRequestIdRef = React.useRef<number>(0);
  const exportMenuRef = React.useRef<HTMLDivElement | null>(null);

  const parentFolder = React.useMemo(
    () =>
      docMeta
        ? folders.find((f) => f.id === docMeta.folderId) ?? null
        : null,
    [folders, docMeta]
  );

  React.useEffect(() => {
    if (!exportOpen) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (
        exportMenuRef.current &&
        !exportMenuRef.current.contains(e.target as Node)
      ) {
        setExportOpen(false);
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") setExportOpen(false);
    };
    window.addEventListener("mousedown", handlePointerDown);
    window.addEventListener("keydown", handleEscape);
    return () => {
      window.removeEventListener("mousedown", handlePointerDown);
      window.removeEventListener("keydown", handleEscape);
    };
  }, [exportOpen]);

  React.useEffect(() => {
    if (vaultStatus !== "unlocked" || !isKeyReady) {
      if (
        vaultStatus === "locked" ||
        vaultStatus === "signed_out" ||
        vaultStatus === "uninitialized"
      ) {
        loadedRecordKeyRef.current = null;
        activeRequestIdRef.current += 1;
        setDocMeta(null);
        setDocReady(false);
        setLoadingDoc(false);
        setLoadError(null);
      }
      return;
    }

    const requestKey = `${recordId}:${retryNonce}`;
    if (loadedRecordKeyRef.current === requestKey) return;
    loadedRecordKeyRef.current = requestKey;

    // 1. Instant 0ms handoff from VaultBrowser preview modal via sessionStorage
    const handoff = consumeEditorHandoff(recordId);
    if (handoff) {
      setDocMeta({
        folderId: handoff.folderId,
        kind: handoff.kind,
        mimeType: handoff.mimeType,
      });
      setTitle(handoff.title);
      if (handoff.proformaPart) {
        setPart(handoff.proformaPart);
      }
      setContent(handoff.html);
      setDirty(false);
      setUnsupported(false);
      setLoadError(null);
      setLoadingDoc(false);
      setEditorSeq((n) => n + 1);
      setDocReady(true);
      return;
    }

    // 2. Direct single-record fast path on page reload (bypasses waiting for 351 folders)
    const reqId = ++activeRequestIdRef.current;

    async function loadSingleRecordDirect() {
      setLoadingDoc(true);
      setDocReady(false);
      setLoadError(null);
      setUnsupported(false);

      try {
        const { record, payload } = await decryptSingleRecordDirect(recordId);
        if (activeRequestIdRef.current !== reqId) return;

        setDocMeta({
          folderId: record.folderId,
          kind: record.kind,
          mimeType: record.mimeType,
        });

        if (!isEditableRecord(record)) {
          setTitle(record.title);
          setUnsupported(true);
          return;
        }

        if (payload.kind === "proforma") {
          setTitle(payload.title);
          setPart(payload.part ?? record.proformaPart ?? null);
          setContent(ensureProformaHtml(payload.text, payload.mimeType));
        } else if (
          payload.mimeType.toLowerCase() === "text/html" ||
          payload.mimeType.toLowerCase() === "text/plain"
        ) {
          const rawText = await payload.blob.text();
          if (activeRequestIdRef.current !== reqId) return;
          setTitle(payload.title);
          setContent(ensureProformaHtml(rawText, payload.mimeType));
        } else if (
          isDocxRecord({ mimeType: payload.mimeType, title: payload.title })
        ) {
          const buffer = await payload.blob.arrayBuffer();
          const converted = await convertDocxBufferToHtml(buffer);
          if (activeRequestIdRef.current !== reqId) return;
          setTitle(payload.title);
          setContent(converted);
        } else {
          setTitle(payload.title);
          setUnsupported(true);
          return;
        }

        setDirty(false);
        setEditorSeq((n) => n + 1);
        setDocReady(true);
      } catch (err) {
        if (activeRequestIdRef.current === reqId) {
          setLoadError(
            err instanceof Error
              ? err.message
              : "Unable to decrypt and load this document."
          );
        }
      } finally {
        if (activeRequestIdRef.current === reqId) {
          setLoadingDoc(false);
        }
      }
    }

    void loadSingleRecordDirect();
  }, [vaultStatus, isKeyReady, recordId, retryNonce, decryptSingleRecordDirect]);

  const backHref = docMeta?.folderId
    ? `/vault?folder=${encodeURIComponent(docMeta.folderId)}`
    : "/vault";

  const showEditorToolbarAndSheet =
    vaultStatus === "unlocked" &&
    Boolean(docMeta) &&
    docReady &&
    !loadingDoc &&
    !loadError &&
    !unsupported;

  const handleSave = async () => {
    if (!docMeta) return;
    setSaveError(null);

    const trimmedTitle = title.trim();
    if (trimmedTitle.length < 2 || trimmedTitle.length > 120) {
      setSaveError("Document title must be between 2 and 120 characters.");
      return;
    }

    const hasBodyContent =
      extractPlainTextFromHtml(content).length > 0 ||
      /<table\b/i.test(content);
    if (!hasBodyContent) {
      setSaveError("Document body cannot be empty.");
      return;
    }

    setSaving(true);
    try {
      const updated = await updateEncryptedRecordDocument({
        recordId,
        title: trimmedTitle,
        content,
        part: docMeta.kind === "proforma" ? part : undefined,
        mimeType: "text/html",
      });
      setTitle(updated.title);
      setDocMeta((prev) =>
        prev ? { ...prev, mimeType: updated.mimeType } : prev
      );
      setDirty(false);
      pushToast(`Encrypted & saved "${updated.title}"`, "success");
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Failed to save encrypted document.";
      setSaveError(msg);
      pushToast(msg, "warning");
    } finally {
      setSaving(false);
    }
  };

  const handleCopyText = async () => {
    const plain = extractFormattedPlainText(content);
    if (!plain) {
      pushToast("Nothing to copy yet.", "info");
      return;
    }
    try {
      await navigator.clipboard.writeText(plain);
      setCopied(true);
      pushToast("Copied clean text to clipboard", "success");
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      pushToast("Clipboard access unavailable in this browser context.", "warning");
    }
  };

  const handleExportDocx = async () => {
    setExportOpen(false);
    setExportingDocx(true);
    try {
      const blob = await buildDocxBlobFromHtml(content, title);
      const base = sanitizeDownloadBaseName(title);
      triggerBlobDownload(blob, `${base}.docx`);
      pushToast(`Exported "${base}.docx"`, "success");
    } catch (err) {
      pushToast(
        err instanceof Error ? err.message : "Unable to generate .docx file",
        "warning"
      );
    } finally {
      setExportingDocx(false);
    }
  };

  const handleExportTxt = () => {
    setExportOpen(false);
    const blob = buildPlainTextBlob(content, title);
    const base = sanitizeDownloadBaseName(title);
    triggerBlobDownload(blob, `${base}.txt`);
    pushToast(`Exported "${base}.txt"`, "info");
  };

  const handleExportHtml = () => {
    setExportOpen(false);
    const blob = buildStandaloneHtmlBlob(content, title);
    const base = sanitizeDownloadBaseName(title);
    triggerBlobDownload(blob, `${base}.html`);
    pushToast(`Exported "${base}.html"`, "info");
  };

  const handlePrintPdf = () => {
    setExportOpen(false);
    window.print();
  };

  // Full-screen clean state while checking initial auth / vault status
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

  // Full-screen clean unlock state with Back to Vault link (no empty title bar flash)
  if (vaultStatus === "locked") {
    return (
      <div className="min-h-dvh bg-[var(--bg-surface)] text-[var(--text-primary)] flex flex-col justify-center px-4 py-8 pt-safe pb-safe">
        <div className="mx-auto w-full max-w-lg space-y-4">
          <div className="flex items-center justify-between gap-3">
            <Link
              href="/vault"
              className="inline-flex items-center gap-1.5 min-h-10 px-3.5 rounded-[var(--radius-md)] bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)]"
            >
              <ArrowLeft className="h-4 w-4" />
              Back to Vault
            </Link>
            <BrandMark compact />
          </div>

          <InlineUnlockCard
            title="Unlock Vault to Edit Document"
            description="This record is end-to-end encrypted. Unlock with your Master Passphrase or Biometric Passkey to open it in the Word editor."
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
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <Link
              href={backHref}
              className="inline-flex items-center gap-1.5 min-h-10 px-3 rounded-[var(--radius-md)] bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-xs sm:text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] shrink-0"
            >
              <ArrowLeft className="h-4 w-4" />
              <span className="hidden sm:inline">Back to Folder</span>
              <span className="sm:hidden">Back</span>
            </Link>

            {showEditorToolbarAndSheet ? (
              <input
                type="text"
                aria-label="Document title"
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  setDirty(true);
                }}
                disabled={saving}
                placeholder="Document title..."
                className="min-w-0 flex-1 h-10 px-3 rounded-[var(--radius-md)] bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-base font-semibold text-[var(--text-primary)] focus:outline-none focus:bg-[var(--bg-canvas)] focus:border-[var(--border-focus)]"
              />
            ) : (
              <BrandMark compact />
            )}
          </div>

          {showEditorToolbarAndSheet && (
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 shrink-0 w-full sm:w-auto justify-end">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleCopyText}
              >
                {copied ? (
                  <>
                    <Check className="h-4 w-4 text-[var(--status-success)]" />
                    Copied!
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4" />
                    Copy Text
                  </>
                )}
              </Button>

              <div className="relative" ref={exportMenuRef}>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  aria-haspopup="menu"
                  aria-expanded={exportOpen}
                  isLoading={exportingDocx}
                  onClick={() => setExportOpen((prev) => !prev)}
                >
                  <Download className="h-4 w-4" />
                  Export
                  <ChevronDown className="h-3.5 w-3.5" />
                </Button>

                {exportOpen && (
                  <div
                    role="menu"
                    aria-label="Export document formats"
                    className="absolute right-0 mt-1.5 w-56 rounded-[var(--radius-md)] bg-[var(--bg-canvas)] border border-[var(--border-default)] shadow-[var(--shadow-modal)] py-1.5 z-40"
                  >
                    <ExportMenuItem
                      icon={<FileType2 className="h-4 w-4 text-[var(--accent-primary)]" />}
                      label="Word Document (.docx)"
                      onClick={() => void handleExportDocx()}
                    />
                    <ExportMenuItem
                      icon={<Printer className="h-4 w-4 text-[var(--accent-primary)]" />}
                      label="PDF / Print"
                      onClick={handlePrintPdf}
                    />
                    <ExportMenuItem
                      icon={<FileText className="h-4 w-4 text-[var(--accent-secondary)]" />}
                      label="Plain Text (.txt)"
                      onClick={handleExportTxt}
                    />
                    <ExportMenuItem
                      icon={<FileCode2 className="h-4 w-4 text-[var(--accent-secondary)]" />}
                      label="HTML Document (.html)"
                      onClick={handleExportHtml}
                    />
                  </div>
                )}
              </div>

              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={handleSave}
                isLoading={saving}
              >
                <Save className="h-4 w-4" />
                {dirty ? "Save Changes*" : "Save Changes"}
              </Button>
            </div>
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
                  Sign in to open the Word Editor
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
        ) : loadingDoc ? (
          <VaultCycleLoader
            label="Decrypting document..."
            sublabel="Fetching & decrypting this record directly inside your browser."
          />
        ) : loadError ? (
          <div className="max-w-lg mx-auto pt-6 space-y-4">
            <ErrorState
              title="Unable to open document"
              message={loadError}
              onRetry={() => {
                loadedRecordKeyRef.current = null;
                setRetryNonce((n) => n + 1);
              }}
            />
            <div className="flex items-center justify-center gap-2.5">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  loadedRecordKeyRef.current = null;
                  setRetryNonce((n) => n + 1);
                }}
              >
                <RotateCcw className="h-4 w-4" />
                Retry Decryption
              </Button>
              <Link
                href={backHref}
                className="inline-flex items-center justify-center min-h-12 px-5 rounded-[var(--radius-md)] bg-[var(--accent-primary)] text-white text-sm font-semibold"
              >
                Back to Vault
              </Link>
            </div>
          </div>
        ) : unsupported && docMeta ? (
          <div className="max-w-lg mx-auto pt-6">
            <Card surface="elevated">
              <CardContent className="p-6 text-center space-y-4">
                <h1 className="text-lg font-bold text-[var(--text-primary)]">
                  Binary file cannot be opened in the Word Editor
                </h1>
                <p className="text-sm text-[var(--text-secondary)]">
                  <strong>{title || "Document"}</strong> ({docMeta.mimeType}) is not
                  an editable note or `.docx` / HTML document. Open it from the
                  folder viewer to preview or download.
                </p>
                <Link
                  href={backHref}
                  className="inline-flex items-center justify-center min-h-11 px-5 rounded-[var(--radius-md)] bg-[var(--accent-primary)] text-white text-sm font-semibold"
                >
                  Back to Folder
                </Link>
              </CardContent>
            </Card>
          </div>
        ) : !docReady || !docMeta ? (
          <VaultCycleLoader
            label="Decrypting document..."
            sublabel="Preparing your encrypted Word workspace."
          />
        ) : (
          <div className="space-y-3">
            {/* Proforma Part Selector + Folder Metadata Row */}
            <div className="max-w-3xl mx-auto flex flex-wrap items-center justify-between gap-2 print:hidden">
              <div className="flex items-center gap-2 flex-wrap">
                {parentFolder && (
                  <Badge variant="neutral">
                    Section {parentFolder.section} · {parentFolder.name}
                  </Badge>
                )}
                <Badge variant="success">AES-256-GCM Local</Badge>
              </div>

              {docMeta.kind === "proforma" && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-xs font-medium text-[var(--text-muted)] mr-1">
                    Note Section (Optional):
                  </span>
                  {PROFORMA_PARTS.map((p) => {
                    const active = part === p.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        disabled={saving}
                        onClick={() => {
                          setPart(active ? null : p.id);
                          setDirty(true);
                        }}
                        className={`min-h-8 px-2.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                          active
                            ? "bg-[var(--accent-primary)] text-white"
                            : "bg-[var(--bg-canvas)] text-[var(--text-secondary)] border border-[var(--border-subtle)] hover:bg-[var(--bg-surface-hover)]"
                        }`}
                      >
                        {p.shortLabel}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <ProformaRichEditor
              variant="page"
              label="Note Content"
              value={content}
              onChange={(nextHtml) => {
                setContent(nextHtml);
                setDirty(true);
                setSaveError(null);
              }}
              error={saveError ?? undefined}
              disabled={saving}
              editorKey={`page-editor-${recordId}-${editorSeq}`}
              sheetHeader={
                <div className="mb-5 pb-4 border-b border-[var(--border-subtle)]">
                  <h1 className="text-2xl font-bold tracking-tight text-[var(--accent-primary)]">
                    {title || "Untitled Document"}
                  </h1>
                  <p className="mt-1 text-xs text-[var(--text-muted)]">
                    {parentFolder
                      ? `Section ${parentFolder.section} · ${parentFolder.name}`
                      : "RAO VAULT Encrypted Document"}
                    {docMeta.kind === "proforma" && part
                      ? ` · ${PROFORMA_PARTS.find((p) => p.id === part)?.label ?? part}`
                      : ""}
                  </p>
                </div>
              }
            />
          </div>
        )}
      </main>
    </div>
  );
}

function ExportMenuItem({
  icon,
  label,
  onClick,
}: {
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      role="menuitem"
      onClick={onClick}
      className="w-full flex items-center gap-2.5 px-3.5 py-2.5 text-left text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--bg-surface)] transition-colors cursor-pointer"
    >
      {icon}
      <span>{label}</span>
    </button>
  );
}
