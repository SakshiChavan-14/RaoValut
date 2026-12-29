import type { ProformaPart, SectionRoman, VaultRecordKind } from "@/types/vault";

export interface VaultKeyringRow {
  user_id: string;
  kdf_salt: string;
  kdf_iterations: number;
  wrapped_dek_passphrase: string;
  passphrase_iv: string;
  wrapped_dek_recovery: string;
  recovery_iv: string;
  recovery_salt: string;
  passkey_credential_id: string | null;
  passkey_wrapped_dek: string | null;
  passkey_iv: string | null;
  created_at: string;
  updated_at: string;
}

export interface VaultFolderRow {
  id: string;
  user_id: string;
  parent_id: string | null;
  section: SectionRoman;
  code: string;
  encrypted_name: string;
  name_iv: string;
  encrypted_acronym: string | null;
  acronym_iv: string | null;
  is_custom: boolean;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface VaultRecordRow {
  id: string;
  user_id: string;
  folder_id: string;
  kind: VaultRecordKind;
  proforma_part: ProformaPart | null;
  encrypted_title: string;
  title_iv: string;
  encrypted_body: string | null;
  body_iv: string | null;
  storage_path: string | null;
  file_iv: string | null;
  mime_type: string;
  size_bytes: number;
  created_at: string;
  updated_at: string;
}
