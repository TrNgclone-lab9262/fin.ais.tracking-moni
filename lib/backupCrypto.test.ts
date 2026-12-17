import assert from "node:assert/strict";
import test from "node:test";
import {
  DEFAULT_PBKDF2_ITERATIONS,
  ENCRYPTED_BACKUP_FORMAT,
  decryptBackupJson,
  encryptBackupJson,
  isEncryptedBackupEnvelope,
  tryDetectEncryptedBackupText,
} from "./backupCrypto";
import { buildSyncBundleJson, createEmptyAppState, parseSyncBundleText } from "./storage";

test("backupCrypto encrypts and decrypts StoredAppStateV3 JSON with UTF-8 preservation", async () => {
  const state = createEmptyAppState();
  state.settings.husbandName = "Minh Quân";
  state.settings.wifeName = "Ngọc Thảo";
  state.accounts.push({
    id: "acc_vietcombank",
    name: "Vietcombank Gia Đình",
    type: "BANK",
    owner: "SHARED",
    initialBalance: 15_000_000,
    currentBalance: 15_000_000,
    color: "#2563EB",
  });

  const plainJson = buildSyncBundleJson(state);
  const encrypted = await encryptBackupJson(plainJson, "GiaDinh@2026", {
    iterations: 120_000,
  });

  assert.equal(encrypted.ok, true);
  if (!encrypted.ok) return;

  assert.equal(encrypted.envelope.format, ENCRYPTED_BACKUP_FORMAT);
  assert.equal(encrypted.envelope.version, 1);
  assert.equal(encrypted.envelope.kdf, "PBKDF2-SHA256");
  assert.equal(encrypted.envelope.cipher, "AES-256-GCM");
  assert.equal(encrypted.envelope.iterations, 120_000);
  assert.equal(isEncryptedBackupEnvelope(encrypted.envelope), true);
  assert.equal(encrypted.jsonText.includes("Minh Quân"), false);
  assert.equal(encrypted.jsonText.includes("Vietcombank"), false);

  const detected = tryDetectEncryptedBackupText(encrypted.jsonText);
  assert.equal(detected.isEncrypted, true);
  assert.ok(detected.envelope);

  const decrypted = await decryptBackupJson(encrypted.jsonText, "GiaDinh@2026");
  assert.equal(decrypted.ok, true);
  if (!decrypted.ok) return;

  assert.equal(decrypted.plainJson, plainJson);
  const parsed = parseSyncBundleText(decrypted.plainJson);
  assert.equal(parsed.success, true);
  assert.equal(parsed.data?.settings.husbandName, "Minh Quân");
  assert.equal(parsed.data?.accounts[0]?.name, "Vietcombank Gia Đình");
});

test("backupCrypto defaults to 210,000 PBKDF2 iterations and rejects short passphrases", async () => {
  const shortRes = await encryptBackupJson('{"ok":true}', "12345");
  assert.equal(shortRes.ok, false);

  const validRes = await encryptBackupJson('{"ok":true}', "123456");
  assert.equal(validRes.ok, true);
  if (!validRes.ok) return;
  assert.equal(validRes.envelope.iterations, DEFAULT_PBKDF2_ITERATIONS);
});

test("backupCrypto rejects wrong passphrase and tampered ciphertext/iv", async () => {
  const encrypted = await encryptBackupJson('{"hello":"HOME MONI"}', "SecretPass99", {
    iterations: 100_000,
  });
  assert.equal(encrypted.ok, true);
  if (!encrypted.ok) return;

  const wrongPw = await decryptBackupJson(encrypted.jsonText, "WrongPass99");
  assert.equal(wrongPw.ok, false);

  const tamperedCipher = {
    ...encrypted.envelope,
    ciphertextBase64:
      encrypted.envelope.ciphertextBase64.slice(0, -4) +
      (encrypted.envelope.ciphertextBase64.endsWith("AAAA") ? "BBBB" : "AAAA"),
  };
  const tamperedRes = await decryptBackupJson(tamperedCipher, "SecretPass99");
  assert.equal(tamperedRes.ok, false);
});

test("tryDetectEncryptedBackupText ignores plaintext v3/v4 backups cleanly", () => {
  const plainJson = buildSyncBundleJson(createEmptyAppState());
  const detected = tryDetectEncryptedBackupText(plainJson);
  assert.equal(detected.isEncrypted, false);
  assert.equal(detected.envelope, undefined);
  assert.equal(isEncryptedBackupEnvelope(JSON.parse(plainJson)), false);
});
