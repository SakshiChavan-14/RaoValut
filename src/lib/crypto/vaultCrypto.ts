/**
 * RAO VAULT Client-Side End-to-End Encryption (Web Crypto API)
 * - Key Derivation: PBKDF2-HMAC-SHA256 (310,000 iterations)
 * - Symmetric Cipher: AES-256-GCM with fresh 96-bit random IV per encryption
 * - Key Hierarchy:
 *   Master Passphrase -> KEK_passphrase -> wraps 256-bit DEK
 *   Recovery Key      -> KEK_recovery   -> wraps same 256-bit DEK
 */

export const DEFAULT_KDF_ITERATIONS = 310_000;
const AES_KEY_BITS = 256;
const GCM_IV_BYTES = 12;
const SALT_BYTES = 16;

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

export function toBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

export function fromBase64(base64: string): Uint8Array<ArrayBuffer> {
  const binary = atob(base64);
  const buffer = new ArrayBuffer(binary.length);
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export function randomBytes(length: number): Uint8Array<ArrayBuffer> {
  const buffer = new ArrayBuffer(length);
  const bytes = new Uint8Array(buffer);
  crypto.getRandomValues(bytes);
  return bytes;
}

/**
 * Generates a high-entropy 24-character recovery key formatted in groups of 4:
 * RAO-XXXX-XXXX-XXXX-XXXX-XXXX-XXXX
 */
export function generateRecoveryKey(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // unambiguous Crockford-style chars
  const bytes = randomBytes(24);
  let raw = "";
  for (let i = 0; i < bytes.length; i++) {
    raw += alphabet[bytes[i] % alphabet.length];
  }
  const groups = raw.match(/.{1,4}/g) ?? [raw];
  return `RAO-${groups.join("-")}`;
}

export function normalizeRecoveryKey(input: string): string {
  return input
    .trim()
    .toUpperCase()
    .replace(/^RAO-?/, "")
    .replace(/[^A-Z0-9]/g, "");
}

export async function deriveWrappingKey(
  secret: string,
  salt: Uint8Array<ArrayBuffer>,
  iterations: number = DEFAULT_KDF_ITERATIONS
): Promise<CryptoKey> {
  const baseKey = await crypto.subtle.importKey(
    "raw",
    textEncoder.encode(secret),
    "PBKDF2",
    false,
    ["deriveKey"]
  );

  return crypto.subtle.deriveKey(
    {
      name: "PBKDF2",
      salt,
      iterations,
      hash: "SHA-256",
    },
    baseKey,
    { name: "AES-GCM", length: AES_KEY_BITS },
    false,
    ["wrapKey", "unwrapKey"]
  );
}

/**
 * Generates a random 256-bit Data Encryption Key (DEK).
 * Marked extractable so it can be wrapped under passphrase/recovery KEKs during setup.
 */
export async function generateDEK(): Promise<CryptoKey> {
  return crypto.subtle.generateKey(
    { name: "AES-GCM", length: AES_KEY_BITS },
    true,
    ["encrypt", "decrypt"]
  );
}

export async function exportRawDEK(dek: CryptoKey): Promise<string> {
  const raw = await crypto.subtle.exportKey("raw", dek);
  return toBase64(new Uint8Array(raw));
}

export async function importRawDEK(rawKeyB64: string): Promise<CryptoKey> {
  const rawBytes = fromBase64(rawKeyB64);
  return crypto.subtle.importKey(
    "raw",
    rawBytes,
    { name: "AES-GCM", length: AES_KEY_BITS },
    true,
    ["encrypt", "decrypt"]
  );
}

export async function wrapDEK(
  dek: CryptoKey,
  wrappingKey: CryptoKey
): Promise<{ wrappedKey: string; iv: string }> {
  const iv = randomBytes(GCM_IV_BYTES);
  const wrapped = await crypto.subtle.wrapKey("raw", dek, wrappingKey, {
    name: "AES-GCM",
    iv,
  });

  return {
    wrappedKey: toBase64(new Uint8Array(wrapped)),
    iv: toBase64(iv),
  };
}

export async function unwrapDEK(
  wrappedKeyB64: string,
  ivB64: string,
  wrappingKey: CryptoKey,
  extractable: boolean = true
): Promise<CryptoKey> {
  const wrappedBytes = fromBase64(wrappedKeyB64);
  const iv = fromBase64(ivB64);

  return crypto.subtle.unwrapKey(
    "raw",
    wrappedBytes,
    wrappingKey,
    { name: "AES-GCM", iv },
    { name: "AES-GCM", length: AES_KEY_BITS },
    extractable,
    ["encrypt", "decrypt"]
  );
}

export async function encryptString(
  dek: CryptoKey,
  plaintext: string
): Promise<{ ciphertext: string; iv: string }> {
  const iv = randomBytes(GCM_IV_BYTES);
  const cipherBuffer = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    dek,
    textEncoder.encode(plaintext)
  );

  return {
    ciphertext: toBase64(new Uint8Array(cipherBuffer)),
    iv: toBase64(iv),
  };
}

