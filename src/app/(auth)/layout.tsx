import Link from "next/link";
import { ArrowLeft, Fingerprint, KeyRound, LockKeyhole } from "lucide-react";
import { BrandMark } from "@/components/layout/BrandMark";

const AUTH_HIGHLIGHTS = [
  {
    icon: LockKeyhole,
    title: "End-to-End Encrypted",
    description:
      "Every file, title, and note is encrypted on your device before it ever syncs.",
  },
  {
    icon: Fingerprint,
    title: "Biometric Quick Unlock",
    description:
      "Optional fingerprint or Face ID unlock paired with your private Master Passphrase.",
  },
  {
    icon: KeyRound,
    title: "Offline Recovery Key",
    description:
      "Restore access or reset your passphrase anytime using your 24-character backup key.",
  },
] as const;

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-dvh bg-[var(--bg-surface)] flex items-center justify-center px-4 py-6 sm:px-6 sm:py-12 pt-safe pb-safe">
      <div className="w-full max-w-5xl rounded-[24px] overflow-hidden border border-[var(--border-subtle)] bg-[var(--bg-canvas)] shadow-[var(--shadow-modal)] grid grid-cols-1 lg:grid-cols-12">
        {/* Left Executive Navy Showcase Panel (Desktop) */}
        <aside className="hidden lg:flex lg:col-span-5 flex-col justify-between bg-[#172B4D] text-white p-10 xl:p-12 relative overflow-hidden">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 -right-24 h-64 w-64 rounded-full bg-[#526D9A]/25 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-24 -left-24 h-64 w-64 rounded-full bg-[#F5D07A]/10 blur-3xl"
          />

          <div className="relative space-y-8">
            <Link href="/" className="inline-flex items-center gap-3 select-none">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/icons/icon-192x192.png"
                alt=""
                width={40}
                height={40}
                className="h-10 w-10 rounded-[11px] shadow-md object-cover shrink-0"
              />
              <div className="leading-none">
                <span className="block text-base font-bold tracking-[0.04em] text-white">
                  RAO VAULT
                </span>
                <span className="block mt-1 text-xs font-medium text-[#A8BEE0]">
                  Secure Record Vault
                </span>
              </div>
            </Link>

            <div className="space-y-3">
              <h2 className="text-2xl font-bold tracking-tight leading-snug text-white">
                Private by design, built for clarity.
              </h2>
              <p className="text-sm text-[#C7D6EE] leading-relaxed">
                Your account sign-in stays separate from your personal Master
                Passphrase for an extra layer of protection.
              </p>
            </div>

            <div className="space-y-4 pt-2">
              {AUTH_HIGHLIGHTS.map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.title}
                    className="flex items-start gap-3.5 rounded-[14px] bg-white/[0.06] border border-white/10 p-3.5"
                  >
                    <span className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-white/10 text-[#F5D07A] shrink-0">
                      <Icon className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-white">{item.title}</p>
                      <p className="mt-0.5 text-xs text-[#C7D6EE] leading-relaxed">
                        {item.description}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="relative pt-8 mt-8 border-t border-white/10 flex items-center justify-between gap-2 text-xs text-[#A8BEE0]">
            <span className="inline-flex items-center gap-2 font-medium">
              <span className="h-2 w-2 rounded-full bg-[#34D399] animate-pulse" />
              Private Session Ready
            </span>
            <span className="font-semibold text-white/80">End-to-End Encrypted</span>
          </div>
        </aside>

        {/* Right Spacious Form Column */}
        <div className="lg:col-span-7 flex flex-col justify-between p-6 sm:p-10 lg:p-12">
          {/* Mobile Brand Header + Back to Home */}
          <div className="flex items-center justify-between gap-3 pb-6 lg:pb-4">
            <Link href="/" className="lg:hidden">
              <BrandMark subtitle="Secure Record Vault" />
            </Link>
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--accent-primary)] transition-colors ml-auto lg:ml-0"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Home
            </Link>
          </div>

          <div className="max-w-md mx-auto w-full my-auto py-2">{children}</div>

          <p className="pt-6 text-center lg:text-left text-[11px] text-[var(--text-muted)]">
            Encrypted on your device before sync · Private by design
          </p>
        </div>
      </div>
    </div>
  );
}
