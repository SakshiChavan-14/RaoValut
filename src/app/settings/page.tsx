"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Camera,
  CheckCircle2,
  Download,
  LogOut,
  MoreVertical,
  RefreshCw,
  Save,
  Share,
  Smartphone,
  Trash2,
  UserCheck,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { usePwa } from "@/components/pwa/PwaProvider";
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
import { createClient, hasSupabaseEnv } from "@/lib/supabase/client";
import {
  clearCachedUserAvatar,
  getUserProfileInfo,
  resizeImageToAvatarBlob,
  useUserAvatarUrl,
} from "@/lib/utils/profile";

export default function SettingsPage() {
  const router = useRouter();
  const { pushToast } = useToast();
  const { user, vaultStatus, signOut } = useVaultSession();
  const {
    isOnline,
    isStandalone,
    canInstall,
    swStatus,
    updateAvailable,
    promptInstall,
    applyUpdate,
    checkForUpdates,
  } = usePwa();
  const [checkingUpdate, setCheckingUpdate] = React.useState(false);

  const profile = React.useMemo(() => getUserProfileInfo(user), [user]);
  const storedAvatarUrl = useUserAvatarUrl(user);
  const [displayName, setDisplayName] = React.useState(profile.fullName);
  const [pendingAvatarBlob, setPendingAvatarBlob] = React.useState<Blob | null>(
    null
  );
  const [pendingPreviewUrl, setPendingPreviewUrl] = React.useState<string | null>(
    null
  );
  const [removeAvatarRequested, setRemoveAvatarRequested] = React.useState(false);
  const [savingProfile, setSavingProfile] = React.useState(false);
  const [processingAvatar, setProcessingAvatar] = React.useState(false);
  const avatarInputRef = React.useRef<HTMLInputElement | null>(null);
  const pendingPreviewRef = React.useRef<string | null>(null);

  React.useEffect(() => {
    setDisplayName(profile.fullName);
  }, [profile.fullName]);

  React.useEffect(() => {
    return () => {
      if (pendingPreviewRef.current) {
        URL.revokeObjectURL(pendingPreviewRef.current);
      }
    };
  }, []);

  const displayedAvatarUrl = removeAvatarRequested
    ? null
    : (pendingPreviewUrl ?? storedAvatarUrl);

  const handleAvatarFileChange = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setProcessingAvatar(true);
    try {
      const resizedBlob = await resizeImageToAvatarBlob(file, 160, 0.84);
      if (pendingPreviewRef.current) {
        URL.revokeObjectURL(pendingPreviewRef.current);
      }
      const nextPreviewUrl = URL.createObjectURL(resizedBlob);
      pendingPreviewRef.current = nextPreviewUrl;
      setPendingAvatarBlob(resizedBlob);
      setPendingPreviewUrl(nextPreviewUrl);
      setRemoveAvatarRequested(false);
      pushToast('Photo compressed & ready — tap "Save Profile" to apply', "info");
    } catch (err) {
      pushToast(
        err instanceof Error ? err.message : "Unable to process profile photo.",
        "warning"
      );
    } finally {
      setProcessingAvatar(false);
    }
  };

  const handleRemoveAvatar = () => {
    if (pendingPreviewRef.current) {
      URL.revokeObjectURL(pendingPreviewRef.current);
      pendingPreviewRef.current = null;
    }
    setPendingAvatarBlob(null);
    setPendingPreviewUrl(null);
    setRemoveAvatarRequested(true);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !hasSupabaseEnv()) return;

    const trimmedName = displayName.trim();
    if (trimmedName.length > 80) {
      pushToast("Display name must be 80 characters or fewer.", "warning");
      return;
    }

    setSavingProfile(true);
    try {
      const supabase = createClient();
      let nextAvatarPath = profile.avatarPath;
      let nextAvatarUpdatedAt = profile.avatarUpdatedAt;

      if (pendingAvatarBlob) {
        const storagePath = `${user.id}/avatar.jpg`;
        const uploadBlob = new Blob([await pendingAvatarBlob.arrayBuffer()], {
          type: "application/octet-stream",
        });
        const { error: uploadError } = await supabase.storage
          .from("vault-files")
          .upload(storagePath, uploadBlob, {
            upsert: true,
            contentType: "application/octet-stream",
          });
        if (uploadError) throw uploadError;
        nextAvatarPath = storagePath;
        nextAvatarUpdatedAt = Date.now();
      } else if (removeAvatarRequested) {
        if (profile.avatarPath) {
          await supabase.storage
            .from("vault-files")
            .remove([profile.avatarPath]);
        }
        clearCachedUserAvatar(user.id);
        nextAvatarPath = null;
        nextAvatarUpdatedAt = Date.now();
      }

      const { error } = await supabase.auth.updateUser({
        data: {
          full_name: trimmedName,
          avatar_path: nextAvatarPath,
          avatar_updated_at: nextAvatarUpdatedAt,
          avatar_data_url: null,
        },
      });
      if (error) throw error;

      if (pendingPreviewRef.current) {
        URL.revokeObjectURL(pendingPreviewRef.current);
        pendingPreviewRef.current = null;
      }
      setPendingAvatarBlob(null);
      setPendingPreviewUrl(null);
      setRemoveAvatarRequested(false);
      pushToast("Profile updated", "success");
    } catch (err) {
      pushToast(
        err instanceof Error ? err.message : "Unable to save profile.",
        "warning"
      );
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSignOut = async () => {
    await signOut();
    pushToast("Signed out and cleared encryption keys from memory", "info");
    router.push("/login");
    router.refresh();
  };

  const handleInstallClick = async () => {
    const outcome = await promptInstall();
    if (outcome === "accepted") {
      pushToast("RAO VAULT installed to your home screen", "success");
    } else if (outcome === "dismissed") {
      pushToast("Install dismissed — you can install anytime from Chrome menu", "info");
    }
  };

  const handleUpdateCheck = async () => {
    setCheckingUpdate(true);
    try {
      await checkForUpdates();
      pushToast(
        updateAvailable
          ? "A new version is ready — tap Update App"
          : "You are running the latest version",
        "info"
      );
    } finally {
      setCheckingUpdate(false);
    }
  };

  return (
    <AppShell
      title="Settings"
      subtitle="Account session, PWA installation & vault preferences"
    >
      <div className="space-y-4">
        {/* User Profile Card */}
        {user && (
          <Card surface="elevated">
            <CardHeader>
              <CardTitle>User Profile</CardTitle>
              <CardDescription>
                Shown in your Vault greeting header. Stored privately in your encrypted vault.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSaveProfile} className="space-y-4">
                <div className="flex items-center gap-4">
                  <div className="relative h-18 w-18 rounded-full overflow-hidden border-2 border-[var(--border-subtle)] bg-[#172B4D] text-white flex items-center justify-center text-lg font-bold shrink-0 shadow-[var(--shadow-xs)]">
                    {displayedAvatarUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={displayedAvatarUrl}
                        alt={displayName || profile.displayName}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <span>{profile.initials}</span>
                    )}
                  </div>

                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        ref={avatarInputRef}
                        type="file"
                        accept="image/*"
                        onChange={handleAvatarFileChange}
                        className="sr-only"
                        aria-label="Upload profile photo"
                      />
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        isLoading={processingAvatar}
                        onClick={() => avatarInputRef.current?.click()}
                      >
                        <Camera className="h-3.5 w-3.5" />
                        {displayedAvatarUrl ? "Change Photo" : "Upload Photo"}
                      </Button>
                      {displayedAvatarUrl && (
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={handleRemoveAvatar}
                        >
                          <Trash2 className="h-3.5 w-3.5 text-[var(--status-danger)]" />
                          Remove
                        </Button>
                      )}
                    </div>
                    <p className="text-xs text-[var(--text-muted)]">
                      Stored privately in your encrypted vault.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <Input
                    label="Display Name"
                    placeholder="e.g., Dr. R. Sharma"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    maxLength={80}
                  />
                  <Input
                    label="Email Address"
                    value={profile.email}
                    readOnly
                    disabled
                  />
                </div>

                <div className="flex justify-end">
                  <Button type="submit" size="sm" isLoading={savingProfile}>
                    <Save className="h-3.5 w-3.5" />
                    Save Profile
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        )}

        {/* Account Session */}
        <Card surface="elevated">
          <CardHeader className="flex flex-row items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--accent-tint)] text-[var(--accent-primary)] shrink-0">
                <UserCheck className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <CardTitle className="truncate">
                  {user?.email ?? "Not signed in"}
                </CardTitle>
                <CardDescription>
                  Signed in · Active session · Vault state: {vaultStatus}
                </CardDescription>
              </div>
            </div>
            <Badge variant={user ? "success" : "blue"}>
              {user ? "Authenticated" : "Guest"}
            </Badge>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2.5">
            {user ? (
              <Button variant="outline" size="sm" onClick={handleSignOut}>
                <LogOut className="h-4 w-4" />
                Sign Out &amp; Lock Keys
              </Button>
            ) : (
              <Link
                href="/login"
                className="inline-flex items-center justify-center min-h-10 px-4 rounded-[var(--radius-md)] bg-[var(--accent-primary)] text-white text-sm font-semibold"
              >
                Sign In
              </Link>
            )}
          </CardContent>
        </Card>

        {/* Android Home Screen Installation & PWA Status */}
        <Card surface="elevated">
          <CardHeader className="flex flex-row items-start justify-between gap-3">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Smartphone className="h-4 w-4 text-[var(--accent-primary)]" />
                Install RAO VAULT on Android
              </CardTitle>
              <CardDescription>
                Launch in standalone full-screen mode directly from your Android home screen without an APK.
              </CardDescription>
            </div>
            <Badge variant={isStandalone ? "success" : "blue"}>
              {isStandalone ? "Installed App" : "Browser Mode"}
            </Badge>
          </CardHeader>

          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
              <div className="rounded-[var(--radius-md)] bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-3 flex items-center justify-between">
                <span className="text-[var(--text-muted)] font-medium">Display</span>
                <span className="font-semibold text-[var(--text-primary)]">
                  {isStandalone ? "Standalone" : "Browser Tab"}
                </span>
              </div>
              <div className="rounded-[var(--radius-md)] bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-3 flex items-center justify-between">
                <span className="text-[var(--text-muted)] font-medium">Service Worker</span>
                <span className="font-semibold text-[var(--text-primary)] capitalize">
                  {swStatus}
                </span>
              </div>
              <div className="rounded-[var(--radius-md)] bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-3 flex items-center justify-between">
                <span className="text-[var(--text-muted)] font-medium">Connection</span>
                <span className="font-semibold text-[var(--text-primary)]">
                  {isOnline ? "Online" : "Offline"}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap gap-2.5">
              {canInstall && (
                <Button variant="primary" onClick={handleInstallClick}>
                  <Download className="h-4 w-4" />
                  Install RAO VAULT App
                </Button>
              )}
              {updateAvailable ? (
                <Button variant="secondary" onClick={applyUpdate}>
                  <RefreshCw className="h-4 w-4" />
                  Apply Pending Update
                </Button>
              ) : (
                <Button
                  variant="outline"
                  size="sm"
                  isLoading={checkingUpdate}
                  onClick={handleUpdateCheck}
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Check for App Updates
                </Button>
              )}
            </div>

            {!isStandalone && (
              <div className="rounded-[var(--radius-md)] bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-4 space-y-3">
                <p className="text-xs font-bold uppercase tracking-wider text-[var(--accent-primary)]">
                  Google Chrome on Android — Manual Install Steps
                </p>
                <ol className="space-y-2 text-sm text-[var(--text-secondary)]">
                  <li className="flex items-start gap-2.5">
                    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[var(--accent-primary)] text-white text-[11px] font-bold shrink-0 mt-0.5">
                      1
                    </span>
                    <span>
                      Open RAO VAULT in <strong>Google Chrome</strong> on your Android phone over HTTPS (or localhost tunnel).
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[var(--accent-primary)] text-white text-[11px] font-bold shrink-0 mt-0.5">
                      2
                    </span>
                    <span className="inline-flex flex-wrap items-center gap-1">
                      Tap Chrome&apos;s top-right menu
                      <MoreVertical className="h-3.5 w-3.5 inline text-[var(--text-primary)]" />
                      and select <strong>Add to Home screen</strong> (or <strong>Install app</strong>).
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[var(--accent-primary)] text-white text-[11px] font-bold shrink-0 mt-0.5">
                      3
                    </span>
                    <span>
                      Confirm <strong>Install</strong> to place the RAO VAULT icon on your Android launcher with standalone mode enabled.
                    </span>
                  </li>
                </ol>
                <div className="pt-2 border-t border-[var(--border-subtle)] flex items-start gap-2 text-xs text-[var(--text-muted)]">
                  <Share className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                  <span>
                    On iOS/iPadOS Safari: tap <strong>Share</strong> → <strong>Add to Home Screen</strong>.
                  </span>
                </div>
              </div>
            )}

            {isStandalone && (
              <div className="flex items-center gap-2 rounded-[var(--radius-md)] bg-[var(--status-success-bg)] border border-[var(--status-success-border)] px-3.5 py-2.5 text-xs font-semibold text-[var(--status-success)]">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>Running in installed standalone PWA mode.</span>
              </div>
            )}
          </CardContent>
        </Card>

        {/* About RAO VAULT */}
        <Card surface="elevated">
          <CardContent className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="space-y-0.5">
              <div className="flex items-center gap-2">
                <p className="text-sm font-bold text-[#172B4D]">About RAO VAULT</p>
                <Badge variant="navy">RAO VAULT · v1.0</Badge>
              </div>
              <p className="text-xs sm:text-[13px] font-medium text-slate-600 pt-0.5">
                Developed with <span aria-hidden="true">💙</span> by{" "}
                <span className="font-semibold text-[#172B4D]">
                  Sakshi Chavan
                </span>{" "}
                — Enjoy my first app!
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
