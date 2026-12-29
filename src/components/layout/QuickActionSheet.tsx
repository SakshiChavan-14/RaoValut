"use client";

import * as React from "react";
import {
  Check,
  ChevronRight,
  FileText,
  FileUp,
  Folder,
  FolderPlus,
  FolderTree,
  Lock,
  Search as SearchIcon,
  ShieldAlert,
  X,
} from "lucide-react";
import Link from "next/link";
import {
  Badge,
  BottomSheet,
  Button,
  Input,
  useToast,
} from "@/components/ui";
import { ProformaRichEditor } from "@/components/features/ProformaRichEditor";
import { useVaultSession } from "@/components/crypto/VaultSessionProvider";
import { extractPlainTextFromHtml } from "@/lib/utils/sanitizeRichHtml";
import {
  PROFORMA_PARTS,
  STANDING_ORDER_SECTIONS,
  type ProformaPart,
  type SectionRoman,
  type VaultFolder,
} from "@/types/vault";
import { customFolderSchema, proformaSchema } from "@/lib/validation/vault";

export type QuickActionMode = "menu" | "upload" | "proforma" | "folder";

interface QuickActionSheetProps {
  open: boolean;
  onClose: () => void;
  initialMode?: QuickActionMode;
  activeFolderId?: string | null;
  defaultSection?: SectionRoman;
  onInitializeDirectory?: () => void;
}

const ACCEPTED_MIME_HINT = "PDF, JPG, PNG, WEBP, DOC, DOCX";

