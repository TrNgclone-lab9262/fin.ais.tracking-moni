import fs from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';

function attachRuntimeErrorTracker(page: Page) {
  const pageErrors: string[] = [];
  page.on('pageerror', (err) => {
    pageErrors.push(err.message || String(err));
  });
  return pageErrors;
}

test.describe('HOME MONI — Desktop E2E Flows', () => {
  test.skip(({ viewport }) => (viewport?.width ?? 1440) < 1024, 'Desktop suite runs only at >= 1024px');

  test('navigates all 4 Sub-Apps (FINANCE, SKYONE, GOLD, INTERIOR) including 2D CAD & WebGL recovery without errors', async ({
    page,
  }) => {
    const pageErrors = attachRuntimeErrorTracker(page);
    await page.goto('/');

    // 1. FINANCE
    const financeCard = page.getByTestId('launcher-card-finance');
    await expect(financeCard).toBeVisible();
    await financeCard.click();

    await expect(page.getByRole('heading', { name: 'Tổng quan tổ ấm (My Home)' })).toBeVisible();
    await expect(page.getByTestId('sidebar-ecosystem-switcher')).toBeVisible();

    // 2. SKYONE (Schedule, Advisor, Prepayment, Contract)
    await page.getByTestId('sidebar-ecosystem-item-skyone').click();
    await expect(page.getByText('Hợp đồng vay', { exact: false }).first()).toBeVisible();

    await page.getByTestId('skyone-nav-advisor').click();
    await expect(page.getByTestId('dti-3milestone-panel')).toBeVisible();

    await page.getByTestId('skyone-nav-schedule').click();
    await expect(page.getByLabel('Chỉ số tiến độ lịch trả nợ')).toBeVisible();

    await page.getByTestId('skyone-nav-prepayment').click();
    await expect(page.getByText('Trả gốc trước hạn', { exact: false }).first()).toBeVisible();

    await page.getByTestId('skyone-nav-contract').click();
    await expect(page.getByTestId('contract-form-unlock-btn')).toBeVisible();

    // 3. GOLD (Overview, Lots & Add Modal, Prices, Simulator)
    await page.getByTestId('sidebar-ecosystem-item-gold').click();
    await expect(page.getByText('Kho Tích Sản Vàng', { exact: false }).first()).toBeVisible();

    await page.locator('aside nav button', { hasText: 'Sổ Lô & Giá Vốn' }).click();
    const addLotBtn = page.getByRole('button', { name: /Thêm lô mua/i }).first();
    await expect(addLotBtn).toBeVisible();
    await addLotBtn.click();
    await expect(page.getByRole('dialog').first()).toBeVisible();
    await page.keyboard.press('Escape');

    await page.locator('aside nav button', { hasText: 'Bảng Giá & Spread' }).click();
    await expect(page.getByText('Spread', { exact: false }).first()).toBeVisible();

    await page.locator('aside nav button', { hasText: 'Mô phỏng Bán 2027' }).click();
    await expect(page.getByText('2027', { exact: false }).first()).toBeVisible();

    // 4. INTERIOR Studio (Scenario switch, 2D CAD, 3D WebGL context loss & recovery)
    await page.getByTestId('sidebar-ecosystem-item-interior').click();
    await expect(page.getByText('SKYONE STUDIO', { exact: false }).first()).toBeVisible();

    // Switch between scenarios (PA-B and back to PA-A)
    const paBBtn = page.locator('button', { hasText: 'PA-B' }).first();
    if (await paBBtn.isVisible()) {
      await paBBtn.click();
    }

    // Switch to 2D CAD Blueprint
    const btn2D = page.getByRole('button', { name: '2D CAD', exact: true }).first();
    await expect(btn2D).toBeVisible();
    await btn2D.click();
    await expect(page.locator('svg').first()).toBeVisible();

    // Switch back to 3D Viewport and test WebGL loss/recovery path
    const btn3D = page.getByRole('button', { name: '3D', exact: true }).first();
    await btn3D.click();

    const fallbackVisibleInitially = await page
      .getByTestId('interior-webgl-fallback')
      .isVisible()
      .catch(() => false);

    if (!fallbackVisibleInitially) {
      const canvas = page.locator('canvas').first();
      if (await canvas.isVisible().catch(() => false)) {
        await canvas.evaluate((el) => {
          el.dispatchEvent(new Event('webglcontextlost', { cancelable: true }));
        });
      }
    }

    const recoverBtn = page.getByTestId('interior-webgl-recover-btn');
    if (await recoverBtn.isVisible().catch(() => false)) {
      await expect(page.getByTestId('interior-webgl-fallback')).toBeVisible();
      await recoverBtn.click();
      // Also verify fallback button to 2D CAD if WebGL remains disabled in headless
      if (await page.getByTestId('interior-webgl-fallback').isVisible().catch(() => false)) {
        await page.getByRole('button', { name: 'Mở Bản vẽ 2D CAD chuẩn tỷ lệ' }).click();
        await expect(page.locator('svg').first()).toBeVisible();
      }
    }

    await page.getByTestId('sidebar-open-launcher-btn').click();
    await expect(page.getByTestId('launcher-card-finance')).toBeVisible();

    expect(pageErrors).toEqual([]);
  });

  test('creates an account, records a quick transaction with balance update, and toggles Privacy & Theme modes', async ({
    page,
  }) => {
    const pageErrors = attachRuntimeErrorTracker(page);
    await page.goto('/');

    await page.getByTestId('launcher-card-finance').click();
    await expect(page.getByRole('heading', { name: 'Tổng quan tổ ấm (My Home)' })).toBeVisible();

    // Create first liquid account in Local-Only mode
    await page.locator('aside nav button', { hasText: 'Tài khoản & Thẻ' }).click();
    await expect(page.getByRole('button', { name: /Thêm ví \/ thẻ/i }).first()).toBeVisible();
    await page.getByRole('button', { name: /Thêm ví \/ thẻ/i }).first().click();

    const addAccDialog = page.getByRole('dialog', { name: 'Thêm tài khoản / thẻ mới' });
    await expect(addAccDialog).toBeVisible();
    await addAccDialog.getByPlaceholder('VD: Vietinbank Lương, BIDV Credit...').fill('Ví Test E2E');
    await addAccDialog.getByPlaceholder('0', { exact: true }).fill('10000000');
    await addAccDialog.getByRole('button', { name: 'Lưu tài khoản' }).click();

    // Ensure unmasked view first if Privacy Mode defaults to ON
    const showMoneyBtn = page.getByRole('button', { name: 'Hiện số tiền' });
    if (await showMoneyBtn.isVisible()) {
      await showMoneyBtn.click();
    }

    await expect(page.getByText('Ví Test E2E').first()).toBeVisible();
    await expect(page.getByText('10.000.000 ₫').first()).toBeVisible();

    // Return to Overview & submit a 250,000 VND quick expense
    await page.locator('aside nav button', { hasText: 'Tổng quan tổ ấm' }).click();
    await page.getByTestId('quick-add-amount-input').fill('250000');
    await page.getByTestId('quick-add-note-input').fill('Siêu thị E2E');
    await page.getByTestId('quick-add-submit').click();

    await expect(page.getByText('Đã ghi -250.000 ₫', { exact: false })).toBeVisible();
    await expect(page.getByText('9.750.000 ₫').first()).toBeVisible();

    // Privacy Mode masks sensitive currency values and reveals them back
    await page.getByRole('button', { name: 'Ẩn số tiền nhạy cảm' }).click();
    await expect(page.getByText('••••••').first()).toBeVisible();
    await page.getByRole('button', { name: 'Hiện số tiền' }).click();
    await expect(page.getByText('9.750.000 ₫').first()).toBeVisible();

    // Light / Dark theme toggle
    const themeToggle = page.getByTestId('desktop-theme-toggle');
    const wasDark = await page.evaluate(() => document.documentElement.classList.contains('dark'));
    await themeToggle.click();
    await expect
      .poll(() => page.evaluate(() => document.documentElement.classList.contains('dark')))
      .toBe(!wasDark);
    await themeToggle.click();

    expect(pageErrors).toEqual([]);
  });

  test('supports encrypted JSON backup round-trip (rejects wrong passphrase, accepts valid decrypt + Smart Merge) and storage compaction scan', async ({
    page,
  }) => {
    const pageErrors = attachRuntimeErrorTracker(page);
    await page.goto('/finance/overview');
    await expect(page.getByRole('heading', { name: 'Tổng quan tổ ấm (My Home)' })).toBeVisible();

    // Open SystemHub -> General Settings
    await page.getByTestId('sidebar-open-system-hub-btn').click();
    await expect(page.getByTestId('system-hub-modal')).toBeVisible();

    // 1. Safe Storage Compaction scan preview
    await page.getByTestId('settings-compaction-scan-btn').click();
    await expect(page.getByTestId('settings-compaction-report')).toBeVisible();

    // 2. Open Backup Modal -> Export Encrypted JSON
    await page.getByRole('button', { name: /Sao lưu \/ Phục hồi & Gộp JSON/i }).click();
    await expect(page.getByTestId('export-encrypt-toggle')).toBeVisible();

    await page.getByTestId('export-encrypt-toggle').check();
    await page.getByTestId('export-encrypt-passphrase').fill('GiaDinh@2026');
    await page.getByTestId('export-encrypt-confirm').fill('Mismatch123');
    await page.getByTestId('export-download-json-btn').click();
    await expect(page.getByTestId('export-encrypt-error')).toBeVisible();

    await page.getByTestId('export-encrypt-confirm').fill('GiaDinh@2026');
    const downloadPromise = page.waitForEvent('download');
    await page.getByTestId('export-download-json-btn').click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toContain('homemoni_backup_encrypted_');

    const downloadedPath = await download.path();
    expect(downloadedPath).toBeTruthy();
    const encryptedText = await fs.readFile(downloadedPath!, 'utf8');
    expect(encryptedText).toContain('HOME_MONI_ENCRYPTED_BACKUP_V1');
    expect(encryptedText).toContain('AES-256-GCM');

    // 3. Import tab -> Reject wrong passphrase -> Accept valid passphrase -> Apply Smart Merge
    await page.getByTestId('backup-tab-import').click();
    await page.getByTestId('import-bundle-paste').fill(encryptedText);
    await page.getByTestId('import-inspect-paste-btn').click();

    await expect(page.getByTestId('import-decrypt-card')).toBeVisible();
    await page.getByTestId('import-decrypt-passphrase').fill('WrongPass123');
    await page.getByTestId('import-decrypt-submit').click();
    await expect(page.getByTestId('import-status-error')).toBeVisible();

    await page.getByTestId('import-decrypt-passphrase').fill('GiaDinh@2026');
    await page.getByTestId('import-decrypt-submit').click();
    await expect(page.getByTestId('import-preview-card')).toBeVisible();

    await page.getByTestId('import-apply-confirm-btn').click();
    await expect(page.getByTestId('import-status-success')).toBeVisible();

    expect(pageErrors).toEqual([]);
  });

  test('displays Offline indicator & inspects/clears Outbox DLQ entries safely', async ({
    page,
    context,
  }) => {
    const pageErrors = attachRuntimeErrorTracker(page);

    // Seed a FAILED Dead-Letter Outbox entry under local_device::local_household scope
    await page.addInitScript(() => {
      const existing = window.localStorage.getItem('HOME_MONI_OUTBOX_V1::local_device::local_household');
      if (!existing) {
        window.localStorage.setItem(
          'HOME_MONI_OUTBOX_V1::local_device::local_household',
          JSON.stringify([
            {
              key: 'tx:pw_dlq_test',
              queuedAt: new Date().toISOString(),
              status: 'FAILED',
              retryCount: 3,
              schemaVersion: 1,
              lastError: 'Simulated network timeout during cloud flush',
              mutation: {
                type: 'UPSERT_TRANSACTION',
                payload: {
                  id: 'pw_dlq_test',
                  date: '2026-12-16',
                  type: 'EXPENSE',
                  amount: 120000,
                  categoryId: 'cat_food',
                  accountId: 'acc_cash',
                  memberId: 'FAMILY',
                  scope: 'FAMILY',
                  note: 'Test DLQ Item',
                  createdAt: new Date().toISOString(),
                },
              },
            },
          ])
        );
      }
    });

    await page.goto('/finance/overview');
    await expect(page.getByTestId('offline-status-indicator')).toBeVisible();

    // Open Outbox Inspector via banner action
    await page.getByRole('button', { name: 'Mở hàng đợi Outbox' }).click();
    await expect(page.getByTestId('system-hub-modal')).toBeVisible();

    await page.getByRole('tab', { name: /Sync Outbox/i }).click();
    await expect(page.getByText('Hàng đợi Đồng bộ (Sync Outbox)')).toBeVisible();
    await expect(page.getByText('Key: tx:pw_dlq_test')).toBeVisible();

    // Discard DLQ entry & confirm clean outbox
    await page.getByRole('button', { name: 'Bỏ qua' }).first().click();
    await expect(page.getByText('Tất cả thay đổi đã đồng bộ sạch sẽ')).toBeVisible();

    // Close SystemHub and verify offline toggle banner
    await page.getByTestId('system-hub-close-btn').click();
    await context.setOffline(true);
    await expect(page.getByTestId('offline-status-indicator')).toBeVisible();
    await context.setOffline(false);

    expect(pageErrors).toEqual([]);
  });

  test('supports keyboard skip link to #main-content and returns focus when closing SystemHub with Escape', async ({
    page,
  }) => {
    await page.goto('/finance/overview');
    await expect(page.getByRole('heading', { name: 'Tổng quan tổ ấm (My Home)' })).toBeVisible();

    // Skip link keyboard test from top of fresh page
    await page.keyboard.press('Tab');
    const skipLink = page.getByRole('link', { name: 'Chuyển nhanh tới nội dung chính' });
    await expect(skipLink).toBeFocused();
    await page.keyboard.press('Enter');
    await expect.poll(() => page.evaluate(() => document.activeElement?.id)).toBe('main-content');

    // Open SystemHub modal & verify Escape closes and restores focus to trigger
    const hubTrigger = page.getByTestId('sidebar-open-system-hub-btn');
    await hubTrigger.focus();
    await hubTrigger.click();
    await expect(page.getByTestId('system-hub-modal')).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(page.getByTestId('system-hub-modal')).toBeHidden();
    await expect(hubTrigger).toBeFocused();
  });
});

