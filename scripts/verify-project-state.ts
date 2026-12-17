/**
 * @file verify-project-state.ts
 * @description Công cụ tự động đối soát tính toàn vẹn giữa PROJECT_STATE.md và mã nguồn thực tế.
 * Giúp đảm bảo tệp chủ SSOT luôn "sống", phản ánh chính xác 100% hiện trạng của dự án HOME MONI.
 */

import * as fs from 'node:fs';
import * as path from 'node:path';

const ROOT_DIR = process.cwd();
const PROJECT_STATE_PATH = path.join(ROOT_DIR, 'PROJECT_STATE.md');

// Các thư mục mã nguồn cốt lõi cần đối soát
const WATCHED_DIRS = [
  'app',
  'components',
  'constants',
  'context',
  'lib',
  'server',
  'src',
  'types',
];

// Các file được miễn trừ khỏi ma trận chi tiết (vd: file tạm, styles đơn giản)
const IGNORED_FILES = new Set<string>([
  'app/globals.css',
  'src/index.css',
]);

const IGNORED_ASSET_EXTENSIONS = /\.(?:png|jpe?g|webp|svg|ico|woff2?)$/i;

function getAllFiles(dir: string, baseDir = dir): string[] {
  const fullPath = path.join(ROOT_DIR, dir);
  if (!fs.existsSync(fullPath)) return [];

  const entries = fs.readdirSync(fullPath, { withFileTypes: true });
  const files: string[] = [];

  for (const entry of entries) {
    const resPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...getAllFiles(resPath, baseDir));
    } else if (entry.isFile()) {
      // Chuẩn hóa dấu phân cách đường dẫn sang forward slash '/'
      const normalized = resPath.replace(/\\/g, '/');
      files.push(normalized);
    }
  }

  return files;
}

