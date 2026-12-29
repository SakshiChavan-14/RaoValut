"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, Lock, Mail } from "lucide-react";
import { BrandMark } from "@/components/layout/BrandMark";
import { Button, Card, CardContent, Input, useToast } from "@/components/ui";
import { createClient, hasSupabaseEnv } from "@/lib/supabase/client";
import { loginSchema } from "@/lib/validation/vault";

export default function LoginPage() {
  const router = useRouter();
  const { pushToast } = useToast();
  const passwordInputId = React.useId();

  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [showPassword, setShowPassword] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const parsed = loginSchema.safeParse({ email, password });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Check your credentials.");
      return;
    }

    if (!hasSupabaseEnv()) {
      setError("Supabase environment variables are not configured.");
      return;
    }

    setLoading(true);
    try {
      const supabase = createClient();
      const { error: authError } = await supabase.auth.signInWithPassword({
        email: parsed.data.email,
        password: parsed.data.password,
      });

      if (authError) {
        setError(authError.message);
        return;
      }

      const params = new URLSearchParams(window.location.search);
      const nextParam = params.get("next");
      const target =
        nextParam &&
        nextParam.startsWith("/") &&
        !nextParam.startsWith("//") &&
        !nextParam.startsWith("/\\")
          ? nextParam
          : "/vault";

      pushToast("Signed in — unlock your vault on Security or Vault", "success");
      router.push(target);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to sign in.");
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
            <div>
              <h1 className="text-xl font-bold tracking-tight text-[var(--text-primary)]">
                Sign in to RAO VAULT
              </h1>
              <p className="mt-1 text-sm text-[var(--text-secondary)]">
                Account sign-in authenticates your Supabase session. Your Master
                Passphrase unlocks encrypted keys separately.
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

              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor={passwordInputId}
                    className="block text-sm font-medium text-[var(--text-primary)]"
                  >
                    Account Password
                  </label>
                  <Link
                    href="/forgot-password"
                    className="text-xs font-semibold text-[var(--accent-secondary)] hover:text-[var(--accent-primary)] hover:underline"
                  >
                    Forgot password?
                  </Link>
                </div>
                <Input
                  id={passwordInputId}
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  placeholder="Enter your account password"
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
                  error={error ?? undefined}
                  required
                />
              </div>

              <Button type="submit" fullWidth isLoading={loading}>
                Sign In
              </Button>
            </form>

            <div className="pt-2 border-t border-[var(--border-subtle)] text-center text-sm text-[var(--text-secondary)]">
              Need a new vault account?{" "}
              <Link
                href="/signup"
                className="font-semibold text-[var(--accent-primary)] hover:underline"
              >
                Create account
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