test.describe('HOME MONI — Mobile E2E Flows', () => {
  test.skip(({ viewport }) => (viewport?.width ?? 1440) >= 768, 'Mobile suite runs only at < 768px');

  test('navigates bottom bar & ecosystem cards without horizontal overflow and opens quick-add numpad sheet', async ({
    page,
  }) => {
    const pageErrors = attachRuntimeErrorTracker(page);
    await page.goto('/');

    const checkNoHorizontalOverflow = async () => {
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth
      );
      expect(overflow).toBeLessThanOrEqual(1);
    };

    await checkNoHorizontalOverflow();

    // 1. FINANCE mobile navigation + Quick-Add sheet
    await page.getByTestId('launcher-card-finance').click();
    await expect(page.getByRole('navigation', { name: 'Điều hướng HOME MONI di động' })).toBeVisible();
    await checkNoHorizontalOverflow();

    await page.getByRole('button', { name: 'Sổ GD' }).click();
    await checkNoHorizontalOverflow();

    await page.getByRole('button', { name: 'Tích lũy' }).click();
    await checkNoHorizontalOverflow();

    await page.getByRole('button', { name: 'Tổng quan' }).click();
    await checkNoHorizontalOverflow();

    await page.getByRole('button', { name: 'Thêm giao dịch nhanh 3 giây' }).click();
    const numpadDialog = page.getByRole('dialog', { name: 'Ghi chép giao dịch nhanh' });
    await expect(numpadDialog).toBeVisible();
    await numpadDialog.getByRole('button', { name: '+50k' }).click();
    await expect(numpadDialog.getByText('50.000 ₫')).toBeVisible();
    await numpadDialog.getByRole('button', { name: 'Hủy' }).click();
    await expect(numpadDialog).toBeHidden();

    // 2. SKYONE, GOLD, INTERIOR mobile checks via routes
    await page.goto('/skyone/overview');
    await expect(page.getByText('SKYONE', { exact: false }).first()).toBeVisible();
    await checkNoHorizontalOverflow();

    await page.goto('/gold/overview');
    await expect(page.getByText('Kho Vàng 9999', { exact: false }).first()).toBeVisible();
    await checkNoHorizontalOverflow();

    await page.goto('/interior/studio');
    await expect(page.getByText('SKYONE', { exact: false }).first()).toBeVisible();
    await checkNoHorizontalOverflow();

    expect(pageErrors).toEqual([]);
  });
});

test.describe('HOME MONI — API & Correlation Contract Smoke', () => {
  test('emits X-Request-Id and blocks unauthenticated AI calls', async ({ request }) => {
    const healthRes = await request.get('/api/health', {
      headers: { 'X-Request-Id': 'pw-trace-check-01' },
    });
    expect(healthRes.status()).toBe(200);
    expect(healthRes.headers()['x-request-id']).toBe('pw-trace-check-01');
    const healthJson = (await healthRes.json()) as { ok: boolean };
    expect(healthJson.ok).toBe(true);

    const aiRes = await request.post('/api/ai/parse-transaction', {
      data: { prompt: 'Ăn sáng 40k' },
    });
    expect([401, 403]).toContain(aiRes.status());
  });
});
