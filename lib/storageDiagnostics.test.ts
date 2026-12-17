import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildOfflineHealthSummary,
  classifyStorageQuotaLevel,
  formatBytesHuman,
  inspectBrowserStorageQuota,
} from './storageDiagnostics';
import type { OutboxEntry } from './offlineOutbox';

function makeOutboxEntry(status: OutboxEntry['status'], key: string): OutboxEntry {
  return {
    key,
    queuedAt: '2026-12-16T00:00:00.000Z',
    status,
    retryCount: status === 'FAILED' ? 3 : 0,
    mutation: {
      type: 'DELETE_GOAL',
      id: key,
    },
  };
}

test('formatBytesHuman formats bytes into human-readable sizes cleanly', () => {
  assert.equal(formatBytesHuman(0), '0 B');
  assert.equal(formatBytesHuman(512), '512 B');
  assert.equal(formatBytesHuman(1536), '1.5 KB');
  assert.equal(formatBytesHuman(1024 * 1024 * 12.5), '12.5 MB');
});

test('classifyStorageQuotaLevel enforces 80% and 95% thresholds', () => {
  assert.equal(classifyStorageQuotaLevel(42), 'OK');
  assert.equal(classifyStorageQuotaLevel(80), 'WARNING');
  assert.equal(classifyStorageQuotaLevel(94.9), 'WARNING');
  assert.equal(classifyStorageQuotaLevel(95), 'CRITICAL');
});

test('inspectBrowserStorageQuota computes percentage safely', async () => {
  const quota = await inspectBrowserStorageQuota({
    estimate: async () => ({
      usage: 850_000_000,
      quota: 1_000_000_000,
    }),
  });

  assert.equal(quota.supported, true);
  assert.equal(quota.usagePercent, 85);
  assert.equal(quota.level, 'WARNING');
});

test('inspectBrowserStorageQuota degrades gracefully when StorageManager fails', async () => {
  const fallback = await inspectBrowserStorageQuota({
    estimate: async () => {
      throw new Error('Quota API blocked');
    },
  });
  assert.equal(fallback.supported, false);
  assert.equal(fallback.level, 'OK');
});

test('buildOfflineHealthSummary surfaces offline, high quota, and DLQ warnings', () => {
  const summary = buildOfflineHealthSummary({
    isOnline: false,
    quota: {
      supported: true,
      usageBytes: 900,
      quotaBytes: 1000,
      usagePercent: 90,
      level: 'WARNING',
    },
    outboxEntries: [
      makeOutboxEntry('PENDING', 'tx:1'),
      makeOutboxEntry('FAILED', 'tx:2'),
    ],
  });

  assert.equal(summary.hasWarning, true);
  assert.equal(summary.outbox.pending, 1);
  assert.equal(summary.outbox.failed, 1);
  assert.equal(summary.warnings.length, 3);
});
