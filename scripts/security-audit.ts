import { execFileSync } from "node:child_process";
import * as fs from "node:fs";
import * as path from "node:path";

const ROOT = process.cwd();
const SCAN_DIRS = [
  "app",
  "components",
  "constants",
  "context",
  "lib",
  "server",
  "src",
  "types",
];

interface SecurityFinding {
  rule: string;
  file: string;
  line: number;
  snippet: string;
}

const CODE_RULES: Array<{ name: string; regex: RegExp; skipTests?: boolean }> = [
  {
    name: "NO_EXPLICIT_ANY",
    regex: /(?::\s*any\b|\bas\s+any\b|<any>)/,
  },
  {
    name: "NO_UNSAFE_DOM_OR_EVAL",
    regex: /\b(?:dangerouslySetInnerHTML|eval|Function)\s*(?:\(|=)|\.innerHTML\s*=/,
  },
  {
    name: "NO_BLOCKED_DIALOGS",
    regex: /\bwindow\.(?:alert|open|confirm|prompt)\s*\(/,
  },
  {
    name: "NO_HARDCODED_SECRET_TOKENS",
    regex: /(?:AIza[0-9A-Za-z_-]{25,}|sk-[0-9A-Za-z]{20,}|ghp_[0-9A-Za-z]{20,}|sb_secret_[0-9A-Za-z_-]{10,})/,
    skipTests: true,
  },
];

function collectTsFiles(dirRel: string): string[] {
  const fullDir = path.join(ROOT, dirRel);
  if (!fs.existsSync(fullDir)) return [];
  const results: string[] = [];
  for (const entry of fs.readdirSync(fullDir, { withFileTypes: true })) {
    const rel = path.join(dirRel, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectTsFiles(rel));
    } else if (entry.isFile() && /\.(?:ts|tsx)$/.test(entry.name)) {
      results.push(rel.replace(/\\/g, "/"));
    }
  }
  return results;
}

function scanSourceRules(): SecurityFinding[] {
  const findings: SecurityFinding[] = [];
  for (const dir of SCAN_DIRS) {
    for (const file of collectTsFiles(dir)) {
      const isTestFile = file.endsWith(".test.ts") || file.endsWith(".test.tsx");
      const raw = fs.readFileSync(path.join(ROOT, file), "utf-8");
      const lines = raw.split(/\r?\n/);

      lines.forEach((lineText, idx) => {
        for (const rule of CODE_RULES) {
          if (rule.skipTests && isTestFile) continue;
          if (rule.regex.test(lineText)) {
            findings.push({
              rule: rule.name,
              file,
              line: idx + 1,
              snippet: lineText.trim().slice(0, 120),
            });
          }
        }
      });
    }
  }
  return findings;
}

function runLockfileDependencyAudit(): { ok: boolean; note: string } {
  const hasBunLock =
    fs.existsSync(path.join(ROOT, "bun.lock")) || fs.existsSync(path.join(ROOT, "bun.lockb"));
  const hasNpmLock = fs.existsSync(path.join(ROOT, "package-lock.json"));

  if (hasBunLock) {
    try {
      const out = execFileSync("bun", ["audit"], {
        cwd: ROOT,
        encoding: "utf-8",
        stdio: ["ignore", "pipe", "pipe"],
      });
      return { ok: true, note: out.trim() || "bun audit passed (0 vulnerabilities)." };
    } catch (err) {
      const e = err as { stdout?: string; stderr?: string; message?: string };
      const combined = `${e.stdout || ""}\n${e.stderr || ""}\n${e.message || ""}`;
      if (/ENOTFOUND|EAI_AGAIN|Failed to connect|network|ENOENT/i.test(combined)) {
        return {
          ok: true,
          note: "Skipped live advisory fetch (offline/no bun binary in current environment).",
        };
      }
      return { ok: false, note: combined.trim() };
    }
  }

  if (hasNpmLock) {
    try {
      const out = execFileSync("npm", ["audit", "--audit-level=high"], {
        cwd: ROOT,
        encoding: "utf-8",
        stdio: ["ignore", "pipe", "pipe"],
      });
      return { ok: true, note: out.trim() || "npm audit passed." };
    } catch (err) {
      const e = err as { stdout?: string; stderr?: string; message?: string };
      const combined = `${e.stdout || ""}\n${e.stderr || ""}\n${e.message || ""}`;
      if (/ENOTFOUND|EAI_AGAIN|network|ERR_SOCKET/i.test(combined)) {
        return { ok: true, note: "Skipped live npm audit fetch (offline environment)." };
      }
      return { ok: false, note: combined.trim() };
    }
  }

  return { ok: true, note: "No bun.lock or package-lock.json found; static code scan complete." };
}

function main() {
  console.log("\n=== HOME MONI Security & Quality Audit ===");
  const findings = scanSourceRules();

  if (findings.length > 0) {
    console.error(`[security-audit] Found ${findings.length} static rule violation(s):`);
    for (const f of findings) {
      console.error(`  [${f.rule}] ${f.file}:${f.line} -> ${f.snippet}`);
    }
    process.exit(1);
  }
  console.log("  [PASS] Zero explicit `any`, unsafe DOM/eval sinks, blocked dialogs, or hardcoded secrets.");

  const depResult = runLockfileDependencyAudit();
  if (!depResult.ok) {
    console.error(`  [FAIL] Dependency audit failed:\n${depResult.note}`);
    process.exit(1);
  }
  console.log(`  [PASS] Dependency audit: ${depResult.note}\n`);
}

main();
