import { fromBase64, randomBytes, toBase64, unwrapDEK, wrapDEK } from "./vaultCrypto";

/**
 * Optional WebAuthn Passkey + PRF Extension helper for Android biometric quick-unlock.
 * Falls back gracefully when the device/browser does not support WebAuthn PRF.
 */
export function isPasskeySupported(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.PublicKeyCredential !== "undefined" &&
    typeof navigator.credentials !== "undefined"
  );
}

interface PrfExtensionOutput {
  prf?: {
    results?: {
      first?: ArrayBuffer;
    };
  };
}

async function importPrfWrappingKey(prfSecret: ArrayBuffer): Promise<CryptoKey> {
  const baseKey = await crypto.subtle.importKey(
    "raw",
    prfSecret,
    "HKDF",
    false,
    ["deriveKey"]
  );

  return crypto.subtle.deriveKey(
    {
      name: "HKDF",
      hash: "SHA-256",
      salt: new TextEncoder().encode("rao-vault-passkey-prf-v1"),
      info: new TextEncoder().encode("dek-wrap"),
    },
    baseKey,
    { name: "AES-GCM", length: 256 },
    false,
    ["wrapKey", "unwrapKey"]
  );
}

export async function enrollPasskeyForVault(
  userId: string,
  userEmail: string,
  dek: CryptoKey
): Promise<{ credentialId: string; wrappedDek: string; iv: string }> {
  if (!isPasskeySupported()) {
    throw new Error("Passkeys are not supported on this browser.");
  }

  const prfSalt = new TextEncoder().encode("rao-vault-biometric-unlock");
  const challenge = randomBytes(32);

  const credential = (await navigator.credentials.create({
    publicKey: {
      challenge,
      rp: { name: "RAO VAULT" },
      user: {
        id: new TextEncoder().encode(userId),
        name: userEmail,
        displayName: userEmail,
      },
      pubKeyCredParams: [
        { type: "public-key", alg: -7 },
        { type: "public-key", alg: -257 },
      ],
      authenticatorSelection: {
        authenticatorAttachment: "platform",
        userVerification: "required",
        residentKey: "preferred",
      },
      extensions: {
        prf: { eval: { first: prfSalt } },
      } as AuthenticationExtensionsClientInputs,
      timeout: 60000,
    },
  })) as PublicKeyCredential | null;

  if (!credential) {
    throw new Error("Passkey registration was cancelled.");
  }

  const ext = credential.getClientExtensionResults() as PrfExtensionOutput;
  const prfSecret = ext.prf?.results?.first;

  if (!prfSecret) {
    throw new Error(
      "This authenticator does not support WebAuthn PRF key derivation. Use your Master Passphrase to unlock."
    );
  }

  const wrappingKey = await importPrfWrappingKey(prfSecret);
  const { wrappedKey, iv } = await wrapDEK(dek, wrappingKey);

  return {
    credentialId: toBase64(new Uint8Array(credential.rawId)),
    wrappedDek: wrappedKey,
    iv,
  };
}

export async function unlockVaultWithPasskey(
  credentialIdB64: string,
  wrappedDekB64: string,
  ivB64: string
): Promise<CryptoKey> {
  if (!isPasskeySupported()) {
    throw new Error("Passkeys are not supported on this browser.");
  }

  const prfSalt = new TextEncoder().encode("rao-vault-biometric-unlock");
  const challenge = randomBytes(32);

  const assertion = (await navigator.credentials.get({
    publicKey: {
      challenge,
      allowCredentials: [
        {
          id: fromBase64(credentialIdB64),
          type: "public-key",
        },
      ],
      userVerification: "required",
      extensions: {
        prf: { eval: { first: prfSalt } },
      } as AuthenticationExtensionsClientInputs,
      timeout: 60000,
    },
  })) as PublicKeyCredential | null;

  if (!assertion) {
    throw new Error("Biometric unlock was cancelled.");
  }

  const ext = assertion.getClientExtensionResults() as PrfExtensionOutput;
  const prfSecret = ext.prf?.results?.first;
  if (!prfSecret) {
    throw new Error("Biometric PRF output unavailable. Unlock using Master Passphrase.");
  }

  const wrappingKey = await importPrfWrappingKey(prfSecret);
  return unwrapDEK(wrappedDekB64, ivB64, wrappingKey);
}
