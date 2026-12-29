"use client";

import * as React from "react";
import Link from "next/link";
import {
  FileText,
  FileUp,
  Folder,
  Lock,
  Search as SearchIcon,
  X,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { useVaultSession } from "@/components/crypto/VaultSessionProvider";
import { InlineUnlockCard } from "@/components/crypto/InlineUnlockCard";
import {
  Badge,
  Card,
  CardContent,
  EmptyState,
  FolderSkeletonList,
  Input,
} from "@/components/ui";
import {
  PROFORMA_PARTS,
  STANDING_ORDER_SECTIONS,
  type SectionRoman,
  type VaultFolder,
  type VaultRecord,
} from "@/types/vault";

type SearchScope = "all" | "folders" | "records";

function getFriendlyFileType(mimeType: string): string {
  const lower = mimeType.toLowerCase();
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
  if (lower === "text/plain") return "TEXT";
  const slashIdx = lower.indexOf("/");
  if (slashIdx !== -1) {
    return lower.slice(slashIdx + 1).toUpperCase();
  }
  return "FILE";
}

function getFolderPathLabel(
  folderId: string,
  folderById: Map<string, VaultFolder>
): string {
  const names: string[] = [];
  let current = folderById.get(folderId) ?? null;
  let guard = 0;
  while (current && guard < 12) {
    names.unshift(current.name);
    current = current.parentId ? folderById.get(current.parentId) ?? null : null;
    guard += 1;
  }
  return names.join(" › ");
}

export function SearchExplorer() {
  const { vaultStatus, folders, records, dataLoading } = useVaultSession();
  const [query, setQuery] = React.useState("");
  const [scope, setScope] = React.useState<SearchScope>("all");
  const [sectionFilter, setSectionFilter] = React.useState<SectionRoman | "ALL">(
    "ALL"
  );

  const folderById = React.useMemo(
    () => new Map(folders.map((f) => [f.id, f])),
    [folders]
  );

  const proformaPartById = React.useMemo(
    () => new Map(PROFORMA_PARTS.map((p) => [p.id, p])),
    []
  );

  const filteredFolders = React.useMemo(() => {
    if (scope === "records") return [];

    const q = query.trim().toLowerCase();
    const pool =
      sectionFilter === "ALL"
        ? folders
        : folders.filter((f) => f.section === sectionFilter);

    if (!q) return pool.slice(0, scope === "all" ? 20 : 40);

    return pool
      .filter((folder) => {
        const acronymMatch = folder.acronym?.toLowerCase().includes(q) ?? false;
        const nameMatch = folder.name.toLowerCase().includes(q);
        const codeMatch = folder.code.toLowerCase().includes(q);
        return acronymMatch || nameMatch || codeMatch;
      })
      .sort((a, b) => {
        const aExact = a.acronym?.toLowerCase() === q ? 0 : 1;
        const bExact = b.acronym?.toLowerCase() === q ? 0 : 1;
        if (aExact !== bExact) return aExact - bExact;
        const aAcronym = a.acronym?.toLowerCase().startsWith(q) ? 0 : 1;
        const bAcronym = b.acronym?.toLowerCase().startsWith(q) ? 0 : 1;
        return aAcronym - bAcronym;
      });
  }, [folders, query, sectionFilter, scope]);

  const filteredRecords = React.useMemo(() => {
    if (scope === "folders") return [];

    const q = query.trim().toLowerCase();
    const pool =
      sectionFilter === "ALL"
        ? records
        : records.filter((rec) => {
            const parent = folderById.get(rec.folderId);
            return parent?.section === sectionFilter;
          });

    if (!q) return pool.slice(0, scope === "all" ? 20 : 40);

    return pool.filter((rec) => {
      const titleMatch = rec.title.toLowerCase().includes(q);
      const partMeta = rec.proformaPart
        ? proformaPartById.get(rec.proformaPart)
        : undefined;
      const partMatch =
        (partMeta?.label.toLowerCase().includes(q) ?? false) ||
        (partMeta?.shortLabel.toLowerCase().includes(q) ?? false) ||
        (rec.proformaPart?.toLowerCase().includes(q) ?? false);
      const fileTypeLabel = getFriendlyFileType(rec.mimeType).toLowerCase();
      const typeMatch =
        rec.kind.toLowerCase().includes(q) ||
        rec.mimeType.toLowerCase().includes(q) ||
        fileTypeLabel.includes(q);
      return titleMatch || partMatch || typeMatch;
    });
  }, [records, query, sectionFilter, scope, folderById, proformaPartById]);

  const totalShown = filteredFolders.length + filteredRecords.length;
  const hasQuery = query.trim().length > 0;

  return (
    <AppShell
      title="Search Directory"
      subtitle="Instant client-side lookup across decrypted folders & records"
    >
      <div className="space-y-4">
        <Input
          placeholder='Search acronym, folder, record title, "Part-1", or "PDF"...'
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          leadingIcon={<SearchIcon className="h-4 w-4" />}
          trailingAction={
            query ? (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Clear search"
                className="p-1.5 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            ) : undefined
          }
          aria-label="Search Standing Order 11 folders and records"
        />

        {/* Scope Filter Tabs */}
        <div
          role="tablist"
          aria-label="Search result type filter"
          className="flex items-center gap-2 overflow-x-auto pb-0.5"
        >
          <FilterChip
            active={scope === "all"}
            label="All"
            onClick={() => setScope("all")}
          />
          <FilterChip
            active={scope === "folders"}
            label={`Folders (${folders.length})`}
            onClick={() => setScope("folders")}
          />
          <FilterChip
            active={scope === "records"}
            label={`Records (${records.length})`}
            onClick={() => setScope("records")}
          />
        </div>

        {/* Section Filter Chips */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          <FilterChip
            active={sectionFilter === "ALL"}
            label="All Sections"
            onClick={() => setSectionFilter("ALL")}
          />
          {STANDING_ORDER_SECTIONS.map((sec) => (
            <FilterChip
              key={sec.section}
              active={sectionFilter === sec.section}
              label={`${sec.section}. ${sec.title}`}
              onClick={() => setSectionFilter(sec.section)}
            />
          ))}
        </div>

        {vaultStatus === "loading" || dataLoading ? (
          <FolderSkeletonList count={4} />
        ) : vaultStatus === "locked" ? (
          <InlineUnlockCard
            title="Unlock your vault to search"
            description="Folder names, acronyms, and record titles are end-to-end encrypted. Unlock locally with your Master Passphrase or Biometric Passkey."
          />
        ) : vaultStatus !== "unlocked" ? (
          <EmptyState
            icon={<Lock className="h-5 w-5" />}
            title={
              vaultStatus === "signed_out"
                ? "Sign in to search your vault"
                : "Set up your Master Passphrase first"
            }
            description={
              vaultStatus === "signed_out"
                ? "Authenticate your account before unlocking encrypted Standing Order 11 folders."
                : "Initialize your PBKDF2 + AES-GCM Master Passphrase & Recovery Key in Security."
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
        ) : folders.length === 0 && records.length === 0 ? (
          <EmptyState
            icon={<SearchIcon className="h-5 w-5" />}
            title="Directory not initialized yet"
            description="Open the Vault tab and run One-Click Directory Initialization to seed all Standing Order 11 folders."
            action={
              <Link
                href="/vault"
                className="inline-flex items-center justify-center min-h-10 px-4 rounded-[var(--radius-md)] bg-[var(--accent-primary)] text-white text-sm font-semibold"
              >
                Open Vault
              </Link>
            }
          />
        ) : totalShown === 0 ? (
          <EmptyState
            icon={<SearchIcon className="h-5 w-5" />}
            title={
              hasQuery
                ? `No matches for "${query}"`
                : scope === "records"
                  ? "No encrypted records yet"
                  : "No matching items"
            }
            description={
              hasQuery
                ? "Try an organization acronym, folder name, record title, Proforma part, or file type (e.g., PDF)."
                : "Upload a document or create a Proforma record using the + button to see it here."
            }
          />
        ) : (
          <div className="space-y-5">
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] tabular-nums">
              {hasQuery
                ? `${totalShown} matching item${totalShown === 1 ? "" : "s"}`
                : `Showing ${filteredFolders.length} folders · ${filteredRecords.length} records`}
            </p>

            {filteredRecords.length > 0 && (
              <section aria-label="Matching records" className="space-y-2.5">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  Records ({filteredRecords.length})
                </h2>
                {filteredRecords.map((record: VaultRecord) => {
                  const parentFolder = folderById.get(record.folderId);
                  const folderPath = parentFolder
                    ? getFolderPathLabel(parentFolder.id, folderById)
                    : "Unknown Folder";
                  const partInfo = record.proformaPart
                    ? proformaPartById.get(record.proformaPart)
                    : undefined;
                  const typeLabel =
                    record.kind === "proforma"
                      ? partInfo?.shortLabel ?? "Proforma"
                      : getFriendlyFileType(record.mimeType);

                  return (
                    <Link
                      key={record.id}
                      href={`/vault?folder=${encodeURIComponent(
                        record.folderId
                      )}&record=${encodeURIComponent(record.id)}`}
                      className="block"
                    >
                      <Card surface="elevated" interactive>
                        <CardContent className="p-4 flex items-center gap-3.5">
                          <span className="flex h-10 w-10 items-center justify-center rounded-[var(--radius-md)] bg-[var(--accent-tint)] text-[var(--accent-primary)] shrink-0">
                            {record.kind === "proforma" ? (
                              <FileText className="h-5 w-5" />
                            ) : (
                              <FileUp className="h-5 w-5" />
                            )}
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <p className="text-sm font-semibold text-[var(--text-primary)] truncate">
                                {record.title}
                              </p>
                              <Badge
                                variant={
                                  record.kind === "proforma" ? "navy" : "blue"
                                }
                              >
                                {record.kind === "proforma"
                                  ? `Proforma · ${typeLabel}`
                                  : typeLabel}
                              </Badge>
                              {parentFolder?.acronym && (
                                <Badge variant="neutral">
                                  {parentFolder.acronym}
                                </Badge>
                              )}
                            </div>
                            <p className="mt-0.5 text-xs text-[var(--text-muted)] truncate">
                              {parentFolder
                                ? `Section ${parentFolder.section} · ${folderPath}`
                                : folderPath}
                            </p>
                          </div>
                        </CardContent>
                      </Card>
                    </Link>
                  );
                })}
              </section>
            )}

            {filteredFolders.length > 0 && (
              <section aria-label="Matching folders" className="space-y-2.5">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  Folders ({filteredFolders.length})
                </h2>
                {filteredFolders.map((folder) => (
                  <Link
                    key={folder.id}
                    href={`/vault?folder=${encodeURIComponent(folder.id)}`}
                    className="block"
                  >
                    <Card surface="muted" interactive>
                      <CardContent className="p-4 flex items-center gap-3.5">
                        <span className="flex h-10 w-10 items-center justify-center rounded-[var(--radius-md)] bg-[var(--accent-tint)] text-[var(--accent-primary)] shrink-0">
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
                          </div>
                          <p className="text-xs text-[var(--text-muted)] tabular-nums">
                            Section {folder.section} · Code {folder.code} ·{" "}
                            {folder.itemCount} items
                          </p>
                        </div>
                      </CardContent>
                    </Card>
                  </Link>
                ))}
              </section>
            )}
          </div>
        )}
      </div>
    </AppShell>
  );
}

function FilterChip({
  label,
  active,
  onClick,
}: {
  label: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`min-h-9 px-3.5 rounded-full text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
        active
          ? "bg-[var(--accent-primary)] text-white"
          : "bg-[var(--bg-surface)] text-[var(--text-secondary)] border border-[var(--border-subtle)] hover:bg-[var(--bg-surface-hover)]"
      }`}
    >
      {label}
    </button>
  );
}
