"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, Lock, ShieldAlert, ShieldCheck } from "lucide-react";
import {
  Badge,
  Button,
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
  const [sessionError, setSessionError] = React.useState<string | null>(null);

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

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (!mounted) return;
      if (
        event === "PASSWORD_RECOVERY" ||
        ((event === "SIGNED_IN" || event === "INITIAL_SESSION") &&
          Boolean(session?.user))
      ) {
        setHasSession(true);
        setSessionError(null);
        setCheckingSession(false);
      }
    });

    async function verifyRecoverySession() {
      try {
        // 1. Handle implicit hash-token recovery fragments (#access_token=...&type=recovery)
        const rawHash = window.location.hash.startsWith("#")
          ? window.location.hash.slice(1)
          : "";
        if (rawHash) {
          const hashParams = new URLSearchParams(rawHash);
          const hashError =
            hashParams.get("error_description") ?? hashParams.get("error");
          if (hashError) {
            window.history.replaceState(
              null,
              "",
              `${window.location.pathname}${window.location.search}`
            );
            if (mounted) {
              setSessionError(hashError);
              setHasSession(false);
              setCheckingSession(false);
            }
            return;
          }

          const accessToken = hashParams.get("access_token");
          const refreshToken = hashParams.get("refresh_token");
          if (accessToken && refreshToken) {
            const { data, error: setSessionErrorResult } =
              await supabase.auth.setSession({
                access_token: accessToken,
                refresh_token: refreshToken,
              });
            window.history.replaceState(
              null,
              "",
              `${window.location.pathname}${window.location.search}`
            );
            if (!mounted) return;
            if (!setSessionErrorResult && data.session?.user) {
              setHasSession(true);
              setCheckingSession(false);
              return;
            }
            if (setSessionErrorResult) {
              setSessionError(setSessionErrorResult.message);
            }
          }
        }

        // 2. Check existing PKCE session cookie exchanged by /auth/callback
        const { data: userData } = await supabase.auth.getUser();
        if (!mounted) return;
        if (userData.user) {
          setHasSession(true);
          setCheckingSession(false);
          return;
        }

        const { data: sessionData } = await supabase.auth.getSession();
        if (!mounted) return;
        setHasSession(Boolean(sessionData.session?.user));
      } catch {
        if (!mounted) return;
        setHasSession(false);
      } finally {
        if (mounted) {
          setCheckingSession(false);
        }
      }
    }

    void verifyRecoverySession();

    return () => {
      mounted = false;
      subscription.unsubscribe();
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

  if (checkingSession) {
    return (
      <VaultCycleLoader label="Verifying recovery link..." className="py-10" />
    );
  }

  if (!hasSession) {
    return (
      <div className="space-y-6 text-center py-2">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[var(--status-warning-bg)] text-[var(--status-warning)]">
          <ShieldAlert className="h-7 w-7" />
        </div>
        <div className="space-y-2">
          <Badge variant="warning">Session Required</Badge>
          <h1 className="text-2xl font-bold text-[var(--accent-primary)]">
            Verification link required
          </h1>
          <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
            {sessionError ??
              "This password reset link is invalid or has expired. Request a new verification link to continue."}
          </p>
        </div>
        <Link
          href="/forgot-password"
          className="inline-flex items-center justify-center min-h-12 px-5 rounded-[var(--radius-md)] bg-[var(--accent-primary)] text-white text-sm font-semibold w-full"
        >
          Request New Reset Link
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="space-y-2.5">
        <Badge variant="success">Verified Recovery Session</Badge>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--accent-primary)]">
          Set new account password
        </h1>
        <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
          Choose a strong sign-in password for your Supabase account. Your
          Vault Master Passphrase remains unchanged.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5" noValidate>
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

        <Button type="submit" fullWidth size="lg" isLoading={loading}>
          <ShieldCheck className="h-4 w-4" />
          Update Password &amp; Open Vault
        </Button>
      </form>
    </div>
  );
}
