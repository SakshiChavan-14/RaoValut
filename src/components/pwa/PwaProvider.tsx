"use client";

import * as React from "react";
import { DownloadCloud, RefreshCw, WifiOff, X } from "lucide-react";
import { Button } from "@/components/ui/Button";

interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{
    outcome: "accepted" | "dismissed";
    platform: string;
  }>;
  prompt(): Promise<void>;
}

export type SwStatus = "checking" | "active" | "disabled" | "unsupported" | "error";

interface PwaContextValue {
  isOnline: boolean;
  isStandalone: boolean;
  canInstall: boolean;
  swStatus: SwStatus;
  updateAvailable: boolean;
  promptInstall: () => Promise<"accepted" | "dismissed" | "unavailable">;
  applyUpdate: () => void;
  checkForUpdates: () => Promise<void>;
}

const PwaContext = React.createContext<PwaContextValue | null>(null);

export function PwaProvider({ children }: { children: React.ReactNode }) {
  const [isOnline, setIsOnline] = React.useState(true);
  const [isStandalone, setIsStandalone] = React.useState(false);
  const [deferredPrompt, setDeferredPrompt] =
    React.useState<BeforeInstallPromptEvent | null>(null);
  const [swStatus, setSwStatus] = React.useState<SwStatus>("checking");
  const [waitingWorker, setWaitingWorker] = React.useState<ServiceWorker | null>(
    null
  );
  const [dismissedUpdateBanner, setDismissedUpdateBanner] = React.useState(false);
  const registrationRef = React.useRef<ServiceWorkerRegistration | null>(null);

  React.useEffect(() => {
    setIsOnline(navigator.onLine);

    const standaloneMatch =
      window.matchMedia("(display-mode: standalone)").matches ||
      (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
    setIsStandalone(standaloneMatch);

    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setDeferredPrompt(null);
      setIsStandalone(true);
    };

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    window.addEventListener("appinstalled", handleAppInstalled);

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
      window.removeEventListener("appinstalled", handleAppInstalled);
    };
  }, []);

  React.useEffect(() => {
    if (!("serviceWorker" in navigator)) {
      setSwStatus("unsupported");
      return;
    }

    // Never register a caching service worker in development; it caches unhashed
    // Webpack /_next/static/ chunks and causes module factory mismatches ("reading 'call'").
    if (process.env.NODE_ENV !== "production") {
      setSwStatus("disabled");
      navigator.serviceWorker
        .getRegistrations()
        .then((regs) => Promise.all(regs.map((reg) => reg.unregister())))
        .catch(() => undefined);
      if ("caches" in window) {
        caches
          .keys()
          .then((keys) =>
            Promise.all(
              keys
                .filter((key) => key.startsWith("rao-vault-shell-"))
                .map((key) => caches.delete(key))
            )
          )
          .catch(() => undefined);
      }
      return;
    }

    const hadController = Boolean(navigator.serviceWorker.controller);
    let reloading = false;
    const handleControllerChange = () => {
      if (!hadController || reloading) return;
      reloading = true;
      window.location.reload();
    };

    navigator.serviceWorker.addEventListener(
      "controllerchange",
      handleControllerChange
    );

    navigator.serviceWorker
      .register("/sw.js", { scope: "/" })
      .then((reg) => {
        registrationRef.current = reg;
        setSwStatus("active");

        if (reg.waiting) {
          setWaitingWorker(reg.waiting);
        }

        reg.addEventListener("updatefound", () => {
          const installing = reg.installing;
          if (!installing) return;

          installing.addEventListener("statechange", () => {
            if (
              installing.state === "installed" &&
              navigator.serviceWorker.controller
            ) {
              setWaitingWorker(installing);
              setDismissedUpdateBanner(false);
            }
          });
        });
      })
      .catch(() => {
        setSwStatus("error");
      });

    return () => {
      navigator.serviceWorker.removeEventListener(
        "controllerchange",
        handleControllerChange
      );
    };
  }, []);

  const promptInstall = React.useCallback(async () => {
    if (!deferredPrompt) return "unavailable";
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === "accepted") {
      setDeferredPrompt(null);
    }
    return outcome;
  }, [deferredPrompt]);

  const applyUpdate = React.useCallback(() => {
    if (!waitingWorker) return;
    waitingWorker.postMessage({ type: "SKIP_WAITING" });
  }, [waitingWorker]);

  const checkForUpdates = React.useCallback(async () => {
    await registrationRef.current?.update();
  }, []);

  const canInstall = Boolean(deferredPrompt) && !isStandalone;
  const updateAvailable = Boolean(waitingWorker);

  const value = React.useMemo<PwaContextValue>(
    () => ({
      isOnline,
      isStandalone,
      canInstall,
      swStatus,
      updateAvailable,
      promptInstall,
      applyUpdate,
      checkForUpdates,
    }),
    [
      isOnline,
      isStandalone,
      canInstall,
      swStatus,
      updateAvailable,
      promptInstall,
      applyUpdate,
      checkForUpdates,
    ]
  );

  return (
    <PwaContext.Provider value={value}>
      {!isOnline && (
        <div
          role="status"
          className="bg-[var(--status-warning-bg)] border-b border-[var(--status-warning-border)] px-4 py-2 text-xs font-semibold text-[var(--status-warning)] flex items-center justify-center gap-2"
        >
          <WifiOff className="h-3.5 w-3.5 shrink-0" />
          <span>Offline mode — encrypted remote sync paused until reconnected</span>
        </div>
      )}

      {children}

      {waitingWorker && !dismissedUpdateBanner && (
        <div
          role="status"
          aria-live="polite"
          className="fixed z-50 left-4 right-4 bottom-20 md:bottom-6 md:left-auto md:right-6 md:w-96 rounded-[var(--radius-lg)] bg-[var(--accent-primary)] text-white p-4 shadow-[var(--shadow-modal)] flex items-center gap-3 animate-sheet-up"
        >
          <DownloadCloud className="h-5 w-5 text-[#A8BEE0] shrink-0" />
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold">App update available</p>
            <p className="text-xs text-white/80">
              Reload to activate the latest RAO VAULT release.
            </p>
          </div>
          <Button
            size="sm"
            variant="secondary"
            onClick={applyUpdate}
            className="bg-white text-[var(--accent-primary)] hover:bg-white/90"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Update
          </Button>
          <button
            type="button"
            onClick={() => setDismissedUpdateBanner(true)}
            aria-label="Dismiss update banner"
            className="p-1 text-white/75 hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}
    </PwaContext.Provider>
  );
}

export function usePwa() {
  const ctx = React.useContext(PwaContext);
  if (!ctx) {
    throw new Error("usePwa must be used within PwaProvider");
  }
  return ctx;
}
