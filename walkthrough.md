# Security Summary

**Reviewed Files**: 34
**Issues Resolved**: 8

### Issues Resolved
| Area | File | Line | What Was Happening | Impact | Status | How It Was Fixed |
|---|---|---|---|---|---|---|
| Biometric-Only Lock Bypass | `context/FinanceContext.tsx`, `components/auth/LoginGateView.tsx` | 2059, 125 | When a profile registered Face ID without setting a numeric passcode, `verifyMemberPasscode` returned `true` for any code (`else if (!hasAnyAppPasscode)`), and `/login` treated the app as unlocked (`"Vào ngay (chưa đặt mã)"`). | High | Fixed | Removed the empty-passcode fallback in `verifyMemberPasscode`, guarded `bypassLockForFirstSetup` against existing credentials, and included `hasAuthCredential` in `LoginGateView` lock detection. |
| Unauthenticated Biometric Re-Enrollment | `components/auth/LoginGateView.tsx` | 290, 755, 977 | While `/login` was locked, an unauthenticated user could switch to a member slot without Face ID and register a new Face ID credential directly from the lock screen. | High | Fixed | Blocked Face ID registration and removal whenever `isLockedMode` is active; enrollment is restricted to first-time unlocked setup or authenticated Security Settings. |
| Weak Passcode Hashing & Fallbacks | `lib/authSecurity.ts`, `context/FinanceContext.tsx` | 134, 165, 2041 | Local passcodes used single-round SHA-256 with a non-cryptographic `Math.random()` / FNV-1a fallback when Web Crypto was missing. | Medium | Fixed | Upgraded `hashPasscode` to PBKDF2-HMAC-SHA256 (120,000 iterations) with 128-bit CSPRNG salts, removed weak fallbacks, kept legacy verification compatible with constant-time comparison, and auto-upgraded legacy hashes on valid sign-in. |
| Ephemeral / Missing Lockout on Local Auth Gates | `lib/authSecurity.ts`, `components/auth/LoginGateView.tsx`, `components/auth/QuickAuthGate.tsx`, `components/auth/StepUpAuthModal.tsx` | 79, 95, 55, 31 | `/login` kept failed attempts only in React component state (cleared on page refresh), while Quick Auth and Step-Up Auth had no attempt throttling. | Medium | Fixed | Added persistent escalating cooldown storage (`getAuthLockoutState`, `recordFailedAuthAttempt`, `clearAuthLockout`) across `/login`, Quick Auth, and Step-Up Auth (5 failures -> 30s, 10 -> 120s, 15+ -> 300s). |
| CSV Formula Injection in Transaction Export | `lib/storage.ts` | 267 | Exporting transactions to CSV quoted double quotes only, leaving values starting with `=`, `+`, `-`, `@`, or tabs executable as spreadsheet formulas in Excel/Sheets. | Medium | Fixed | Exported and applied `escapeCsvCell` to prefix leading formula triggers (including after whitespace/tabs) with `'` before CSV quoting. |
| Prototype Pollution Keys in Imported Backups | `lib/storage.ts` | 142, 162 | `loadStoredDataV3` and `parseSyncBundleText` parsed raw JSON strings without filtering `__proto__`, `constructor`, or `prototype` keys. | Low | Fixed | Replaced `JSON.parse` calls with `safeJsonParse` using a reviver that strips `__proto__`, `constructor`, and `prototype` keys. |
| Predictable Invite Codes & Unthrottled Household Join | `supabase/schema.sql` | 473, 484, 579 | Household pairing used a 4-character invite code generated with `random()` and had no failed-attempt limit inside `join_household_by_code`. | Medium | Fixed | Replaced invite code generation with 8-character cryptographic `gen_random_bytes(8)` (`MONI-XXXX-XXXX`), added an RLS-locked `household_join_attempts` table, and enforced a 5 failures / 15 minutes rate limit per authenticated user. |
| Vulnerable `ws` Dependency | `package.json`, `bun.lock` | 35 | `ws@8.22.0` (under `@google/genai`) had a high-severity denial-of-service advisory via unbounded pong frames. | High | Fixed | Installed `ws@^8.23.1` and refreshed `bun.lock` so both direct and transitive `ws` resolve to `8.23.1`; verified clean with `bun audit`. |

