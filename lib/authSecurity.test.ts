import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  clearAuthLockout,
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
  recordFailedAuthAttempt,
  verifyPasscode,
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
