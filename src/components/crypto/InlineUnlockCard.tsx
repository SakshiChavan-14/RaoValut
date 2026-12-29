"use client";

import * as React from "react";
import Link from "next/link";
import {
  Eye,
  EyeOff,
  Fingerprint,
  KeyRound,
  Lock,
  RotateCcw,
  ShieldCheck,
} from "lucide-react";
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
import { passphraseSchema } from "@/lib/validation/vault";

export interface InlineUnlockCardProps {
  title?: string;
  description?: string;
}

/**
 * Reusable inline unlock card for locked sessions on /vault and /search.
 * Supports Master Passphrase decryption and one-tap WebAuthn Biometric Passkey unlock.
 */
export function InlineUnlockCard({
  title = "Vault Locked",
  description,
}: InlineUnlockCardProps) {
  const { pushToast } = useToast();
  const {
    rawFolderCount,
    passkeySupported,
    hasPasskeyEnrolled,
    unlockWithPassphrase,
    unlockWithPasskey,
  } = useVaultSession();

  const [passphrase, setPassphrase] = React.useState("");
  const [showPassphrase, setShowPassphrase] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);

  const defaultDescription =
    rawFolderCount > 0
      ? `Enter your Master Passphrase or Biometric Passkey to decrypt ${rawFolderCount} stored folders in memory.`
      : "Enter your Master Passphrase or Biometric Passkey to decrypt your vault in memory.";

  const handlePassphraseUnlock = async (e: React.FormEvent) => {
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

  const handlePasskeyUnlock = async () => {
    setError(null);
    setBusy(true);
    try {
      await unlockWithPasskey();
      pushToast("Vault unlocked with device biometric passkey", "success");
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Biometric unlock failed";
      setError(msg);
      pushToast(msg, "warning");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card surface="elevated">
      <CardHeader className="flex flex-row items-start justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <span className="flex h-10 w-10 items-center justify-center rounded-[var(--radius-md)] bg-[var(--accent-primary)] text-white shrink-0">
            <Lock className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <CardTitle>{title}</CardTitle>
            <CardDescription className="mt-0.5">
              {description ?? defaultDescription}
            </CardDescription>
          </div>
        </div>
        <Badge variant="blue" className="shrink-0">
          Locked
        </Badge>
      </CardHeader>

      <CardContent className="space-y-4">
        <form onSubmit={handlePassphraseUnlock} className="space-y-3" noValidate>
          <Input
            label="Master Passphrase"
            type={showPassphrase ? "text" : "password"}
            autoComplete="current-password"
            placeholder="Enter your master passphrase"
            value={passphrase}
            onChange={(e) => setPassphrase(e.target.value)}
            leadingIcon={<KeyRound className="h-4 w-4" />}
            trailingAction={
              <button
                type="button"
                onClick={() => setShowPassphrase((prev) => !prev)}
                aria-label={showPassphrase ? "Hide passphrase" : "Show passphrase"}
                className="p-1.5 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                {showPassphrase ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            }
            error={error ?? undefined}
            disabled={busy}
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

        <div className="pt-2 border-t border-[var(--border-subtle)] flex items-center justify-between gap-2">
          <Link
            href="/security"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--accent-secondary)] hover:text-[var(--accent-primary)]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Forgot passphrase? Restore or manage keys in Security
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}
