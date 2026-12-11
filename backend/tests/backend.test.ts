import { describe, expect, it } from 'vitest';
import { paginateItems } from '../db/queries';
import { getApiLatencyMetrics, recordApiTiming, redactSensitive } from '../services/logger';
import { hashPassword, signAdminToken, verifyAdminToken, verifyPassword } from '../middleware/auth';
import { buildClickToWhatsAppUrl, normalizePhoneForWhatsApp } from '../services/whatsapp';

describe('Backward-compatible list pagination', () => {
  const sample = [1, 2, 3, 4, 5];

  it('returns all items when no pagination params are passed', () => {
    const res = paginateItems(sample, {});
    expect(res.items).toEqual([1, 2, 3, 4, 5]);
    expect(res.total).toBe(5);
    expect(res.hasMore).toBe(false);
  });

  it('slices items accurately when page and limit are passed', () => {
    const p1 = paginateItems(sample, { page: '1', limit: '2' });
    expect(p1).toEqual({
      items: [1, 2],
      total: 5,
      page: 1,
      limit: 2,
      totalPages: 3,
      hasMore: true,
    });

    const p3 = paginateItems(sample, { page: '3', limit: '2' });
    expect(p3.items).toEqual([5]);
    expect(p3.hasMore).toBe(false);
  });
});

describe('Security logging redaction & API latency tracking', () => {
  it('redacts passwords, tokens, secrets, and cookies recursively', () => {
    const redacted = redactSensitive({
      email: 'admin@agilamyoga.in',
      password: 'secret-value',
      nested: {
        authorization: 'Bearer abc',
        jwtSecret: 'xyz',
        safeField: 'ok',
      },
    }) as Record<string, unknown>;

    expect(redacted.email).toBe('admin@agilamyoga.in');
    expect(redacted.password).toBe('[REDACTED]');
    expect((redacted.nested as Record<string, unknown>).authorization).toBe('[REDACTED]');
    expect((redacted.nested as Record<string, unknown>).jwtSecret).toBe('[REDACTED]');
    expect((redacted.nested as Record<string, unknown>).safeField).toBe('ok');
  });

  it('tracks API request latency metrics', () => {
    recordApiTiming(25, 200);
    recordApiTiming(600, 500);
    const metrics = getApiLatencyMetrics();
    expect(metrics.totalRequests).toBeGreaterThanOrEqual(2);
    expect(metrics.serverErrors).toBeGreaterThanOrEqual(1);
    expect(metrics.slowRequests).toBeGreaterThanOrEqual(1);
    expect(metrics.p95Ms).toBeGreaterThan(0);
  });
});

describe('Authentication hashing and signed admin tokens', () => {
  it('hashes and verifies passwords with scrypt timing-safe check', () => {
    const hash = hashPassword('AgilamTest@2026!');
    expect(verifyPassword('AgilamTest@2026!', hash)).toBe(true);
    expect(verifyPassword('wrong-password', hash)).toBe(false);
  });

  it('signs and verifies admin JWT tokens', () => {
    const token = signAdminToken({
      sub: 'admin-1',
      email: 'admin@agilamyoga.in',
      name: 'Admin',
      role: 'super_admin',
    });
    const decoded = verifyAdminToken(token);
    expect(decoded?.sub).toBe('admin-1');
    expect(decoded?.role).toBe('super_admin');
    expect(verifyAdminToken(`${token}tampered`)).toBeNull();
  });
});

describe('Backend WhatsApp Phone Normalization & Click-to-Chat URL', () => {
  it('normalizes phone numbers to 91XXXXXXXXXX and encodes message', () => {
    expect(normalizePhoneForWhatsApp('7708077807')).toBe('917708077807');
    expect(normalizePhoneForWhatsApp('+91 77080 77807')).toBe('917708077807');
    const url = buildClickToWhatsAppUrl('+91 77080 77807', 'Hello Agilam!');
    expect(url).toBe('https://wa.me/917708077807?text=Hello%20Agilam!');
  });
});
