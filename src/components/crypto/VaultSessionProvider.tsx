"use client";

import * as React from "react";
import type { User } from "@supabase/supabase-js";
import { createClient, hasSupabaseEnv } from "@/lib/supabase/client";
import type {
  VaultFolderRow,
  VaultKeyringRow,
  VaultRecordRow,
} from "@/lib/supabase/database.types";
import {
  createVaultKeyring,
  decryptBuffer,
  decryptString,
  DEFAULT_KDF_ITERATIONS,
  deriveWrappingKey,
  encryptBuffer,
  encryptString,
  exportRawDEK,
  fromBase64,
  generateRecoveryKey,
  importRawDEK,
  normalizeRecoveryKey,
  randomBytes,
  toBase64,
  unwrapDEK,
  wrapDEK,
} from "@/lib/crypto/vaultCrypto";
import {
  enrollPasskeyForVault,
  isPasskeySupported,
  unlockVaultWithPasskey,
} from "@/lib/crypto/passkey";
import { clearAllEditorHandoffs } from "@/lib/utils/editorHandoff";
import { clearCachedUserAvatar } from "@/lib/utils/profile";
import { buildIsoForDateKey, isValidDateKey } from "@/lib/utils/calendarDate";
import type {
  ProformaPart,
  SectionRoman,
  VaultFolder,
  VaultRecord,
} from "@/types/vault";

export type VaultStatus =
  | "loading"
  | "signed_out"
  | "uninitialized"
  | "locked"
  | "unlocked";

export type DecryptedRecordPayload =
  | {
      kind: "proforma";
      title: string;
      text: string;
      part: ProformaPart | null;
      mimeType: string;
    }
  | {
      kind: "document";
      title: string;
      mimeType: string;
      blob: Blob;
    };

interface VaultSessionContextValue {
  user: User | null;
  authLoading: boolean;
  vaultStatus: VaultStatus;
  keyring: VaultKeyringRow | null;
  folders: VaultFolder[];
  records: VaultRecord[];
  rawFolderCount: number;
  dataLoading: boolean;
  dataError: string | null;
  isKeyReady: boolean;
  passkeySupported: boolean;
  hasPasskeyEnrolled: boolean;
  setupVault: (passphrase: string) => Promise<string>;
  unlockWithPassphrase: (passphrase: string) => Promise<void>;
  recoverWithKey: (recoveryKey: string, newPassphrase: string) => Promise<void>;
  rotatePassphraseFromUnlockedDek: (
    newPassphrase: string,
    regenerateRecoveryKey?: boolean
  ) => Promise<string | null>;
  resetVaultCompletely: () => Promise<void>;
  enrollPasskey: () => Promise<void>;
  unlockWithPasskey: () => Promise<void>;
  lockVault: () => void;
  signOut: () => Promise<void>;
  refreshEncryptedData: () => Promise<void>;
  seedStandingOrderFolders: (
    templateFolders: VaultFolder[],
    onProgress?: (inserted: number, total: number) => void
  ) => Promise<number>;
  createCustomFolder: (input: {
    name: string;
    acronym?: string;
    section?: SectionRoman | "root";
    parentSection?: SectionRoman | "root";
    parentId?: string | null;
  }) => Promise<VaultFolder>;
  uploadEncryptedDocument: (input: {
    folderId: string;
    file: File;
    title?: string;
    targetDateKey?: string | null;
  }) => Promise<VaultRecord>;
  createEncryptedProforma: (input: {
    folderId: string;
    title: string;
    part?: ProformaPart | null;
    content: string;
    mimeType?: string;
    targetDateKey?: string | null;
  }) => Promise<VaultRecord>;
  moveRecordsToDate: (
    recordIds: string[],
    targetDateKey: string
  ) => Promise<void>;
  updateEncryptedRecordDocument: (input: {
    recordId: string;
    title: string;
    content: string;
    part?: ProformaPart | null;
    mimeType?: string;
  }) => Promise<VaultRecord>;
  decryptRecordContent: (recordId: string) => Promise<DecryptedRecordPayload>;
  decryptSingleRecordDirect: (recordId: string) => Promise<{
    record: VaultRecord;
    payload: DecryptedRecordPayload;
  }>;
  deleteRecord: (recordId: string) => Promise<void>;
}

const VaultSessionContext = React.createContext<VaultSessionContextValue | null>(
  null
);

const MAX_FILE_BYTES = 50 * 1024 * 1024; // 50 MB
const SESSION_DEK_STORAGE_KEY = "rao_vault_session_dek";

async function persistSessionDekForUser(
  userId: string,
  activeDek: CryptoKey
): Promise<void> {
  if (typeof window === "undefined") return;
  try {
    const rawKeyB64 = await exportRawDEK(activeDek);
    window.sessionStorage.setItem(
      SESSION_DEK_STORAGE_KEY,
      JSON.stringify({ userId, rawKeyB64 })
    );
  } catch {
    // Ignore sessionStorage errors (e.g., private browsing quota)
  }
}

async function restoreSessionDekForUser(
  userId: string
): Promise<CryptoKey | null> {
  if (typeof window === "undefined") return null;
  try {
    const stored = window.sessionStorage.getItem(SESSION_DEK_STORAGE_KEY);
    if (!stored) return null;
    const parsed = JSON.parse(stored) as {
      userId?: unknown;
      rawKeyB64?: unknown;
    };
    if (
      parsed?.userId !== userId ||
      typeof parsed?.rawKeyB64 !== "string" ||
      !parsed.rawKeyB64
    ) {
      window.sessionStorage.removeItem(SESSION_DEK_STORAGE_KEY);
      return null;
    }
    return await importRawDEK(parsed.rawKeyB64);
  } catch {
    try {
      window.sessionStorage.removeItem(SESSION_DEK_STORAGE_KEY);
    } catch {
      // Ignore
    }
    return null;
  }
}

