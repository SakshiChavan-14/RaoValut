"use client";

import * as React from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Copy,
  Fingerprint,
  KeyRound,
  Lock,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Trash2,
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
    rotatePassphraseFromUnlockedDek,
    resetVaultCompletely,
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

  const [rotatePassphrase, setRotatePassphrase] = React.useState("");
  const [rotateConfirmPassphrase, setRotateConfirmPassphrase] = React.useState("");
  const [regenerateRecovery, setRegenerateRecovery] = React.useState(false);
  const [rotateError, setRotateError] = React.useState<string | null>(null);

  const [showResetVault, setShowResetVault] = React.useState(false);
  const [resetConfirmText, setResetConfirmText] = React.useState("");
  const [resetError, setResetError] = React.useState<string | null>(null);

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

  const handleRotatePassphrase = async (e: React.FormEvent) => {
    e.preventDefault();
    setRotateError(null);

    const parsed = passphraseSchema.safeParse({ passphrase: rotatePassphrase });
    if (!parsed.success) {
      setRotateError(parsed.error.issues[0]?.message ?? "Invalid passphrase.");
      return;
    }
    if (rotatePassphrase !== rotateConfirmPassphrase) {
      setRotateError("New master passphrases do not match.");
      return;
    }

    setBusy(true);
    try {
      const nextRecovery = await rotatePassphraseFromUnlockedDek(
        rotatePassphrase,
        regenerateRecovery
      );
      setRotatePassphrase("");
      setRotateConfirmPassphrase("");
      setRegenerateRecovery(false);
      if (nextRecovery) {
        setGeneratedRecoveryKey(nextRecovery);
        pushToast(
          "Master Passphrase & Recovery Key updated! Save your new key now.",
          "success"
        );
      } else {
        pushToast(
          "Master Passphrase updated without altering encrypted records.",
          "success"
        );
      }
    } catch (err) {
      setRotateError(
        err instanceof Error
          ? err.message
          : "Unable to update Master Passphrase."
      );
    } finally {
      setBusy(false);
    }
  };

  const handleResetVault = async (e: React.FormEvent) => {
    e.preventDefault();
    setResetError(null);

    if (resetConfirmText.trim() !== "RESET VAULT") {
      setResetError('Type "RESET VAULT" exactly to confirm.');
      return;
    }

    setBusy(true);
    try {
      await resetVaultCompletely();
      setResetConfirmText("");
      setShowResetVault(false);
      setShowRecoveryForm(false);
      setError(null);
      pushToast(
        "Vault wiped cleanly. You can now initialize a new Master Passphrase.",
        "info"
      );
    } catch (err) {
      setResetError(
        err instanceof Error ? err.message : "Failed to reset vault."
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
                Your Master Passphrase protects every note, file, and folder on this device before syncing.
              </CardDescription>
            </div>
            {!unlocked && (
              <Badge
                variant={vaultStatus === "uninitialized" ? "warning" : "blue"}
              >
                {vaultStatus === "uninitialized" ? "Setup Needed" : "Locked"}
              </Badge>
            )}
          </CardHeader>

          <CardContent className="space-y-4">
            {unlocked ? (
              <div className="space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-[var(--radius-md)] bg-[var(--status-success-bg)] border border-[var(--status-success-border)] p-4">
                  <div className="flex items-center gap-3">
                    <Unlock className="h-5 w-5 text-[var(--status-success)] shrink-0" />
                    <p className="text-sm font-medium text-[var(--text-primary)]">
                      Vault Unlocked — End-to-End Encrypted. Your records are encrypted on this device before syncing.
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

                <details className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-3.5 py-2.5 text-xs text-[var(--text-secondary)]">
                  <summary className="font-semibold text-[var(--text-primary)] cursor-pointer select-none">
                    Technical Encryption Details
                  </summary>
                  <p className="mt-2 leading-relaxed text-[var(--text-muted)]">
                    AES-256-GCM · PBKDF2 (310,000 iterations) · Local DEK stored in memory for your active session and never transmitted to servers.
                  </p>
                </details>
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

                <div className="space-y-2.5 pt-2 border-t border-[var(--border-subtle)]">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                    3-Tier Recovery Options
                  </p>

                  {/* Tier 1: Biometric Passkey */}
                  <div className="rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                    <div className="flex items-start gap-2.5">
                      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[var(--accent-tint)] text-xs font-bold text-[var(--accent-primary)] shrink-0">
                        1
                      </span>
                      <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                        <span className="font-semibold text-[var(--text-primary)]">
                          Have your fingerprint / passkey?
                        </span>{" "}
                        {hasPasskeyEnrolled && passkeySupported
                          ? "Tap Biometric Unlock above, then set a new Master Passphrase right on this page without losing any data."
                          : "Use a previously enrolled biometric passkey device to unlock, then rotate your Master Passphrase right here."}
                      </p>
                    </div>
                    {hasPasskeyEnrolled && passkeySupported && (
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={handlePasskeyUnlock}
                        isLoading={busy}
                        className="shrink-0"
                      >
                        <Fingerprint className="h-3.5 w-3.5" />
                        Biometric Unlock
                      </Button>
                    )}
                  </div>

                  {/* Tier 2: Recovery Key */}
                  <div className="rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5 space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                      <div className="flex items-start gap-2.5">
                        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[var(--accent-tint)] text-xs font-bold text-[var(--accent-primary)] shrink-0">
                          2
                        </span>
                        <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                          <span className="font-semibold text-[var(--text-primary)]">
                            Have your Recovery Key?
                          </span>{" "}
                          Restore access and set a new Master Passphrase using your 24-character offline key.
                        </p>
                      </div>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setShowRecoveryForm((prev) => !prev)}
                        className="shrink-0"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        {showRecoveryForm ? "Hide Restore" : "Restore with Recovery Key"}
                      </Button>
                    </div>

                    {showRecoveryForm && (
                      <form
                        onSubmit={handleRecovery}
                        className="rounded-[var(--radius-md)] bg-[var(--bg-canvas)] border border-[var(--border-subtle)] p-4 space-y-3"
                      >
                        <Input
                          label="Recovery Key"
                          placeholder="RAO-XXXX-XXXX-XXXX-XXXX-XXXX-XXXX"
                          value={recoveryInput}
                          onChange={(e) => setRecoveryInput(e.target.value.toUpperCase())}
                          className="font-mono text-base sm:text-xs"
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

                  {/* Tier 3: Reset Vault & Start Fresh */}
                  <div className="rounded-[var(--radius-md)] border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)]/45 p-3.5 space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                      <div className="flex items-start gap-2.5">
                        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[var(--status-danger-bg)] border border-[var(--status-danger-border)] text-xs font-bold text-[var(--status-danger)] shrink-0">
                          3
                        </span>
                        <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                          <span className="font-semibold text-[var(--status-danger)]">
                            Lost Passphrase, Recovery Key, AND Biometric device?
                          </span>{" "}
                          Because RAO VAULT is zero-knowledge, inaccessible keys cannot be decrypted by the server. You can wipe the locked vault and start fresh.
                        </p>
                      </div>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setShowResetVault((prev) => !prev);
                          setResetError(null);
                        }}
                        className="shrink-0 border-[var(--status-danger-border)] text-[var(--status-danger)] hover:bg-[var(--status-danger-bg)]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        {showResetVault ? "Cancel Reset" : "Reset Vault & Start Fresh"}
                      </Button>
                    </div>

                    {showResetVault && (
                      <form
                        onSubmit={handleResetVault}
                        className="rounded-[var(--radius-md)] bg-[var(--bg-canvas)] border border-[var(--status-danger-border)] p-4 space-y-3"
                      >
                        <p className="text-xs font-medium text-[var(--status-danger)]">
                          This permanently deletes your locked keyring, encrypted folders, uploaded files, and notes so you can create a brand-new Master Passphrase.
                        </p>
                        <Input
                          label='Type "RESET VAULT" to confirm'
                          placeholder="RESET VAULT"
                          value={resetConfirmText}
                          onChange={(e) => setResetConfirmText(e.target.value)}
                          error={resetError ?? undefined}
                          required
                        />
                        <Button
                          type="submit"
                          variant="danger"
                          fullWidth
                          isLoading={busy}
                          disabled={resetConfirmText.trim() !== "RESET VAULT"}
                        >
                          <Trash2 className="h-4 w-4" />
                          Permanently Reset Vault &amp; Start Fresh
                        </Button>
                      </form>
                    )}
                  </div>
                </div>
              </div>
            ) : null}
          </CardContent>
        </Card>

        {/* Change / Reset Master Passphrase while Unlocked (e.g., via Biometric Unlock) */}
        {unlocked && (
          <Card surface="elevated">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <RefreshCw className="h-4 w-4 text-[var(--accent-primary)]" />
                Change / Reset Master Passphrase
              </CardTitle>
              <CardDescription>
                Since your vault is unlocked in memory (via Passphrase or Biometric Unlock), you can set a new Master Passphrase and optionally generate a fresh Recovery Key without touching any encrypted records.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleRotatePassphrase} className="space-y-3" noValidate>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <Input
                    label="New Master Passphrase"
                    type="password"
                    placeholder="Minimum 12 characters"
                    value={rotatePassphrase}
                    onChange={(e) => setRotatePassphrase(e.target.value)}
                    leadingIcon={<KeyRound className="h-4 w-4" />}
                    required
                  />
                  <Input
                    label="Confirm New Passphrase"
                    type="password"
                    placeholder="Re-enter new passphrase"
                    value={rotateConfirmPassphrase}
                    onChange={(e) => setRotateConfirmPassphrase(e.target.value)}
                    leadingIcon={<KeyRound className="h-4 w-4" />}
                    error={rotateError ?? undefined}
                    required
                  />
                </div>
                <label className="flex items-center gap-2.5 text-sm text-[var(--text-secondary)] cursor-pointer select-none pt-1">
                  <input
                    type="checkbox"
                    checked={regenerateRecovery}
                    onChange={(e) => setRegenerateRecovery(e.target.checked)}
                    className="h-4 w-4 rounded border-[var(--border-default)] accent-[var(--accent-primary)]"
                  />
                  <span>
                    Also generate a fresh 24-character Recovery Key (replaces old Recovery Key)
                  </span>
                </label>
                <Button type="submit" isLoading={busy}>
                  <ShieldCheck className="h-4 w-4" />
                  Save New Master Passphrase
                </Button>
              </form>
            </CardContent>
          </Card>
        )}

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
