import test from "node:test";
import assert from "node:assert/strict";
import {
  createVaultKeyring,
  decryptBuffer,
  decryptString,
  deriveWrappingKey,
  encryptBuffer,
  encryptString,
  exportRawDEK,
  fromBase64,
  generateDEK,
  generateRecoveryKey,
  importRawDEK,
  normalizeRecoveryKey,
  randomBytes,
  toBase64,
  unwrapDEK,
  wrapDEK,
} from "@/lib/crypto/vaultCrypto";

test("DEK generation and passphrase wrap/unwrap round-trip", async () => {
  const dek = await generateDEK();
  const salt = randomBytes(16);
  const kek = await deriveWrappingKey("Correct-Horse-Battery-Staple!", salt, 100_000);

  const { wrappedKey, iv } = await wrapDEK(dek, kek);
  const unwrapped = await unwrapDEK(wrappedKey, iv, kek);

  const secret = "Confidential Standing Order 11 Record";
  const encrypted = await encryptString(dek, secret);
  const decrypted = await decryptString(unwrapped, encrypted.ciphertext, encrypted.iv);

  assert.equal(decrypted, secret);
});

test("createVaultKeyring supports passphrase unlock, recovery rotation, and wrong-key rejection", async () => {
  const bundle = await createVaultKeyring("Initial-Master-Passphrase-2026");

  assert.match(bundle.recoveryKey, /^RAO-([A-Z0-9]{4}-){5}[A-Z0-9]{4}$/);
  assert.equal(bundle.kdfIterations, 310_000);

  const wrongKek = await deriveWrappingKey(
    "Wrong-Master-Passphrase",
    fromBase64(bundle.kdfSalt),
    bundle.kdfIterations
  );
  await assert.rejects(() =>
    unwrapDEK(bundle.wrappedDekPassphrase, bundle.passphraseIv, wrongKek)
  );

  // Rotate passphrase using Recovery Key
  const recoveryKek = await deriveWrappingKey(
    normalizeRecoveryKey(bundle.recoveryKey),
    fromBase64(bundle.recoverySalt),
    bundle.kdfIterations
  );
  const recoveredDek = await unwrapDEK(
    bundle.wrappedDekRecovery,
    bundle.recoveryIv,
    recoveryKek
  );

  const newSalt = randomBytes(16);
  const newKek = await deriveWrappingKey("Rotated-Master-Passphrase-2026", newSalt, 100_000);
  const rewrapped = await wrapDEK(recoveredDek, newKek);
  const reopenedDek = await unwrapDEK(rewrapped.wrappedKey, rewrapped.iv, newKek);

  const cipher = await encryptString(bundle.dek, "Rotated key still decrypts data");
  const plain = await decryptString(reopenedDek, cipher.ciphertext, cipher.iv);
  assert.equal(plain, "Rotated key still decrypts data");
});

test("AES-256-GCM string & buffer encryption uses fresh IVs and rejects tampered ciphertext or wrong key", async () => {
  const dekA = await generateDEK();
  const dekB = await generateDEK();

  const str1 = await encryptString(dekA, "Same plaintext");
  const str2 = await encryptString(dekA, "Same plaintext");
  assert.notEqual(str1.iv, str2.iv);
  assert.notEqual(str1.ciphertext, str2.ciphertext);

  await assert.rejects(() => decryptString(dekB, str1.ciphertext, str1.iv));

  const payload = new Uint8Array([10, 20, 30, 40, 50, 255]).buffer;
  const { encryptedBlob, iv } = await encryptBuffer(dekA, payload);
  const encryptedBuf = await encryptedBlob.arrayBuffer();

  const decryptedBuf = await decryptBuffer(dekA, encryptedBuf, iv);
  assert.deepEqual(new Uint8Array(decryptedBuf), new Uint8Array(payload));

  // Wrong key rejection
  await assert.rejects(() => decryptBuffer(dekB, encryptedBuf, iv));

  // Tampered ciphertext rejection (GCM auth tag verification)
  const tampered = new Uint8Array(encryptedBuf.slice(0));
  tampered[0] ^= 0xff;
  await assert.rejects(() => decryptBuffer(dekA, tampered.buffer, iv));
});

test("base64 helpers and recovery key normalization round-trip cleanly", () => {
  const raw = randomBytes(48);
  const encoded = toBase64(raw);
  const decoded = fromBase64(encoded);
  assert.deepEqual(decoded, raw);

  const generated = generateRecoveryKey();
  const normalized = normalizeRecoveryKey(`  ${generated.toLowerCase()}  `);
  assert.equal(normalized.length, 24);
  assert.match(normalized, /^[A-Z0-9]{24}$/);
});

test("exportRawDEK and importRawDEK preserve AES-GCM encryption across session reload", async () => {
  const dek = await generateDEK();
  const rawKeyB64 = await exportRawDEK(dek);
  const restored = await importRawDEK(rawKeyB64);

  const secret = "Persistent session DEK payload";
  const encrypted = await encryptString(dek, secret);
  const decrypted = await decryptString(restored, encrypted.ciphertext, encrypted.iv);
  assert.equal(decrypted, secret);
  assert.equal(restored.extractable, true);
});
