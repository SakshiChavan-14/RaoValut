"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CalendarClock,
  ChevronRight,
  FileText,
  FileUp,
  Folder,
  FolderPlus,
  FolderTree,
  Lock,
  ShieldAlert,
} from "lucide-react";
import {
  Badge,
  BottomSheet,
  Button,
  Input,
  useToast,
} from "@/components/ui";
import { DestinationFolderPicker } from "@/components/layout/DestinationFolderPicker";
import { useVaultSession } from "@/components/crypto/VaultSessionProvider";
import {
  formatDateKeyWithWeekday,
  isValidDateKey,
} from "@/lib/utils/calendarDate";
import {
  STANDING_ORDER_SECTIONS,
  type SectionRoman,
} from "@/types/vault";
import { customFolderSchema } from "@/lib/validation/vault";

export type QuickActionMode = "menu" | "upload" | "folder";

interface QuickActionSheetProps {
  open: boolean;
  onClose: () => void;
  initialMode?: QuickActionMode;
  activeFolderId?: string | null;
  defaultSection?: SectionRoman;
  targetDateKey?: string | null;
  onInitializeDirectory?: () => void;
}

const ACCEPTED_MIME_HINT = "PDF, JPG, PNG, WEBP, DOC, DOCX";

export function QuickActionSheet({
  open,
  onClose,
  initialMode = "menu",
  activeFolderId = null,
  defaultSection = "I",
  targetDateKey = null,
  onInitializeDirectory,
}: QuickActionSheetProps) {
  const router = useRouter();
  const { pushToast } = useToast();
  const {
    vaultStatus,
    folders,
    rawFolderCount,
    createCustomFolder,
    uploadEncryptedDocument,
  } = useVaultSession();

  const [mode, setMode] = React.useState<QuickActionMode>(initialMode);
  const [submitting, setSubmitting] = React.useState(false);

  // Destination folder selection state for upload
  const [selectedFolderId, setSelectedFolderId] = React.useState<string | null>(
    activeFolderId
  );
  const [pickerExpanded, setPickerExpanded] = React.useState(!activeFolderId);

  // Custom folder state
  const [folderName, setFolderName] = React.useState("");
  const [folderAcronym, setFolderAcronym] = React.useState("");
  const [folderSection, setFolderSection] = React.useState<SectionRoman>(defaultSection);
  const [folderPlacement, setFolderPlacement] = React.useState<
    "root" | "section" | "existing_folder"
  >(activeFolderId ? "existing_folder" : "root");
  const [folderParentId, setFolderParentId] = React.useState<string | null>(
    activeFolderId
  );
  const [folderParentPickerExpanded, setFolderParentPickerExpanded] =
    React.useState(!activeFolderId);
  const [folderError, setFolderError] = React.useState<string | null>(null);

  // Upload state
  const [selectedFile, setSelectedFile] = React.useState<File | null>(null);
  const [uploadTitle, setUploadTitle] = React.useState("");
  const [uploadError, setUploadError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (open) {
      setMode(initialMode);
      setFolderSection(defaultSection);
      setFolderPlacement(activeFolderId ? "existing_folder" : "root");
      setFolderParentId(activeFolderId ?? null);
      setFolderParentPickerExpanded(!activeFolderId);
      setSelectedFolderId(activeFolderId ?? null);
      setPickerExpanded(!activeFolderId);
      setFolderError(null);
      setUploadError(null);
    }
  }, [open, initialMode, defaultSection, activeFolderId]);

  const handleClose = React.useCallback(() => {
    if (submitting) return;
    setSelectedFile(null);
    setUploadTitle("");
    onClose();
  }, [submitting, onClose]);

  const isPreSeedBlocked = rawFolderCount === 0;
  const activeDateKey = isValidDateKey(targetDateKey) ? targetDateKey : null;

  const handleOpenAddNote = () => {
    onClose();
    const params = new URLSearchParams();
    if (activeFolderId) params.set("folder", activeFolderId);
    if (activeDateKey) params.set("date", activeDateKey);
    const query = params.toString();
    router.push(query ? `/vault/notes/new?${query}` : "/vault/notes/new");
  };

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
      section: folderPlacement === "root" ? "root" : folderSection,
    });
    if (!parsed.success) {
      setFolderError(parsed.error.issues[0]?.message ?? "Invalid folder details");
      return;
    }

    let resolvedSection: SectionRoman | "root" = parsed.data.section;
    let resolvedParentId: string | null = null;

    if (folderPlacement === "root") {
      resolvedSection = "root";
      resolvedParentId = null;
    } else if (folderPlacement === "existing_folder") {
      const targetParent = folderParentId
        ? folders.find((f) => f.id === folderParentId)
        : null;
      if (!targetParent) {
        setFolderError("Select a parent folder or switch to Top-Level Folder.");
        return;
      }
      resolvedSection = targetParent.section;
      resolvedParentId = targetParent.id;
    } else {
      const parentRoot =
        folders.find(
          (f) =>
            f.parentId === null &&
            !f.isCustom &&
            f.section === folderSection
        ) ??
        folders.find(
          (f) => f.parentId === null && f.section === folderSection
        );
      if (!parentRoot) {
        setFolderError(
          "Select a valid parent section before creating a custom folder."
        );
        return;
      }
      resolvedSection = folderSection;
      resolvedParentId = parentRoot.id;
    }

    setSubmitting(true);
    try {
      await createCustomFolder({
        name: parsed.data.name,
        acronym: parsed.data.acronym,
        section: resolvedSection,
        parentSection: resolvedSection,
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
        targetDateKey: activeDateKey,
      });
      pushToast(
        activeDateKey
          ? `Encrypted & scheduled "${selectedFile.name}" for ${formatDateKeyWithWeekday(activeDateKey)}`
          : `Encrypted & uploaded "${selectedFile.name}"`,
        "success"
      );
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
      description: "Add encrypted documents, rich notes, or custom folders.",
    },
    upload: {
      title: "Upload Encrypted Document",
      description: "Encrypted in-browser via AES-256-GCM before upload to private Storage.",
    },
    folder: {
      title: "New Custom Folder",
      description: "Add an encrypted custom folder inside your directory.",
    },
  };

  const isUnlocked = vaultStatus === "unlocked";

  return (
    <BottomSheet
      open={open}
      onClose={handleClose}
      title={sheetMeta[mode].title}
      description={sheetMeta[mode].description}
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
            title="Add Note"
            subtitle="Open full-page Word editor for DSR, Advance Msg, or Special Report"
            onClick={handleOpenAddNote}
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
          {activeDateKey && (
            <div className="flex items-center justify-between gap-2 rounded-xl bg-[var(--accent-tint)] border border-[var(--accent-tint-strong)] px-3.5 py-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--accent-primary)]">
                <CalendarClock className="h-3.5 w-3.5" />
                Scheduled for: {formatDateKeyWithWeekday(activeDateKey)}
              </span>
              <Badge variant="blue">Calendar</Badge>
            </div>
          )}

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
            onNavigateAway={handleClose}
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
          <div className="space-y-2">
            <label className="block text-sm font-medium text-[var(--text-primary)]">
              Parent Location
            </label>

            <button
              type="button"
              onClick={() => {
                setFolderPlacement("root");
                setFolderError(null);
              }}
              className={`w-full min-h-11 rounded-[var(--radius-md)] border px-3.5 py-2.5 text-left text-xs font-semibold flex items-center gap-2 transition-colors cursor-pointer ${
                folderPlacement === "root"
                  ? "bg-[var(--accent-primary)] text-white border-[var(--accent-primary)]"
                  : "bg-[var(--bg-surface)] text-[var(--text-primary)] border-[var(--border-subtle)] hover:bg-[var(--bg-surface-hover)]"
              }`}
            >
              <FolderPlus className="h-4 w-4 shrink-0" />
              <span>+ New Top-Level Folder (Main Directory)</span>
            </button>

            <div className="grid grid-cols-2 gap-2">
              {STANDING_ORDER_SECTIONS.map((sec) => {
                const active =
                  folderPlacement === "section" && folderSection === sec.section;
                return (
                  <button
                    key={sec.section}
                    type="button"
                    onClick={() => {
                      setFolderPlacement("section");
                      setFolderSection(sec.section);
                      setFolderError(null);
                    }}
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

            <button
              type="button"
              onClick={() => {
                setFolderPlacement("existing_folder");
                setFolderParentPickerExpanded(true);
                setFolderError(null);
              }}
              className={`w-full min-h-10 rounded-[var(--radius-md)] border px-3.5 py-2 text-left text-xs font-semibold flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                folderPlacement === "existing_folder"
                  ? "bg-[var(--accent-tint)] text-[var(--accent-primary)] border-[var(--accent-primary)]"
                  : "bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-subtle)] hover:bg-[var(--bg-surface-hover)]"
              }`}
            >
              <span className="flex items-center gap-2">
                <Folder className="h-4 w-4 shrink-0" />
                Place inside any existing folder
              </span>
              <span className="text-[11px] font-semibold">
                {folderPlacement === "existing_folder" ? "Active" : "Browse"}
              </span>
            </button>

            {folderPlacement === "existing_folder" && (
              <div className="pt-1">
                <DestinationFolderPicker
                  folders={folders}
                  activeFolderId={activeFolderId}
                  selectedFolderId={folderParentId}
                  expanded={folderParentPickerExpanded}
                  onToggleExpanded={() =>
                    setFolderParentPickerExpanded((prev) => !prev)
                  }
                  onSelectFolder={(folderId) => {
                    setFolderParentId(folderId);
                    setFolderParentPickerExpanded(false);
                    setFolderError(null);
                  }}
                  onInitializeDirectory={onInitializeDirectory}
                  onNavigateAway={handleClose}
                />
              </div>
            )}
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