function clearSessionDek(): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(SESSION_DEK_STORAGE_KEY);
  } catch {
    // Ignore
  }
}

export function VaultSessionProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [user, setUser] = React.useState<User | null>(null);
  const [authLoading, setAuthLoading] = React.useState(true);
  const [keyring, setKeyring] = React.useState<VaultKeyringRow | null>(null);
  const [dek, setDek] = React.useState<CryptoKey | null>(null);
  const dekRef = React.useRef<CryptoKey | null>(null);
  const updateActiveDek = React.useCallback((nextDek: CryptoKey | null) => {
    dekRef.current = nextDek;
    setDek(nextDek);
  }, []);
  const [vaultStatus, setVaultStatus] = React.useState<VaultStatus>("loading");

  const [rawFolders, setRawFolders] = React.useState<VaultFolderRow[]>([]);
  const [rawRecords, setRawRecords] = React.useState<VaultRecordRow[]>([]);
  const [folders, setFolders] = React.useState<VaultFolder[]>([]);
  const [records, setRecords] = React.useState<VaultRecord[]>([]);
  const [dataLoading, setDataLoading] = React.useState(false);
  const [dataError, setDataError] = React.useState<string | null>(null);
  const cleanedLegacyAvatarUserIdRef = React.useRef<string | null>(null);

  const stripLegacyAvatarDataUrl = React.useCallback((activeUser: User | null) => {
    if (!activeUser || !hasSupabaseEnv()) return;
    const meta = activeUser.user_metadata as Record<string, unknown> | undefined;
    if (!meta || meta.avatar_data_url === undefined || meta.avatar_data_url === null) {
      return;
    }
    if (cleanedLegacyAvatarUserIdRef.current === activeUser.id) {
      return;
    }
    cleanedLegacyAvatarUserIdRef.current = activeUser.id;
    const supabase = createClient();
    void supabase.auth.updateUser({
      data: { avatar_data_url: null },
    });
  }, []);
  const [passkeySupported, setPasskeySupported] = React.useState(false);

  React.useEffect(() => {
    setPasskeySupported(isPasskeySupported());
  }, []);

  const loadKeyringAndRawData = React.useCallback(async (activeUser: User) => {
    if (!hasSupabaseEnv()) return;
    const supabase = createClient();
    setDataLoading(true);
    setDataError(null);

    try {
      const [keyringRes, foldersRes, recordsRes] = await Promise.all([
        supabase
          .from("vault_keyrings")
          .select("*")
          .eq("user_id", activeUser.id)
          .maybeSingle(),
        supabase
          .from("vault_folders")
          .select("*")
          .eq("user_id", activeUser.id)
          .order("sort_order", { ascending: true }),
        supabase
          .from("vault_records")
          .select("*")
          .eq("user_id", activeUser.id)
          .order("updated_at", { ascending: false }),
      ]);

      if (keyringRes.error) throw keyringRes.error;
      if (foldersRes.error) throw foldersRes.error;
      if (recordsRes.error) throw recordsRes.error;

      const kr = (keyringRes.data as VaultKeyringRow | null) ?? null;
      setKeyring(kr);
      setRawFolders((foldersRes.data as VaultFolderRow[]) ?? []);
      setRawRecords((recordsRes.data as VaultRecordRow[]) ?? []);

      let activeDek = dekRef.current;
      if (!kr) {
        clearSessionDek();
        updateActiveDek(null);
        activeDek = null;
      } else if (!activeDek) {
        const restored = await restoreSessionDekForUser(activeUser.id);
        if (restored) {
          updateActiveDek(restored);
          activeDek = restored;
        }
      }

      setVaultStatus(() => {
        if (!kr) return "uninitialized";
        return activeDek ? "unlocked" : "locked";
      });
    } catch (err) {
      setDataError(
        err instanceof Error
          ? err.message
          : "Unable to load vault data from Supabase."
      );
    } finally {
      setDataLoading(false);
    }
  }, [updateActiveDek]);

  // Auth listener
  React.useEffect(() => {
    if (!hasSupabaseEnv()) {
      setAuthLoading(false);
      setVaultStatus("signed_out");
      return;
    }

    const supabase = createClient();
    let mounted = true;

    supabase.auth
      .getUser()
      .then(({ data }) => {
        if (!mounted) return;
        const currentUser = data.user ?? null;
        setUser(currentUser);
        setAuthLoading(false);
        if (currentUser) {
          stripLegacyAvatarDataUrl(currentUser);
          void loadKeyringAndRawData(currentUser);
        } else {
          setVaultStatus("signed_out");
        }
      })
      .catch(() => {
        if (!mounted) return;
        setAuthLoading(false);
        setVaultStatus("signed_out");
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      const nextUser = session?.user ?? null;
      setUser(nextUser);
      setAuthLoading(false);

      if (!nextUser) {
        clearSessionDek();
        updateActiveDek(null);
        setKeyring(null);
        setRawFolders([]);
        setRawRecords([]);
        setFolders([]);
        setRecords([]);
        setVaultStatus("signed_out");
      } else {
        stripLegacyAvatarDataUrl(nextUser);
        if (event !== "USER_UPDATED") {
          void loadKeyringAndRawData(nextUser);
        }
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [loadKeyringAndRawData, stripLegacyAvatarDataUrl, updateActiveDek]);

  // Decrypt metadata in memory whenever DEK or raw rows update
  React.useEffect(() => {
    if (!dek) {
      setFolders([]);
      setRecords([]);
      return;
    }

    let cancelled = false;

    async function decryptAll(activeKey: CryptoKey) {
      setDataLoading(true);
      try {
        const decryptedRecords: VaultRecord[] = await Promise.all(
          rawRecords.map(async (row) => {
            let title = "[Encrypted Record]";
            try {
              title = await decryptString(
                activeKey,
                row.encrypted_title,
                row.title_iv
              );
            } catch {
              // Keep fallback if row cannot be decrypted
            }

            return {
              id: row.id,
              folderId: row.folder_id,
              kind: row.kind,
              title,
              mimeType: row.mime_type,
              sizeBytes: row.size_bytes,
              proformaPart: row.proforma_part ?? undefined,
              createdAt: row.created_at,
              updatedAt: row.updated_at,
              encrypted: true,
            };
          })
        );

        const recordCountByFolder = new Map<string, number>();
        for (const rec of decryptedRecords) {
          recordCountByFolder.set(
            rec.folderId,
            (recordCountByFolder.get(rec.folderId) ?? 0) + 1
          );
        }

        const childCountByFolder = new Map<string, number>();
        for (const row of rawFolders) {
          if (row.parent_id) {
            childCountByFolder.set(
              row.parent_id,
              (childCountByFolder.get(row.parent_id) ?? 0) + 1
            );
          }
        }

        const decryptedFolders: VaultFolder[] = await Promise.all(
          rawFolders.map(async (row) => {
            let name = "[Encrypted Folder]";
            let acronym: string | null = null;
            try {
              name = await decryptString(activeKey, row.encrypted_name, row.name_iv);
              if (row.encrypted_acronym && row.acronym_iv) {
                acronym = await decryptString(
                  activeKey,
                  row.encrypted_acronym,
                  row.acronym_iv
                );
              }
            } catch {
              // Keep safe fallback label
            }

            return {
              id: row.id,
              parentId: row.parent_id,
              section: row.section,
              code: row.code,
              name,
              acronym,
              isCustom: row.is_custom,
              sortOrder: row.sort_order,
              itemCount: recordCountByFolder.get(row.id) ?? 0,
              childCount: childCountByFolder.get(row.id) ?? 0,
            };
          })
        );

        if (!cancelled) {
          setRecords(decryptedRecords);
          setFolders(decryptedFolders);
        }
      } finally {
        if (!cancelled) setDataLoading(false);
      }
    }

    void decryptAll(dek);
    return () => {
      cancelled = true;
    };
  }, [dek, rawFolders, rawRecords]);

  const setupVault = React.useCallback(
    async (passphrase: string): Promise<string> => {
      if (!user) throw new Error("Sign in before configuring your vault.");
      const supabase = createClient();

      const bundle = await createVaultKeyring(passphrase);
      const { data, error } = await supabase
        .from("vault_keyrings")
        .upsert(
          {
            user_id: user.id,
            kdf_salt: bundle.kdfSalt,
            kdf_iterations: bundle.kdfIterations,
            wrapped_dek_passphrase: bundle.wrappedDekPassphrase,
            passphrase_iv: bundle.passphraseIv,
            wrapped_dek_recovery: bundle.wrappedDekRecovery,
            recovery_iv: bundle.recoveryIv,
            recovery_salt: bundle.recoverySalt,
          },
          { onConflict: "user_id" }
        )
        .select("*")
        .single();

      if (error) throw error;

      setKeyring(data as VaultKeyringRow);
      updateActiveDek(bundle.dek);
      setVaultStatus("unlocked");
      await persistSessionDekForUser(user.id, bundle.dek);
      return bundle.recoveryKey;
    },
    [user, updateActiveDek]
  );

  const unlockWithPassphrase = React.useCallback(
    async (passphrase: string) => {
      if (!keyring) {
        throw new Error("Vault keyring is not initialized yet.");
      }

      try {
        const kek = await deriveWrappingKey(
          passphrase,
          fromBase64(keyring.kdf_salt),
          keyring.kdf_iterations
        );
        const unwrapped = await unwrapDEK(
          keyring.wrapped_dek_passphrase,
          keyring.passphrase_iv,
          kek
        );
        updateActiveDek(unwrapped);
        setVaultStatus("unlocked");
        if (user) {
          await persistSessionDekForUser(user.id, unwrapped);
        }
      } catch {
        throw new Error("Incorrect Master Passphrase. Unable to unwrap vault key.");
      }
    },
    [keyring, user, updateActiveDek]
  );

  const recoverWithKey = React.useCallback(
    async (recoveryKey: string, newPassphrase: string) => {
      if (!user || !keyring) {
        throw new Error("No keyring found for this account.");
      }
      const supabase = createClient();

      let unwrappedDek: CryptoKey;
      try {
        const recoveryKek = await deriveWrappingKey(
          normalizeRecoveryKey(recoveryKey),
          fromBase64(keyring.recovery_salt),
          keyring.kdf_iterations
        );
        unwrappedDek = await unwrapDEK(
          keyring.wrapped_dek_recovery,
          keyring.recovery_iv,
          recoveryKek
        );
      } catch {
        throw new Error("Invalid Recovery Key. Check every group and try again.");
      }

      const newSalt = randomBytes(16);
      const newPassphraseKek = await deriveWrappingKey(
        newPassphrase,
        newSalt,
        DEFAULT_KDF_ITERATIONS
      );
      const rewrapped = await wrapDEK(unwrappedDek, newPassphraseKek);

      const { data, error } = await supabase
        .from("vault_keyrings")
        .update({
          kdf_salt: toBase64(newSalt),
          kdf_iterations: DEFAULT_KDF_ITERATIONS,
          wrapped_dek_passphrase: rewrapped.wrappedKey,
          passphrase_iv: rewrapped.iv,
        })
        .eq("user_id", user.id)
        .select("*")
        .single();

      if (error) throw error;

      setKeyring(data as VaultKeyringRow);
      updateActiveDek(unwrappedDek);
      setVaultStatus("unlocked");
      await persistSessionDekForUser(user.id, unwrappedDek);
    },
    [user, keyring, updateActiveDek]
  );

  const rotatePassphraseFromUnlockedDek = React.useCallback(
    async (
      newPassphrase: string,
      regenerateRecoveryKey = false
    ): Promise<string | null> => {
      if (!user || !dek || !keyring) {
        throw new Error(
          "Unlock your vault first before changing your Master Passphrase."
        );
      }

      const supabase = createClient();
      const newSalt = randomBytes(16);
      const newPassphraseKek = await deriveWrappingKey(
        newPassphrase,
        newSalt,
        DEFAULT_KDF_ITERATIONS
      );
      const rewrapped = await wrapDEK(dek, newPassphraseKek);

      const updates: {
        kdf_salt: string;
        kdf_iterations: number;
        wrapped_dek_passphrase: string;
        passphrase_iv: string;
        recovery_salt?: string;
        wrapped_dek_recovery?: string;
        recovery_iv?: string;
      } = {
        kdf_salt: toBase64(newSalt),
        kdf_iterations: DEFAULT_KDF_ITERATIONS,
        wrapped_dek_passphrase: rewrapped.wrappedKey,
        passphrase_iv: rewrapped.iv,
      };

      let nextRecoveryKey: string | null = null;
      if (regenerateRecoveryKey) {
        nextRecoveryKey = generateRecoveryKey();
        const newRecoverySalt = randomBytes(16);
        const recoveryKek = await deriveWrappingKey(
          normalizeRecoveryKey(nextRecoveryKey),
          newRecoverySalt,
          DEFAULT_KDF_ITERATIONS
        );
        const wrappedRecovery = await wrapDEK(dek, recoveryKek);
        updates.recovery_salt = toBase64(newRecoverySalt);
        updates.wrapped_dek_recovery = wrappedRecovery.wrappedKey;
        updates.recovery_iv = wrappedRecovery.iv;
      }

      const { data, error } = await supabase
        .from("vault_keyrings")
        .update(updates)
        .eq("user_id", user.id)
        .select("*")
        .single();

      if (error) throw error;

      setKeyring(data as VaultKeyringRow);
      return nextRecoveryKey;
    },
    [user, dek, keyring]
  );

  const resetVaultCompletely = React.useCallback(async () => {
    if (!user) {
      throw new Error("Sign in to reset your vault.");
    }

    const supabase = createClient();
    const { data: recRows, error: recQueryError } = await supabase
      .from("vault_records")
      .select("storage_path")
      .eq("user_id", user.id);

    if (recQueryError) throw recQueryError;

    const storagePaths = ((recRows ?? []) as Array<{ storage_path: string | null }>)
      .map((r) => r.storage_path)
      .filter((p): p is string => Boolean(p));

    for (let i = 0; i < storagePaths.length; i += 100) {
      const batch = storagePaths.slice(i, i + 100);
      const { error: storageError } = await supabase.storage
        .from("vault-files")
        .remove(batch);
      if (storageError) throw storageError;
    }

    const { error: deleteRecordsError } = await supabase
      .from("vault_records")
      .delete()
      .eq("user_id", user.id);
    if (deleteRecordsError) throw deleteRecordsError;

    const { error: deleteFoldersError } = await supabase
      .from("vault_folders")
      .delete()
      .eq("user_id", user.id);
    if (deleteFoldersError) throw deleteFoldersError;

    const { error: deleteKeyringError } = await supabase
      .from("vault_keyrings")
      .delete()
      .eq("user_id", user.id);
    if (deleteKeyringError) throw deleteKeyringError;

    clearAllEditorHandoffs();
    clearSessionDek();
    updateActiveDek(null);
    setKeyring(null);
    setRawFolders([]);
    setRawRecords([]);
    setFolders([]);
    setRecords([]);
    setDataError(null);
    setVaultStatus("uninitialized");
  }, [user, updateActiveDek]);

  const enrollPasskey = React.useCallback(async () => {
    if (!user || !dek || !keyring) {
      throw new Error("Unlock your vault with your Master Passphrase first.");
    }
    const supabase = createClient();
    const enrolled = await enrollPasskeyForVault(
      user.id,
      user.email ?? "vault-user",
      dek
    );

    const { data, error } = await supabase
      .from("vault_keyrings")
      .update({
        passkey_credential_id: enrolled.credentialId,
        passkey_wrapped_dek: enrolled.wrappedDek,
        passkey_iv: enrolled.iv,
      })
      .eq("user_id", user.id)
      .select("*")
      .single();

    if (error) throw error;
    setKeyring(data as VaultKeyringRow);
  }, [user, dek, keyring]);

  const unlockWithPasskey = React.useCallback(async () => {
    if (
      !keyring?.passkey_credential_id ||
      !keyring.passkey_wrapped_dek ||
      !keyring.passkey_iv
    ) {
      throw new Error("No biometric passkey is enrolled on this vault.");
    }

    const unwrapped = await unlockVaultWithPasskey(
      keyring.passkey_credential_id,
      keyring.passkey_wrapped_dek,
      keyring.passkey_iv
    );
    updateActiveDek(unwrapped);
    setVaultStatus("unlocked");
    if (user) {
      await persistSessionDekForUser(user.id, unwrapped);
    }
  }, [keyring, user, updateActiveDek]);

  const lockVault = React.useCallback(() => {
    clearAllEditorHandoffs();
    clearSessionDek();
    updateActiveDek(null);
    setFolders([]);
    setRecords([]);
    setVaultStatus(keyring ? "locked" : "uninitialized");
  }, [keyring, updateActiveDek]);

  const signOut = React.useCallback(async () => {
    if (!hasSupabaseEnv()) return;
    clearAllEditorHandoffs();
    clearCachedUserAvatar();
    clearSessionDek();
    const supabase = createClient();
    await supabase.auth.signOut();
    updateActiveDek(null);
    setKeyring(null);
    setRawFolders([]);
    setRawRecords([]);
    setFolders([]);
    setRecords([]);
    setUser(null);
    setVaultStatus("signed_out");
  }, [updateActiveDek]);

  const refreshEncryptedData = React.useCallback(async () => {
    if (user) {
      await loadKeyringAndRawData(user);
    }
  }, [user, loadKeyringAndRawData]);

  const seedStandingOrderFolders = React.useCallback(
    async (
      templateFolders: VaultFolder[],
      onProgress?: (inserted: number, total: number) => void
    ): Promise<number> => {
      if (!user || !dek) {
        throw new Error("Unlock your vault before initializing the directory.");
      }
      if (rawFolders.length > 0) {
        return rawFolders.length;
      }

      const supabase = createClient();

      // Map template IDs -> deterministic UUIDs for PostgreSQL parent_id foreign keys
      const idMap = new Map<string, string>();
      for (const folder of templateFolders) {
        idMap.set(folder.id, crypto.randomUUID());
      }

      // Compute depth per folder so roots insert before children (satisfies FK & RLS WITH CHECK)
      const depthMap = new Map<string, number>();
      const byId = new Map(templateFolders.map((f) => [f.id, f]));

      function getDepth(folder: VaultFolder): number {
        const cached = depthMap.get(folder.id);
        if (cached !== undefined) return cached;
        if (!folder.parentId) {
          depthMap.set(folder.id, 0);
          return 0;
        }
        const parent = byId.get(folder.parentId);
        const depth = parent ? getDepth(parent) + 1 : 0;
        depthMap.set(folder.id, depth);
        return depth;
      }

      const levels = new Map<number, VaultFolder[]>();
      for (const folder of templateFolders) {
        const depth = getDepth(folder);
        const bucket = levels.get(depth) ?? [];
        bucket.push(folder);
        levels.set(depth, bucket);
      }

      const sortedDepths = Array.from(levels.keys()).sort((a, b) => a - b);
      let insertedCount = 0;

      for (const depth of sortedDepths) {
        const levelFolders = levels.get(depth) ?? [];
        const encryptedRows = await Promise.all(
          levelFolders.map(async (folder) => {
            const nameEnc = await encryptString(dek, folder.name);
            const acronymEnc = folder.acronym
              ? await encryptString(dek, folder.acronym)
              : null;

            return {
              id: idMap.get(folder.id)!,
              user_id: user.id,
              parent_id: folder.parentId ? idMap.get(folder.parentId) ?? null : null,
              section: folder.section,
              code: folder.code,
              encrypted_name: nameEnc.ciphertext,
              name_iv: nameEnc.iv,
              encrypted_acronym: acronymEnc?.ciphertext ?? null,
              acronym_iv: acronymEnc?.iv ?? null,
              is_custom: false,
              sort_order: folder.sortOrder,
            };
          })
        );

        const CHUNK_SIZE = 100;
        for (let i = 0; i < encryptedRows.length; i += CHUNK_SIZE) {
          const chunk = encryptedRows.slice(i, i + CHUNK_SIZE);
          const { error } = await supabase.from("vault_folders").insert(chunk);
          if (error) throw error;
          insertedCount += chunk.length;
          onProgress?.(insertedCount, templateFolders.length);
        }
      }

      await loadKeyringAndRawData(user);
      return insertedCount;
    },
    [user, dek, rawFolders.length, loadKeyringAndRawData]
  );

  const createCustomFolder = React.useCallback(
    async (input: {
      name: string;
      acronym?: string;
      section?: SectionRoman | "root";
      parentSection?: SectionRoman | "root";
      parentId?: string | null;
    }): Promise<VaultFolder> => {
      if (!user || !dek) {
        throw new Error("Unlock your vault before creating folders.");
      }
      if (rawFolders.length === 0) {
        throw new Error(
          "Initialize Standing Order 11 folders before creating custom folders."
        );
      }

      const requestedSection = input.parentSection ?? input.section ?? "I";
      const isRootPlacement =
        requestedSection === "root" || input.parentId === "root";
      const dbSection: SectionRoman =
        requestedSection === "root" ? "I" : requestedSection;
      const resolvedParentId = isRootPlacement ? null : (input.parentId ?? null);

      const supabase = createClient();
      const nameEnc = await encryptString(dek, input.name);
      const acronymEnc = input.acronym
        ? await encryptString(dek, input.acronym)
        : null;

      const { data, error } = await supabase
        .from("vault_folders")
        .insert({
          id: crypto.randomUUID(),
          user_id: user.id,
          parent_id: resolvedParentId,
          section: dbSection,
          code: "CUSTOM",
          encrypted_name: nameEnc.ciphertext,
          name_iv: nameEnc.iv,
          encrypted_acronym: acronymEnc?.ciphertext ?? null,
          acronym_iv: acronymEnc?.iv ?? null,
          is_custom: true,
          sort_order: rawFolders.length + 1,
        })
        .select("*")
        .single();

      if (error) throw error;
      const insertedRow = data as VaultFolderRow;
      setRawFolders((prev) => [...prev, insertedRow]);

      return {
        id: insertedRow.id,
        parentId: insertedRow.parent_id,
        section: insertedRow.section,
        code: insertedRow.code,
        name: input.name,
        acronym: input.acronym ?? null,
        isCustom: true,
        sortOrder: insertedRow.sort_order,
        itemCount: 0,
        childCount: 0,
      };
    },
    [user, dek, rawFolders.length]
  );

  const uploadEncryptedDocument = React.useCallback(
    async (input: {
      folderId: string;
      file: File;
      title?: string;
      targetDateKey?: string | null;
    }): Promise<VaultRecord> => {
      if (!user || !dek) {
        throw new Error("Unlock your vault before uploading files.");
      }
      if (input.file.size > MAX_FILE_BYTES) {
        throw new Error("File exceeds the 50 MB encrypted upload limit.");
      }

      const supabase = createClient();
      const recordId = crypto.randomUUID();
      const storagePath = `${user.id}/${recordId}.enc`;
      const displayTitle = input.title?.trim() || input.file.name;
      const scheduledCreatedAt =
        input.targetDateKey && isValidDateKey(input.targetDateKey)
          ? buildIsoForDateKey(input.targetDateKey)
          : undefined;

      const plainBuffer = await input.file.arrayBuffer();
      const { encryptedBlob, iv: fileIv } = await encryptBuffer(dek, plainBuffer);
      const titleEnc = await encryptString(dek, displayTitle);

      const { error: uploadError } = await supabase.storage
        .from("vault-files")
        .upload(storagePath, encryptedBlob, {
          contentType: "application/octet-stream",
          upsert: false,
        });

      if (uploadError) throw uploadError;

      const { data, error: insertError } = await supabase
        .from("vault_records")
        .insert({
          id: recordId,
          user_id: user.id,
          folder_id: input.folderId,
          kind: "document",
          proforma_part: null,
          encrypted_title: titleEnc.ciphertext,
          title_iv: titleEnc.iv,
          storage_path: storagePath,
          file_iv: fileIv,
          mime_type: input.file.type || "application/octet-stream",
          size_bytes: input.file.size,
          ...(scheduledCreatedAt ? { created_at: scheduledCreatedAt } : {}),
        })
        .select("*")
        .single();

      if (insertError) {
        await supabase.storage.from("vault-files").remove([storagePath]);
        throw insertError;
      }

      const row = data as VaultRecordRow;
      setRawRecords((prev) => [row, ...prev]);

      return {
        id: row.id,
        folderId: row.folder_id,
        kind: "document",
        title: displayTitle,
        mimeType: row.mime_type,
        sizeBytes: row.size_bytes,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
        encrypted: true,
      };
    },
    [user, dek]
  );

  const createEncryptedProforma = React.useCallback(
    async (input: {
      folderId: string;
      title: string;
      part?: ProformaPart | null;
      content: string;
      mimeType?: string;
      targetDateKey?: string | null;
    }): Promise<VaultRecord> => {
      if (!user || !dek) {
        throw new Error("Unlock your vault before creating notes.");
      }

      const supabase = createClient();
      const titleEnc = await encryptString(dek, input.title);
      const bodyEnc = await encryptString(dek, input.content);
      const mimeType = input.mimeType ?? "text/html";
      const partValue = input.part ?? null;
      const scheduledCreatedAt =
        input.targetDateKey && isValidDateKey(input.targetDateKey)
          ? buildIsoForDateKey(input.targetDateKey)
          : undefined;

      const { data, error } = await supabase
        .from("vault_records")
        .insert({
          id: crypto.randomUUID(),
          user_id: user.id,
          folder_id: input.folderId,
          kind: "proforma",
          proforma_part: partValue,
          encrypted_title: titleEnc.ciphertext,
          title_iv: titleEnc.iv,
          encrypted_body: bodyEnc.ciphertext,
          body_iv: bodyEnc.iv,
          mime_type: mimeType,
          size_bytes: new TextEncoder().encode(input.content).byteLength,
          ...(scheduledCreatedAt ? { created_at: scheduledCreatedAt } : {}),
        })
        .select("*")
        .single();

      if (error) throw error;
      const row = data as VaultRecordRow;
      setRawRecords((prev) => [row, ...prev]);

      return {
        id: row.id,
        folderId: row.folder_id,
        kind: "proforma",
        title: input.title,
        mimeType: row.mime_type,
        sizeBytes: row.size_bytes,
        proformaPart: row.proforma_part ?? undefined,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
        encrypted: true,
      };
    },
    [user, dek]
  );

  const updateEncryptedRecordDocument = React.useCallback(
    async (input: {
      recordId: string;
      title: string;
      content: string;
      part?: ProformaPart | null;
      mimeType?: string;
    }): Promise<VaultRecord> => {
      if (!user || !dek) {
        throw new Error("Unlock your vault before updating records.");
      }

      const supabase = createClient();
      let existing = rawRecords.find((r) => r.id === input.recordId) ?? null;
      if (!existing) {
        const { data: fetchedRow, error: fetchErr } = await supabase
          .from("vault_records")
          .select("*")
          .eq("id", input.recordId)
          .eq("user_id", user.id)
          .maybeSingle();
        if (fetchErr) throw fetchErr;
        existing = (fetchedRow as VaultRecordRow | null) ?? null;
      }

      if (!existing) {
        throw new Error("Record not found.");
      }

      const titleEnc = await encryptString(dek, input.title);
      const encodedBytes = new TextEncoder().encode(input.content);
      const mimeType = input.mimeType ?? "text/html";

      if (existing.kind === "proforma") {
        const bodyEnc = await encryptString(dek, input.content);
        let updatedFileIv = existing.file_iv;

        if (existing.storage_path) {
          const plainBuffer = encodedBytes.buffer.slice(
            encodedBytes.byteOffset,
            encodedBytes.byteOffset + encodedBytes.byteLength
          );
          const { encryptedBlob, iv } = await encryptBuffer(dek, plainBuffer);
          const { error: uploadError } = await supabase.storage
            .from("vault-files")
            .upload(existing.storage_path, encryptedBlob, {
              contentType: "application/octet-stream",
              upsert: true,
            });
          if (uploadError) throw uploadError;
          updatedFileIv = iv;
        }

        const nextPart =
          input.part !== undefined ? input.part : existing.proforma_part;
        const { data, error } = await supabase
          .from("vault_records")
          .update({
            proforma_part: nextPart,
            encrypted_title: titleEnc.ciphertext,
            title_iv: titleEnc.iv,
            encrypted_body: bodyEnc.ciphertext,
            body_iv: bodyEnc.iv,
            file_iv: updatedFileIv,
            mime_type: mimeType,
            size_bytes: encodedBytes.byteLength,
          })
          .eq("id", input.recordId)
          .eq("user_id", user.id)
          .select("*")
          .single();

        if (error) throw error;
        const row = data as VaultRecordRow;
        setRawRecords((prev) =>
          prev.some((r) => r.id === row.id)
            ? prev.map((r) => (r.id === row.id ? row : r))
            : [row, ...prev]
        );

        return {
          id: row.id,
          folderId: row.folder_id,
          kind: "proforma",
          title: input.title,
          mimeType: row.mime_type,
          sizeBytes: row.size_bytes,
          proformaPart: row.proforma_part ?? undefined,
          createdAt: row.created_at,
          updatedAt: row.updated_at,
          encrypted: true,
        };
      }

      // Document records (.docx / HTML / text) store their encrypted HTML blob in vault-files
      const storagePath = existing.storage_path ?? `${user.id}/${existing.id}.enc`;
      const plainBuffer = encodedBytes.buffer.slice(
        encodedBytes.byteOffset,
        encodedBytes.byteOffset + encodedBytes.byteLength
      );
      const { encryptedBlob, iv: fileIv } = await encryptBuffer(dek, plainBuffer);

      const { error: uploadError } = await supabase.storage
        .from("vault-files")
        .upload(storagePath, encryptedBlob, {
          contentType: "application/octet-stream",
          upsert: true,
        });
      if (uploadError) throw uploadError;

      const { data, error } = await supabase
        .from("vault_records")
        .update({
          encrypted_title: titleEnc.ciphertext,
          title_iv: titleEnc.iv,
          storage_path: storagePath,
          file_iv: fileIv,
          mime_type: mimeType,
          size_bytes: encodedBytes.byteLength,
        })
        .eq("id", input.recordId)
        .eq("user_id", user.id)
        .select("*")
        .single();

      if (error) throw error;
      const row = data as VaultRecordRow;
      setRawRecords((prev) =>
        prev.some((r) => r.id === row.id)
          ? prev.map((r) => (r.id === row.id ? row : r))
          : [row, ...prev]
      );

      return {
        id: row.id,
        folderId: row.folder_id,
        kind: row.kind,
        title: input.title,
        mimeType: row.mime_type,
        sizeBytes: row.size_bytes,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
        encrypted: true,
      };
    },
    [user, dek, rawRecords]
  );

  const decryptRecordFromRow = React.useCallback(
    async (
      activeKey: CryptoKey,
      row: VaultRecordRow
    ): Promise<DecryptedRecordPayload> => {
      const title = await decryptString(
        activeKey,
        row.encrypted_title,
        row.title_iv
      );

      if (row.kind === "proforma") {
        if (!row.encrypted_body || !row.body_iv) {
          throw new Error("Proforma payload is missing.");
        }
        const text = await decryptString(
          activeKey,
          row.encrypted_body,
          row.body_iv
        );
        return {
          kind: "proforma",
          title,
          text,
          part: row.proforma_part,
          mimeType: row.mime_type,
        };
      }

      if (!row.storage_path || !row.file_iv) {
        throw new Error("Encrypted document reference is missing.");
      }

      const supabase = createClient();
      const { data: encryptedBlob, error } = await supabase.storage
        .from("vault-files")
        .download(row.storage_path);

      if (error || !encryptedBlob) {
        throw error ?? new Error("Unable to download encrypted file.");
      }

      const encryptedBuffer = await encryptedBlob.arrayBuffer();
      const plainBuffer = await decryptBuffer(
        activeKey,
        encryptedBuffer,
        row.file_iv
      );

      return {
        kind: "document",
        title,
        mimeType: row.mime_type,
        blob: new Blob([plainBuffer], { type: row.mime_type }),
      };
    },
    []
  );

  const decryptRecordContent = React.useCallback(
    async (recordId: string): Promise<DecryptedRecordPayload> => {
      if (!dek) {
        throw new Error("Unlock your vault to decrypt records.");
      }

      const row = rawRecords.find((r) => r.id === recordId);
      if (!row) {
        throw new Error("Record not found.");
      }

      return decryptRecordFromRow(dek, row);
    },
    [dek, rawRecords, decryptRecordFromRow]
  );

  const decryptSingleRecordDirect = React.useCallback(
    async (
      recordId: string
    ): Promise<{ record: VaultRecord; payload: DecryptedRecordPayload }> => {
      if (!user || !dek) {
        throw new Error("Unlock your vault to decrypt records.");
      }

      const supabase = createClient();
      const { data, error } = await supabase
        .from("vault_records")
        .select("*")
        .eq("id", recordId)
        .eq("user_id", user.id)
        .maybeSingle();

      if (error) throw error;
      const row = (data as VaultRecordRow | null) ?? null;
      if (!row) {
        throw new Error("Record not found or access denied.");
      }

      const payload = await decryptRecordFromRow(dek, row);

      const record: VaultRecord = {
        id: row.id,
        folderId: row.folder_id,
        kind: row.kind,
        title: payload.title,
        mimeType: row.mime_type,
        sizeBytes: row.size_bytes,
        proformaPart: row.proforma_part ?? undefined,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
        encrypted: true,
      };

      return { record, payload };
    },
    [user, dek, decryptRecordFromRow]
  );

  const deleteRecord = React.useCallback(
    async (recordId: string) => {
      if (!user) return;
      const supabase = createClient();
      const row = rawRecords.find((r) => r.id === recordId);

      if (row?.storage_path) {
        await supabase.storage.from("vault-files").remove([row.storage_path]);
      }

      const { error } = await supabase
        .from("vault_records")
        .delete()
        .eq("id", recordId)
        .eq("user_id", user.id);

      if (error) throw error;
      setRawRecords((prev) => prev.filter((r) => r.id !== recordId));
    },
    [user, rawRecords]
  );

  const moveRecordsToDate = React.useCallback(
    async (recordIds: string[], targetDateKey: string) => {
      if (!user) {
        throw new Error("Sign in to move encrypted items.");
      }
      if (recordIds.length === 0) return;
      if (!isValidDateKey(targetDateKey)) {
        throw new Error("Select a valid target calendar date.");
      }

      const supabase = createClient();
      const rawMap = new Map(rawRecords.map((r) => [r.id, r]));
      const updatesById = new Map<string, string>();

      await Promise.all(
        recordIds.map(async (recordId) => {
          const existing = rawMap.get(recordId);
          const nextCreatedAt = buildIsoForDateKey(
            targetDateKey,
            existing?.created_at
          );
          const { error } = await supabase
            .from("vault_records")
            .update({ created_at: nextCreatedAt })
            .eq("id", recordId)
            .eq("user_id", user.id);

          if (error) throw error;
          updatesById.set(recordId, nextCreatedAt);
        })
      );

      setRawRecords((prev) =>
        prev.map((row) => {
          const nextCreated = updatesById.get(row.id);
          return nextCreated ? { ...row, created_at: nextCreated } : row;
        })
      );
    },
    [user, rawRecords]
  );

  const hasPasskeyEnrolled = Boolean(keyring?.passkey_credential_id);
  const rawFolderCount = rawFolders.length;

  const value = React.useMemo<VaultSessionContextValue>(
    () => ({
      user,
      authLoading,
      vaultStatus,
      keyring,
      folders,
      records,
      rawFolderCount,
      dataLoading,
      dataError,
      isKeyReady: Boolean(dek),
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
      signOut,
      refreshEncryptedData,
      seedStandingOrderFolders,
      createCustomFolder,
      uploadEncryptedDocument,
      createEncryptedProforma,
      updateEncryptedRecordDocument,
      moveRecordsToDate,
      decryptRecordContent,
      decryptSingleRecordDirect,
      deleteRecord,
    }),
    [
      user,
      authLoading,
      vaultStatus,
      keyring,
      folders,
      records,
      rawFolderCount,
      dataLoading,
      dataError,
      dek,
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
      signOut,
      refreshEncryptedData,
      seedStandingOrderFolders,
      createCustomFolder,
      uploadEncryptedDocument,
      createEncryptedProforma,
      updateEncryptedRecordDocument,
      moveRecordsToDate,
      decryptRecordContent,
      decryptSingleRecordDirect,
      deleteRecord,
    ]
  );

  return (
    <VaultSessionContext.Provider value={value}>
      {children}
    </VaultSessionContext.Provider>
  );
}

export function useVaultSession() {
  const ctx = React.useContext(VaultSessionContext);
  if (!ctx) {
    throw new Error("useVaultSession must be used within VaultSessionProvider");
  }
  return ctx;
}
