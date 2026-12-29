"use client";

import * as React from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Copy,
  Fingerprint,
  KeyRound,
  Lock,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Unlock,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { useVaultSession } from "@/components/crypto/VaultSessionProvider";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  useToast,
} from "@/components/ui";
import { passphraseSchema, recoverySchema } from "@/lib/validation/vault";

export default function SecurityPage() {
  const { pushToast } = useToast();
  const {
    user,
    vaultStatus,
    passkeySupported,
    hasPasskeyEnrolled,
    setupVault,
    unlockWithPassphrase,
    recoverWithKey,
    enrollPasskey,
    unlockWithPasskey,
    lockVault,
  } = useVaultSession();

  const [passphrase, setPassphrase] = React.useState("");
  const [confirmPassphrase, setConfirmPassphrase] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);

  const [generatedRecoveryKey, setGeneratedRecoveryKey] = React.useState<string | null>(null);
  const [showRecoveryForm, setShowRecoveryForm] = React.useState(false);
  const [recoveryInput, setRecoveryInput] = React.useState("");
  const [newPassphrase, setNewPassphrase] = React.useState("");
  const [recoveryError, setRecoveryError] = React.useState<string | null>(null);

  const handleSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const parsed = passphraseSchema.safeParse({ passphrase });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Invalid passphrase");
      return;
    }
    if (passphrase !== confirmPassphrase) {
      setError("Master passphrases do not match.");
      return;
    }

    setBusy(true);
    try {
      const recoveryKey = await setupVault(passphrase);
      setGeneratedRecoveryKey(recoveryKey);
      setPassphrase("");
      setConfirmPassphrase("");
      pushToast("Vault initialized & unlocked! Save your Recovery Key now.", "success");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to initialize vault.");
    } finally {
      setBusy(false);
    }
  };

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const parsed = passphraseSchema.safeParse({ passphrase });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Invalid passphrase");
      return;
    }

    setBusy(true);
    try {
      await unlockWithPassphrase(passphrase);
      setPassphrase("");
      pushToast("Vault unlocked — keys active in memory", "success");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to unlock vault.");
    } finally {
      setBusy(false);
    }
  };

  const handleRecovery = async (e: React.FormEvent) => {
    e.preventDefault();
    setRecoveryError(null);

    const parsed = recoverySchema.safeParse({
      recoveryKey: recoveryInput,
      newPassphrase,
    });
    if (!parsed.success) {
      setRecoveryError(parsed.error.issues[0]?.message ?? "Invalid recovery inputs.");
      return;
    }

    setBusy(true);
    try {
      await recoverWithKey(parsed.data.recoveryKey, parsed.data.newPassphrase);
      setRecoveryInput("");
      setNewPassphrase("");
      setShowRecoveryForm(false);
      pushToast("Passphrase reset using Recovery Key & vault unlocked", "success");
    } catch (err) {
      setRecoveryError(
        err instanceof Error ? err.message : "Recovery failed. Verify your key."
      );
    } finally {
      setBusy(false);
    }
  };

  const handlePasskeyUnlock = async () => {
    setBusy(true);
    try {
      await unlockWithPasskey();
      pushToast("Vault unlocked with device biometric passkey", "success");
    } catch (err) {
      pushToast(
        err instanceof Error ? err.message : "Biometric unlock failed",
        "warning"
      );
    } finally {
      setBusy(false);
    }
  };

  const handleEnrollPasskey = async () => {
    setBusy(true);
    try {
      await enrollPasskey();
      pushToast("Biometric passkey enrolled for quick device re-entry", "success");
    } catch (err) {
      pushToast(
        err instanceof Error ? err.message : "Passkey enrollment unavailable",
        "warning"
      );
    } finally {
      setBusy(false);
    }
  };

  const copyRecoveryKey = async () => {
    if (!generatedRecoveryKey) return;
    await navigator.clipboard.writeText(generatedRecoveryKey);
    pushToast("Recovery key copied — store it offline in a safe place", "info");
  };

  const unlocked = vaultStatus === "unlocked";

  return (
    <AppShell
      title="Vault Security"
      subtitle="Client-Side PBKDF2 + AES-256-GCM Encryption"
    >
      <div className="space-y-4">
        {!user && vaultStatus === "signed_out" && (
          <Card surface="tint">
            <CardContent className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <p className="text-sm font-medium text-[var(--text-primary)]">
                Sign in to your account to configure or unlock your encrypted vault.
              </p>
              <Link
                href="/login"
                className="inline-flex items-center justify-center min-h-10 px-4 rounded-[var(--radius-md)] bg-[var(--accent-primary)] text-white text-sm font-semibold"
              >
                Sign In
              </Link>
            </CardContent>
          </Card>
        )}

        {/* Newly Generated Recovery Key Reveal Card */}
        {generatedRecoveryKey && (
          <Card
            surface="elevated"
            className="border-[var(--status-warning-border)] bg-[var(--status-warning-bg)]"
          >
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-[var(--status-warning)]">
                <ShieldAlert className="h-5 w-5" />
                Save Your One-Time Recovery Key
              </CardTitle>
              <CardDescription className="text-[var(--text-primary)]">
                This key is shown once. Write it down or store it offline so you
                can restore your vault if you forget your Master Passphrase.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="rounded-[var(--radius-md)] bg-[var(--bg-canvas)] border border-[var(--status-warning-border)] p-3.5 font-mono text-sm font-bold tracking-wider text-center text-[var(--accent-primary)] select-all">
                {generatedRecoveryKey}
              </div>
              <div className="flex flex-col sm:flex-row gap-2.5">
                <Button variant="outline" className="flex-1 bg-[var(--bg-canvas)]" onClick={copyRecoveryKey}>
                  <Copy className="h-4 w-4" />
                  Copy Recovery Key
                </Button>
                <Button
                  variant="primary"
                  className="flex-1"
                  onClick={() => setGeneratedRecoveryKey(null)}
                >
                  <CheckCircle2 className="h-4 w-4" />
                  I Saved It Safely
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Main Vault Keyring Card */}
        <Card surface="elevated">
          <CardHeader className="flex flex-row items-center justify-between gap-3">
            <div>
              <CardTitle>
                {vaultStatus === "uninitialized"
                  ? "Initialize Master Passphrase"
                  : "Master Encryption Passphrase"}
              </CardTitle>
              <CardDescription>
                Derives your AES-256-GCM wrapping key via PBKDF2 (310,000 iterations). Never leaves your browser.
              </CardDescription>
            </div>
            <Badge
              variant={
                unlocked
                  ? "success"
                  : vaultStatus === "uninitialized"
                    ? "warning"
                    : "blue"
              }
            >
              {unlocked
                ? "Unlocked"
                : vaultStatus === "uninitialized"
                  ? "Setup Needed"
                  : "Locked"}
            </Badge>
          </CardHeader>

          <CardContent className="space-y-4">
            {unlocked ? (
              <div className="space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-[var(--radius-md)] bg-[var(--status-success-bg)] border border-[var(--status-success-border)] p-4">
                  <div className="flex items-center gap-3">
                    <Unlock className="h-5 w-5 text-[var(--status-success)] shrink-0" />
                    <p className="text-sm font-medium text-[var(--text-primary)]">
                      Data Encryption Key (DEK) active in browser memory.
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <Link
                      href="/vault"
                      className="inline-flex items-center justify-center min-h-10 px-4 rounded-[var(--radius-md)] bg-[var(--accent-primary)] text-white text-xs font-semibold"
                    >
                      Open Vault
                    </Link>
                    <Button variant="outline" size="sm" onClick={lockVault}>
                      <Lock className="h-3.5 w-3.5" />
                      Lock
                    </Button>
                  </div>
                </div>
              </div>
            ) : vaultStatus === "uninitialized" ? (
              <form onSubmit={handleSetup} className="space-y-3" noValidate>
                <Input
                  label="Create Master Passphrase"
                  type="password"
                  placeholder="Minimum 12 characters"
                  value={passphrase}
                  onChange={(e) => setPassphrase(e.target.value)}
                  leadingIcon={<KeyRound className="h-4 w-4" />}
                  required
                />
                <Input
                  label="Confirm Master Passphrase"
                  type="password"
                  placeholder="Re-enter master passphrase"
                  value={confirmPassphrase}
                  onChange={(e) => setConfirmPassphrase(e.target.value)}
                  leadingIcon={<KeyRound className="h-4 w-4" />}
                  error={error ?? undefined}
                  required
                />
                <Button type="submit" fullWidth isLoading={busy}>
                  <ShieldCheck className="h-4 w-4" />
                  Generate Vault Key &amp; Recovery Key
                </Button>
              </form>
            ) : vaultStatus === "locked" ? (
              <div className="space-y-4">
                <form onSubmit={handleUnlock} className="space-y-3" noValidate>
                  <Input
                    label="Master Passphrase"
                    type="password"
                    placeholder="Enter your master passphrase"
                    value={passphrase}
                    onChange={(e) => setPassphrase(e.target.value)}
                    leadingIcon={<KeyRound className="h-4 w-4" />}
                    error={error ?? undefined}
                    required
                  />
                  <div className="flex flex-col sm:flex-row gap-2.5">
                    <Button type="submit" className="flex-1" isLoading={busy}>
                      <ShieldCheck className="h-4 w-4" />
                      Unlock Vault
                    </Button>
                    {hasPasskeyEnrolled && passkeySupported && (
                      <Button
                        type="button"
                        variant="secondary"
                        className="flex-1"
                        onClick={handlePasskeyUnlock}
                        isLoading={busy}
                      >
                        <Fingerprint className="h-4 w-4" />
                        Biometric Unlock
                      </Button>
                    )}
                  </div>
                </form>

                <button
                  type="button"
                  onClick={() => setShowRecoveryForm((prev) => !prev)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--accent-secondary)] hover:text-[var(--accent-primary)] cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  {showRecoveryForm
                    ? "Hide Recovery Key restore"
                    : "Forgot Master Passphrase? Restore with Recovery Key"}
                </button>

                {showRecoveryForm && (
                  <form
                    onSubmit={handleRecovery}
                    className="rounded-[var(--radius-md)] bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-4 space-y-3"
                  >
                    <Input
                      label="Recovery Key"
                      placeholder="RAO-XXXX-XXXX-XXXX-XXXX-XXXX-XXXX"
                      value={recoveryInput}
                      onChange={(e) => setRecoveryInput(e.target.value.toUpperCase())}
                      className="font-mono text-xs"
                      required
                    />
                    <Input
                      label="New Master Passphrase"
                      type="password"
                      placeholder="Minimum 12 characters"
                      value={newPassphrase}
                      onChange={(e) => setNewPassphrase(e.target.value)}
                      error={recoveryError ?? undefined}
                      required
                    />
                    <Button type="submit" fullWidth isLoading={busy}>
                      Restore &amp; Reset Passphrase
                    </Button>
                  </form>
                )}
              </div>
            ) : null}
          </CardContent>
        </Card>

        {/* Biometric Passkey Quick Unlock */}
        <Card surface="muted">
          <CardContent className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-[var(--radius-md)] bg-[var(--accent-tint)] text-[var(--accent-primary)] shrink-0">
                <Fingerprint className="h-5 w-5" />
              </span>
              <div>
                <p className="text-sm font-semibold text-[var(--text-primary)]">
                  Android Passkey / Biometric Re-entry
                </p>
                <p className="text-xs text-[var(--text-secondary)]">
                  {passkeySupported
                    ? hasPasskeyEnrolled
                      ? "Passkey enrolled on this vault. Use Biometric Unlock whenever locked."
                      : "Enroll your Android fingerprint/face passkey (requires WebAuthn PRF support)."
                    : "WebAuthn passkeys are unavailable in this browser context."}
                </p>
              </div>
            </div>
            <Button
              variant={hasPasskeyEnrolled ? "secondary" : "outline"}
              size="sm"
              disabled={!unlocked || !passkeySupported || busy}
              onClick={handleEnrollPasskey}
            >
              {hasPasskeyEnrolled ? "Re-enroll Passkey" : "Enroll Passkey"}
            </Button>
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