export async function decryptString(
  dek: CryptoKey,
  ciphertextB64: string,
  ivB64: string
): Promise<string> {
  const iv = fromBase64(ivB64);
  const cipherBytes = fromBase64(ciphertextB64);
  const plainBuffer = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv },
    dek,
    cipherBytes
  );
  return textDecoder.decode(plainBuffer);
}

export async function encryptBuffer(
  dek: CryptoKey,
  plainBuffer: ArrayBuffer
): Promise<{ encryptedBlob: Blob; iv: string }> {
  const iv = randomBytes(GCM_IV_BYTES);
  const cipherBuffer = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    dek,
    plainBuffer
  );

  return {
    encryptedBlob: new Blob([cipherBuffer], {
      type: "application/octet-stream",
    }),
    iv: toBase64(iv),
  };
}

export async function decryptBuffer(
  dek: CryptoKey,
  encryptedBuffer: ArrayBuffer,
  ivB64: string
): Promise<ArrayBuffer> {
  const iv = fromBase64(ivB64);
  return crypto.subtle.decrypt(
    { name: "AES-GCM", iv },
    dek,
    encryptedBuffer
  );
}

export interface KeyringSetupBundle {
  kdfSalt: string;
  kdfIterations: number;
  wrappedDekPassphrase: string;
  passphraseIv: string;
  recoveryKey: string;
  recoverySalt: string;
  wrappedDekRecovery: string;
  recoveryIv: string;
  dek: CryptoKey;
}

/**
 * Generates a fresh DEK, Recovery Key, and salts, wrapping the DEK twice:
 * once with the user's Master Passphrase and once with the Recovery Key.
 */
export async function createVaultKeyring(
  passphrase: string
): Promise<KeyringSetupBundle> {
  const dek = await generateDEK();
  const kdfSalt = randomBytes(SALT_BYTES);
  const recoverySalt = randomBytes(SALT_BYTES);
  const recoveryKey = generateRecoveryKey();

  const passphraseKek = await deriveWrappingKey(
    passphrase,
    kdfSalt,
    DEFAULT_KDF_ITERATIONS
  );
  const recoveryKek = await deriveWrappingKey(
    normalizeRecoveryKey(recoveryKey),
    recoverySalt,
    DEFAULT_KDF_ITERATIONS
  );

  const passphraseWrapped = await wrapDEK(dek, passphraseKek);
  const recoveryWrapped = await wrapDEK(dek, recoveryKek);

  return {
    kdfSalt: toBase64(kdfSalt),
    kdfIterations: DEFAULT_KDF_ITERATIONS,
    wrappedDekPassphrase: passphraseWrapped.wrappedKey,
    passphraseIv: passphraseWrapped.iv,
    recoveryKey,
    recoverySalt: toBase64(recoverySalt),
    wrappedDekRecovery: recoveryWrapped.wrappedKey,
    recoveryIv: recoveryWrapped.iv,
    dek,
  };
}
