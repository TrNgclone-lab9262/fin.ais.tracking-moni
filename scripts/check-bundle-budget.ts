import * as fs from "node:fs";
import * as path from "node:path";
import * as zlib from "node:zlib";

interface ChunkStat {
  file: string;
  rawBytes: number;
  gzipBytes: number;
  limitRawKb: number;
  limitGzipKb: number;
  exceeded: boolean;
}

const DIST_ASSETS_DIR = path.join(process.cwd(), "dist", "assets");

const TOTAL_GZIP_BUDGET_KB = 1750;

function resolveChunkLimits(filename: string): { limitRawKb: number; limitGzipKb: number } {
  if (filename.endsWith(".css")) {
    return { limitRawKb: 280, limitGzipKb: 45 };
  }
  if (filename.startsWith("vendor-three-")) {
    return { limitRawKb: 950, limitGzipKb: 280 };
  }
  if (filename.startsWith("vendor-pdf-")) {
    return { limitRawKb: 700, limitGzipKb: 230 };
  }
  if (filename.startsWith("vendor-charts-")) {
    return { limitRawKb: 550, limitGzipKb: 180 };
  }
  if (filename.startsWith("vendor-react-")) {
    return { limitRawKb: 450, limitGzipKb: 150 };
  }
  if (filename.startsWith("InteriorStudioView-")) {
    return { limitRawKb: 520, limitGzipKb: 130 };
  }
  if (filename.startsWith("index-")) {
    return { limitRawKb: 1150, limitGzipKb: 240 };
  }
  return { limitRawKb: 450, limitGzipKb: 150 };
}

function formatKb(bytes: number): string {
  return `${(bytes / 1024).toFixed(1)} KB`;
}

function main() {
  if (!fs.existsSync(DIST_ASSETS_DIR)) {
    console.error(`[check-bundle-budget] Missing ${DIST_ASSETS_DIR}. Run "npm run build" first.`);
    process.exit(1);
  }

  const files = fs
    .readdirSync(DIST_ASSETS_DIR)
    .filter((f) => f.endsWith(".js") || f.endsWith(".css"))
    .sort();

  if (files.length === 0) {
    console.error("[check-bundle-budget] No .js or .css assets found in dist/assets.");
    process.exit(1);
  }

  const stats: ChunkStat[] = [];
  let totalRaw = 0;
  let totalGzip = 0;
  let hasViolation = false;

  for (const file of files) {
    const fullPath = path.join(DIST_ASSETS_DIR, file);
    const content = fs.readFileSync(fullPath);
    const rawBytes = content.byteLength;
    const gzipBytes = zlib.gzipSync(content, { level: 9 }).byteLength;
    totalRaw += rawBytes;
    totalGzip += gzipBytes;

    const { limitRawKb, limitGzipKb } = resolveChunkLimits(file);
    const exceeded = rawBytes / 1024 > limitRawKb || gzipBytes / 1024 > limitGzipKb;
    if (exceeded) hasViolation = true;

    stats.push({
      file,
      rawBytes,
      gzipBytes,
      limitRawKb,
      limitGzipKb,
      exceeded,
    });
  }

  console.log("\n=== HOME MONI Bundle Budget Report ===");
  for (const s of stats) {
    const status = s.exceeded ? "FAIL" : "PASS";
    console.log(
      `  [${status}] ${s.file.padEnd(38)} raw=${formatKb(s.rawBytes).padStart(9)} (<= ${s.limitRawKb} KB) | gzip=${formatKb(s.gzipBytes).padStart(8)} (<= ${s.limitGzipKb} KB)`
    );
  }

  const totalGzipKb = totalGzip / 1024;
  const totalExceeded = totalGzipKb > TOTAL_GZIP_BUDGET_KB;
  if (totalExceeded) hasViolation = true;

  console.log(
    `\n  TOTAL ASSETS: raw=${formatKb(totalRaw)} | gzip=${formatKb(totalGzip)} (budget <= ${TOTAL_GZIP_BUDGET_KB} KB)`
  );

  if (hasViolation) {
    console.error("\n[check-bundle-budget] Bundle budget exceeded!");
    process.exit(1);
  }
  console.log("[check-bundle-budget] All chunks within production bundle budgets.\n");
}

main();
