"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Calendar,
  FolderLock,
  Lock,
  Plus,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Unlock,
} from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { BrandMark } from "./BrandMark";
import { Badge, Button } from "@/components/ui";
import { useVaultSession } from "@/components/crypto/VaultSessionProvider";
import { QuickActionSheet, type QuickActionMode } from "./QuickActionSheet";
import type { SectionRoman } from "@/types/vault";

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_ITEMS: readonly NavItem[] = [
  { href: "/vault", label: "Vault", icon: FolderLock },
  { href: "/search", label: "Search", icon: Search },
  { href: "/calendar", label: "Calendar", icon: Calendar },
  { href: "/security", label: "Security", icon: ShieldCheck },
  { href: "/settings", label: "Settings", icon: SlidersHorizontal },
] as const;

interface AppShellProps {
  title: string;
  subtitle?: string;
  activeFolderId?: string | null;
  defaultSection?: SectionRoman;
  targetDateKey?: string | null;
  actionRequest?: { mode: QuickActionMode; nonce: number } | null;
  children: React.ReactNode;
  headerAction?: React.ReactNode;
  onQuickActionInitialize?: () => void;
}

export function AppShell({
  title,
  subtitle,
  activeFolderId = null,
  defaultSection = "I",
  targetDateKey = null,
  actionRequest = null,
  children,
  headerAction,
  onQuickActionInitialize,
}: AppShellProps) {
  const pathname = usePathname();
  const { vaultStatus } = useVaultSession();
  const isVaultUnlocked = vaultStatus === "unlocked";
  const showFloatingAction =
    isVaultUnlocked &&
    (pathname === "/vault" ||
      (Boolean(pathname?.startsWith("/vault/")) &&
        !pathname?.startsWith("/vault/editor") &&
        !pathname?.startsWith("/vault/notes/new")) ||
      pathname === "/search");

  const [sheetOpen, setSheetOpen] = React.useState(false);
  const [sheetMode, setSheetMode] = React.useState<QuickActionMode>("menu");

  const openActions = React.useCallback((mode: QuickActionMode = "menu") => {
    setSheetMode(mode);
    setSheetOpen(true);
  }, []);

  React.useEffect(() => {
    if (actionRequest) {
      openActions(actionRequest.mode);
    }
  }, [actionRequest, openActions]);

  const closeSheet = React.useCallback(() => {
    setSheetOpen(false);
  }, []);

  return (
    <div className="min-h-dvh bg-slate-50/80 text-[var(--text-primary)] flex">
      {/* Desktop / Tablet Persistent Sidebar */}
      <aside className="hidden md:flex md:flex-col md:w-64 md:fixed md:inset-y-0 md:left-0 border-r border-slate-200/80 bg-white/95 px-4 py-5">
        <Link href="/vault" className="px-2 mb-6 inline-block">
          <BrandMark />
        </Link>

        <Button
          variant="primary"
          fullWidth
          onClick={() => openActions("menu")}
          className="mb-6 justify-start px-4"
        >
          <Plus className="h-4 w-4" />
          New Entry / Upload
        </Button>

        <nav aria-label="Primary navigation" className="flex-1 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active =
              pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center gap-3 min-h-11 px-3.5 rounded-[var(--radius-md)] text-sm font-semibold transition-colors",
                  active
                    ? "bg-[var(--accent-primary)] text-white shadow-[var(--shadow-xs)]"
                    : "text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)] hover:text-[var(--text-primary)]"
                )}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <Link
          href="/security"
          className="mt-4 flex items-center justify-between rounded-[var(--radius-md)] bg-[var(--bg-canvas)] border border-[var(--border-subtle)] px-3.5 py-3 hover:border-[var(--border-default)] transition-colors"
        >
          <span className="flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
            {isVaultUnlocked ? (
              <Unlock className="h-3.5 w-3.5 text-[var(--status-success)]" />
            ) : (
              <Lock className="h-3.5 w-3.5 text-[var(--accent-secondary)]" />
            )}
            E2EE Session
          </span>
          <Badge variant={isVaultUnlocked ? "success" : "blue"}>
            {isVaultUnlocked ? "Unlocked" : "Locked"}
          </Badge>
        </Link>
      </aside>

      {/* Main Content Column */}
      <div className="flex-1 flex flex-col min-w-0 md:pl-64">
        {/* Sticky Mobile-First Top Bar */}
        <header className="sticky top-0 z-30 pt-safe bg-white/95 backdrop-blur-md border-b border-slate-200/80 shadow-[0_1px_3px_rgba(15,23,42,0.03)]">
          <div className="mx-auto max-w-5xl h-[var(--topbar-height)] px-4 sm:px-6 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <Link href="/vault" className="md:hidden shrink-0" aria-label="RAO VAULT Home">
                <BrandMark compact />
              </Link>
              <div className="min-w-0">
                <h1 className="text-base sm:text-lg font-bold tracking-tight text-[var(--text-primary)] truncate">
                  {title}
                </h1>
                {subtitle && (
                  <p className="text-xs text-[var(--text-muted)] truncate">{subtitle}</p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {headerAction}
              <Link href="/security" className="md:hidden active:scale-95 transition-transform">
                <Badge variant={isVaultUnlocked ? "success" : "blue"}>
                  {isVaultUnlocked ? "Unlocked" : "Locked"}
                </Badge>
              </Link>
            </div>
          </div>
        </header>

        {/* Main Workspace */}
        <main className="flex-1 mx-auto w-full max-w-5xl px-4 sm:px-6 py-5 pb-[calc(var(--bottomnav-height)+env(safe-area-inset-bottom,0px)+3.5rem)] md:pb-10">
          {children}
        </main>
      </div>

      {/* Android-First Persistent Bottom Navigation (< 768px) */}
      <nav
        aria-label="Mobile bottom navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 pb-safe bg-white/95 backdrop-blur-md border-t border-slate-200/80 shadow-[0_-1px_10px_rgba(15,23,42,0.04)]"
      >
        <div className="grid grid-cols-5 h-[var(--bottomnav-height)] px-1.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active =
              pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex flex-col items-center justify-center gap-1 min-h-12 rounded-2xl active:scale-95 transition-all",
                  active
                    ? "text-[var(--accent-primary)]"
                    : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                )}
              >
                <span
                  className={cn(
                    "flex h-7 w-10 items-center justify-center rounded-full transition-colors",
                    active && "bg-[var(--accent-tint)]"
                  )}
                >
                  <Icon className="h-[18px] w-[18px]" />
                </span>
                <span className="text-[10.5px] font-semibold tracking-tight truncate max-w-full px-0.5">
                  {item.label}
                </span>
              </Link>
            );
          })}
        </div>
      </nav>

      {showFloatingAction && (
        <button
          type="button"
          onClick={() => openActions("menu")}
          aria-label="Create or upload"
          className="fixed right-4 bottom-[calc(4.75rem+env(safe-area-inset-bottom,0px))] md:bottom-8 md:right-8 z-30 flex w-14 h-14 items-center justify-center rounded-full bg-[#172B4D] text-white hover:bg-[#0F1F3A] shadow-lg shadow-slate-900/25 active:scale-95 transition-transform cursor-pointer"
        >
          <Plus className="h-6 w-6" />
        </button>
      )}

      <QuickActionSheet
        open={sheetOpen}
        onClose={closeSheet}
        initialMode={sheetMode}
        activeFolderId={activeFolderId}
        defaultSection={defaultSection}
        targetDateKey={targetDateKey}
        onInitializeDirectory={onQuickActionInitialize}
      />
    </div>
  );
}
