import { resetAllTestStores, secureStoreMap } from './setupMocks';
import {
  getAdminLockoutRemainingSec,
  resetAdminSessionLockForTests,
  verifyAdminPin,
} from '../utils/adminAuth';

describe('adminAuth PIN verification and rate limiting', () => {
  beforeEach(() => {
    resetAllTestStores();
    resetAdminSessionLockForTests();
  });

  test('accepts valid PIN 0516 and stores salted SHA-256 verifier in SecureStore without plaintext PIN', async () => {
    const res = await verifyAdminPin('0516');
    expect(res.ok).toBe(true);
    expect(getAdminLockoutRemainingSec()).toBe(0);

    const storedValues = Array.from(secureStoreMap.values());
    expect(storedValues.length).toBeGreaterThan(0);
    for (const val of storedValues) {
      expect(val).not.toContain('0516');
    }
  });

  test('decrements attemptsLeft on wrong PIN and resets counter on valid PIN', async () => {
    const r1 = await verifyAdminPin('1234');
    expect(r1.ok).toBe(false);
    expect(r1.attemptsLeft).toBe(4);

    const r2 = await verifyAdminPin('9999');
    expect(r2.ok).toBe(false);
    expect(r2.attemptsLeft).toBe(3);

    const okRes = await verifyAdminPin('0516');
    expect(okRes.ok).toBe(true);

    const rAfter = await verifyAdminPin('0000');
    expect(rAfter.ok).toBe(false);
    expect(rAfter.attemptsLeft).toBe(4);
  });

  test('locks out for 30s after 5 failed attempts and resets via resetAdminSessionLockForTests', async () => {
    for (let i = 0; i < 4; i++) {
      const r = await verifyAdminPin('1111');
      expect(r.ok).toBe(false);
      expect(r.lockedRemainingSec).toBeUndefined();
    }

    const r5 = await verifyAdminPin('1111');
    expect(r5.ok).toBe(false);
    expect(r5.lockedRemainingSec).toBeGreaterThan(0);
    expect(r5.lockedRemainingSec).toBeLessThanOrEqual(30);
    expect(getAdminLockoutRemainingSec()).toBeGreaterThan(0);

    // Even the correct PIN is rejected while locked out
    const blockedRes = await verifyAdminPin('0516');
    expect(blockedRes.ok).toBe(false);
    expect(blockedRes.lockedRemainingSec).toBeGreaterThan(0);

    resetAdminSessionLockForTests();
    expect(getAdminLockoutRemainingSec()).toBe(0);
    const unlockedRes = await verifyAdminPin('0516');
    expect(unlockedRes.ok).toBe(true);
  });
});