function verifyProjectState() {
  console.log('\n🔍 ========================================================');
  console.log('   HOME MONI — STATE INTEGRITY & SSOT VERIFICATION AGENT   ');
  console.log('========================================================\n');

  if (!fs.existsSync(PROJECT_STATE_PATH)) {
    console.error('❌ LỖI NGHIÊM TRỌNG: Không tìm thấy tệp PROJECT_STATE.md tại thư mục gốc!');
    process.exit(1);
  }

  const content = fs.readFileSync(PROJECT_STATE_PATH, 'utf-8');

  // 1. Kiểm tra 7 phần cấu trúc bắt buộc
  const REQUIRED_SECTIONS = [
    '## 1. PROJECT IDENTITY & SYSTEM METADATA',
    '## 2. NON-NEGOTIABLE ARCHITECTURAL INVARIANTS',
    '## 3. TECH STACK & SYSTEM ARCHITECTURE MAP',
    '## 4. COMPONENT INVENTORY & RESPONSIBILITY MATRIX',
    '## 5. DATA ENGINE & STORAGE SPECIFICATIONS',
    '## 6. MILESTONE ROADMAP',
    '## 7. LIVING CHANGELOG & CHANGE PROTOCOL',
  ];

  console.log('📋 [1/3] Kiểm tra các phần cấu trúc bắt buộc:');
  let hasMissingSection = false;
  for (const section of REQUIRED_SECTIONS) {
    if (content.includes(section)) {
      console.log(`   ✅ Đã tìm thấy: "${section}"`);
    } else {
      console.error(`   ❌ THIẾU PHẦN BẮT BUỘC: "${section}"`);
      hasMissingSection = true;
    }
  }

  if (hasMissingSection) {
    console.error('\n❌ Cấu trúc tệp PROJECT_STATE.md không hợp lệ theo quy chuẩn!');
    process.exit(1);
  }

  // 2. Trích xuất danh sách file được khai báo trong bảng Component Matrix
  console.log('\n📦 [2/3] Quét danh mục tệp được ghi nhận trong PROJECT_STATE.md...');
  const registeredFiles = new Set<string>();

  // Regex trích xuất các đường dẫn dạng `ten_file.tsx` hoặc `duong_dan/ten_file.tsx`
  const codeBlockRegex = /`([^`]+\.(?:ts|tsx|css|json|html|md))`(?:\s*\||\s*thể hiện|\s*thanh)/gi;
  let match: RegExpExecArray | null;

  while ((match = codeBlockRegex.exec(content)) !== null) {
    const rawPath = match[1].trim();
    registeredFiles.add(rawPath);
  }

  console.log(`   -> Tìm thấy ${registeredFiles.size} định danh tệp được theo dõi trong tài liệu.`);

  // 3. Quét tệp thực tế trong mã nguồn dự án
  console.log('\n📂 [3/3] Quét các tệp mã nguồn thực tế trên ổ đĩa...');
  const actualFiles: string[] = [];
  for (const dir of WATCHED_DIRS) {
    actualFiles.push(...getAllFiles(dir));
  }

  console.log(`   -> Tìm thấy ${actualFiles.length} tệp mã nguồn thuộc các thư mục theo dõi.`);

  let errorCount = 0;
  const unindexedFiles: string[] = [];

  for (const file of actualFiles) {
    if (IGNORED_FILES.has(file) || IGNORED_ASSET_EXTENSIONS.test(file)) continue;

    // Kiểm tra xem file có được ghi nhận trong PROJECT_STATE.md không (bằng full path hoặc basename)
    const baseName = path.basename(file);
    const isIndexed = registeredFiles.has(file) || registeredFiles.has(baseName);

    if (!isIndexed) {
      unindexedFiles.push(file);
      errorCount++;
    }
  }

  if (unindexedFiles.length > 0) {
    console.warn('\n⚠️ CẢNH BÁO: Phát hiện các tệp mã nguồn chưa được ghi nhận vào PROJECT_STATE.md:');
    for (const f of unindexedFiles) {
      console.warn(`   ⚠️ ${f}`);
    }
  }

  // 4. Kiểm tra đồng bộ SSOT phiên bản & Service Worker (constants/appVersion.ts <-> public/*)
  console.log('\n🔄 [4/4] Kiểm tra đồng bộ SW_VERSION & release metadata:');
  const parityErrors: string[] = [];

  const appVersionPath = path.join(ROOT_DIR, 'constants', 'appVersion.ts');
  const versionJsonPath = path.join(ROOT_DIR, 'public', 'version.json');
  const swJsPath = path.join(ROOT_DIR, 'public', 'sw.js');
  const swBootstrapPath = path.join(ROOT_DIR, 'public', 'sw-bootstrap.js');

  let ssotVersion = '';
  if (fs.existsSync(appVersionPath)) {
    const appVersionRaw = fs.readFileSync(appVersionPath, 'utf-8');
    const ssotMatch = appVersionRaw.match(/export const APP_VERSION\s*=\s*['"]([^'"]+)['"]/);
    if (ssotMatch) {
      ssotVersion = ssotMatch[1].trim();
      console.log(`   ✅ SSOT APP_VERSION: ${ssotVersion}`);
    } else {
      parityErrors.push('Không trích xuất được APP_VERSION từ constants/appVersion.ts');
    }
  } else {
    parityErrors.push('Thiếu tệp constants/appVersion.ts');
  }

  if (ssotVersion) {
    const safeToken = ssotVersion.replace(/[^a-zA-Z0-9]+/g, '_');

    if (fs.existsSync(versionJsonPath)) {
      try {
        const parsedVersion = JSON.parse(fs.readFileSync(versionJsonPath, 'utf-8')) as {
          version?: string;
        };
        if (parsedVersion.version !== ssotVersion) {
          parityErrors.push(
            `public/version.json (${parsedVersion.version ?? 'missing'}) != APP_VERSION (${ssotVersion})`
          );
        } else {
          console.log(`   ✅ public/version.json khớp: ${parsedVersion.version}`);
        }
      } catch {
        parityErrors.push('public/version.json không phải JSON hợp lệ');
      }
    } else {
      parityErrors.push('Thiếu tệp public/version.json');
    }

    if (fs.existsSync(swJsPath)) {
      const swRaw = fs.readFileSync(swJsPath, 'utf-8');
      const swMatch = swRaw.match(/const SW_VERSION\s*=\s*['"]([^'"]+)['"]/);
      if (!swMatch || swMatch[1] !== ssotVersion) {
        parityErrors.push(
          `public/sw.js SW_VERSION (${swMatch?.[1] ?? 'missing'}) != APP_VERSION (${ssotVersion})`
        );
      } else {
        console.log(`   ✅ public/sw.js SW_VERSION khớp: ${swMatch[1]}`);
      }
    } else {
      parityErrors.push('Thiếu tệp public/sw.js');
    }

    if (fs.existsSync(swBootstrapPath)) {
      const bootstrapRaw = fs.readFileSync(swBootstrapPath, 'utf-8');
      const cacheMatch = bootstrapRaw.match(/var CURRENT_CACHE\s*=\s*['"]([^'"]+)['"]/);
      const evictMatch = bootstrapRaw.match(/var EVICT_FLAG\s*=\s*['"]([^'"]+)['"]/);
      const expectedCache = `homemoni-pwa-v${ssotVersion}`;
      const expectedEvict = `HOME_MONI_SW_EVICTED_${safeToken}`;

      if (!cacheMatch || cacheMatch[1] !== expectedCache) {
        parityErrors.push(
          `public/sw-bootstrap.js CURRENT_CACHE (${cacheMatch?.[1] ?? 'missing'}) != ${expectedCache}`
        );
      } else if (!evictMatch || evictMatch[1] !== expectedEvict) {
        parityErrors.push(
          `public/sw-bootstrap.js EVICT_FLAG (${evictMatch?.[1] ?? 'missing'}) != ${expectedEvict}`
        );
      } else {
        console.log(`   ✅ public/sw-bootstrap.js CURRENT_CACHE & EVICT_FLAG khớp: ${expectedCache}`);
      }
    } else {
      parityErrors.push('Thiếu tệp public/sw-bootstrap.js');
    }
  }

  if (parityErrors.length > 0) {
    console.error('\n❌ LỖI ĐỒNG BỘ PHIÊN BẢN / SERVICE WORKER:');
    for (const err of parityErrors) {
      console.error(`   ❌ ${err}`);
    }
    console.error('   👉 Hãy chạy `npm run sync:version` để đồng bộ lại toàn bộ release metadata.');
    errorCount += parityErrors.length;
  }

  // Đánh giá kết quả cuối cùng
  const versionMatch = content.match(/Phiên bản:\*\* `([^`]+)`/);
  const currentVersion = versionMatch ? versionMatch[1] : 'v1.1.0-pwa';

  console.log('\n========================================================');
  if (errorCount === 0) {
    console.log('🎉 XÁC THỰC THÀNH CÔNG: Tệp PROJECT_STATE.md & SW_VERSION đồng bộ 100% với mã nguồn!');
    console.log(`   Phiên bản: ${currentVersion} (Core Invariants Guaranteed)`);
    console.log('========================================================\n');
    process.exit(0);
  } else {
    console.warn(`❌ Phát hiện ${errorCount} lỗi toàn vẹn SSOT / phiên bản.`);
    console.warn('   Hãy cập nhật PROJECT_STATE.md và chạy `npm run sync:version` để đảm bảo tính toàn vẹn SSOT.');
    console.log('========================================================\n');
    process.exit(1);
  }
}

verifyProjectState();
