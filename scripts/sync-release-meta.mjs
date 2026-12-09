/**
 * @file sync-release-meta.mjs
 * @description Đồng bộ hóa phiên bản từ SSOT (`constants/appVersion.ts`) sang:
 *  - `public/version.json`
 *  - `public/sw.js` (`SW_VERSION`)
 *  - `public/sw-bootstrap.js` (`CURRENT_CACHE`, `EVICT_FLAG`)
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT_DIR = process.cwd();

async function syncReleaseMeta() {
  const appVersionUrl = pathToFileURL(path.join(ROOT_DIR, 'constants', 'appVersion.ts')).href;
  const mod = await import(appVersionUrl);
  const currentRelease = mod.CURRENT_RELEASE;

  if (!currentRelease || typeof currentRelease.version !== 'string') {
    throw new Error('Không đọc được CURRENT_RELEASE từ constants/appVersion.ts');
  }

  const version = currentRelease.version.trim();
  const safeVersionToken = version.replace(/[^a-zA-Z0-9]+/g, '_');

  // 1. Ghi đè public/version.json từ SSOT
  const versionJsonPath = path.join(ROOT_DIR, 'public', 'version.json');
  const versionPayload = {
    version,
    buildId: currentRelease.buildId,
    releasedAt: currentRelease.releasedAt,
    title: currentRelease.title,
    mandatory: Boolean(currentRelease.mandatory),
    highlights: Array.isArray(currentRelease.highlights) ? currentRelease.highlights : [],
  };
  fs.writeFileSync(versionJsonPath, `${JSON.stringify(versionPayload, null, 2)}\n`, 'utf-8');

  // 2. Cập nhật SW_VERSION trong public/sw.js
  const swPath = path.join(ROOT_DIR, 'public', 'sw.js');
  if (fs.existsSync(swPath)) {
    const swRaw = fs.readFileSync(swPath, 'utf-8');
    const swUpdated = swRaw.replace(
      /const SW_VERSION = ['"][^'"]+['"];/,
      `const SW_VERSION = '${version}';`
    );
    fs.writeFileSync(swPath, swUpdated, 'utf-8');
  }

  // 3. Cập nhật CURRENT_CACHE & EVICT_FLAG trong public/sw-bootstrap.js
  const bootstrapPath = path.join(ROOT_DIR, 'public', 'sw-bootstrap.js');
  if (fs.existsSync(bootstrapPath)) {
    const raw = fs.readFileSync(bootstrapPath, 'utf-8');
    const updated = raw
      .replace(
        /var CURRENT_CACHE = ['"][^'"]+['"];/,
        `var CURRENT_CACHE = 'homemoni-pwa-v${version}';`
      )
      .replace(
        /var EVICT_FLAG = ['"][^'"]+['"];/,
        `var EVICT_FLAG = 'HOME_MONI_SW_EVICTED_${safeVersionToken}';`
      );
    fs.writeFileSync(bootstrapPath, updated, 'utf-8');
  }

  console.log(`[sync-release-meta] Synced version ${version} (${currentRelease.buildId}) to public/version.json, public/sw.js, public/sw-bootstrap.js`);
}

syncReleaseMeta().catch((err) => {
  console.error('[sync-release-meta] Failed:', err);
  process.exit(1);
});
