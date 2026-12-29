"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, Mail, ShieldAlert } from "lucide-react";
import { Badge, Button, Input, useToast } from "@/components/ui";
import { createClient, hasSupabaseEnv } from "@/lib/supabase/client";
import { forgotPasswordSchema } from "@/lib/validation/vault";

export default function ForgotPasswordPage() {
  const { pushToast } = useToast();

  const [email, setEmail] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [sent, setSent] = React.useState(false);
  const [loading, setLoading] = React.useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const parsed = forgotPasswordSchema.safeParse({ email });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Enter a valid email address.");
      return;
    }

    if (!hasSupabaseEnv()) {
      setError("Supabase environment variables are not configured.");
      return;
    }

    setLoading(true);
    try {
      const supabase = createClient();
      const origin =
        typeof window !== "undefined"
          ? window.location.origin
          : process.env.NEXT_PUBLIC_APP_URL ?? "";

      const { error: resetError } = await supabase.auth.resetPasswordForEmail(
        parsed.data.email,
        {
          redirectTo: `${origin}/auth/callback?next=/reset-password`,
        }
      );

      if (resetError) {
        const isRateLimit =
          resetError.status === 429 || /rate limit/i.test(resetError.message);
        setError(
          isRateLimit
            ? "Too many verification emails requested. Please wait a minute and try again."
            : resetError.message
        );
        return;
      }

      setSent(true);
      pushToast("Password reset verification link sent", "success");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to send verification link."
      );
    } finally {
      setLoading(false);
    }
  };

  if (sent) {
    return (
      <div className="space-y-6 text-center py-2">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[var(--status-success-bg)] text-[var(--status-success)]">
          <CheckCircle2 className="h-7 w-7" />
        </div>

        <div className="space-y-2">
          <Badge variant="success">Verification Sent</Badge>
          <h1 className="text-2xl font-bold text-[var(--accent-primary)]">
            Check your email
          </h1>
          <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
            If an account exists for <strong>{email}</strong>, we sent a
            verification link to reset your account sign-in password.
          </p>
        </div>

        <div className="rounded-[var(--radius-md)] bg-[var(--status-warning-bg)] border border-[var(--status-warning-border)] p-4 text-left flex items-start gap-2.5">
          <ShieldAlert className="h-4 w-4 text-[var(--status-warning)] shrink-0 mt-0.5" />
          <p className="text-xs text-[var(--text-primary)] leading-relaxed">
            Resetting your account sign-in password does <strong>not</strong>{" "}
            alter your client-side Vault Master Passphrase.
          </p>
        </div>

        <div className="flex flex-col gap-2.5 pt-1">
          <Link
            href="/login"
            className="inline-flex items-center justify-center min-h-12 px-5 rounded-[var(--radius-md)] bg-[var(--accent-primary)] text-white text-sm font-semibold w-full"
          >
            Back to Sign In
          </Link>
          <button
            type="button"
            onClick={() => setSent(false)}
            className="text-xs font-semibold text-[var(--accent-secondary)] hover:text-[var(--accent-primary)] py-1.5 cursor-pointer"
          >
            Use a different email
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="space-y-2.5">
        <Badge variant="blue">Account Recovery</Badge>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--accent-primary)]">
          Reset account password
        </h1>
        <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
          Enter your account email to receive a Supabase verification link.
        </p>
      </div>

      <div className="rounded-[var(--radius-md)] bg-[var(--accent-tint)] border border-[var(--accent-tint-strong)] p-4 flex items-start gap-2.5">
        <ShieldAlert className="h-4 w-4 text-[var(--accent-primary)] shrink-0 mt-0.5" />
        <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
          This only resets your Supabase sign-in password—it does{" "}
          <strong>not</strong> change or reset your client-side Vault Master
          Passphrase.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5" noValidate>
        <Input
          label="Account Email"
          type="email"
          autoComplete="email"
          placeholder="name@example.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          leadingIcon={<Mail className="h-4 w-4" />}
          error={error ?? undefined}
          required
        />

        <Button type="submit" fullWidth size="lg" isLoading={loading}>
          Send Verification Link
        </Button>
      </form>

      <div className="pt-4 border-t border-[var(--border-subtle)] text-center">
        <Link
          href="/login"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--accent-secondary)] hover:text-[var(--accent-primary)]"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Sign In
        </Link>
      </div>
    </div>
  );
}
