import Link from "next/link";
import {
  ArrowRight,
  Cpu,
  Database,
  FileText,
  FolderTree,
  Gauge,
  KeyRound,
  Lock,
  LockKeyhole,
  Search,
  ShieldCheck,
  Smartphone,
  WifiOff,
} from "lucide-react";
import { BrandMark } from "@/components/layout/BrandMark";
import { LandingPhoneMockup } from "@/components/features/LandingPhoneMockup";
import { LandingRecoveryRedirect } from "@/components/features/LandingRecoveryRedirect";
import { Badge } from "@/components/ui/Badge";
import { Card, CardContent } from "@/components/ui/Card";

const WAVEFORM_HEIGHTS = [38, 68, 52, 92, 64, 84, 46, 76, 58, 96, 50, 72] as const;

export default function HomePage() {
  return (
    <div className="min-h-dvh overflow-x-hidden bg-slate-50/60 text-[var(--text-primary)] flex flex-col">
      <LandingRecoveryRedirect />
      {/* Top Header */}
      <header className="pt-safe border-b border-[var(--border-subtle)] bg-white/95 backdrop-blur-md sticky top-0 z-20">
        <div className="mx-auto max-w-5xl px-5 sm:px-6 h-16 flex items-center justify-between gap-3">
          <BrandMark subtitle="Secure Record Vault" />
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <Link
              href="/login"
              className="inline-flex items-center justify-center min-h-10 px-3 sm:px-3.5 text-sm font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] rounded-xl hover:bg-[var(--bg-surface)] active:scale-[0.98] transition-all"
            >
              Sign in
            </Link>
            <Link
              href="/vault"
              className="inline-flex items-center justify-center gap-1.5 min-h-10 px-3.5 sm:px-4 text-sm font-semibold rounded-xl bg-[var(--accent-primary)] text-white hover:bg-[var(--accent-primary-hover)] active:scale-[0.98] shadow-[0_1px_3px_rgba(15,23,42,0.1)] transition-all"
            >
              Open Vault
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 mx-auto w-full max-w-5xl px-5 sm:px-6 py-6 sm:py-12 space-y-10 sm:space-y-12">
        {/* Split Hero + Phone Mockup Preview */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
          <div className="lg:col-span-7 space-y-4 sm:space-y-5">
            <Badge variant="blue">
              <Lock className="h-3 w-3" />
              End-to-End Encrypted · Private Vault App
            </Badge>

            <h1 className="text-[29px] sm:text-4xl lg:text-[42px] font-bold tracking-tight text-[var(--accent-primary)] leading-[1.15]">
              Your private secure record vault, built for mobile speed.
            </h1>

            <p className="text-[15px] sm:text-lg text-[var(--text-secondary)] leading-relaxed max-w-xl">
              RAO VAULT keeps your sensitive documents, PDFs, Word files, and
              encrypted notes inside a structured private directory—encrypted on
              your device before it ever syncs.
            </p>

            {/* 3-Pillar Trust Highlights */}
            <div className="flex flex-wrap items-center gap-2 pt-0.5">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white border border-slate-200 px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
                <LockKeyhole className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                End-to-End Encrypted
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white border border-slate-200 px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
                <WifiOff className="h-3.5 w-3.5 text-[var(--status-success)]" />
                Offline-Ready PWA
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white border border-slate-200 px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
                <ShieldCheck className="h-3.5 w-3.5 text-[var(--accent-secondary)]" />
                Private by Design
              </span>
            </div>

            <div className="flex flex-col sm:flex-row gap-3 pt-1">
              <Link
                href="/vault"
                className="inline-flex items-center justify-center gap-2 min-h-[50px] px-6 text-base font-semibold rounded-2xl bg-[var(--accent-primary)] text-white hover:bg-[var(--accent-primary-hover)] active:scale-[0.98] shadow-[var(--shadow-xs)] transition-all"
              >
                Explore Vault Workspace
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/signup"
                className="inline-flex items-center justify-center min-h-[50px] px-6 text-base font-semibold rounded-2xl bg-white text-[var(--text-primary)] border border-[var(--border-default)] hover:bg-[var(--bg-surface)] active:scale-[0.98] shadow-[0_1px_3px_rgba(15,23,42,0.04)] transition-all"
              >
                Create Private Account
              </Link>
            </div>
          </div>

          <div className="lg:col-span-5 pt-1 sm:pt-0">
            <LandingPhoneMockup />
          </div>
        </section>

        {/* 4 Core Capabilities */}
        <section
          aria-label="Core capabilities"
          className="grid grid-cols-1 sm:grid-cols-2 gap-4"
        >
          <CapabilityCard
            icon={<FolderTree className="h-5 w-5" />}
            title="Structured Directory"
            description="Organize every file inside a clean multi-level directory with custom folders tailored to your workflow."
          />
          <CapabilityCard
            icon={<Search className="h-5 w-5" />}
            title="Instant Lookup"
            description="Jump straight to any folder, note, or uploaded document by name, acronym, or file type from search."
          />
          <CapabilityCard
            icon={<LockKeyhole className="h-5 w-5" />}
            title="Encrypted on Your Device"
            description="Your files, folder names, and notes are sealed locally with your Master Passphrase and backed by an offline recovery key."
          />
          <CapabilityCard
            icon={<Smartphone className="h-5 w-5" />}
            title="Installable Mobile & Desktop App"
            description="Fast full-screen launch, thumb-friendly navigation, built-in Word editor, and reliable offline access."
          />
        </section>

        {/* How Your Privacy Works */}
        <section
          aria-label="Privacy protection pipeline"
          className="space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
              On-Device Privacy Architecture
            </h2>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent-tint)] border border-[var(--accent-tint-strong)] px-3 py-1 text-xs font-semibold text-[var(--accent-primary)]">
              <span className="h-2 w-2 rounded-full bg-[#0F766E] animate-pulse" />
              Active · Encrypted Before Sync
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Left Card: Client-Side Encryption Pipeline */}
            <Card surface="elevated" className="rounded-2xl">
              <CardContent className="p-5 sm:p-6 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-base sm:text-sm font-bold text-[var(--text-primary)]">
                    Local Protection Pipeline
                  </h3>
                  <Badge variant="blue">Private by Design</Badge>
                </div>

                <div className="grid grid-cols-2 sm:flex sm:items-center sm:justify-between gap-4 sm:gap-3 pt-1">
                  <PipelineNode
                    icon={<FileText className="h-5 w-5" />}
                    title="Your Document"
                    subtitle="PDF / Word"
                  />
                  <PipelineConnector />
                  <PipelineNode
                    icon={<KeyRound className="h-5 w-5" />}
                    title="Sealed Locally"
                    subtitle="Personal Key"
                    highlight
                  />
                  <PipelineConnector delayClass="[animation-delay:0.55s]" />
                  <PipelineNode
                    icon={<Lock className="h-5 w-5" />}
                    title="Private Package"
                    subtitle="Encrypted Data"
                  />
                  <PipelineConnector delayClass="[animation-delay:1.1s]" />
                  <PipelineNode
                    icon={<Database className="h-5 w-5" />}
                    title="Protected Sync"
                    subtitle="Cloud Backup"
                  />
                </div>

                <p className="text-[13px] sm:text-xs text-[var(--text-secondary)] leading-relaxed pt-2 border-t border-[var(--border-subtle)]">
                  Every document, title, and folder label is encrypted on your
                  device before it ever syncs—your passphrase never leaves your
                  browser.
                </p>
              </CardContent>
            </Card>

            {/* Right Card: Live Vault Overview */}
            <Card surface="elevated" className="rounded-2xl">
              <CardContent className="p-5 sm:p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-base sm:text-sm font-bold text-[var(--text-primary)]">
                    Vault Readiness &amp; Speed
                  </h3>
                  <Badge variant="success">Protection Active</Badge>
                </div>

                {/* Top Metrics + Activity Pulse */}
                <div className="grid grid-cols-3 gap-2 sm:gap-2.5">
                  <div className="rounded-xl bg-slate-50/90 border border-[var(--border-subtle)] p-2.5 sm:p-3 flex flex-col justify-between min-w-0">
                    <span className="text-[11px] font-medium text-[var(--text-muted)] flex items-center gap-1">
                      <Cpu className="h-3.5 w-3.5 text-[var(--accent-secondary)] shrink-0" />
                      <span className="truncate">Security</span>
                    </span>
                    <div
                      className="mt-2 flex items-end gap-[3px] sm:gap-1 h-7"
                      aria-hidden="true"
                    >
                      {WAVEFORM_HEIGHTS.map((height, idx) => (
                        <span
                          key={idx}
                          style={{
                            height: `${height}%`,
                            animationDelay: `${idx * 0.1}s`,
                          }}
                          className="w-1 rounded-full bg-[var(--accent-secondary)] animate-waveform-bar"
                        />
                      ))}
                    </div>
                  </div>

                  <div className="rounded-xl bg-slate-50/90 border border-[var(--border-subtle)] p-2.5 sm:p-3 min-w-0">
                    <span className="text-[11px] font-medium text-[var(--text-muted)] flex items-center gap-1">
                      <Gauge className="h-3.5 w-3.5 text-[var(--accent-primary)] shrink-0" />
                      <span className="truncate">Instant Open</span>
                    </span>
                    <p className="mt-1.5 text-base font-bold text-[var(--accent-primary)] tabular-nums">
                      0.04s
                    </p>
                    <p className="text-[10px] text-[var(--text-muted)] truncate">
                      On-device unlock
                    </p>
                  </div>

                  <div className="rounded-xl bg-slate-50/90 border border-[var(--border-subtle)] p-2.5 sm:p-3 min-w-0">
                    <span className="text-[11px] font-medium text-[var(--text-muted)] flex items-center gap-1">
                      <WifiOff className="h-3.5 w-3.5 text-[var(--status-success)] shrink-0" />
                      <span className="truncate">Offline Ready</span>
                    </span>
                    <p className="mt-1.5 text-base font-bold text-[var(--status-success)] tabular-nums">
                      100%
                    </p>
                    <p className="text-[10px] text-[var(--text-muted)] truncate">
                      Works anywhere
                    </p>
                  </div>
                </div>

                {/* Sample Protected Records */}
                <div className="space-y-2">
                  <TelemetryRow
                    filename="dossier_04.pdf"
                    status="Encrypting on device..."
                    badge="Encrypted"
                    tone="blue"
                  />
                  <TelemetryRow
                    filename="meeting_notes.docx"
                    status="Protected · Synced safely"
                    badge="Secured"
                    tone="success"
                  />
                  <TelemetryRow
                    filename="biometric_unlock.key"
                    status="Fingerprint & Passkey Ready"
                    badge="Protected"
                    tone="navy"
                  />
                </div>
              </CardContent>
            </Card>
          </div>
        </section>
      </main>

      <footer className="border-t border-[var(--border-subtle)] bg-white/90 pb-safe">
        <div className="mx-auto max-w-5xl px-5 sm:px-6 py-5 space-y-3.5">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-1.5 text-xs text-[var(--text-muted)] text-center sm:text-left">
            <span>RAO VAULT · Secure Record Vault</span>
            <span>Encrypted on your device · Private by design</span>
          </div>
          <div className="border-t border-slate-200/70 pt-3.5 text-center">
            <p className="text-xs sm:text-[13px] font-medium text-slate-600">
              Developed with <span aria-hidden="true">💙</span> by{" "}
              <span className="font-semibold text-[#172B4D]">
                Sakshi Chavan
              </span>{" "}
              — Enjoy my first app!
            </p>
          </div>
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
    <Card surface="elevated" className="rounded-2xl">
      <CardContent className="p-5 sm:p-6 flex items-start gap-3.5">
        <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--accent-tint)] text-[var(--accent-primary)] shrink-0">
          {icon}
        </span>
        <div className="min-w-0">
          <h3 className="text-[15px] sm:text-sm font-semibold text-[var(--text-primary)]">
            {title}
          </h3>
          <p className="mt-1 text-[13.5px] sm:text-sm text-[var(--text-secondary)] leading-relaxed">
            {description}
          </p>
        </div>
      </CardContent>
    </Card>
  );
}

