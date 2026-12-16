import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  bufferToBase64Url,
  clearAuthLockout,
  derToRawEcdsaSignature,
  extractP256SpkiFromAttestationObject,
  getAuthLockoutState,
  hashPasscode,
  hasAnyAppPasscode,
  hasAnyAppBiometric,
  hasAnyAuthCredential,
  hasMemberBiometric,
  hasMemberPasscode,
  isLegacyPasscodeHash,
  isQuickAuthViewProtected,
  isValidPasscodeFormat,
  migrateLegacyPlaintextPin,
  recordFailedAuthAttempt,
  stripPlaintextPin,
  verifyMemberBiometric,
  verifyPasscode,
  verifyWebAuthnAssertionP256,
} from './authSecurity.ts';
import { DEFAULT_SETTINGS } from '../constants/mockData.ts';

test('isValidPasscodeFormat chấp nhận mã Code 4-6 chữ số và từ chối chuỗi sai', () => {
  assert.equal(isValidPasscodeFormat('1234'), true);
  assert.equal(isValidPasscodeFormat('123456'), true);
  assert.equal(isValidPasscodeFormat('123'), false);
  assert.equal(isValidPasscodeFormat('12ab'), false);
  assert.equal(isValidPasscodeFormat('1234567'), false);
});

test('hashPasscode và verifyPasscode hoạt động đúng với PBKDF2 và salt ngẫu nhiên', async () => {
  const { hash, salt } = await hashPasscode('2468');
  assert.ok(hash.startsWith('pbkdf2_v1$'));
  assert.equal(isLegacyPasscodeHash(hash), false);
  assert.ok(salt.length >= 32);

  assert.equal(await verifyPasscode('2468', hash, salt), true);
  assert.equal(await verifyPasscode('2469', hash, salt), false);
  assert.equal(await verifyPasscode('', hash, salt), false);
});

test('verifyPasscode hỗ trợ tương thích ngược SHA-256 cũ và đánh dấu nâng cấp', async () => {
  const salt = 'legacy-salt-hex';
  const digest = await globalThis.crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(`HOMEMONI::${salt}::1357`)
  );
  const legacyHash = Array.from(new Uint8Array(digest), (b) =>
    b.toString(16).padStart(2, '0')
  ).join('');

  assert.equal(isLegacyPasscodeHash(legacyHash), true);
  assert.equal(await verifyPasscode('1357', legacyHash, salt), true);
  assert.equal(await verifyPasscode('9999', legacyHash, salt), false);
});

test('recordFailedAuthAttempt và getAuthLockoutState áp dụng cooldown lũy tiến và xóa đúng cách', () => {
  const scope = 'test_scope_lockout';
  clearAuthLockout(scope);
  const t0 = 1_700_000_000_000;

  for (let i = 1; i <= 4; i++) {
    const s = recordFailedAuthAttempt(scope, t0 + i * 100);
    assert.equal(s.failedCount, i);
    assert.equal(s.isLocked, false);
    assert.equal(s.remainingSeconds, 0);
  }

  // Lần sai thứ 5 -> khóa 30 giây
  const lock1 = recordFailedAuthAttempt(scope, t0 + 1000);
  assert.equal(lock1.failedCount, 5);
  assert.equal(lock1.isLocked, true);
  assert.equal(lock1.remainingSeconds, 30);

  // Sau 10 giây kiểm tra vẫn còn 20 giây cooldown
  const midState = getAuthLockoutState(scope, t0 + 11_000);
  assert.equal(midState.isLocked, true);
  assert.equal(midState.remainingSeconds, 20);

  // Hết hạn cooldown
  const expiredState = getAuthLockoutState(scope, t0 + 35_000);
  assert.equal(expiredState.isLocked, false);
  assert.equal(expiredState.remainingSeconds, 0);

  clearAuthLockout(scope);
  assert.equal(getAuthLockoutState(scope, t0 + 1000).failedCount, 0);
});

