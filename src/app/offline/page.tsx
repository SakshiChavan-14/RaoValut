"use client";

import Link from "next/link";
import { RefreshCw, ShieldAlert, WifiOff } from "lucide-react";
import { BrandMark } from "@/components/layout/BrandMark";
import { Button, Card, CardContent } from "@/components/ui";

export default function OfflinePage() {
  return (
    <div className="min-h-dvh bg-[var(--bg-surface)] flex flex-col justify-center px-4 py-8 pt-safe pb-safe">
      <div className="mx-auto w-full max-w-md space-y-6">
        <div className="flex justify-center">
          <BrandMark />
        </div>

        <Card surface="elevated">
          <CardContent className="p-6 text-center space-y-4">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[var(--accent-tint)] text-[var(--accent-primary)]">
              <WifiOff className="h-7 w-7" />
            </div>

            <div className="space-y-1.5">
              <h1 className="text-xl font-bold tracking-tight text-[var(--text-primary)]">
                You are offline
              </h1>
              <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                RAO VAULT does not cache encrypted vault records or authenticated
                API responses offline to protect your privacy.
              </p>
            </div>

            <div className="flex items-start gap-2.5 rounded-[var(--radius-md)] bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-3.5 text-left">
              <ShieldAlert className="h-4 w-4 text-[var(--accent-secondary)] shrink-0 mt-0.5" />
              <p className="text-xs text-[var(--text-secondary)]">
                Reconnect to Wi-Fi or mobile data, then retry to access your
                encrypted directory and Supabase session.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
              <Button
                fullWidth
                onClick={() => window.location.reload()}
              >
                <RefreshCw className="h-4 w-4" />
                Retry Connection
              </Button>
              <Link
                href="/vault"
                className="inline-flex items-center justify-center min-h-12 px-4 rounded-[var(--radius-md)] bg-[var(--bg-canvas)] border border-[var(--border-default)] text-[15px] font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-surface)] w-full"
              >
                Go to Vault
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
