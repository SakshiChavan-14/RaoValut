"use client";

import * as React from "react";
import {
  ChevronRight,
  FileText,
  Folder,
  KeyRound,
  Lock,
  Menu,
  Search,
  ShieldCheck,
} from "lucide-react";

const PREVIEW_CATEGORIES = [
  {
    code: "01",
    title: "Executive Archives",
    subtitle: "Board resolutions, directives & briefs",
    acronym: "EXEC",
  },
  {
    code: "02",
    title: "Legal & Compliance",
    subtitle: "Contracts, filings & regulatory records",
    acronym: "LEGAL",
  },
] as const;

const PREVIEW_FILES = [
  {
    name: "dossier_04.pdf",
    status: "Encrypting on device...",
    encrypting: true,
    kind: "doc",
  },
  {
    name: "meeting_notes.docx",
    status: "Secured · Synced safely",
    encrypting: false,
    kind: "doc",
  },
  {
    name: "recovery_backup.key",
    status: "Protected · Offline Backup",
    encrypting: false,
    kind: "key",
  },
] as const;

export function LandingPhoneMockup() {
  const [filterText, setFilterText] = React.useState("");

  const q = filterText.trim().toLowerCase();
  const visibleCategories = PREVIEW_CATEGORIES.filter(
    (cat) =>
      !q ||
      cat.title.toLowerCase().includes(q) ||
      cat.acronym.toLowerCase().includes(q) ||
      cat.subtitle.toLowerCase().includes(q)
  );
  const visibleFiles = PREVIEW_FILES.filter(
    (f) => !q || f.name.toLowerCase().includes(q) || f.status.toLowerCase().includes(q)
  );

  return (
    <div className="relative mx-auto w-full max-w-[300px] sm:max-w-[320px]">
      {/* Soft backdrop glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-2 sm:-inset-4 rounded-[44px] bg-gradient-to-br from-[#172B4D]/10 via-[#526D9A]/10 to-transparent blur-2xl"
      />

      {/* Dark-framed mobile device */}
      <div className="relative rounded-[36px] bg-[#101827] p-2 sm:p-2.5 shadow-[var(--shadow-modal)] border-2 border-[#253247]">
        {/* Inner screen */}
        <div className="rounded-[28px] bg-slate-50/95 overflow-hidden border border-black/10">
          {/* Status bar + notch */}
          <div className="bg-[#132440] text-white px-4 pt-2.5 pb-1.5 flex items-center justify-between text-[10px] font-semibold">
            <span className="tabular-nums">9:41</span>
            <span className="h-3.5 w-16 rounded-full bg-black/50" aria-hidden="true" />
            <span className="flex items-center gap-1 opacity-85">
              <span className="h-2 w-3 rounded-[2px] border border-white/70 inline-flex items-center p-[1px]">
                <span className="h-full w-2 bg-white rounded-[1px]" />
              </span>
            </span>
          </div>

          {/* Mobile App Navy Header */}
          <div className="bg-[#132440] text-white px-3.5 pt-1.5 pb-3 space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/icons/icon-192x192.png"
                  alt=""
                  width={24}
                  height={24}
                  className="h-6 w-6 rounded-md object-cover"
                />
                <span className="text-xs font-bold tracking-wider">RAO VAULT</span>
              </div>
              <Menu className="h-4 w-4 text-white/75" aria-hidden="true" />
            </div>

            <div className="inline-flex items-center gap-1.5 rounded-full bg-white/10 border border-white/15 px-2.5 py-1 text-[10px] font-semibold text-[#D6E2F5]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#34D399] animate-pulse" />
              <Lock className="h-2.5 w-2.5" />
              End-to-End Encrypted
            </div>
          </div>

          {/* Screen Body */}
          <div className="p-3 sm:p-3.5 space-y-3 bg-slate-50/90">
            {/* Interactive Search Preview */}
            <div className="flex items-center gap-2 rounded-xl bg-white border border-slate-200/80 px-3 h-9 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
              <Search className="h-3.5 w-3.5 text-[var(--text-muted)] shrink-0" />
              <input
                type="text"
                value={filterText}
                onChange={(e) => setFilterText(e.target.value)}
                placeholder="Search vault preview..."
                aria-label="Interactive vault preview search"
                className="w-full min-w-0 bg-transparent text-base sm:text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
              />
            </div>

            {/* Category Rows */}
            <div className="space-y-2">
              {visibleCategories.map((cat) => (
                <div
                  key={cat.code}
                  className="flex items-center gap-2.5 rounded-2xl bg-white border border-slate-200/80 p-2.5 shadow-[0_1px_3px_rgba(15,23,42,0.04)]"
                >
                  <span className="flex h-7 w-7 items-center justify-center rounded-[8px] bg-[#172B4D] text-white text-[10px] font-bold shrink-0 tabular-nums">
                    {cat.code}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <p className="text-[11px] font-bold text-[var(--text-primary)] truncate">
                        {cat.title}
                      </p>
                      <span className="rounded bg-[var(--accent-tint)] px-1 py-0.5 text-[8px] font-bold text-[var(--accent-secondary)]">
                        {cat.acronym}
                      </span>
                    </div>
                    <p className="text-[9.5px] text-[var(--text-muted)] truncate">
                      {cat.subtitle}
                    </p>
                  </div>
                  <ChevronRight className="h-3.5 w-3.5 text-[var(--text-muted)] shrink-0" />
                </div>
              ))}
            </div>

            {/* Encrypted Files */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between px-0.5">
                <span className="text-[10px] font-bold text-[var(--text-primary)]">
                  Recent Encrypted Files
                </span>
                <span className="text-[9.5px] font-semibold text-[var(--accent-secondary)]">
                  Device Lock
                </span>
              </div>

              {visibleFiles.map((file) => (
                <div
                  key={file.name}
                  className="relative overflow-hidden flex items-center gap-2 rounded-xl bg-white border border-slate-200/80 px-2.5 py-2 shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
                >
                  {file.encrypting && (
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-[#526D9A]/10 to-transparent animate-subtle-shimmer"
                    />
                  )}
                  <span className="flex h-6 w-6 items-center justify-center rounded-md bg-[var(--accent-tint)] text-[var(--accent-primary)] shrink-0">
                    {file.kind === "key" ? (
                      <KeyRound className="h-3.5 w-3.5" />
                    ) : (
                      <FileText className="h-3.5 w-3.5" />
                    )}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[10.5px] font-semibold text-[var(--text-primary)] truncate">
                      {file.name}
                    </p>
                    <p
                      className={`text-[9px] truncate ${
                        file.encrypting
                          ? "text-[var(--accent-secondary)] font-semibold"
                          : "text-[var(--status-success)] font-medium"
                      }`}
                    >
                      {file.status}
                    </p>
                  </div>
                  <span
                    className={`h-2 w-2 rounded-full shrink-0 ${
                      file.encrypting
                        ? "bg-[#526D9A] animate-ping"
                        : "bg-[#0F766E]"
                    }`}
                  />
                </div>
              ))}

              {visibleCategories.length === 0 && visibleFiles.length === 0 && (
                <p className="py-3 text-center text-[10px] text-[var(--text-muted)]">
                  No preview items match &ldquo;{filterText}&rdquo;
                </p>
              )}
            </div>
          </div>

          {/* Bottom Mini Nav */}
          <div className="border-t border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-2 grid grid-cols-3 text-center text-[9px] font-semibold text-[var(--text-muted)]">
            <span className="flex flex-col items-center gap-0.5 text-[var(--accent-primary)]">
              <Folder className="h-3.5 w-3.5" />
              Vault
            </span>
            <span className="flex flex-col items-center gap-0.5">
              <Search className="h-3.5 w-3.5" />
              Search
            </span>
            <span className="flex flex-col items-center gap-0.5">
              <ShieldCheck className="h-3.5 w-3.5" />
              Security
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
