"use client";

import * as React from "react";

/**
 * Redirects Supabase hash-fragment recovery links (#access_token=... or type=recovery)
 * that fall back to the root URL straight to /reset-password with the hash intact.
 */
export function LandingRecoveryRedirect() {
  React.useEffect(() => {
    const hash = window.location.hash;
    if (!hash) return;

    const hashParams = new URLSearchParams(
      hash.startsWith("#") ? hash.slice(1) : hash
    );
    const type = hashParams.get("type");
    const hasAccessToken = hashParams.has("access_token");

    if (type === "recovery" || hasAccessToken) {
      window.location.replace(`/reset-password${hash}`);
    }
  }, []);

  return null;
}