### Safeguards Verified
| Area | File | How It's Protected |
|---|---|---|
| Server-Side AI API Keys & Auth | `server.ts`, `lib/serverSecurity.ts` | `GEMINI_API_KEY` stays strictly server-side; all `/api/ai/*` routes enforce Supabase JWT verification via `evaluateAiRouteAccess` (when Cloud is configured) or same-origin + `X-Requested-With` in local preview, plus `SlidingWindowRateLimiter` and Zod payload bounds (`lib/apiSchemas.ts`). |
| Database Multi-Tenant Isolation | `supabase/schema.sql` | Every household table enables Row Level Security scoped via `is_household_member(household_id)`, `profiles` update trigger prevents privilege escalation of `role`/`household_id`, and `storage.objects` policies enforce household-folder prefixes (`hh_<uuid>/...`) on Snag photos and GLB models. |
| Safe UI Rendering & Input Validation | `components/`, `lib/validations.ts` | React JSX text bindings and strict Zod schemas protect UI components and storage/sync imports; no raw HTML sinks are used for user content. |
| HTTP Security Headers | `server.ts` | Express middleware sets `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `X-Frame-Options` (when non-iframe), and `Permissions-Policy`. |

### Follow-Up Architectural Decisions (Preserving Preview Usability)
- **Public Seed Data & Static Assets in Fresh Browsers**: Fresh or incognito visits load hardcoded personal/family fixtures (`constants/mockData.ts`, `system_context.ts`) and public files in `public/assets/aistudio/` because `DEFAULT_SETTINGS.requireAuthOnOpen` is `false` and Supabase Cloud login is optional on boot. Separating real family figures out of the public JS bundle/static folder or requiring Cloud sign-in before rendering personal data requires a product-flow choice.
- **Client-Side WebAuthn & Browser Storage**: Local WebAuthn assertions are checked client-side without a server challenge store, and `localStorage`/IndexedDB data is stored unencrypted in browser storage if an unlocked browser profile is shared.

---

## PoC Verification

### 1. Biometric-Only Lock & Unauthenticated Enrollment Bypass
#### Summary
| Field | Value |
|---|---|
| Issue Type | Authentication Bypass / Unauthorized Credential Enrollment |
| Impact | High |
| Affected File | `context/FinanceContext.tsx:2059`, `components/auth/LoginGateView.tsx:125` |
| Test Scenario | Enable Face ID on `HUSBAND` with no passcode configured, open `/login`, enter arbitrary code `1234`, click `"Vào ngay (chưa đặt mã)"`, or switch to `WIFE` and attempt `"Đăng ký Face ID"`. |

#### How It Was Fixed
Removed the `else if (!hasAnyAppPasscode(settings))` auto-pass branch in `verifyMemberPasscode`, added `hasAnyAuthCredential(settings)` check to `bypassLockForFirstSetup` and `LoginGateView.isLockedMode`, and disabled Face ID registration/removal controls while `isLockedMode` is true.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | `LoginGateView` computes `isLockedMode = hasAuthCredential \|\| hasPasscodeConfigured` (`components/auth/LoginGateView.tsx:125`) | Lock screen stays in locked mode (`"Vào ngay"` hidden) |
| 2 | Submitting `1234` checks `isLockedMode && !hasPasscodeConfigured` (`LoginGateView.tsx:193`) and `verifyMemberPasscode` (`FinanceContext.tsx:2033-2085`) | Returns `false`; `recordFailedAuthAttempt` increments counter |
| 3 | Switching to `WIFE` and clicking Face ID or `"Nền khóa"` hits `isLockedMode` guard (`LoginGateView.tsx:300, 755, 987`) | Registration blocked and button disabled until unlocked |

#### Conclusion
**Fix Verified** — Biometric-only locks cannot be bypassed with arbitrary passcodes, skip links, or unauthenticated Face ID enrollment.

---

### 2. Persistent Cross-Reload Brute-Force Lockout
#### Summary
| Field | Value |
|---|---|
| Issue Type | Missing / Bypassable Rate Limiting |
| Impact | Medium |
| Affected File | `lib/authSecurity.ts:79`, `components/auth/LoginGateView.tsx:95`, `components/auth/QuickAuthGate.tsx:55`, `components/auth/StepUpAuthModal.tsx:31` |
| Test Scenario | Submit 5 wrong passcodes on `/login`, Quick Auth, or Step-Up Auth, then reload the page (`F5`) and attempt another passcode or Face ID unlock immediately. |

#### How It Was Fixed
Moved attempt tracking and cooldown timestamps into `localStorage`-backed `HOME_MONI_AUTH_LOCKOUT_V1` via `recordFailedAuthAttempt` and `getAuthLockoutState`, escalating cooldowns from 30s to 120s to 300s and checking `lockoutRemaining > 0` across all three auth gates.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | 5th wrong passcode calls `recordFailedAuthAttempt(scope)` (`lib/authSecurity.ts:102-120`) | Stores `lockedUntilMs = nowMs + 30_000` in `localStorage` |
| 2 | User reloads browser and re-opens `/login`, Quick Auth, or Step-Up Auth | Component initializes `lockoutRemaining` from `getAuthLockoutState(scope)` |
| 3 | Submission handlers check `if (lockoutRemaining > 0) return;` and buttons stay `disabled` | Requests blocked for remaining cooldown duration |

#### Conclusion
**Fix Verified** — Failed-attempt lockouts persist across reloads and cover `/login`, Quick Auth, and Step-Up Auth uniformly.

---

### 3. PBKDF2-HMAC-SHA256 Upgrade for Passcode Hashing
#### Summary
| Field | Value |
|---|---|
| Issue Type | Weak Key Derivation / Non-Cryptographic Fallback |
| Impact | Medium |
| Affected File | `lib/authSecurity.ts:134-229`, `context/FinanceContext.tsx:2041-2080` |
| Test Scenario | Create a new passcode (`hashPasscode('2468')`) or sign in with an existing legacy single-round SHA-256 hash. |

#### How It Was Fixed
Replaced single-round SHA-256 and weak fallback generators with Web Crypto `PBKDF2` (HMAC-SHA256, 120,000 iterations, 128-bit random salt) and constant-time equality, while transparently migrating verified legacy SHA-256 hashes to PBKDF2.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | `hashPasscode` calls `generateSaltHex(16)` (`crypto.getRandomValues`) and `pbkdf2Sha256Hex` (`lib/authSecurity.ts:197-205`) | Produces `pbkdf2_v1$...` digest with 120,000 iterations |
| 2 | Existing user enters correct PIN matching legacy unprefixed SHA-256 hash (`verifyPasscode` lines `223-225`) | Verified with `constantTimeEqual` |
| 3 | `verifyMemberPasscode` detects `isLegacyPasscodeHash` (`FinanceContext.tsx:2042, 2057`) | Re-hashes PIN with PBKDF2 and updates `settings` |

#### Conclusion
**Fix Verified** — Passcodes use strong salted PBKDF2 key derivation while seamlessly migrating legacy devices without locking out existing users.

---

### 4. CSV Formula Injection in Transaction Exports
#### Summary
| Field | Value |
|---|---|
| Issue Type | Spreadsheet Formula Injection |
| Impact | Medium |
| Affected File | `lib/storage.ts:267-271` |
| Test Scenario | Export a transaction whose note or account name contains `=cmd\|"/C calc"!A0` or `  =HYPERLINK("http://evil")`. |

#### How It Was Fixed
Added `escapeCsvCell` to detect leading `=`, `+`, `-`, `@`, `\t`, or `\r` (including after leading spaces) and prepend a single quote `'` before escaping quotes.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | `exportTransactionsToCsv` passes every cell through `escapeCsvCell(value)` (`lib/storage.ts:267-271`) | Regex `/^[\t\r ]*[=+\-@]/` matches payload |
| 2 | Leading `'` is prepended and internal `"` characters are doubled | Outputs `"'=cmd\|""/C calc""!A0"` |
| 3 | Spreadsheet application opens CSV file | Treated strictly as literal text, not a formula |

