"use client";

import type { User } from "@supabase/supabase-js";

export interface UserProfileInfo {
  fullName: string;
  displayName: string;
  firstName: string;
  email: string;
  initials: string;
  avatarUrl: string | null;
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
  const rawAvatarDataUrl =
    typeof meta.avatar_data_url === "string" && meta.avatar_data_url.trim()
      ? meta.avatar_data_url.trim()
      : typeof meta.avatar_url === "string" && meta.avatar_url.trim()
        ? meta.avatar_url.trim()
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
    avatarUrl: rawAvatarDataUrl,
  };
}

/**
 * Center-crops and resizes a selected image client-side to a 160x160 JPEG
 * data URL so it fits cleanly inside Supabase Auth user_metadata.
 */
export async function resizeImageToAvatarDataUrl(
  file: File,
  targetSize = 160,
  quality = 0.84
): Promise<string> {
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
    return canvas.toDataURL("image/jpeg", quality);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
