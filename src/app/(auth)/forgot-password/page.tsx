"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, Mail, ShieldAlert } from "lucide-react";
import { BrandMark } from "@/components/layout/BrandMark";
import { Button, Card, CardContent, Input, useToast } from "@/components/ui";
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
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(
        parsed.data.email,
        {
          redirectTo: `${window.location.origin}/auth/callback?next=/reset-password`,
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

  return (
    <div className="min-h-dvh bg-[var(--bg-surface)] flex flex-col justify-center px-4 py-8 pt-safe pb-safe">
      <div className="mx-auto w-full max-w-md space-y-6">
        <div className="flex justify-center">
          <Link href="/">
            <BrandMark subtitle="Secure Record Vault" />
          </Link>
        </div>

        <Card surface="elevated">
          <CardContent className="p-6 space-y-5">
            {sent ? (
              <div className="text-center space-y-4 py-2">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[var(--status-success-bg)] text-[var(--status-success)]">
                  <CheckCircle2 className="h-6 w-6" />
                </div>
                <h1 className="text-xl font-bold text-[var(--text-primary)]">
                  Check your email
                </h1>
                <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                  If an account exists for <strong>{email}</strong>, we sent a
                  verification link to reset your account sign-in password.
                </p>

                <div className="rounded-[var(--radius-md)] bg-[var(--status-warning-bg)] border border-[var(--status-warning-border)] p-3.5 text-left flex items-start gap-2.5">
                  <ShieldAlert className="h-4 w-4 text-[var(--status-warning)] shrink-0 mt-0.5" />
                  <p className="text-xs text-[var(--text-primary)] leading-relaxed">
                    Resetting your account sign-in password does{" "}
                    <strong>not</strong> alter your client-side Vault Master
                    Passphrase.
                  </p>
                </div>

                <div className="flex flex-col gap-2 pt-1">
                  <Link
                    href="/login"
                    className="inline-flex items-center justify-center min-h-11 px-5 rounded-[var(--radius-md)] bg-[var(--accent-primary)] text-white text-sm font-semibold w-full"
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
            ) : (
              <>
                <div>
                  <h1 className="text-xl font-bold tracking-tight text-[var(--text-primary)]">
                    Reset account password
                  </h1>
                  <p className="mt-1 text-sm text-[var(--text-secondary)]">
                    Enter your account email to receive a Supabase verification
                    link.
                  </p>
                </div>

                <div className="rounded-[var(--radius-md)] bg-[var(--accent-tint)] border border-[var(--accent-tint-strong)] p-3.5 flex items-start gap-2.5">
                  <ShieldAlert className="h-4 w-4 text-[var(--accent-primary)] shrink-0 mt-0.5" />
                  <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                    This only resets your Supabase login password—it does{" "}
                    <strong>not</strong> change or reset your client-side Vault
                    Master Passphrase.
                  </p>
                </div>

                <form onSubmit={handleSubmit} className="space-y-4" noValidate>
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

                  <Button type="submit" fullWidth isLoading={loading}>
                    Send Verification Link
                  </Button>
                </form>

                <div className="pt-2 border-t border-[var(--border-subtle)] text-center">
                  <Link
                    href="/login"
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--accent-secondary)] hover:text-[var(--accent-primary)]"
                  >
                    <ArrowLeft className="h-4 w-4" />
                    Back to Sign In
                  </Link>
                </div>
              </>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