#### Conclusion
**Fix Verified** — Potentially dangerous formula prefixes in exported CSV fields are neutralized before download.

---

### 5. Prototype Pollution Keys on JSON Storage & Backup Parsing
#### Summary
| Field | Value |
|---|---|
| Issue Type | Unsafe JSON Deserialization |
| Impact | Low |
| Affected File | `lib/storage.ts:142-163` |
| Test Scenario | Import a sync backup file containing `"__proto__": { "polluted": true }` or `"constructor": ...` keys via `parseSyncBundleText`. |

#### How It Was Fixed
Introduced `safeJsonParse` with a JSON reviver dropping `__proto__`, `constructor`, and `prototype` keys in both `loadStoredDataV3` and `parseSyncBundleText`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Backup text enters `parseSyncBundleText` (`lib/storage.ts`) | Calls `safeJsonParse(trimmed)` |
| 2 | Reviver checks `key === "__proto__" \|\| key === "constructor" \|\| key === "prototype"` (`lib/storage.ts:144`) | Returns `undefined`, omitting the key |
| 3 | Zod schema `AppDataBackupSchema.safeParse` validates remaining structure | Malicious keys stripped; valid data preserved |

#### Conclusion
**Fix Verified** — Special prototype keys in imported JSON backups or stored payloads are stripped prior to schema validation and merging.

---

### 6. Household Invite Code Entropy & Brute-Force Rate Limiting
#### Summary
| Field | Value |
|---|---|
| Issue Type | Predictable Token / Unthrottled Join Endpoint |
| Impact | Medium |
| Affected File | `supabase/schema.sql:473-505, 579-630` |
| Test Scenario | Authenticated attacker loops `join_household_by_code` RPC calls guessing 4-character invite codes. |

#### How It Was Fixed
Upgraded `generate_household_invite_code()` to generate 8-character CSPRNG tokens (`MONI-XXXX-XXXX`) via `pgcrypto`, created private rate-limit tracking table `public.household_join_attempts` (all public/anon/auth privileges revoked), and capped `join_household_by_code` at 5 failed attempts per 15 minutes per user.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | `create_household` generates invite code via `gen_random_bytes(8)` (`supabase/schema.sql:492-503`) | ~1.1 trillion possible codes (`MONI-XXXX-XXXX`) |
| 2 | User submits incorrect codes to `join_household_by_code` (`supabase/schema.sql:605-627`) | Each failure inserts a row into `household_join_attempts` and returns generic error |
| 3 | 6th attempt within 15 minutes hits `IF v_recent_failures >= 5` (`supabase/schema.sql:610-612`) | RPC raises rate-limit exception before querying `households` |

#### Conclusion
**Fix Verified** — Invite code guessing is mitigated by high-entropy cryptographic codes and per-account server-side rate limiting.