test('hasMemberPasscode và hasAnyAppPasscode nhận diện đúng trạng thái cấu hình bảo mật', async () => {
  assert.equal(hasAnyAppPasscode(DEFAULT_SETTINGS), false);

  const hashed = await hashPasscode('112233');
  const configured = {
    ...DEFAULT_SETTINGS,
    wifeAuth: {
      passcodeHash: hashed.hash,
      passcodeSalt: hashed.salt,
    },
  };

  assert.equal(hasMemberPasscode(configured, 'HUSBAND'), false);
  assert.equal(hasMemberPasscode(configured, 'WIFE'), true);
  assert.equal(hasAnyAppPasscode(configured), true);
});

test('Quick Auth và Biometric helpers nhận diện độc lập từng mục nhạy cảm', () => {
  assert.equal(hasAnyAppBiometric(DEFAULT_SETTINGS), false);
  assert.equal(hasAnyAuthCredential(DEFAULT_SETTINGS), false);
  assert.equal(isQuickAuthViewProtected(DEFAULT_SETTINGS, 'accounts'), false);
  assert.equal(isQuickAuthViewProtected(DEFAULT_SETTINGS, 'debts_invest'), false);

  const bioOnlySettings = {
    ...DEFAULT_SETTINGS,
    requireAuthOnOpen: false,
    husbandAuth: {
      webauthnCredentialId: 'cred-faceid-husband',
      webauthnDeviceLabel: 'Face ID / Touch ID (iOS)',
    },
    quickAuth: {
      enabled: true,
      protectedViews: ['accounts', 'debts_invest'] as ('accounts' | 'debts_invest' | 'data_admin')[],
    },
  };

  assert.equal(hasMemberBiometric(bioOnlySettings, 'HUSBAND'), true);
  assert.equal(hasMemberBiometric(bioOnlySettings, 'WIFE'), false);
  assert.equal(hasAnyAppBiometric(bioOnlySettings), true);
  assert.equal(hasAnyAuthCredential(bioOnlySettings), true);
  assert.equal(isQuickAuthViewProtected(bioOnlySettings, 'accounts'), true);
  assert.equal(isQuickAuthViewProtected(bioOnlySettings, 'debts_invest'), true);
  assert.equal(isQuickAuthViewProtected(bioOnlySettings, 'data_admin'), false);
});

function rawEcdsaToDer(rawSig: Uint8Array): Uint8Array {
  const encodeInt = (bytes: Uint8Array): Uint8Array => {
    let start = 0;
    while (start < bytes.length - 1 && bytes[start] === 0x00) start++;
    const slice = bytes.slice(start);
    const needsPad = (slice[0] & 0x80) !== 0;
    const out = new Uint8Array(2 + slice.length + (needsPad ? 1 : 0));
    out[0] = 0x02;
    out[1] = slice.length + (needsPad ? 1 : 0);
    if (needsPad) {
      out[2] = 0x00;
      out.set(slice, 3);
    } else {
      out.set(slice, 2);
    }
    return out;
  };

  const rDer = encodeInt(rawSig.slice(0, 32));
  const sDer = encodeInt(rawSig.slice(32, 64));
  const seq = new Uint8Array(2 + rDer.length + sDer.length);
  seq[0] = 0x30;
  seq[1] = rDer.length + sDer.length;
  seq.set(rDer, 2);
  seq.set(sDer, 2 + rDer.length);
  return seq;
}