export function QuickActionSheet({
  open,
  onClose,
  initialMode = "menu",
  activeFolderId = null,
  defaultSection = "I",
  onInitializeDirectory,
}: QuickActionSheetProps) {
  const { pushToast } = useToast();
  const {
    vaultStatus,
    folders,
    rawFolderCount,
    createCustomFolder,
    uploadEncryptedDocument,
    createEncryptedProforma,
  } = useVaultSession();

  const [mode, setMode] = React.useState<QuickActionMode>(initialMode);
  const [submitting, setSubmitting] = React.useState(false);

  // Destination folder selection state for upload & proforma
  const [selectedFolderId, setSelectedFolderId] = React.useState<string | null>(
    activeFolderId
  );
  const [pickerExpanded, setPickerExpanded] = React.useState(!activeFolderId);

  // Custom folder state
  const [folderName, setFolderName] = React.useState("");
  const [folderAcronym, setFolderAcronym] = React.useState("");
  const [folderSection, setFolderSection] = React.useState<SectionRoman>(defaultSection);
  const [folderError, setFolderError] = React.useState<string | null>(null);

  // Proforma state
  const [proformaTitle, setProformaTitle] = React.useState("");
  const [proformaPart, setProformaPart] = React.useState<ProformaPart>("part-1-background");
  const [proformaContent, setProformaContent] = React.useState("");
  const [proformaError, setProformaError] = React.useState<string | null>(null);
  const [proformaEditorSeq, setProformaEditorSeq] = React.useState(0);

  // Upload state
  const [selectedFile, setSelectedFile] = React.useState<File | null>(null);
  const [uploadTitle, setUploadTitle] = React.useState("");
  const [uploadError, setUploadError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (open) {
      setMode(initialMode);
      setFolderSection(defaultSection);
      setSelectedFolderId(activeFolderId ?? null);
      setPickerExpanded(!activeFolderId);
      setFolderError(null);
      setProformaError(null);
      setUploadError(null);
      setProformaEditorSeq((n) => n + 1);
    }
  }, [open, initialMode, defaultSection, activeFolderId]);

  const handleClose = React.useCallback(() => {
    if (submitting) return;
    setSelectedFile(null);
    setUploadTitle("");
    onClose();
  }, [submitting, onClose]);

  const isPreSeedBlocked = rawFolderCount === 0;

  const handleFolderSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFolderError(null);

    if (isPreSeedBlocked) {
      setFolderError(
        "Initialize Standing Order 11 folders first before creating custom folders."
      );
      return;
    }

    const parsed = customFolderSchema.safeParse({
      name: folderName,
      acronym: folderAcronym || undefined,
      section: folderSection,
    });
    if (!parsed.success) {
      setFolderError(parsed.error.issues[0]?.message ?? "Invalid folder details");
      return;
    }

    const parentRoot = folders.find(
      (f) => f.parentId === null && f.section === parsed.data.section
    );
    const resolvedParentId = activeFolderId ?? parentRoot?.id ?? null;

    if (!resolvedParentId) {
      setFolderError(
        "Select a valid Standing Order 11 parent section before creating a custom folder."
      );
      return;
    }

    setSubmitting(true);
    try {
      await createCustomFolder({
        name: parsed.data.name,
        acronym: parsed.data.acronym,
        section: parsed.data.section,
        parentId: resolvedParentId,
      });
      pushToast(`Encrypted folder "${parsed.data.name}" saved`, "success");
      setFolderName("");
      setFolderAcronym("");
      onClose();
    } catch (err) {
      setFolderError(err instanceof Error ? err.message : "Failed to create folder.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleProformaSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setProformaError(null);

    if (!selectedFolderId) {
      setProformaError("Select a destination folder first.");
      return;
    }

    const hasBodyContent =
      extractPlainTextFromHtml(proformaContent).length > 0 ||
      /<table\b/i.test(proformaContent);

    const parsed = proformaSchema.safeParse({
      title: proformaTitle,
      part: proformaPart,
      content: hasBodyContent ? proformaContent : "",
    });
    if (!parsed.success) {
      setProformaError(parsed.error.issues[0]?.message ?? "Invalid proforma entry");
      return;
    }

    setSubmitting(true);
    try {
      await createEncryptedProforma({
        folderId: selectedFolderId,
        title: parsed.data.title,
        part: parsed.data.part,
        content: parsed.data.content,
        mimeType: "text/html",
      });
      pushToast(`Encrypted proforma "${parsed.data.title}" saved`, "success");
      setProformaTitle("");
      setProformaContent("");
      setProformaEditorSeq((n) => n + 1);
      onClose();
    } catch (err) {
      setProformaError(
        err instanceof Error ? err.message : "Failed to save encrypted proforma."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setUploadError(null);
    if (!selectedFile) return;

    if (!selectedFolderId) {
      setUploadError("Select a destination folder first.");
      return;
    }

    setSubmitting(true);
    try {
      await uploadEncryptedDocument({
        folderId: selectedFolderId,
        file: selectedFile,
        title: uploadTitle || selectedFile.name,
      });
      pushToast(`Encrypted & uploaded "${selectedFile.name}"`, "success");
      setSelectedFile(null);
      setUploadTitle("");
      onClose();
    } catch (err) {
      setUploadError(
        err instanceof Error ? err.message : "Encrypted upload failed."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const sheetMeta: Record<QuickActionMode, { title: string; description: string }> = {
    menu: {
      title: "Vault Actions",
      description: "Add encrypted documents, standardized proformas, or custom folders.",
    },
    upload: {
      title: "Upload Encrypted Document",
      description: "Encrypted in-browser via AES-256-GCM before upload to private Storage.",
    },
    proforma: {
      title: "New Standardized Proforma",
      description: "Create an encrypted Part-1 to Part-4 intelligence or dossier note.",
    },
    folder: {
      title: "New Custom Folder",
      description: "Add an encrypted custom folder inside Standing Order 11.",
    },
  };

  const isUnlocked = vaultStatus === "unlocked";

  return (
    <BottomSheet
      open={open}
      onClose={handleClose}
      title={sheetMeta[mode].title}
      description={sheetMeta[mode].description}
      className={mode === "proforma" ? "sm:max-w-2xl" : undefined}
    >
      {!isUnlocked ? (
        <div className="rounded-[var(--radius-lg)] bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5 text-center space-y-3">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-[var(--accent-tint)] text-[var(--accent-primary)]">
            <Lock className="h-5 w-5" />
          </div>
          <p className="text-sm font-semibold text-[var(--text-primary)]">
            Vault is currently {vaultStatus === "uninitialized" ? "not initialized" : "locked"}
          </p>
          <p className="text-xs text-[var(--text-secondary)]">
            Unlock your Master Passphrase in Security before creating encrypted folders or records.
          </p>
          <Link
            href="/security"
            onClick={handleClose}
            className="inline-flex items-center justify-center min-h-11 px-5 rounded-[var(--radius-md)] bg-[var(--accent-primary)] text-white text-sm font-semibold w-full"
          >
            Go to Security
          </Link>
        </div>
      ) : mode === "menu" ? (
        <div className="space-y-2.5">
          <ActionRow
            icon={<FileUp className="h-5 w-5" />}
            title="Upload Document"
            subtitle={`Encrypt and store ${ACCEPTED_MIME_HINT}`}
            onClick={() => setMode("upload")}
          />
          <ActionRow
            icon={<FileText className="h-5 w-5" />}
            title="Create Proforma Record"
            subtitle="Part-1 Background · Part-2 Office-Bearers · Part-3 Dossiers · Part-4 Notes"
            onClick={() => setMode("proforma")}
          />
          <ActionRow
            icon={<FolderPlus className="h-5 w-5" />}
            title="Create Custom Folder"
            subtitle={
              isPreSeedBlocked
                ? "Initialize Standing Order 11 folders first to unlock custom folders"
                : "Add a custom category with optional acronym tag"
            }
            disabled={isPreSeedBlocked}
            onClick={() => setMode("folder")}
          />
          {isPreSeedBlocked && (
            onInitializeDirectory ? (
              <ActionRow
                icon={<FolderTree className="h-5 w-5" />}
                title="Initialize Standing Order 11 Tree"
                subtitle="Encrypt & seed all 4 canonical sections into Supabase"
                onClick={() => {
                  onClose();
                  onInitializeDirectory();
                }}
              />
            ) : (
              <Link
                href="/vault"
                onClick={handleClose}
                className="w-full min-h-[60px] flex items-center gap-3.5 rounded-[var(--radius-lg)] bg-[var(--accent-tint)] border border-[var(--border-subtle)] px-4 py-3 text-left hover:bg-[var(--accent-tint-strong)] transition-colors"
              >
                <span className="flex h-10 w-10 items-center justify-center rounded-[var(--radius-md)] bg-[var(--accent-primary)] text-white shrink-0">
                  <FolderTree className="h-5 w-5" />
                </span>
                <span className="flex-1 min-w-0">
                  <span className="block text-sm font-semibold text-[var(--accent-primary)]">
                    Initialize Standing Order 11 Tree
                  </span>
                  <span className="block text-xs text-[var(--text-secondary)] truncate">
                    Open Vault to seed all 4 sections before adding custom folders
                  </span>
                </span>
                <ChevronRight className="h-4 w-4 text-[var(--accent-primary)] shrink-0" />
              </Link>
            )
          )}
        </div>
      ) : mode === "upload" ? (
        <form onSubmit={handleUploadSubmit} className="space-y-4">
          <DestinationFolderPicker
            folders={folders}
            activeFolderId={activeFolderId}
            selectedFolderId={selectedFolderId}
            expanded={pickerExpanded}
            onToggleExpanded={() => setPickerExpanded((prev) => !prev)}
            onSelectFolder={(folderId) => {
              setSelectedFolderId(folderId);
              setPickerExpanded(false);
              setUploadError(null);
            }}
            onInitializeDirectory={onInitializeDirectory}
            onCloseSheet={handleClose}
          />

          <label className="flex flex-col items-center justify-center rounded-[var(--radius-lg)] border-2 border-dashed border-[var(--border-default)] bg-[var(--bg-surface)] px-4 py-7 text-center cursor-pointer hover:border-[var(--accent-secondary)] transition-colors">
            <FileUp className="h-8 w-8 text-[var(--accent-primary)] mb-2" />
            <span className="text-sm font-semibold text-[var(--text-primary)]">
              {selectedFile
                ? selectedFile.name
                : "Tap to select PDF, image, or Word document"}
            </span>
            <span className="mt-1 text-xs text-[var(--text-muted)]">
              {selectedFile
                ? `${Math.max(1, Math.round(selectedFile.size / 1024))} KB · Encrypted locally before upload`
                : ACCEPTED_MIME_HINT}
            </span>
            <input
              type="file"
              className="sr-only"
              accept=".pdf,.png,.jpg,.jpeg,.webp,.doc,.docx"
              onChange={(e) => {
                const f = e.target.files?.[0] ?? null;
                setSelectedFile(f);
                if (f && !uploadTitle) setUploadTitle(f.name);
              }}
            />
          </label>

          <Input
            label="Encrypted Display Title"
            placeholder="Document title"
            value={uploadTitle}
            onChange={(e) => setUploadTitle(e.target.value)}
            error={uploadError ?? undefined}
          />

          <div className="flex gap-2.5">
            <Button
              variant="outline"
              className="flex-1"
              onClick={() => setMode("menu")}
              disabled={submitting}
            >
              Back
            </Button>
            <Button
              type="submit"
              className="flex-1"
              disabled={!selectedFile || !selectedFolderId}
              isLoading={submitting}
            >
              Encrypt &amp; Upload
            </Button>
          </div>
        </form>
      ) : mode === "proforma" ? (
        <form onSubmit={handleProformaSubmit} className="space-y-4">
          <DestinationFolderPicker
            folders={folders}
            activeFolderId={activeFolderId}
            selectedFolderId={selectedFolderId}
            expanded={pickerExpanded}
            onToggleExpanded={() => setPickerExpanded((prev) => !prev)}
            onSelectFolder={(folderId) => {
              setSelectedFolderId(folderId);
              setPickerExpanded(false);
              setProformaError(null);
            }}
            onInitializeDirectory={onInitializeDirectory}
            onCloseSheet={handleClose}
          />

          <Input
            label="Record Title"
            placeholder="e.g., Annual Office-Bearers Update"
            value={proformaTitle}
            onChange={(e) => setProformaTitle(e.target.value)}
            required
          />

          <div className="space-y-1.5">
            <label className="block text-sm font-medium text-[var(--text-primary)]">
              Proforma Part
            </label>
            <div className="grid grid-cols-2 gap-2">
              {PROFORMA_PARTS.map((part) => {
                const active = proformaPart === part.id;
                return (
                  <button
                    key={part.id}
                    type="button"
                    onClick={() => setProformaPart(part.id)}
                    className={`min-h-11 rounded-[var(--radius-md)] border px-3 py-2 text-left text-xs font-semibold transition-colors cursor-pointer ${
                      active
                        ? "bg-[var(--accent-primary)] text-white border-[var(--accent-primary)]"
                        : "bg-[var(--bg-surface)] text-[var(--text-primary)] border-[var(--border-subtle)] hover:bg-[var(--bg-surface-hover)]"
                    }`}
                  >
                    {part.label}
                  </button>
                );
              })}
            </div>
          </div>

          <ProformaRichEditor
            label="Structured Document"
            value={proformaContent}
            onChange={setProformaContent}
            placeholder="Write formatted background, office-bearers, tables, or notes..."
            error={proformaError ?? undefined}
            disabled={submitting}
            editorKey={`create-proforma-${proformaEditorSeq}`}
          />

          <div className="flex gap-2.5">
            <Button
              variant="outline"
              className="flex-1"
              onClick={() => setMode("menu")}
              disabled={submitting}
            >
              Back
            </Button>
            <Button
              type="submit"
              className="flex-1"
              disabled={!selectedFolderId}
              isLoading={submitting}
            >
              Encrypt &amp; Save
            </Button>
          </div>
        </form>
      ) : isPreSeedBlocked ? (
        <div className="space-y-4">
          <div className="rounded-[var(--radius-lg)] bg-[var(--status-warning-bg)] border border-[var(--status-warning-border)] p-4 flex items-start gap-3">
            <ShieldAlert className="h-5 w-5 text-[var(--status-warning)] shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="text-sm font-semibold text-[var(--status-warning)]">
                Initialize Standing Order 11 folders first
              </p>
              <p className="text-xs text-[var(--text-primary)] leading-relaxed">
                Custom folders attach inside the canonical Standing Order 11 hierarchy.
                Seeding is blocked once root folders exist, so custom root creation is disabled until the directory is initialized.
              </p>
            </div>
          </div>

          <div className="flex gap-2.5">
            <Button
              variant="outline"
              className="flex-1"
              onClick={() => setMode("menu")}
            >
              Back
            </Button>
            {onInitializeDirectory ? (
              <Button
                variant="primary"
                className="flex-1"
                onClick={() => {
                  onClose();
                  onInitializeDirectory();
                }}
              >
                <FolderTree className="h-4 w-4" />
                Initialize Tree
              </Button>
            ) : (
              <Link
                href="/vault"
                onClick={handleClose}
                className="inline-flex flex-1 items-center justify-center gap-2 min-h-12 px-4 rounded-[var(--radius-md)] bg-[var(--accent-primary)] text-white text-[15px] font-semibold"
              >
                <FolderTree className="h-4 w-4" />
                Open Vault
              </Link>
            )}
          </div>
        </div>
      ) : (
        <form onSubmit={handleFolderSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label className="block text-sm font-medium text-[var(--text-primary)]">
              Parent Section
            </label>
            <div className="grid grid-cols-2 gap-2">
              {STANDING_ORDER_SECTIONS.map((sec) => {
                const active = folderSection === sec.section;
                return (
                  <button
                    key={sec.section}
                    type="button"
                    onClick={() => setFolderSection(sec.section)}
                    className={`min-h-11 rounded-[var(--radius-md)] border px-3 py-2 text-left text-xs font-semibold transition-colors cursor-pointer ${
                      active
                        ? "bg-[var(--accent-primary)] text-white border-[var(--accent-primary)]"
                        : "bg-[var(--bg-surface)] text-[var(--text-primary)] border-[var(--border-subtle)] hover:bg-[var(--bg-surface-hover)]"
                    }`}
                  >
                    {sec.section}. {sec.title}
                  </button>
                );
              })}
            </div>
          </div>

          <Input
            label="Folder Name"
            placeholder="e.g., District Coordination Unit"
            value={folderName}
            onChange={(e) => setFolderName(e.target.value)}
            error={folderError ?? undefined}
            required
          />

          <Input
            label="Acronym (Optional)"
            placeholder="e.g., DCU"
            value={folderAcronym}
            onChange={(e) => setFolderAcronym(e.target.value.toUpperCase())}
            helperText="Encrypted in DB; indexed in memory when unlocked."
          />

          <div className="flex gap-2.5">
            <Button
              variant="outline"
              className="flex-1"
              onClick={() => setMode("menu")}
              disabled={submitting}
            >
              Back
            </Button>
            <Button type="submit" className="flex-1" isLoading={submitting}>
              Create Folder
            </Button>
          </div>
        </form>
      )}
    </BottomSheet>
  );
}

function DestinationFolderPicker({
  folders,
  activeFolderId,
  selectedFolderId,
  expanded,
  onToggleExpanded,
  onSelectFolder,
  onInitializeDirectory,
  onCloseSheet,
}: {
  folders: VaultFolder[];
  activeFolderId: string | null;
  selectedFolderId: string | null;
  expanded: boolean;
  onToggleExpanded: () => void;
  onSelectFolder: (folderId: string) => void;
  onInitializeDirectory?: () => void;
  onCloseSheet: () => void;
}) {
  const [search, setSearch] = React.useState("");

  const sectionLabelMap = React.useMemo(() => {
    const map = new Map<SectionRoman, string>();
    for (const sec of STANDING_ORDER_SECTIONS) {
      map.set(sec.section, `Section ${sec.section} · ${sec.title}`);
    }
    return map;
  }, []);

  const folderById = React.useMemo(
    () => new Map(folders.map((f) => [f.id, f])),
    [folders]
  );

  const selectedFolder = selectedFolderId
    ? folderById.get(selectedFolderId) ?? null
    : null;

  const filteredFolders = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return folders.slice(0, 40);

    return folders
      .filter((folder) => {
        const acronymMatch = folder.acronym?.toLowerCase().includes(q) ?? false;
        const nameMatch = folder.name.toLowerCase().includes(q);
        const codeMatch = folder.code.toLowerCase().includes(q);
        const sectionMatch = `section ${folder.section}`.toLowerCase().includes(q);
        return acronymMatch || nameMatch || codeMatch || sectionMatch;
      })
      .sort((a, b) => {
        const aExact = a.acronym?.toLowerCase() === q ? 0 : 1;
        const bExact = b.acronym?.toLowerCase() === q ? 0 : 1;
        if (aExact !== bExact) return aExact - bExact;
        const aAcronym = a.acronym?.toLowerCase().startsWith(q) ? 0 : 1;
        const bAcronym = b.acronym?.toLowerCase().startsWith(q) ? 0 : 1;
        return aAcronym - bAcronym;
      })
      .slice(0, 60);
  }, [folders, search]);

  if (folders.length === 0) {
    return (
      <div className="rounded-[var(--radius-md)] bg-[var(--status-warning-bg)] border border-[var(--status-warning-border)] p-3.5 space-y-2.5">
        <p className="text-xs font-semibold text-[var(--status-warning)]">
          No destination folders available yet. Initialize Standing Order 11 folders first.
        </p>
        {onInitializeDirectory ? (
          <Button
            type="button"
            size="sm"
            variant="primary"
            onClick={() => {
              onCloseSheet();
              onInitializeDirectory();
            }}
          >
            <FolderTree className="h-3.5 w-3.5" />
            Initialize Standing Order 11
          </Button>
        ) : (
          <Link
            href="/vault"
            onClick={onCloseSheet}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--accent-primary)] hover:underline"
          >
            <FolderTree className="h-3.5 w-3.5" />
            Go to Vault to initialize folders
          </Link>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <label className="block text-sm font-medium text-[var(--text-primary)]">
          Destination Folder
        </label>
        {selectedFolder && (
          <button
            type="button"
            onClick={onToggleExpanded}
            className="text-xs font-semibold text-[var(--accent-secondary)] hover:text-[var(--accent-primary)] cursor-pointer"
          >
            {expanded ? "Done" : "Change folder"}
          </button>
        )}
      </div>

      {selectedFolder && (
        <div className="flex items-center gap-3 rounded-[var(--radius-md)] bg-[var(--accent-tint)] border border-[var(--border-subtle)] px-3.5 py-2.5">
          <Folder className="h-4 w-4 text-[var(--accent-primary)] shrink-0" />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <span className="text-sm font-semibold text-[var(--text-primary)] truncate">
                {selectedFolder.name}
              </span>
              {selectedFolder.acronym && (
                <Badge variant="blue">{selectedFolder.acronym}</Badge>
              )}
            </div>
            <p className="text-[11px] text-[var(--text-secondary)] truncate">
              {sectionLabelMap.get(selectedFolder.section)}
              {activeFolderId === selectedFolder.id ? " · Current folder" : ""}
            </p>
          </div>
        </div>
      )}

      {(expanded || !selectedFolder) && (
        <div className="rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5 space-y-2">
          <Input
            placeholder="Search acronym, folder name, or section..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            leadingIcon={<SearchIcon className="h-4 w-4" />}
            trailingAction={
              search ? (
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  aria-label="Clear folder filter"
                  className="p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              ) : undefined
            }
            aria-label="Filter destination folders"
          />

          <div className="max-h-48 overflow-y-auto space-y-1 pr-0.5">
            {filteredFolders.length === 0 ? (
              <p className="py-4 text-center text-xs text-[var(--text-muted)]">
                No folders match &ldquo;{search}&rdquo;.
              </p>
            ) : (
              filteredFolders.map((folder) => {
                const isSelected = folder.id === selectedFolderId;
                const parentFolder = folder.parentId
                  ? folderById.get(folder.parentId)
                  : null;
                return (
                  <button
                    key={folder.id}
                    type="button"
                    onClick={() => onSelectFolder(folder.id)}
                    className={`w-full flex items-center gap-2.5 rounded-[var(--radius-sm)] px-3 py-2 text-left transition-colors cursor-pointer ${
                      isSelected
                        ? "bg-[var(--accent-primary)] text-white"
                        : "bg-[var(--bg-canvas)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] border border-[var(--border-subtle)]"
                    }`}
                  >
                    <Folder
                      className={`h-4 w-4 shrink-0 ${
                        isSelected ? "text-white" : "text-[var(--accent-primary)]"
                      }`}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-semibold truncate">
                          {folder.name}
                        </span>
                        {folder.acronym && (
                          <span
                            className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold shrink-0 ${
                              isSelected
                                ? "bg-white/20 text-white"
                                : "bg-[var(--accent-tint)] text-[var(--accent-primary)]"
                            }`}
                          >
                            {folder.acronym}
                          </span>
                        )}
                      </div>
                      <p
                        className={`text-[11px] truncate ${
                          isSelected ? "text-white/80" : "text-[var(--text-muted)]"
                        }`}
                      >
                        {sectionLabelMap.get(folder.section)}
                        {parentFolder ? ` › ${parentFolder.name}` : ""}
                      </p>
                    </div>
                    {isSelected && <Check className="h-4 w-4 shrink-0" />}
                  </button>
                );
              })
            )}
          </div>

          {!search.trim() && folders.length > 40 && (
            <p className="text-[11px] text-[var(--text-muted)] text-center">
              Showing 40 of {folders.length} folders — type to filter by acronym or name.
            </p>
          )}
        </div>
      )}
    </div>
  );
}

function ActionRow({
  icon,
  title,
  subtitle,
  disabled = false,
  onClick,
}: {
  icon: React.ReactNode;
  title: string;
  subtitle: string;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className="w-full min-h-[60px] flex items-center gap-3.5 rounded-[var(--radius-lg)] bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-4 py-3 text-left hover:bg-[var(--bg-surface-hover)] active:scale-[0.99] transition-all cursor-pointer disabled:opacity-55 disabled:pointer-events-none"
    >
      <span className="flex h-10 w-10 items-center justify-center rounded-[var(--radius-md)] bg-[var(--accent-tint)] text-[var(--accent-primary)] shrink-0">
        {icon}
      </span>
      <span className="flex-1 min-w-0">
        <span className="block text-sm font-semibold text-[var(--text-primary)]">
          {title}
        </span>
        <span className="block text-xs text-[var(--text-secondary)] truncate">
          {subtitle}
        </span>
      </span>
      <ChevronRight className="h-4 w-4 text-[var(--text-muted)] shrink-0" />
    </button>
  );
}
