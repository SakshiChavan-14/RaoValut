import type { ProformaPart, VaultRecordKind } from "@/types/vault";

const HANDOFF_PREFIX = "rao-editor-handoff:";

export interface EditorHandoffPayload {
  title: string;
  html: string;
  folderId: string;
  kind: VaultRecordKind;
  proformaPart?: ProformaPart;
  mimeType: string;
}

export function writeEditorHandoff(
  recordId: string,
  payload: EditorHandoffPayload
): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(
      `${HANDOFF_PREFIX}${recordId}`,
      JSON.stringify(payload)
    );
  } catch {
    // Ignore quota or private-mode sessionStorage errors gracefully
  }
}

export function consumeEditorHandoff(
  recordId: string
): EditorHandoffPayload | null {
  if (typeof window === "undefined") return null;
  const key = `${HANDOFF_PREFIX}${recordId}`;
  try {
    const raw = window.sessionStorage.getItem(key);
    if (!raw) return null;
    window.sessionStorage.removeItem(key);
    const parsed = JSON.parse(raw) as Partial<EditorHandoffPayload>;
    if (
      typeof parsed.title === "string" &&
      typeof parsed.html === "string" &&
      typeof parsed.folderId === "string" &&
      (parsed.kind === "proforma" || parsed.kind === "document") &&
      typeof parsed.mimeType === "string"
    ) {
      return {
        title: parsed.title,
        html: parsed.html,
        folderId: parsed.folderId,
        kind: parsed.kind,
        proformaPart: parsed.proformaPart,
        mimeType: parsed.mimeType,
      };
    }
    return null;
  } catch {
    try {
      window.sessionStorage.removeItem(key);
    } catch {
      // Ignore cleanup error
    }
    return null;
  }
}

export function clearAllEditorHandoffs(): void {
  if (typeof window === "undefined") return;
  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < window.sessionStorage.length; i += 1) {
      const k = window.sessionStorage.key(i);
      if (k && k.startsWith(HANDOFF_PREFIX)) {
        keysToRemove.push(k);
      }
    }
    for (const k of keysToRemove) {
      window.sessionStorage.removeItem(k);
    }
  } catch {
    // Ignore sessionStorage errors
  }
}