test('verifyWebAuthnAssertionP256 & derToRawEcdsaSignature xác minh đúng chữ ký ECDSA P-256 và chặn chữ ký/challenge/origin/flag giả mạo', async () => {
  const keyPair = await globalThis.crypto.subtle.generateKey(
    { name: 'ECDSA', namedCurve: 'P-256' },
    true,
    ['sign', 'verify']
  );
  const spkiBuffer = await globalThis.crypto.subtle.exportKey('spki', keyPair.publicKey);
  const spkiBase64Url = bufferToBase64Url(spkiBuffer);

  const challengeBytes = new Uint8Array(32).fill(0x42);
  const challengeB64 = bufferToBase64Url(challengeBytes);
  const expectedOrigin = 'https://homemoni.example.com';
  const expectedRpId = 'homemoni.example.com';

  const clientDataBytes = new TextEncoder().encode(
    JSON.stringify({
      type: 'webauthn.get',
      challenge: challengeB64,
      origin: expectedOrigin,
    })
  );
  const rpIdHash = new Uint8Array(
    await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(expectedRpId))
  );
  const authData = new Uint8Array(37);
  authData.set(rpIdHash, 0);
  authData[32] = 0x05; // UP + UV
  authData[36] = 0x01; // signCount = 1

  const clientDataHash = new Uint8Array(
    await globalThis.crypto.subtle.digest('SHA-256', clientDataBytes)
  );
  const signedData = new Uint8Array(authData.length + clientDataHash.length);
  signedData.set(authData, 0);
  signedData.set(clientDataHash, authData.length);

  const rawSig = new Uint8Array(
    await globalThis.crypto.subtle.sign(
      { name: 'ECDSA', hash: 'SHA-256' },
      keyPair.privateKey,
      signedData
    )
  );
  const derSig = rawEcdsaToDer(rawSig);
  assert.deepEqual(derToRawEcdsaSignature(derSig, 32), rawSig);

  const okRes = await verifyWebAuthnAssertionP256({
    expectedChallengeB64: challengeB64,
    expectedOrigin,
    expectedRpId,
    spkiBase64Url,
    clientDataJSON: clientDataBytes,
    authenticatorData: authData,
    signatureDer: derSig,
  });
  assert.equal(okRes.ok, true, okRes.reason);

  // Chữ ký bị sửa -> thất bại
  const tamperedRawSig = rawSig.slice();
  tamperedRawSig[0] ^= 0xff;
  const badSigRes = await verifyWebAuthnAssertionP256({
    expectedChallengeB64: challengeB64,
    expectedOrigin,
    expectedRpId,
    spkiBase64Url,
    clientDataJSON: clientDataBytes,
    authenticatorData: authData,
    signatureDer: rawEcdsaToDer(tamperedRawSig),
  });
  assert.equal(badSigRes.ok, false);

  // Sai challenge -> thất bại
  const badChallengeRes = await verifyWebAuthnAssertionP256({
    expectedChallengeB64: bufferToBase64Url(new Uint8Array(32).fill(0x99)),
    expectedOrigin,
    expectedRpId,
    spkiBase64Url,
    clientDataJSON: clientDataBytes,
    authenticatorData: authData,
    signatureDer: derSig,
  });
  assert.equal(badChallengeRes.ok, false);

  // Sai origin -> thất bại
  const badOriginRes = await verifyWebAuthnAssertionP256({
    expectedChallengeB64: challengeB64,
    expectedOrigin: 'https://phishing.example.com',
    expectedRpId,
    spkiBase64Url,
    clientDataJSON: clientDataBytes,
    authenticatorData: authData,
    signatureDer: derSig,
  });
  assert.equal(badOriginRes.ok, false);

  // Thiếu cờ UP (0x01) -> thất bại
  const authDataNoUp = authData.slice();
  authDataNoUp[32] = 0x04;
  const noUpRes = await verifyWebAuthnAssertionP256({
    expectedChallengeB64: challengeB64,
    expectedOrigin,
    expectedRpId,
    spkiBase64Url,
    clientDataJSON: clientDataBytes,
    authenticatorData: authDataNoUp,
    signatureDer: derSig,
  });
  assert.equal(noUpRes.ok, false);
});

