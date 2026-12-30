"use client";

import * as React from "react";
import Link from "next/link";
import {
  Check,
  Folder,
  FolderTree,
  Search as SearchIcon,
  X,
} from "lucide-react";
import { Badge, Button, Input } from "@/components/ui";
import {
  STANDING_ORDER_SECTIONS,
  type SectionRoman,
  type VaultFolder,
} from "@/types/vault";

export interface DestinationFolderPickerProps {
  folders: VaultFolder[];
  activeFolderId: string | null;
  selectedFolderId: string | null;
  expanded: boolean;
  onToggleExpanded: () => void;
  onSelectFolder: (folderId: string) => void;
  onInitializeDirectory?: () => void;
  onNavigateAway?: () => void;
}

export function DestinationFolderPicker({
  folders,
  activeFolderId,
  selectedFolderId,
  expanded,
  onToggleExpanded,
  onSelectFolder,
  onInitializeDirectory,
  onNavigateAway,
}: DestinationFolderPickerProps) {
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
          No destination folders available yet. Initialize your directory folders first.
        </p>
        {onInitializeDirectory ? (
          <Button
            type="button"
            size="sm"
            variant="primary"
            onClick={() => {
              onNavigateAway?.();
              onInitializeDirectory();
            }}
          >
            <FolderTree className="h-3.5 w-3.5" />
            Initialize Directory
          </Button>
        ) : (
          <Link
            href="/vault"
            onClick={onNavigateAway}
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
              {selectedFolder.parentId === null && selectedFolder.isCustom
                ? "Top-Level Folder"
                : sectionLabelMap.get(selectedFolder.section)}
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
