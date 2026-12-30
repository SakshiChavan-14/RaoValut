"use client";

import * as React from "react";
import type { User } from "@supabase/supabase-js";
import { createClient, hasSupabaseEnv } from "@/lib/supabase/client";

export interface UserProfileInfo {
  fullName: string;
  displayName: string;
  firstName: string;
  email: string;
  initials: string;
  avatarPath: string | null;
  avatarUpdatedAt: number | null;
}

interface CachedAvatarEntry {
  cacheKey: string;
  blobUrl: string;
}

const avatarUrlCache = new Map<string, CachedAvatarEntry>();

export function clearCachedUserAvatar(userId?: string): void {
  if (userId) {
    const existing = avatarUrlCache.get(userId);
    if (existing) {
      URL.revokeObjectURL(existing.blobUrl);
      avatarUrlCache.delete(userId);
    }
    return;
  }

  for (const entry of avatarUrlCache.values()) {
    URL.revokeObjectURL(entry.blobUrl);
  }
  avatarUrlCache.clear();
}

export function getTimeBasedGreeting(date: Date = new Date()): string {
  const hour = date.getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

export function getUserProfileInfo(user: User | null): UserProfileInfo {
  const meta = (user?.user_metadata ?? {}) as Record<string, unknown>;
  const rawFullName =
    typeof meta.full_name === "string" ? meta.full_name.trim() : "";
  const rawAvatarPath =
    typeof meta.avatar_path === "string" && meta.avatar_path.trim()
      ? meta.avatar_path.trim()
      : null;
  const rawAvatarUpdatedAt =
    typeof meta.avatar_updated_at === "number" &&
    Number.isFinite(meta.avatar_updated_at)
      ? meta.avatar_updated_at
      : null;

  const email = user?.email?.trim() ?? "";
  const emailHandle = email ? email.split("@")[0] ?? "" : "";

  const displayName = rawFullName || emailHandle || "Vault Member";
  const firstName =
    (rawFullName ? rawFullName.split(/\s+/)[0] : emailHandle) || "there";

  const words = displayName.split(/\s+/).filter(Boolean);
  let initials = "RV";
  if (words.length >= 2) {
    initials = `${words[0][0] ?? ""}${words[words.length - 1][0] ?? ""}`.toUpperCase();
  } else if (displayName.length >= 2) {
    initials = displayName.slice(0, 2).toUpperCase();
  } else if (displayName.length === 1) {
    initials = displayName.toUpperCase();
  }

  return {
    fullName: rawFullName,
    displayName,
    firstName,
    email,
    initials,
    avatarPath: rawAvatarPath,
    avatarUpdatedAt: rawAvatarUpdatedAt,
  };
}

/**
 * Center-crops and resizes a selected image client-side to a 160x160 JPEG Blob
 * suitable for storing inside the private vault-files Supabase Storage bucket.
 */
export async function resizeImageToAvatarBlob(
  file: File,
  targetSize = 160,
  quality = 0.84
): Promise<Blob> {
  if (!file.type.startsWith("image/")) {
    throw new Error("Select a valid image file (PNG, JPG, or WEBP).");
  }
  if (file.size > 10 * 1024 * 1024) {
    throw new Error("Image file is too large (max 10 MB before compression).");
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () =>
        reject(new Error("Unable to read image. Try a PNG or JPG file."));
      image.src = objectUrl;
    });

    const canvas = document.createElement("canvas");
    canvas.width = targetSize;
    canvas.height = targetSize;

    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("Browser canvas is unavailable for image resizing.");
    }

    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, targetSize, targetSize);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";

    const side = Math.min(img.width, img.height);
    const sx = Math.max(0, (img.width - side) / 2);
    const sy = Math.max(0, (img.height - side) / 2);

    ctx.drawImage(img, sx, sy, side, side, 0, 0, targetSize, targetSize);

    const blob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob((result) => resolve(result), "image/jpeg", quality);
    });
    if (!blob) {
      throw new Error("Failed to encode compressed JPEG avatar.");
    }
    return blob;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

/**
 * Downloads and caches the user's private avatar from vault-files into an
 * in-memory blob URL whenever user_metadata.avatar_path is configured.
 */
export function useUserAvatarUrl(user: User | null): string | null {
  const { avatarPath, avatarUpdatedAt } = getUserProfileInfo(user);
  const userId = user?.id ?? null;
  const cacheKey =
    userId && avatarPath ? `${avatarPath}:${avatarUpdatedAt ?? 0}` : null;

  const [avatarUrl, setAvatarUrl] = React.useState<string | null>(() => {
    if (!userId || !cacheKey) return null;
    const cached = avatarUrlCache.get(userId);
    return cached?.cacheKey === cacheKey ? cached.blobUrl : null;
  });

  React.useEffect(() => {
    if (!userId || !avatarPath || !cacheKey || !hasSupabaseEnv()) {
      if (userId && !avatarPath) {
        clearCachedUserAvatar(userId);
      }
      setAvatarUrl(null);
      return;
    }

    const cached = avatarUrlCache.get(userId);
    if (cached && cached.cacheKey === cacheKey) {
      setAvatarUrl(cached.blobUrl);
      return;
    }

    let cancelled = false;
    const supabase = createClient();

    supabase.storage
      .from("vault-files")
      .download(avatarPath)
      .then(async ({ data, error }) => {
        if (cancelled || error || !data) {
          if (!cancelled) setAvatarUrl(null);
          return;
        }
        const buffer = await data.arrayBuffer();
        if (cancelled) return;

        const jpegBlob = new Blob([buffer], { type: "image/jpeg" });
        const blobUrl = URL.createObjectURL(jpegBlob);

        const prev = avatarUrlCache.get(userId);
        if (prev && prev.blobUrl !== blobUrl) {
          URL.revokeObjectURL(prev.blobUrl);
        }
        avatarUrlCache.set(userId, { cacheKey, blobUrl });
        setAvatarUrl(blobUrl);
      })
      .catch(() => {
        if (!cancelled) setAvatarUrl(null);
      });

    return () => {
      cancelled = true;
    };
  }, [userId, avatarPath, cacheKey]);

  return avatarUrl;
}