test('extractP256SpkiFromAttestationObject trích xuất đúng SPKI P-256 từ CBOR COSE và verifyMemberBiometric từ chối chứng chỉ cũ thiếu SPKI', async () => {
  const keyPair = await globalThis.crypto.subtle.generateKey(
    { name: 'ECDSA', namedCurve: 'P-256' },
    true,
    ['sign', 'verify']
  );
  const jwk = await globalThis.crypto.subtle.exportKey('jwk', keyPair.publicKey);
  const expectedSpki = bufferToBase64Url(
    await globalThis.crypto.subtle.exportKey('spki', keyPair.publicKey)
  );
  const b64ToBytes = (b64u: string) => {
    const pad = '='.repeat((4 - (b64u.length % 4)) % 4);
    return Uint8Array.from(atob((b64u + pad).replace(/-/g, '+').replace(/_/g, '/')), (c) =>
      c.charCodeAt(0)
    );
  };
  const x = b64ToBytes(jwk.x!);
  const y = b64ToBytes(jwk.y!);

  // Mã hóa CBOR map COSE EC2 P-256: { 1: 2, 3: -7, -1: 1, -2: bstr(32), -3: bstr(32) }
  const coseKey = new Uint8Array([
    0xa5, // map(5)
    0x01, 0x02, // 1: 2 (kty EC2)
    0x03, 0x26, // 3: -7 (alg ES256)
    0x20, 0x01, // -1: 1 (crv P-256)
    0x21, 0x58, 0x20, ...x, // -2: bytes(32)
    0x22, 0x58, 0x20, ...y, // -3: bytes(32)
  ]);

  const credIdLen = 16;
  const authData = new Uint8Array(55 + credIdLen + coseKey.length);
  authData[32] = 0x45; // UP + UV + AT (0x40)
  authData[53] = 0x00;
  authData[54] = credIdLen;
  authData.set(coseKey, 55 + credIdLen);

  // CBOR { "fmt": "none", "authData": bstr(authData) } -> authData len fits in 2-byte CBOR header (0x59)
  const keyAuthData = new TextEncoder().encode('authData');
  const attestationObj = new Uint8Array([
    0xa1, // map(1)
    0x68, ...keyAuthData, // tstr(8) "authData"
    0x59, (authData.length >> 8) & 0xff, authData.length & 0xff, ...authData,
  ]);

  assert.equal(extractP256SpkiFromAttestationObject(attestationObj), expectedSpki);

  const legacyRes = await verifyMemberBiometric('legacy-cred-without-spki');
  assert.equal(legacyRes.success, false);
  assert.equal(legacyRes.requiresReEnroll, true);
});

test('migrateLegacyPlaintextPin nâng cấp pinCode cũ sang PBKDF2 và xóa vĩnh viễn pinCode', async () => {
  const legacySettings = {
    ...DEFAULT_SETTINGS,
    pinCode: '2580',
  };
  const migratedRes = await migrateLegacyPlaintextPin(legacySettings);
  assert.equal(migratedRes.migrated, true);
  assert.equal('pinCode' in migratedRes.settings, false);
  assert.ok(migratedRes.settings.husbandAuth?.passcodeHash?.startsWith('pbkdf2_v1$'));
  assert.equal(
    await verifyPasscode(
      '2580',
      migratedRes.settings.husbandAuth?.passcodeHash,
      migratedRes.settings.husbandAuth?.passcodeSalt
    ),
    true
  );

  // Khi đã có hash trước đó -> giữ nguyên hash và vẫn xóa pinCode thừa
  const alreadyHashed = await migrateLegacyPlaintextPin({
    ...migratedRes.settings,
    pinCode: '9999',
  });
  assert.equal('pinCode' in alreadyHashed.settings, false);
  assert.equal(
    alreadyHashed.settings.husbandAuth?.passcodeHash,
    migratedRes.settings.husbandAuth?.passcodeHash
  );
  assert.equal('pinCode' in stripPlaintextPin({ ...DEFAULT_SETTINGS, pinCode: '' }), false);
});
