"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Calendar,
  FolderLock,
  Lock,
  Menu,
  Plus,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Unlock,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { BrandMark } from "./BrandMark";
import { Badge, Button } from "@/components/ui";
import { useVaultSession } from "@/components/crypto/VaultSessionProvider";
import {
  getUserProfileInfo,
  useUserAvatarUrl,
} from "@/lib/utils/profile";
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
  const { user, vaultStatus, lockVault } = useVaultSession();
  const isVaultUnlocked = vaultStatus === "unlocked";
  const showFloatingAction =
    !pathname?.startsWith("/calendar") &&
    !pathname?.startsWith("/vault/editor") &&
    !pathname?.startsWith("/vault/notes/new");

  const profile = React.useMemo(() => getUserProfileInfo(user), [user]);
  const avatarUrl = useUserAvatarUrl(user);

  const [drawerOpen, setDrawerOpen] = React.useState(false);
  const [sheetOpen, setSheetOpen] = React.useState(false);
  const [sheetMode, setSheetMode] = React.useState<QuickActionMode>("menu");

  React.useEffect(() => {
    setDrawerOpen(false);
  }, [pathname]);

  React.useEffect(() => {
    if (!drawerOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setDrawerOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [drawerOpen]);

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
          <div className="mx-auto max-w-5xl h-[var(--topbar-height)] px-3 sm:px-6 flex items-center justify-between gap-2.5 sm:gap-3">
            <div className="flex items-center gap-2 sm:gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setDrawerOpen(true)}
                aria-label="Open navigation menu"
                aria-expanded={drawerOpen}
                className="md:hidden inline-flex h-11 w-11 items-center justify-center rounded-xl text-[var(--text-primary)] hover:bg-slate-100 active:scale-95 transition-all shrink-0 cursor-pointer"
              >
                <Menu className="h-5 w-5" />
              </button>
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
        <main className="flex-1 mx-auto w-full max-w-5xl px-4 sm:px-6 py-5 pb-24 md:pb-10">
          {children}
        </main>
      </div>

      {/* Mobile Slide-Out Navigation Drawer */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-50 md:hidden flex"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
        >
          <div
            onClick={() => setDrawerOpen(false)}
            aria-hidden="true"
            className="fixed inset-0 bg-[#172B4D]/45 backdrop-blur-[2px] animate-fade-in"
          />

          <aside className="relative z-10 w-72 max-w-[85vw] h-full bg-white border-r border-slate-200 shadow-2xl flex flex-col pt-safe pb-safe px-4 py-5 overflow-y-auto">
            <div className="flex items-center justify-between gap-2 pb-4 border-b border-slate-100">
              <Link
                href="/vault"
                onClick={() => setDrawerOpen(false)}
                className="inline-block"
              >
                <BrandMark />
              </Link>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close navigation menu"
                className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-[var(--text-muted)] hover:bg-slate-100 hover:text-[var(--text-primary)] cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {user && (
              <Link
                href="/settings"
                onClick={() => setDrawerOpen(false)}
                className="mt-4 flex items-center gap-3 rounded-2xl bg-slate-50 border border-slate-200/80 p-3 hover:bg-slate-100/80 transition-colors"
              >
                <span className="h-10 w-10 rounded-full overflow-hidden border border-slate-200 bg-[#172B4D] text-white flex items-center justify-center text-xs font-bold shrink-0">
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
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-[var(--text-primary)] truncate">
                    {profile.displayName}
                  </p>
                  <p className="text-xs text-[var(--text-muted)] truncate">
                    {profile.email || "Zero-knowledge session"}
                  </p>
                </div>
              </Link>
            )}

            <nav aria-label="Mobile drawer navigation" className="mt-4 flex-1 space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active =
                  pathname === item.href || pathname.startsWith(`${item.href}/`);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setDrawerOpen(false)}
                    className={cn(
                      "flex items-center gap-3 min-h-11 px-3.5 rounded-xl text-sm font-semibold transition-colors",
                      active
                        ? "bg-[var(--accent-primary)] text-white shadow-[var(--shadow-xs)]"
                        : "text-[var(--text-secondary)] hover:bg-slate-100 hover:text-[var(--text-primary)]"
                    )}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>

            <div className="pt-4 mt-4 border-t border-slate-100 space-y-2">
              <Link
                href="/security"
                onClick={() => setDrawerOpen(false)}
                className="flex items-center justify-between rounded-xl bg-slate-50 border border-slate-200/80 px-3.5 py-2.5"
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

              {isVaultUnlocked && (
                <Button
                  type="button"
                  variant="outline"
                  fullWidth
                  onClick={() => {
                    lockVault();
                    setDrawerOpen(false);
                  }}
                >
                  <Lock className="h-4 w-4" />
                  Lock Vault
                </Button>
              )}
            </div>
          </aside>
        </div>
      )}

      {showFloatingAction && (
        <button
          type="button"
          onClick={() => openActions("menu")}
          aria-label="Create or upload"
          className="fixed right-5 bottom-[calc(1.25rem+env(safe-area-inset-bottom,0px))] md:bottom-8 md:right-8 z-30 flex w-14 h-14 items-center justify-center rounded-full bg-[#172B4D] text-white hover:bg-[#0F1F3A] shadow-lg shadow-slate-900/25 active:scale-95 transition-transform cursor-pointer"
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
