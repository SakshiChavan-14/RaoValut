"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, Lock, ShieldAlert, ShieldCheck } from "lucide-react";
import { BrandMark } from "@/components/layout/BrandMark";
import {
  Button,
  Card,
  CardContent,
  Input,
  VaultCycleLoader,
  useToast,
} from "@/components/ui";
import { createClient, hasSupabaseEnv } from "@/lib/supabase/client";
import { resetPasswordSchema } from "@/lib/validation/vault";

export default function ResetPasswordPage() {
  const router = useRouter();
  const { pushToast } = useToast();

  const [checkingSession, setCheckingSession] = React.useState(true);
  const [hasSession, setHasSession] = React.useState(false);

  const [password, setPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");
  const [showPassword, setShowPassword] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(false);

  React.useEffect(() => {
    if (!hasSupabaseEnv()) {
      setCheckingSession(false);
      setHasSession(false);
      return;
    }

    const supabase = createClient();
    let mounted = true;

    supabase.auth
      .getUser()
      .then(({ data }) => {
        if (!mounted) return;
        setHasSession(Boolean(data.user));
        setCheckingSession(false);
      })
      .catch(() => {
        if (!mounted) return;
        setHasSession(false);
        setCheckingSession(false);
      });

    return () => {
      mounted = false;
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const parsed = resetPasswordSchema.safeParse({ password, confirmPassword });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Check your new password.");
      return;
    }

    if (!hasSupabaseEnv()) {
      setError("Supabase environment variables are not configured.");
      return;
    }

    setLoading(true);
    try {
      const supabase = createClient();
      const { error: updateError } = await supabase.auth.updateUser({
        password: parsed.data.password,
      });

      if (updateError) {
        setError(updateError.message);
        return;
      }

      pushToast("Account password updated — redirecting to Vault", "success");
      router.push("/vault");
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to update account password."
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
            {checkingSession ? (
              <VaultCycleLoader
                label="Verifying recovery link..."
                className="py-6"
              />
            ) : !hasSession ? (
              <div className="text-center space-y-4 py-2">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[var(--status-warning-bg)] text-[var(--status-warning)]">
                  <ShieldAlert className="h-6 w-6" />
                </div>
                <h1 className="text-xl font-bold text-[var(--text-primary)]">
                  Verification link required
                </h1>
                <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                  This password reset link is invalid or has expired. Request a
                  new verification link to continue.
                </p>
                <Link
                  href="/forgot-password"
                  className="inline-flex items-center justify-center min-h-11 px-5 rounded-[var(--radius-md)] bg-[var(--accent-primary)] text-white text-sm font-semibold w-full"
                >
                  Request New Reset Link
                </Link>
              </div>
            ) : (
              <>
                <div>
                  <h1 className="text-xl font-bold tracking-tight text-[var(--text-primary)]">
                    Set new account password
                  </h1>
                  <p className="mt-1 text-sm text-[var(--text-secondary)]">
                    Choose a strong sign-in password for your Supabase account.
                    Your Vault Master Passphrase remains unchanged.
                  </p>
                </div>

                <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                  <Input
                    label="New Account Password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="new-password"
                    placeholder="Minimum 10 characters"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    leadingIcon={<Lock className="h-4 w-4" />}
                    trailingAction={
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? "Hide password" : "Show password"}
                        className="p-1.5 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                      >
                        {showPassword ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </button>
                    }
                    required
                  />

                  <Input
                    label="Confirm New Password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="new-password"
                    placeholder="Re-enter new account password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    leadingIcon={<Lock className="h-4 w-4" />}
                    error={error ?? undefined}
                    required
                  />

                  <Button type="submit" fullWidth isLoading={loading}>
                    <ShieldCheck className="h-4 w-4" />
                    Update Password &amp; Open Vault
                  </Button>
                </form>
              </>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