function PipelineNode({
  icon,
  title,
  subtitle,
  highlight = false,
}: {
  icon: React.ReactNode;
  title: string;
  subtitle: string;
  highlight?: boolean;
}) {
  return (
    <div className="flex flex-col items-center text-center min-w-[78px]">
      <span
        className={`flex h-12 w-12 items-center justify-center rounded-[14px] border transition-shadow ${
          highlight
            ? "bg-[#172B4D] text-[#F5D07A] border-[#172B4D] shadow-[var(--shadow-sm)]"
            : "bg-[var(--bg-surface)] text-[var(--accent-primary)] border-[var(--border-default)]"
        }`}
      >
        {icon}
      </span>
      <span className="mt-2 text-[11px] font-bold text-[var(--text-primary)] leading-tight">
        {title}
      </span>
      <span className="text-[10px] text-[var(--text-muted)]">{subtitle}</span>
    </div>
  );
}

function PipelineConnector({ delayClass = "" }: { delayClass?: string }) {
  return (
    <div
      aria-hidden="true"
      className="hidden sm:flex relative flex-1 h-0.5 bg-[var(--border-default)] items-center overflow-hidden rounded-full min-w-[20px]"
    >
      <span
        className={`h-1.5 w-1.5 rounded-full bg-[var(--accent-primary)] animate-pipeline-dot ${delayClass}`}
      />
    </div>
  );
}

function TelemetryRow({
  filename,
  status,
  badge,
  tone,
}: {
  filename: string;
  status: string;
  badge: string;
  tone: "blue" | "success" | "navy";
}) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-[var(--radius-sm)] bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-3 py-2">
      <div className="flex items-center gap-2 min-w-0">
        <ShieldCheck className="h-4 w-4 text-[var(--accent-primary)] shrink-0" />
        <span className="text-xs font-semibold text-[var(--text-primary)] truncate">
          {filename}
        </span>
        <span className="hidden sm:inline text-[11px] text-[var(--text-muted)] truncate">
          · {status}
        </span>
      </div>
      <Badge variant={tone}>{badge}</Badge>
    </div>
  );
}
