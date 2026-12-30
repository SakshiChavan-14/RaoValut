"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, CheckCircle2, Eye, EyeOff, Lock, Mail, User } from "lucide-react";
import { Badge, Button, Input, useToast } from "@/components/ui";
import { createClient, hasSupabaseEnv } from "@/lib/supabase/client";
import { signupSchema } from "@/lib/validation/vault";

export default function SignupPage() {
  const router = useRouter();
  const { pushToast } = useToast();

  const [fullName, setFullName] = React.useState("");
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

    const parsed = signupSchema.safeParse({
      fullName: fullName || undefined,
      email,
      password,
      confirmPassword,
    });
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
      const origin =
        typeof window !== "undefined"
          ? window.location.origin
          : process.env.NEXT_PUBLIC_APP_URL ?? "";

      const { data, error: authError } = await supabase.auth.signUp({
        email: parsed.data.email,
        password: parsed.data.password,
        options: {
          emailRedirectTo: `${origin}/auth/callback?next=/security`,
          ...(parsed.data.fullName
            ? { data: { full_name: parsed.data.fullName } }
            : {}),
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

  if (pendingVerification) {
    return (
      <div className="space-y-6 text-center py-4">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[var(--status-success-bg)] text-[var(--status-success)]">
          <CheckCircle2 className="h-7 w-7" />
        </div>
        <div className="space-y-2">
          <Badge variant="success">Step 1 Complete</Badge>
          <h1 className="text-2xl font-bold text-[var(--accent-primary)]">
            Confirm your email
          </h1>
          <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
            We sent a confirmation link to <strong>{email}</strong>. Open the
            link to activate your session and configure your Master Passphrase.
          </p>
        </div>
        <Link
          href="/login"
          className="inline-flex items-center justify-center min-h-12 px-5 rounded-[var(--radius-md)] bg-[var(--accent-primary)] text-white text-sm font-semibold w-full"
        >
          Back to Sign In
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="space-y-2.5">
        <Badge variant="blue">Step 1 of 2 · Account Setup</Badge>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--accent-primary)]">
          Create private account
        </h1>
        <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
          Step 1 sets your login credentials. Step 2 establishes your
          client-side Master Passphrase and offline Recovery Key.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5" noValidate>
        <Input
          label="Full Name (Optional)"
          type="text"
          autoComplete="name"
          placeholder="e.g., Dr. R. Sharma"
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          leadingIcon={<User className="h-4 w-4" />}
        />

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

        <Button type="submit" fullWidth size="lg" isLoading={loading}>
          Create Account
          <ArrowRight className="h-4 w-4" />
        </Button>
      </form>

      <div className="pt-4 border-t border-[var(--border-subtle)] text-center text-sm text-[var(--text-secondary)]">
        Already have an account?{" "}
        <Link
          href="/login"
          className="font-semibold text-[var(--accent-primary)] hover:underline"
        >
          Sign in
        </Link>
      </div>
    </div>
  );
}
