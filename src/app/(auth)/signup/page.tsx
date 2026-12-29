"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, Eye, EyeOff, Lock, Mail } from "lucide-react";
import { BrandMark } from "@/components/layout/BrandMark";
import { Button, Card, CardContent, Input, useToast } from "@/components/ui";
import { createClient, hasSupabaseEnv } from "@/lib/supabase/client";
import { signupSchema } from "@/lib/validation/vault";

export default function SignupPage() {
  const router = useRouter();
  const { pushToast } = useToast();

  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");
  const [showPassword, setShowPassword] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [pendingVerification, setPendingVerification] = React.useState(false);
  const [loading, setLoading] = React.useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const parsed = signupSchema.safeParse({ email, password, confirmPassword });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Check your details.");
      return;
    }

    if (!hasSupabaseEnv()) {
      setError("Supabase environment variables are not configured.");
      return;
    }

    setLoading(true);
    try {
      const supabase = createClient();
      const { data, error: authError } = await supabase.auth.signUp({
        email: parsed.data.email,
        password: parsed.data.password,
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback?next=/security`,
        },
      });

      if (authError) {
        setError(authError.message);
        return;
      }

      if (data.session) {
        pushToast("Account created — set up your Master Passphrase next", "success");
        router.push("/security");
        router.refresh();
      } else {
        setPendingVerification(true);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to create account.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-dvh bg-[var(--bg-surface)] flex flex-col justify-center px-4 py-8 pt-safe pb-safe">
      <div className="mx-auto w-full max-w-md space-y-6">
        <div className="flex justify-center">
          <Link href="/">
            <BrandMark />
          </Link>
        </div>

        <Card surface="elevated">
          <CardContent className="p-6 space-y-5">
            {pendingVerification ? (
              <div className="text-center space-y-4 py-2">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[var(--status-success-bg)] text-[var(--status-success)]">
                  <CheckCircle2 className="h-6 w-6" />
                </div>
                <h1 className="text-xl font-bold text-[var(--text-primary)]">
                  Confirm your email
                </h1>
                <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                  We sent a confirmation link to <strong>{email}</strong>. Open
                  the link to activate your session and configure your Master
                  Passphrase.
                </p>
                <Link
                  href="/login"
                  className="inline-flex items-center justify-center min-h-12 px-5 rounded-[var(--radius-md)] bg-[var(--accent-primary)] text-white text-sm font-semibold w-full"
                >
                  Back to Sign In
                </Link>
              </div>
            ) : (
              <>
                <div>
                  <h1 className="text-xl font-bold tracking-tight text-[var(--text-primary)]">
                    Create your RAO VAULT account
                  </h1>
                  <p className="mt-1 text-sm text-[var(--text-secondary)]">
                    Step 1 sets your login credentials. Step 2 establishes your
                    client-side Master Passphrase and Recovery Key.
                  </p>
                </div>

                <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                  <Input
                    label="Email Address"
                    type="email"
                    autoComplete="email"
                    placeholder="name@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    leadingIcon={<Mail className="h-4 w-4" />}
                    required
                  />

                  <Input
                    label="Account Password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="new-password"
                    placeholder="Minimum 10 characters"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    leadingIcon={<Lock className="h-4 w-4" />}
                    helperText="Separate from your Master Encryption Passphrase."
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
                    label="Confirm Password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="new-password"
                    placeholder="Re-enter account password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    leadingIcon={<Lock className="h-4 w-4" />}
                    error={error ?? undefined}
                    required
                  />

                  <Button type="submit" fullWidth isLoading={loading}>
                    Create Account
                  </Button>
                </form>

                <div className="pt-2 border-t border-[var(--border-subtle)] text-center text-sm text-[var(--text-secondary)]">
                  Already have an account?{" "}
                  <Link
                    href="/login"
                    className="font-semibold text-[var(--accent-primary)] hover:underline"
                  >
                    Sign in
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
