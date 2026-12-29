"use client";

import * as React from "react";
import { ToastProvider } from "@/components/ui/Toast";
import { PwaProvider } from "@/components/pwa/PwaProvider";
import { VaultSessionProvider } from "@/components/crypto/VaultSessionProvider";

export function AppProviders({ children }: { children: React.ReactNode }) {
  return (
    <ToastProvider>
      <PwaProvider>
        <VaultSessionProvider>{children}</VaultSessionProvider>
      </PwaProvider>
    </ToastProvider>
  );
}
