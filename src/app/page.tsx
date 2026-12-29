import Link from "next/link";
import {
  ArrowRight,
  FolderTree,
  LockKeyhole,
  Search,
  Smartphone,
} from "lucide-react";
import { BrandMark } from "@/components/layout/BrandMark";
import { Badge } from "@/components/ui/Badge";
import { Card, CardContent } from "@/components/ui/Card";
import { STANDING_ORDER_SECTIONS } from "@/types/vault";

export default function HomePage() {
  return (
    <div className="min-h-dvh bg-[var(--bg-canvas)] text-[var(--text-primary)] flex flex-col">
      {/* Top Header */}
      <header className="pt-safe border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)]/95 backdrop-blur-md sticky top-0 z-20">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <BrandMark />
          <div className="flex items-center gap-2">
            <Link
              href="/login"
              className="inline-flex items-center justify-center min-h-10 px-3.5 text-sm font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] rounded-[var(--radius-sm)] hover:bg-[var(--bg-surface)] transition-colors"
            >
              Sign in
            </Link>
            <Link
              href="/vault"
              className="inline-flex items-center justify-center gap-1.5 min-h-10 px-4 text-sm font-semibold rounded-[var(--radius-md)] bg-[var(--accent-primary)] text-white hover:bg-[var(--accent-primary-hover)] transition-colors"
            >
              Open Vault
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 mx-auto w-full max-w-5xl px-4 sm:px-6 py-8 sm:py-14 space-y-10">
        {/* Hero */}
        <section className="space-y-5 max-w-2xl">
          <Badge variant="blue">End-to-End Encrypted · Android-First PWA</Badge>
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-[var(--accent-primary)] leading-[1.15]">
            Your private Standing Order 11 record vault, built for mobile speed.
          </h1>
          <p className="text-base sm:text-lg text-[var(--text-secondary)] leading-relaxed">
            RAO VAULT organizes sensitive documents, PDFs, Word files, and
            standardized Part-1 to Part-4 proforma dossiers under the canonical
            four-section hierarchy—encrypted locally in your browser before
            anything leaves your device.
          </p>

          <div className="flex flex-col sm:flex-row gap-3 pt-2">
            <Link
              href="/vault"
              className="inline-flex items-center justify-center gap-2 min-h-[52px] px-6 text-base font-semibold rounded-[var(--radius-md)] bg-[var(--accent-primary)] text-white hover:bg-[var(--accent-primary-hover)] shadow-[var(--shadow-xs)] transition-colors"
            >
              Explore Vault Workspace
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/signup"
              className="inline-flex items-center justify-center min-h-[52px] px-6 text-base font-semibold rounded-[var(--radius-md)] bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-default)] hover:bg-[var(--bg-surface-hover)] transition-colors"
            >
              Create Private Account
            </Link>
          </div>
        </section>

        {/* Core Capabilities */}
        <section aria-label="Core capabilities" className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <CapabilityCard
            icon={<FolderTree className="h-5 w-5" />}
            title="Standing Order 11 Tree"
            description="One-click directory seeding from a validated JSON hierarchy across all four canonical sections, plus custom folders."
          />
          <CapabilityCard
            icon={<Search className="h-5 w-5" />}
            title="Instant Acronym Lookup"
            description="Jump straight to any folder by acronym or full name directly from the mobile search tab."
          />
          <CapabilityCard
            icon={<LockKeyhole className="h-5 w-5" />}
            title="Client-Side AES-GCM"
            description="File blobs, folder titles, and proforma notes are encrypted with Web Crypto PBKDF2 + AES-GCM and backed by a recovery key."
          />
          <CapabilityCard
            icon={<Smartphone className="h-5 w-5" />}
            title="Android Home Screen PWA"
            description="Standalone launch experience, thumb-zone bottom navigation, bottom sheets, and safe offline fallback."
          />
        </section>

        {/* 4 Canonical Sections Preview */}
        <section aria-label="Standing Order 11 Sections" className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Standing Order 11 Hierarchy
            </h2>
            <span className="text-xs font-medium text-[var(--accent-secondary)]">
              4 Core Sections
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {STANDING_ORDER_SECTIONS.map((sec) => (
              <Card key={sec.section} surface="muted">
                <CardContent className="p-4 flex items-center gap-3.5">
                  <span className="flex h-10 w-10 items-center justify-center rounded-[var(--radius-md)] bg-[var(--accent-primary)] text-white text-sm font-bold shrink-0">
                    {sec.section}
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[var(--text-primary)] truncate">
                      {sec.title}
                    </p>
                    <p className="text-xs text-[var(--text-secondary)] truncate">
                      {sec.subtitle}
                    </p>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t border-[var(--border-subtle)] bg-[var(--bg-surface)]/50 pb-safe">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 py-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
          <span>RAO VAULT · Modern Private Architecture</span>
          <span>Zero-knowledge client encryption · Next.js &amp; Supabase</span>
        </div>
      </footer>
    </div>
  );
}

function CapabilityCard({
  icon,
  title,
  description,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
}) {
  return (
    <Card surface="elevated">
      <CardContent className="p-5 flex items-start gap-3.5">
        <span className="flex h-10 w-10 items-center justify-center rounded-[var(--radius-md)] bg-[var(--accent-tint)] text-[var(--accent-primary)] shrink-0">
          {icon}
        </span>
        <div>
          <h3 className="text-sm font-semibold text-[var(--text-primary)]">{title}</h3>
          <p className="mt-1 text-sm text-[var(--text-secondary)] leading-relaxed">
            {description}
          </p>
        </div>
      </CardContent>
    </Card>
  );
}
