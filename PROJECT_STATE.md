# HOME MONI — MASTER LIVING PROJECT STATE (SSOT)
> **Tệp Chủ Tối Thượng & Bản Đặc Tả Trạng Thái Dự Án (Single Source of Truth)**  
> **Phiên bản:** `v2.0.0-arch-hardening-complete` | **Ngày phát hành:** 2026-12-16 | **Môi trường:** Production Ready (Zero-Exposure Cloud RBAC · Local-Only Fallback Mode · Modular Domain Hooks & Engines · Encrypted JSON Backup · Safe Storage Compaction · Bundle Budget & CI Security Audit · Strict CSP & PWA)  
> **Tiêu chuẩn Thiết kế:** Calm Slate Fintech + Warm Architectural Studio | **Mô hình Kế toán:** Event Sourcing Dual-Member + Bank-Grade Micro-Chỉ Gold Ledger + Live BOQ

---

## 1. PROJECT IDENTITY & SYSTEM METADATA

| Thuộc tính | Giá trị chi tiết |
| :--- | :--- |
| **Tên Ứng dụng** | **HOME MONI** (*Home Money Intelligence - Quản Lý Tài Chính Tổ Ấm*) |
| **Đối tượng Sử dụng** | Gia đình / Tổ ấm đa thành viên (Thành viên 1 & Thành viên 2 tùy chỉnh tên theo từng Tổ ấm) |
| **Mục tiêu Cốt lõi** | Quản trị dòng tiền minh bạch, bảo mật Cloud-First Zero-Exposure & phê duyệt Admin, kiểm soát kỷ luật 2 thẻ tín dụng, theo dõi hạn mức ngày thích ứng và gia tăng tài sản ròng bền vững. |
| **Kho Lưu Trữ GitHub** | `https://github.com/TrNgclone-lab9262/fin.ais.tracking-moni` |
| **Môi trường Trực tuyến** | Song song: **Google AI Studio** (`https://app-home-moni.ai.studio`) & **Google Antigravity** |
| **Skill Phát Hành** | `home-moni-ais-git-release` (GitHub Flow + CI Check + Conventional Commits + SemVer) |
| **Tech Stack** | React 19 (`^19.0.1`), TypeScript (`^7.0.2`), Vite (`^8.3.0`), Tailwind CSS v4 (`^4.3.3`), Three.js (`^0.187.0`), Recharts (`^3.10.1`), Motion (`^12.23.24`), Lucide React (`^0.546.0`), Zod (`^4.6.7`), `@google/genai` (`^3.4.0`) |
| **Kiến trúc Trình diễn** | Responsive Adaptive Shell: Phân tách hoàn toàn Desktop Shell (`>= 768px`) và Mobile Shell (`< 768px`) để tối ưu hiệu năng và triệt tiêu lỗi render ẩn $0 \times 0$ của Recharts. |
| **Tầng Dữ liệu** | Offline-First LocalStorage V4 Cache (`HOME_MONI_DATA_V4`, tự động migrate từ `homemoni_data_v3`) kết hợp Backend Express (`/api/ai/*`) & sẵn sàng đồng bộ Supabase Cloud. |

---

## 2. NON-NEGOTIABLE ARCHITECTURAL INVARIANTS (6 QUY TẮC BẤT BIẾN)

Mọi hoạt động phát triển, sửa đổi, tái cấu trúc hoặc sinh mã bằng AI **BẮT BUỘC** phải tuân thủ nghiêm ngặt 6 nguyên tắc bất biến sau:

### Invariant 1: Event Sourcing Accounting (Số dư tính từ chuỗi sự kiện)
* **Tuyệt đối không lưu cứng số dư tài khoản:** Thuộc tính `currentBalance` trong danh sách `accounts` không bao giờ được cập nhật thủ công tùy tiện.
* **Quy tắc tính:** Mọi thay đổi về số dư phải được tính toán thông qua hàm thuần túy `recalculateAccountBalances(accounts, transactions)`:
  * *Tài khoản thường (Bank, Cash, E-Wallet):*
    $$\text{Balance} = \text{initialBalance} + \sum \text{Incomes} - \sum \text{Expenses} - \sum \text{TransfersOut} + \sum \text{TransfersIn}$$
  * *Thẻ tín dụng (Credit Card):* Thể hiện dư nợ thực tế đang sử dụng:
    $$\text{DebtBalance} = \text{initialBalance} + \sum \text{Expenses} - \sum \text{Repayments/Incomes}$$

### Invariant 2: BIDV Dual Credit Card Safety Guardrails (Kỷ luật 2 Thẻ Tín Dụng)
* **Cấu hình 2 thẻ:**
  * **Thẻ Thành viên 1 (Chồng):** Hạn mức $50.000.000$ VNĐ (tùy chỉnh theo hồ sơ thực tế).
  * **Thẻ Thành viên 2 (Vợ):** Hạn mức $20.000.000$ VNĐ (tùy chỉnh theo hồ sơ thực tế).
* **Chu kỳ sao kê & Thanh toán:**
  * Ngày 20 hằng tháng: Chốt sao kê chu kỳ.
  * Ngày 06 tháng kế tiếp: Hạn chót thanh toán dư nợ để hưởng trọn 45 ngày miễn lãi ($0\%$).
* **Tỷ lệ an toàn tín dụng (*Credit Utilization*):** Luôn cảnh báo trực quan khi dư nợ vượt quá $30\%$ hạn mức.

### Invariant 3: Responsive Dual-Shell Separation (Triệt tiêu lỗi Recharts 0x0)
* **Không bao giờ dùng CSS `hidden` thuần túy để ẩn chứa các thẻ `<ResponsiveContainer>` của Recharts.**
* `app/page.tsx` phải dùng cơ chế phát hiện viewport (`isMobile` state kết hợp `window.matchMedia`) để chỉ mount duy nhất 1 Shell tương ứng:
  * Nếu màn hình di động: Chỉ mount `Mobile Shell` (Bento layout, thumb-zone, Bottom Navigation).
  * Nếu màn hình Desktop: Chỉ mount `Desktop Shell` (Sidebar, TopBar, Bảng 8 cột, Recharts).
* Mọi thẻ `<ResponsiveContainer>` phải luôn kèm thuộc tính bảo vệ `minWidth={0} minHeight={0}`.

### Invariant 4: Calm Slate Fintech Design System
* **Bảng màu định danh:**
  * Primary Navy: `#1E3A8A` (Sidebar, Thương hiệu, Điểm nhấn uy tín).
  * Active Blue: `#2563EB` (Action buttons, Active states, Link, Thẻ Chồng).
  * Canvas Neutral: `#F6F8FB` (Nền ứng dụng nhẹ mắt, không gây mỏi).
  * Card Background: `#FFFFFF` kết hợp viền Slate nhẹ `#DCE4EE` hoặc `#E2E8F0`.
  * Status Colors: Thu nhập/An toàn: Emerald (`#10B981`), Chi tiêu/Cảnh báo: Rose (`#F43F5E`), Hũ ngân sách: Amber (`#F59E0B`).

### Invariant 5: Zero-Any TypeScript & Zod Data Contracts
* Nghiêm cấm sử dụng kiểu `any` trong toàn bộ codebase.
* Mọi cấu trúc dữ liệu lưu trữ, import/export hoặc nhận từ Cloud phải được kiểm tra qua Zod schema trong `lib/validations.ts`. Nếu dữ liệu bị hỏng, hệ thống tự kích hoạt fallback an toàn thay vì làm ứng dụng crash.

### Invariant 6: Zero-Exposure Cloud-First Gate, Admin RBAC & Scoped Offline Cache
* **Không lộ dữ liệu gia đình trước khi xác thực:** Người dùng ẩn danh / trình duyệt mới chỉ thấy cổng đăng nhập `CloudGateScreen`. Toàn bộ dữ liệu thật chỉ được nạp từ Supabase sau khi tài khoản được Quản trị viên phê duyệt (`access_status === 'APPROVED'`) và thuộc một Tổ ấm hợp lệ (`household_id`).
* **Bộ nhớ trình duyệt phân vùng:** `localStorage` được phân tách hoàn toàn theo khóa `{ userId, householdId }` (`lib/storage.ts`) để hỗ trợ chuyển đổi nhiều email / nhiều dự án trên cùng máy mà không rò rỉ chéo.
* **Tài nguyên bảo mật qua Proxy Server:** Ảnh mặt bằng & tài liệu riêng tư đặt tại `private_assets/aistudio/` và chỉ phục vụ qua `/api/protected-assets/:filename` kèm xác thực JWT + Admin Approval.

---

## 3. TECH STACK & SYSTEM ARCHITECTURE MAP

```
┌────────────────────────────────────────────────────────────────────────┐
│                        TẦNG TRÌNH DIỄN (UI/UX)                        │
├──────────────────────────────────┬─────────────────────────────────────┤
│      DESKTOP SHELL (>= 768px)    │        MOBILE SHELL (< 768px)       │
│ • Sidebar Navigation             │ • Mobile Header Bar                 │
│ • TopBar đa năng (Search, Add)   │ • Bento Net Worth Compact Card      │
│ • Bảng giao dịch 8 cột nâng cao  │ • 3-Second Quick Numpad Sheet       │
│ • 8 Khối Recharts Interactive    │ • Bottom Navigation Bar             │
│ • ModuleChunkErrorBoundary       │ • Vite vendorChunks + Lazy Retry    │
└──────────────────────────────────┴─────────────────────────────────────┘
                                   │
                                   ▼
┌────────────────────────────────────────────────────────────────────────┐
│               TẦNG QUẢN TRỊ TRẠNG THÁI (STATE & DOMAIN ENGINE)         │
├────────────────────────────────────────────────────────────────────────┤
│ • FinanceContext Facade (useFinance) điều phối 7 Domain Hooks chuyên sâu│
│   (CloudSync, Security/Shell, Ledger, SkyOne, Gold, Interior, Alerts)  │
│ • Pure Domain Helpers & Event Sourcing (recalculateAccountBalances)    │
│ • Adaptive Daily Limit, 6 Jars Budget & Cross-App NetWorth Selectors   │
└──────────────────────────────────┬─────────────────────────────────────┘
                                   │
                                   ▼
┌────────────────────────────────────────────────────────────────────────┐
│          TẦNG BACKEND API & LƯU TRỮ DỮ LIỆU (EXPRESS + PERSISTENCE)    │
├──────────────────────────────────┬─────────────────────────────────────┤
│   MODULAR EXPRESS SERVER (`server/`)│     HYBRID CLOUD & LOCAL CACHE   │
│ • `securityMiddleware` (CSP, Guard) │ • LocalStorage V4 + Outbox DLQ   │
│ • `aiRouter` (Vision + Advisory)    │ • Supabase PostgreSQL + Realtime │
│ • `goldRouter` & `adminAssetsRouter`│ • Zod Schema & Strict TS Gate    │
└──────────────────────────────────┴─────────────────────────────────────┘
```

---

## 4. COMPONENT INVENTORY & RESPONSIBILITY MATRIX

Bảng ma trận quản trị toàn bộ các tệp mã nguồn trong dự án HOME MONI:

### 4.1. Core Types, Constants & Validations
| Tệp mã nguồn | Trách nhiệm chính | Trạng thái |
| :--- | :--- | :--- |
| `types/finance.ts` | Định nghĩa toàn bộ interfaces & types (`Transaction`, `Account`, `Category`, `SavingsGoal`, `DebtItem`, `InvestmentItem`...) | **STABLE** |
| `constants/defaultCategories.ts` | 18 danh mục chi tiêu & thu nhập chuẩn Việt Nam phân nhóm rõ ràng (Ăn uống, Nhà cửa, Con cái...) | **STABLE** |
| `constants/mockData.ts` | Hằng số khởi tạo rỗng Zero-Exposure cho tài khoản chưa có dữ liệu | **STABLE** |
| `constants/testFixtures.ts` | Bộ dữ liệu tổng hợp dành riêng cho unit test (`*.test.ts`), không đóng gói vào client production | **STABLE** |
| `constants/appVersion.ts` | Nguồn chân lý (SSOT) cho phiên bản ứng dụng, nhật ký thay đổi (Changelog) và hàm so sánh SemVer | **STABLE** |
| `constants/appVersion.test.ts` | Unit test tự động cho hàm `compareSemver` và cấu trúc `APP_CHANGELOG` | **STABLE** |
| `lib/validations.ts` | Zod Schemas kiểm tra tính toàn vẹn dữ liệu giao dịch, tài khoản và sao lưu JSON | **STABLE** |
| `lib/formatters.ts` | Bộ hàm định dạng tiền tệ Việt Nam (`15.000.000 đ`, `15 tr`), ngày tháng tiếng Việt, tỷ lệ phần trăm | **STABLE** |
| `lib/storage.ts` | Cơ chế lưu trữ offline LocalStorage V4 phân vùng theo `{ userId, householdId }`, purge khi đăng xuất và xuất/nhập JSON | **STABLE** |
| `lib/storage.test.ts` | Unit test tự động kiểm tra cơ chế lưu trữ, Smart Merge và cô lập phân vùng `localStorage` | **STABLE** |
| `lib/financeEngine.ts` | Domain Engine thuần túy: hạn mức ngày, chu kỳ thẻ BIDV, đối soát 2 vợ chồng, heatmap, toàn vẹn Event Sourcing | **STABLE** |
| `lib/financeEngine.test.ts` | Unit test tự động cho các phép tính tài chính trong `financeEngine.ts` | **STABLE** |
| `lib/mortgageEngine.ts` | Barrel tương thích ngược cho Engine vay căn hộ SKYONE (re-export lịch trả nợ, chỉ số & mô phỏng trả trước hạn) | **STABLE** |
| `lib/mortgage/mortgageScheduleEngine.ts` | Bộ tính lịch trả nợ SKYONE từng kỳ: dư nợ giảm dần, cố định/thả nổi, giải ngân bổ sung & kỳ trả gốc trước hạn | **STABLE** |
| `lib/mortgage/mortgageMetricsAndDefaults.ts` | Hằng số mặc định Zero-Exposure & bộ tính chỉ số Equity, LTV, DTI, ngưỡng an toàn và Stress-Test lãi suất | **STABLE** |
| `lib/mortgage/mortgageAdvisorEngine.ts` | Bộ mô phỏng trả gốc trước hạn (rút ngắn kỳ hạn / giảm tiền hàng tháng) & khuyến nghị chiến lược | **STABLE** |
| `lib/mortgageEngine.test.ts` | Unit test kiểm định lịch trả nợ, trạng thái khởi tạo rỗng Zero-Exposure, mô phỏng trả trước hạn & DTI | **STABLE** |
| `lib/supabaseClient.ts` | Khởi tạo Supabase client an toàn với fallback khi chưa có biến môi trường | **STABLE** |
| `lib/supabaseMappers.ts` | Bộ chuyển đổi qua lại giữa camelCase (Client) và snake_case (PostgreSQL DB) | **STABLE** |
| `lib/supabaseService.ts` | Facade tương thích ngược cho toàn bộ dịch vụ Supabase Auth, RBAC, Cloud Sync, Mutations & Realtime | **STABLE** |
| `lib/supabase/shared.ts` | Hợp đồng kiểu chung, hằng số `CLOUD_SYNC_CHUNK_SIZE` và helper kiểm tra lỗi/lấy client cho phân hệ Supabase | **STABLE** |
| `lib/supabase/authHouseholdService.ts` | Dịch vụ xác thực Supabase Auth, phiên người dùng, Tổ ấm (Household), mã mời & Admin Approval RBAC | **STABLE** |
| `lib/supabase/cloudSyncService.ts` | Dịch vụ tải đầy đủ dữ liệu Tổ ấm, `fetchSingleTablePatch` tăng dần và `pushFullHouseholdState` nguyên tử | **STABLE** |
| `lib/supabase/mutationRealtimeService.ts` | Dịch vụ CRUD từng thực thể, Compare-And-Swap (`CAS`) 3 bảng JSONB & đăng ký kênh Supabase Realtime | **STABLE** |
| `lib/supabaseAuthRetry.ts` | Cơ chế retry an toàn khi gọi Supabase Auth chống lỗi mạng thoáng qua | **STABLE** |
| `lib/supabaseAuthRetry.test.ts` | Unit test cho `supabaseAuthRetry.ts` | **STABLE** |
| `src/lib/supabase.ts` | Cầu nối tương thích re-export Supabase client chuẩn hóa | **STABLE** |
| `lib/aiFetch.ts` | Wrapper gọi API nội bộ tự đính kèm Supabase Bearer JWT + header `X-Requested-With` | **STABLE** |
| `lib/geminiReceiptService.ts` | Bridge gọi API `/api/ai/*` (quét hóa đơn, nhập liệu ngôn ngữ tự nhiên, phân tích tháng) | **STABLE** |
| `lib/authSecurity.ts` | Bảo mật khóa cục bộ đa thành viên: PBKDF2 / SHA-256 + salt, WebAuthn Face ID, hình nền khóa phân vùng theo user | **STABLE** |
| `lib/authSecurity.test.ts` | Unit test kiểm tra định dạng mã Code, băm/kiểm chứng và cooldown khóa | **STABLE** |
| `lib/savedCloudEmails.ts` | Quản lý danh sách Email Cloud đã nhớ (opt-in, không lưu mật khẩu/token) cho Multi-Email Quick Chooser | **STABLE** |
| `lib/savedCloudEmails.test.ts` | Unit test cho `savedCloudEmails.ts` | **STABLE** |
| `lib/serverSecurity.ts` | Lớp bảo mật Express Backend: kiểm tra Supabase JWT, `access_status === 'APPROVED'`, Same-Origin & allowlist protected assets | **STABLE** |
| `lib/serverSecurity.test.ts` | Unit test kiểm định RBAC Approval gate, JWT verifier, Same-Origin và chống Path Traversal | **STABLE** |
| `lib/protectedAssets.ts` | Helper client tải ảnh nội thất riêng tư qua `/api/protected-assets/:filename` kèm Bearer JWT | **STABLE** |
| `lib/appRegistry.ts` | Danh mục 4 Sub-app hệ sinh thái HOME MONI (`FINANCE`, `SKYONE`, `GOLD`, `INTERIOR`) & cảnh báo khẩn | **STABLE** |
| `lib/appRegistry.test.ts` | Unit test kiểm định cấu hình 4 Sub-app và điều kiện cảnh báo kỳ hạn | **STABLE** |
| `lib/appRouting.ts` | Điều phối deep-link SPA cho `/launcher`, `/finance/*`, `/skyone/*`, `/gold/*`, `/interior/*` | **STABLE** |
| `lib/appRouting.test.ts` | Unit test kiểm định parse/build URL và tiêu đề tài liệu 4 Sub-app | **STABLE** |
| `lib/offlineOutbox.ts` | Hàng đợi đồng bộ ngoại tuyến chuẩn Production phân vùng theo `{ userId, householdId }` (coalesce, retryCount, schemaVersion, DLQ) | **STABLE** |
| `lib/offlineOutbox.test.ts` | Unit test kiểm định gộp mutation, nâng cấp schemaVersion, xả hàng đợi và Dead-Letter Queue | **STABLE** |
| `lib/cloudMutationQueue.ts` | Hàng đợi tuần tự hóa bất đồng bộ theo entity lane (`entityKey`) chống race condition khi ghi Cloud | **STABLE** |
| `lib/cloudMutationQueue.test.ts` | Unit test kiểm định tuần tự hóa theo lane, song song khác lane và cô lập lỗi | **STABLE** |
| `lib/jsonbCasSync.ts` | Đồng bộ Compare-And-Swap (CAS) chống ghi đè cho 3 bảng JSONB | **STABLE** |
| `lib/jsonbCasSync.test.ts` | Unit test cho `jsonbCasSync.ts` | **STABLE** |
| `lib/cloudSyncCas.test.ts` | Unit test chuyên sâu kiểm định giải quyết xung đột CAS 2 máy, fallback legacy & đẩy sang Outbox DLQ khi kiệt retry | **STABLE** |
| `lib/apiSchemas.ts` | Zod request schemas cho `/api/ai/*`, unified error contract `{ ok: false, code, message }` & `SlidingWindowRateLimiter` | **STABLE** |
| `lib/apiSchemas.test.ts` | Unit test kiểm định Zod API schemas, giới hạn base64, MIME allowlist & Rate Limiter | **STABLE** |
| `lib/skyoneAiService.ts` | Client bridge gọi `POST /api/ai/scan-loan-statement` & `POST /api/ai/skyone-strategy` | **STABLE** |
| `lib/interiorAiService.ts` | Client bridge gọi `POST /api/ai/scan-boq-quote` | **STABLE** |
| `lib/unifiedAlertsEngine.ts` | Bộ tổng hợp cảnh báo thuần túy 4 Sub-App (`FINANCE`, `SKYONE`, `GOLD`, `INTERIOR`) & Outbox DLQ | **STABLE** |
| `lib/unifiedAlertsEngine.test.ts` | Unit test kiểm định cảnh báo xuyên hệ sinh thái 4 Sub-App và thứ tự ưu tiên | **STABLE** |
| `lib/snagPhotoVault.ts` | Lưu trữ Hybrid Local-First (IndexedDB) + Supabase Storage (`household-media`) đồng bộ ảnh Snag List | **STABLE** |
| `lib/interiorGlbVault.ts` | Lưu trữ Hybrid Local-First (IndexedDB) + Supabase Storage (`household-media`) đồng bộ mô hình 3D GLB/GLTF | **STABLE** |
| `lib/goldEngine.ts` | Barrel tương thích ngược cho Engine Kho Tích Sản Vàng (re-export đơn vị, định giá, kiểm toán & mô phỏng thanh khoản) | **STABLE** |
| `lib/gold/goldUnitsAndValuation.ts` | Bộ quy đổi nguyên tỷ lệ micro-chỉ cho 6 đơn vị vàng, chuẩn hóa lô & định giá Bid/WAC | **STABLE** |
| `lib/gold/goldAllocationAndAudit.ts` | Động cơ phân bổ bán FIFO/WAC/Specific-Lot & kiểm toán 7 bất biến sổ cái Kho Vàng | **STABLE** |
| `lib/gold/goldAnalyticsAndExport.ts` | Phân tích chênh lệch XAU/USD, mô phỏng thanh khoản Q3/2027 & xuất CSV/JSON Kho Vàng | **STABLE** |
| `lib/goldEngine.test.ts` | Unit test kiểm định chuyển đổi khứ hồi 6 đơn vị vàng, bất biến sổ cái & FIFO/Specific-Lot | **STABLE** |
| `lib/goldFeedCache.ts` | Bộ đệm giá vàng tham chiếu server-side | **STABLE** |
| `lib/goldFeedCache.test.ts` | Unit test cho `goldFeedCache.ts` | **STABLE** |
| `lib/interiorFloorplan.ts` | Barrel tương thích ngược cho dữ liệu mặt bằng số hóa, chất liệu, hình học & 2 phương án 3D (PA-A & PA-B) | **STABLE** |
| `lib/interior/floorplanStylesAndMaterials.ts` | Hằng số kích thước căn hộ 1:1, bảng chất liệu PBR, danh mục đồ nội thất & nhãn tiếng Việt | **STABLE** |
| `lib/interior/floorplanGeometry.ts` | Hàm kiểm tra hình học sàn/vùng chức năng, giới hạn biên tường & kiểm chứng cửa/lối đi | **STABLE** |
| `lib/interior/floorplanCatalogAndDefaults.ts` | Danh mục 26 hạng mục nội thất chuẩn & cấu hình khởi tạo 2 phương án PA-A và PA-B | **STABLE** |
| `lib/interiorBoqEngine.ts` | Barrel tương thích ngược cho Engine bóc tách dự toán BOQ, công thái học & cầu nối Bàn giao | **STABLE** |
| `lib/interior/boqCalculation.ts` | Động cơ bóc tách hạng mục BOQ live 100–150tr, phát sinh ngoài & tổng hợp theo nhóm hạng mục | **STABLE** |
| `lib/interior/boqAuditAndReadiness.ts` | Kiểm toán công thái học không gian, Checklist Snag & Cầu nối Sẵn sàng Bàn giao 4 phân hệ | **STABLE** |
| `lib/interiorBoqEngine.test.ts` | Unit test kiểm định ngân sách BOQ PA-A/PA-B, Dual Growth Studio & Readiness Bridge | **STABLE** |
| `lib/interiorCadEngine.ts` | Engine CAD 2D: snap tường, vùng clearances, va chạm & hướng dẫn khoảng cách | **STABLE** |
| `lib/interiorCadEngine.test.ts` | Unit test cho `interiorCadEngine.ts` | **STABLE** |
| `lib/useInteriorState.ts` | Lưu trữ trạng thái góc nhìn/camera studio phân vùng theo user | **STABLE** |
| `lib/useInteriorState.test.ts` | Unit test cho `useInteriorState.ts` | **STABLE** |
| `lib/browserNotifications.ts` | Nhắc lịch trình duyệt cho ngân sách >80%, định kỳ & kỳ trả nợ vay | **STABLE** |
| `lib/browserNotifications.test.ts` | Unit test cho `browserNotifications.ts` | **STABLE** |
| `lib/toastSnooze.ts` | Hàng đợi Floating Action Toast 4 phân hệ & bộ nhớ tạm ẩn theo phiên đăng nhập/ngày mới phân tách theo userId | **STABLE** |
| `lib/toastSnooze.test.ts` | Unit test cho `toastSnooze.ts` (snooze phiên, đổi ngày, 2 vợ chồng & xếp hạng ưu tiên) | **STABLE** |
| `lib/categoryUtils.ts` | Tiện ích chuẩn hóa & gợi ý danh mục thu/chi | **STABLE** |
| `lib/categoryUtils.test.ts` | Unit test cho `categoryUtils.ts` | **STABLE** |
| `lib/contextExporter.ts` | Xuất snapshot ngữ cảnh tài chính Markdown kèm tùy chọn che số tài khoản | **STABLE** |
| `lib/contextExporter.test.ts` | Unit test cho `contextExporter.ts` | **STABLE** |
| `lib/dashboardAnalytics.ts` | Chuỗi xu hướng chi tiêu, so sánh danh mục MoM & thu/chi 6 tháng | **STABLE** |
| `lib/dashboardAnalytics.test.ts` | Unit test cho `dashboardAnalytics.ts` | **STABLE** |
| `lib/financialCalendar.ts` | Lịch tài chính hợp nhất giao dịch định kỳ, thẻ tín dụng & kỳ vay | **STABLE** |
| `lib/financialCalendar.test.ts` | Unit test cho `financialCalendar.ts` | **STABLE** |
| `lib/haptic.ts` | Phản hồi rung xúc giác an toàn đa thiết bị | **STABLE** |
| `lib/haptic.test.ts` | Unit test cho `haptic.ts` | **STABLE** |
| `lib/monthlyReport.ts` | Tổng hợp số liệu báo cáo PDF hàng tháng | **STABLE** |
| `lib/monthlyReport.test.ts` | Unit test cho `monthlyReport.ts` | **STABLE** |
| `lib/periodComparison.ts` | So sánh biến động kỳ MoM / YoY theo góc nhìn | **STABLE** |
| `lib/periodComparison.test.ts` | Unit test cho `periodComparison.ts` | **STABLE** |
| `lib/recurringAutomation.ts` | Phát hiện và tự động ghi sổ giao dịch định kỳ chống trùng | **STABLE** |
| `lib/recurringAutomation.test.ts` | Unit test cho `recurringAutomation.ts` | **STABLE** |
| `lib/savingsChallenges.ts` | Tính tiến độ thử thách tiết kiệm thủ công & tự động thặng dư | **STABLE** |
| `lib/savingsChallenges.test.ts` | Unit test cho `savingsChallenges.ts` | **STABLE** |
| `lib/spendingForecast.ts` | Dự báo dòng tiền & cảnh báo rủi ro chi tiêu 3 tháng tới | **STABLE** |
| `lib/spendingForecast.test.ts` | Unit test cho `spendingForecast.ts` | **STABLE** |
| `lib/themeTransition.ts` | Hiệu ứng View Transitions chuyển giao diện Sáng/Tối | **STABLE** |
| `lib/themeTransition.test.ts` | Unit test cho `themeTransition.ts` | **STABLE** |
| `lib/useFullScreen.ts` | Hook & helper toàn màn hình an toàn SSR | **STABLE** |
| `lib/useFullScreen.test.ts` | Unit test cho `useFullScreen.ts` | **STABLE** |
| `lib/useFullscreenStage.ts` | Hook quản lý sân khấu toàn màn hình cho Viewport 3D/2D | **STABLE** |
| `lib/viewport.ts` | Tiện ích phát hiện kích thước viewport & breakpoint | **STABLE** |
| `lib/viewport.test.ts` | Unit test cho `viewport.ts` | **STABLE** |
| `lib/rowClipboard.ts` | Tiện ích sao chép giá trị ô/dòng giao dịch sang clipboard tuân thủ Privacy Mode | **STABLE** |
| `lib/tableCsv.ts` | Bộ xuất CSV an toàn cho các bảng dữ liệu (Transactions, BOQ, SKYONE, Gold) | **STABLE** |
| `lib/storageDiagnostics.ts` | Bộ chẩn đoán dung lượng lưu trữ trình duyệt (`StorageManager.estimate()`), ngưỡng 80%/95% & tóm tắt sức khỏe ngoại tuyến Outbox DLQ | **STABLE** |
| `lib/storageDiagnostics.test.ts` | Unit test cho `storageDiagnostics.ts` kiểm định ngưỡng cảnh báo quota và fallback an toàn | **STABLE** |
| `lib/backupCrypto.ts` | Mã hóa & giải mã sao lưu JSON bằng mật khẩu (Web Crypto `PBKDF2-SHA256` 210k vòng + `AES-256-GCM`) chuẩn `HOME_MONI_ENCRYPTED_BACKUP_V1` | **STABLE** |
| `lib/backupCrypto.test.ts` | Unit test cho `backupCrypto.ts` kiểm định mã hóa khứ hồi UTF-8, mật khẩu sai, payload giả mạo & độ dài mật khẩu | **STABLE** |
| `lib/storageCompaction.ts` | Tiện ích kiểm tra & dọn rác bộ nhớ trình duyệt an toàn (`localStorage` V1–V3 cũ, cache mồ côi & ảnh Snag/GLB mồ côi) | **STABLE** |
| `lib/storageCompaction.test.ts` | Unit test cho `storageCompaction.ts` bảo đảm tuyệt đối không xóa dữ liệu đang hoạt động `HOME_MONI_DATA_V4::*` & `Outbox` | **STABLE** |
| `lib/three/interiorMaterials.ts` | Bộ sinh chất liệu PBR procedural `CanvasTexture` tối ưu WebGL | **STABLE** |
| `lib/three/interiorFurnitureFactory.ts` | Factory dựng mô hình nội thất 3D parametric đa chi tiết | **STABLE** |
| `lib/three/interiorSceneController.ts` | Bộ điều khiển Three.js lõi: kiến trúc 8 phân khu, ánh nắng 4 mốc giờ, Orbit/Walkthrough, Auto-Cutaway, reduced-motion, phục hồi WebGL & PNG | **STABLE** |

### 4.2. State Management & App Routing
| Tệp mã nguồn | Trách nhiệm chính | Trạng thái |
| :--- | :--- | :--- |
| `context/ActiveTaskContext.tsx` | Hàng đợi tác vụ đang chạy trực tiếp (Cloud Sync, AI Scan, PDF, Giá Vàng, Khôi phục) phục vụ Compact Pill | **STABLE** |
| `context/financeContextTypes.ts` | Hợp đồng TypeScript & hàm tạo ID thực thể dùng chung giữa `FinanceContext` và các domain hook | **STABLE** |
| `context/financeDomainHelpers.ts` | Hàm thuần túy tính tổng hợp tài chính, ngân sách, bộ lọc giao dịch, chu kỳ thông báo & trạng thái Auth Gate | **STABLE** |
| `context/financeDomainHelpers.test.ts` | Unit test cho toàn bộ hàm thuần túy trong `financeDomainHelpers.ts` | **STABLE** |
| `context/useCloudSyncDomain.ts` | Domain hook quản trị Supabase Auth, RBAC, Household, Outbox DLQ, Realtime patch & LocalStorage persistence | **STABLE** |
| `context/useSecurityAndShellDomain.ts` | Domain hook quản trị điều hướng URL/Sub-App, Light/Dark theme, Privacy Mode, PIN/WebAuthn & Auto-lock | **STABLE** |
| `context/useFinanceLedgerDomain.ts` | Domain hook quản trị CRUD Sổ cái Tài chính, quy tắc định kỳ Auto-Post, Sao lưu/Gộp dữ liệu & Reset | **STABLE** |
| `context/useFinanceAnalyticsAndAlerts.ts` | Domain hook tổng hợp KPI tài chính, thống kê thẻ BIDV, cảnh báo hệ sinh thái 4 phân hệ & Toast | **STABLE** |
| `context/useSkyOneDomain.ts` | Domain hook quản trị nghiệp vụ khoản vay BĐS SKYONE tách từ `FinanceContext` | **STABLE** |
| `context/useGoldDomain.ts` | Domain hook quản trị Kho Tích Sản Vàng (lô vàng, giao dịch bán, kiểm kê, DCA) tách từ `FinanceContext` | **STABLE** |
| `context/useInteriorDomain.ts` | Domain hook quản trị 3D Interior Studio (đồ nội thất, BOQ, thanh toán đợt, Snag List) tách từ `FinanceContext` | **STABLE** |
| `context/FinanceContext.tsx` | Facade điều phối 7 Domain Hooks giữ nguyên hợp đồng `useFinance()` tương thích ngược | **STABLE** |
| `context/PWAUpdateContext.tsx` | Quản lý vòng đời cập nhật PWA (kiểm tra SW + `/api/app-version` no-store, `SKIP_WAITING` 1 chạm, reload an toàn) | **STABLE** |
| `app/page.tsx` | View Router điều phối layout Desktop/Mobile thích ứng, bọc toàn bộ lazy views/modals trong `ModuleChunkErrorBoundary` | **STABLE** |
| `app/globals.css` | Import Tailwind CSS và khai báo các tiện ích toàn cục | **STABLE** |
| `src/App.tsx` | Cầu nối tương thích khởi chạy ứng dụng từ `HomePage` | **STABLE** |
| `src/main.tsx` | Điểm vào khởi tạo ReactDOM Client `createRoot` & đăng ký PWA Service Worker | **STABLE** |
| `src/hooks/usePWAInstall.ts` | Hook quản trị trạng thái cài đặt PWA đa nền tảng (Android/Chromium & iOS Safari) | **STABLE** |
| `src/hooks/useHaptic.ts` | Hook phản hồi xúc giác trong React UI | **STABLE** |
| `src/hooks/useResponsive.ts` | Hook theo dõi breakpoint Desktop/Mobile thích ứng | **STABLE** |
| `src/hooks/useOnlineStatus.ts` | Hook theo dõi trạng thái kết nối mạng (`online`/`offline`) thời gian thực trên trình duyệt | **STABLE** |
| `src/hooks/useDialogA11y.ts` | Hook quản lý trợ năng hộp thoại (`Esc`, focus trap, khóa cuộn nền) dùng chung cho modal/drawer | **STABLE** |
| `server.ts` | Entrypoint khởi chạy Express Server cổng 3000 & graceful shutdown gọi `createServerApp` | **STABLE** |
| `server/app.ts` | Factory khởi tạo Express app tách rời để tái sử dụng cho runtime Dev/Prod và HTTP integration test | **STABLE** |
| `server/securityMiddleware.ts` | Middleware CSP/Security headers, Rate Limiting, HMAC Dev AI cookie & Global Error Handler | **STABLE** |
| `server/geminiService.ts` | Tầng dịch vụ Gemini API (`@google/genai`), `User-Agent`, timeout `AbortController` & JSON parser an toàn | **STABLE** |
| `server/goldRouter.ts` | Router `GET /api/gold/reference-prices` kèm hàm thuần túy `buildGoldReferencePayload` | **STABLE** |
| `server/adminAssetsRouter.ts` | Router `/api/health`, `/api/app-version`, `/api/ai/session`, `/api/protected-assets/*` & `/api/admin/claim-status` | **STABLE** |
| `server/aiVisionRouter.ts` | Router AI Vision OCR (`/scan-receipt`, `/scan-gold-invoice`, `/scan-loan-statement`, `/scan-boq-quote`) | **STABLE** |
| `server/aiAdvisoryRouter.ts` | Router AI Advisory (`/parse-transaction`, `/monthly-digest`, `/financial-insights`, `/spending-forecast`, `/skyone-strategy`) | **STABLE** |
| `server/aiRouter.ts` | Router tổng hợp `/api/ai/*` gắn rate limiter & `aiAccessGuardMiddleware` | **STABLE** |
| `server/serverApp.test.ts` | Integration test kiểm định Express endpoints, cổng bảo mật Dev/Prod, Zod validation & giá vàng tham chiếu | **STABLE** |

### 4.3. Shared, Auth, Shell & Common Components (`components/`)
| Tệp mã nguồn | Trách nhiệm chính | Trạng thái |
| :--- | :--- | :--- |
| `components/auth/CloudGateScreen.tsx` | Cổng đăng nhập Cloud-First Zero-Exposure kèm 10 artwork kiến trúc luân phiên, 20 trích dẫn & đồng bộ tiêu đề di động | **STABLE** |
| `src/assets/images/homemoni_login_sanctuary_1796691569926.jpg` | Artwork 3:4 phòng khách tổ ấm tông tối ánh đèn vàng ấm cho màn hình đăng nhập | **STABLE** |
| `src/assets/images/homemoni_login_atrium_1796691570193.jpg` | Artwork 3:4 kiến trúc nhà ở hiện đại lúc chạng vạng cho màn hình đăng nhập | **STABLE** |
| `src/assets/images/homemoni_login_pavilion_1796691569971.jpg` | Artwork 3:4 vòm đá tối giản và ngưỡng đồng ánh vàng cho màn hình đăng nhập | **STABLE** |
| `src/assets/images/homemoni_login_courtyard_1796717331810.jpg` | Artwork 3:4 sân vườn biệt thự đá trầm ánh đèn lồng vàng ấm lúc chạng vạng | **STABLE** |
| `src/assets/images/homemoni_login_library_1796717333966.jpg` | Artwork 3:4 phòng làm việc gỗ óc chó ánh đèn đồng ấm áp | **STABLE** |
| `src/assets/images/homemoni_login_balcony_1796717332390.jpg` | Artwork 3:4 hiên ban công căn hộ về đêm với đèn lồng gỗ và rèm sáng ấm | **STABLE** |
| `src/assets/images/homemoni_login_staircase_1796717332362.jpg` | Artwork 3:4 cầu thang xoắn đá trầm với dải đèn tay vịn hổ phách | **STABLE** |
| `src/assets/images/homemoni_login_hearth_1796717334149.jpg` | Artwork 3:4 góc phòng khách với lò sưởi ánh lửa ấm trên nền đá đen | **STABLE** |
| `src/assets/images/homemoni_login_conservatory_1796717334239.jpg` | Artwork 3:4 bàn ăn vách kính lúc đêm dưới ánh đèn cầu thủy tinh ấm | **STABLE** |
| `components/auth/PendingApprovalView.tsx` | Màn hình chờ Quản trị viên phê duyệt / từ chối / tạm khóa tài khoản trước khi vào Tổ ấm | **STABLE** |
| `components/auth/CloudAuthForm.tsx` | Form đăng nhập/đăng ký Cloud Supabase tái sử dụng | **STABLE** |
| `components/auth/CloudAuthModal.tsx` | Modal xác thực/quản lý tài khoản Cloud | **STABLE** |
| `components/auth/AuthGateShell.tsx` | Khung vỏ dùng chung cho các màn hình cổng bảo mật & phê duyệt Cloud | **STABLE** |
| `components/auth/QuickAuthGate.tsx` | Lớp khóa nhanh bảo vệ chuyển đổi tab nhạy cảm | **STABLE** |
| `components/categories/CategoryIconBadge.tsx` | Huy hiệu icon danh mục thu/chi | **STABLE** |
| `components/categories/CategoryManagerSection.tsx` | Khu vực quản trị danh mục thu/chi tùy chỉnh | **STABLE** |
| `components/common/Sidebar.tsx` | Thanh điều hướng trái cho Desktop với logo HOME MONI, menu 7 mục, trạng thái sync | **STABLE** |
| `components/common/TopBar.tsx` | Thanh tiêu đề Desktop tích hợp tìm kiếm nhanh, chuyển đổi góc nhìn, nút thêm GD | **STABLE** |
| `components/common/BottomNavBar.tsx` | Thanh điều hướng đáy cho Mobile với nút (+) nổi bật chính giữa | **STABLE** |
| `components/common/MobileDrawer.tsx` | Menu ngăn kéo vuốt từ cạnh trái cho Mobile chứa các tab phụ (Vay nợ, Hướng dẫn, Cài đặt) | **STABLE** |
| `components/common/CategoryIcon.tsx` | Icon biểu trưng màu sắc tương ứng theo từng mã danh mục | **STABLE** |
| `components/common/MemberBadge.tsx` | Huy hiệu định danh thành viên gia đình (Thành viên 1 / Thành viên 2 / Chung) dùng thống nhất | **STABLE** |
| `components/common/ModalFooter.tsx` | Chân hộp thoại chuẩn hóa chứa nút hành động chính/phụ cho hệ modal | **STABLE** |
| `components/common/ModuleChunkErrorBoundary.tsx` | ErrorBoundary dùng chung bọc toàn bộ phân hệ và modal lazy-loaded hỗ trợ tải lại & đóng an toàn | **STABLE** |
| `components/common/MotionPrimitives.tsx` | Tập hợp primitive chuyển động chuẩn hóa từ `motion/react` tôn trọng `useReducedMotion` | **STABLE** |
| `components/common/ConfirmDialog.tsx` | Modal xác nhận hành động nguy hiểm (Xóa giao dịch, Khôi phục cài đặt gốc) | **STABLE** |
| `components/common/ExportImportModal.tsx`| Hộp thoại xuất file sao lưu JSON hoặc nhập file khôi phục dữ liệu | **STABLE** |
| `components/common/FullscreenToggle.tsx` | Nút chuyển đổi chế độ toàn màn hình trên TopBar | **STABLE** |
| `components/common/inputs/DatePicker.tsx` | Thành phần chọn ngày chuẩn hóa giao diện Calm Slate | **STABLE** |
| `components/common/inputs/NumberInput.tsx` | Thành phần nhập số tiền/số lượng chuẩn hóa `tabular-nums` | **STABLE** |
| `components/common/inputs/SelectInput.tsx` | Thành phần select dropdown chuẩn hóa | **STABLE** |
| `components/common/inputs/TextInput.tsx` | Thành phần text input chuẩn hóa | **STABLE** |
| `components/common/inputs/TextareaInput.tsx` | Thành phần nhập văn bản nhiều dòng chuẩn hóa | **STABLE** |
| `components/common/inputs/index.ts` | Barrel export cho bộ input chuẩn hóa | **STABLE** |
| `components/common/table/tableDensity.ts` | Cấu hình mật độ hiển thị bảng (40px/48px/56px) & hook `useTableDensity` phân vùng localStorage | **STABLE** |
| `components/common/table/tableKeyboard.ts` | Điều hướng bàn phím trong bảng dữ liệu (`ArrowUp/Down`, `Enter`, `Esc`) | **STABLE** |
| `components/common/table/tablePagination.ts` | Helper phân trang thuần túy tính trang, offset và dải hiển thị | **STABLE** |
| `components/common/table/DensitySwitcher.tsx` | Bộ chuyển đổi mật độ hiển thị bảng (Gọn/Tiêu chuẩn/Thoáng) | **STABLE** |
| `components/common/table/HighlightText.tsx` | Component tô sáng từ khóa tìm kiếm hỗ trợ tiếng Việt có/không dấu | **STABLE** |
| `components/common/table/SortableHeaderCell.tsx` | Tiêu đề cột bảng có sắp xếp, `aria-sort`, khớp căn lề & nhãn đơn vị | **STABLE** |
| `components/common/table/ColumnVisibilityMenu.tsx` | Popover ẩn/hiện cột dữ liệu kèm nút khôi phục mặc định | **STABLE** |
| `components/common/table/ActiveFilterChips.tsx` | Thanh hiển thị bộ lọc đang kích hoạt cho bảng dữ liệu kèm nút xóa nhanh | **STABLE** |
| `components/common/table/QuickStatusTabs.tsx` | Thanh chuyển nhanh nhóm trạng thái dùng chung trong các bảng | **STABLE** |
| `components/common/table/RowActionMenu.tsx` | Menu thao tác từng dòng trên bảng dữ liệu | **STABLE** |
| `components/common/table/TableDisplayOptionsPopover.tsx` | Popover tổng hợp tùy chọn hiển thị bảng (mật độ, cột hiển thị, đặt lại) | **STABLE** |
| `components/common/table/TableEmptyState.tsx` | Trạng thái trống chuẩn hóa kèm nút xóa lọc hoặc thêm bản ghi đầu tiên | **STABLE** |
| `components/common/table/TablePagination.tsx` | Thanh phân trang dùng chung hỗ trợ đổi kích thước trang | **STABLE** |
| `components/common/table/TableShortcutsHelp.tsx` | Popover/bảng hướng dẫn phím tắt thao tác bảng | **STABLE** |
| `components/common/table/ToolbarIconButton.tsx` | Nút biểu tượng chuẩn hóa trên thanh công cụ bảng | **STABLE** |
| `components/common/table/TableStickyFooter.tsx` | Chân bảng dính (`sticky bottom-0`) cho hàng tổng hợp tài chính | **STABLE** |
| `components/common/table/InlineEditableCell.tsx` | Ô nhập liệu tại chỗ kèm nháp, `Enter/Tab/Esc`, nút xác nhận `✓ / ✕` và trạng thái flash sau khi lưu | **STABLE** |
| `components/common/table/useSavedCellFlash.ts` | Hook quản lý hiệu ứng flash xanh + icon `✓` tạm thời theo khóa ô/dòng sau khi lưu | **STABLE** |
| `components/common/table/useRowSelection.ts` | Hook & helper thuần túy chọn đa dòng hỗ trợ `Shift+Click` dải liên tiếp, chọn tất cả & cross-page | **STABLE** |
| `components/common/table/SelectionCheckboxCell.tsx` | Ô checkbox đầu bảng (`indeterminate` tự động) & ô checkbox từng dòng hỗ trợ `Shift+Click` chống mở nhầm Peek | **STABLE** |
| `components/common/table/ContextualBulkBar.tsx` | Thanh thao tác hàng loạt nổi đáy màn hình chỉ hiện khi chọn ≥1 dòng, hỗ trợ phím `Esc` & tổng hợp số liệu | **STABLE** |
| `components/common/table/TableSidePeekDrawer.tsx` | Ngăn kéo chi tiết & chỉnh sửa bên phải dùng chung: Prev/Next dòng, bảo vệ thay đổi chưa lưu, thông báo đã lưu | **STABLE** |
| `components/common/table/index.ts` | Barrel export cho bộ thành phần bảng chuẩn hóa | **STABLE** |
| `components/common/table/tablePrimitives.test.ts` | Unit test cho HighlightText tiếng Việt, TableDensity, khóa flash hậu lưu, chọn dải `Shift+Click`, sắp xếp giao dịch toàn bộ dữ liệu và cấu hình mật độ SKYONE | **STABLE** |
| `components/common/PWAInstallBanner.tsx` | Banner gợi ý cài đặt HOME MONI lên màn hình chính | **STABLE** |
| `components/common/LocalOnlyNoticeBanner.tsx` | Banner cảnh báo chế độ cục bộ khi chưa cấu hình Supabase kèm nút sao lưu JSON & cấu hình Cloud | **STABLE** |
| `components/common/OfflineStatusIndicator.tsx` | Thanh cảnh báo ngoại tuyến, hạn mức bộ nhớ trình duyệt (>= 80% / >= 95%) và hàng đợi Outbox DLQ lỗi | **STABLE** |
| `components/common/PWAUpdateBanner.tsx` | Banner thông báo bản mới trên di động/desktop với nút Cập nhật ngay 1 chạm & toast xác nhận sau nâng cấp | **STABLE** |
| `components/common/ReleaseNotesModal.tsx` | Hộp thoại/Sheet xem nhật ký phiên bản, tính năng mới và cam kết bảo toàn dữ liệu khi cập nhật | **STABLE** |
| `components/common/IOSInstallModal.tsx` | Modal hướng dẫn chi tiết cách cài đặt lên màn hình chính cho iPhone/iPad Safari | **STABLE** |
| `components/common/AppSwitcherWaffle.tsx` | Popover chuyển đổi nhanh giữa 4 Sub-app (`FINANCE`, `SKYONE`, `GOLD`, `INTERIOR`) trên TopBar | **STABLE** |
| `components/common/SubAppIcons.tsx` | Bộ icon vector định danh chuẩn mực cho 4 Sub-app hệ sinh thái HOME MONI | **STABLE** |
| `components/common/SyncOutboxInspector.tsx` | Trình quản trị Hàng đợi Đồng bộ ngoại tuyến (Outbox DLQ): xem trạng thái, thử lại & Smart Merge | **STABLE** |
| `components/notifications/FloatingToastHost.tsx` | Cụm Floating Action Toast góc dưới phải (Desktop max 2) & trên bottom nav (Mobile max 1) kèm Undo & vuốt ẩn | **STABLE** |
| `components/notifications/UnifiedNotificationCenter.tsx` | Chuông Thông báo Trung tâm hợp nhất 4 phân hệ dùng chung trên Desktop TopBar, hỗ trợ Privacy Mode & Hiện lại thẻ đã ẩn | **STABLE** |
| `components/planning/ConcentricSavingsRings.tsx` | Vòng tròn đồng tâm hiển thị tiến độ thử thách tiết kiệm | **STABLE** |
| `components/planning/SavingsChallengesSection.tsx` | Khu vực quản lý thử thách tiết kiệm hàng tháng | **STABLE** |
| `components/planning/PlanningBudgetSection.tsx` | Phân khu quản lý hạn mức ngân sách 6 hũ & chi tiêu theo danh mục tách từ `PlanningView` | **STABLE** |
| `components/planning/PlanningGoalsSection.tsx` | Phân khu quản lý mục tiêu tiết kiệm, nạp/rút quỹ & tiến độ tách từ `PlanningView` | **STABLE** |
| `components/planning/PlanningRecurringSection.tsx` | Phân khu quản lý quy tắc thu/chi định kỳ & tự động ghi sổ tách từ `PlanningView` | **STABLE** |
| `components/reports/MonthlyPdfReportModal.tsx` | Modal xem trước & xuất báo cáo PDF tài chính hàng tháng | **STABLE** |
| `components/shell/ActiveTaskCompactPill.tsx` | Compact Pill nổi cạnh trên chỉ hiển thị duy nhất khi có tác vụ đang xử lý trực tiếp | **STABLE** |
| `components/shell/EcosystemSwitcherList.tsx` | Danh sách 4 phân hệ cố định dùng chung giữa Desktop Sidebar và Mobile Drawer (`APP_ECOSYSTEM_REGISTRY`) | **STABLE** |
| `components/shell/KpiCards.tsx` | Bộ thẻ KPI dùng chung giữa các Shell phân hệ | **STABLE** |
| `components/shell/UnifiedBottomNavBar.tsx` | Bottom navigation thống nhất cho hệ sinh thái 4 Sub-App | **STABLE** |
| `components/shell/UnifiedMobileHeader.tsx` | Header di động thống nhất cho hệ sinh thái 4 Sub-App | **STABLE** |
| `components/shell/UnifiedSidebar.tsx` | Sidebar thống nhất cho hệ sinh thái 4 Sub-App | **STABLE** |
| `components/shell/UnifiedTopBar.tsx` | TopBar thống nhất cho hệ sinh thái 4 Sub-App | **STABLE** |
| `components/shell/subAppTheme.ts` | Cấu hình chủ đề màu sắc & nhãn điều hướng cho từng Sub-App | **STABLE** |
| `components/system/SystemHubModal.tsx` | Hộp thoại Trung tâm Hệ thống hợp nhất 5 tab giữ nguyên ngữ cảnh 4 phân hệ | **STABLE** |
| `components/system/SystemGeneralSettingsTab.tsx` | Tab Cài đặt chung: Giao diện Sáng/Tối, Hồ sơ tổ ấm, PWA Update, Xuất Context AI & Sao lưu/Reset | **STABLE** |
| `components/system/SystemSecurityTab.tsx` | Tab Bảo mật & Khóa: PIN nội bộ 4-6 số, Face ID, Ảnh nền khóa, Quick Auth & Privacy Mode | **STABLE** |
| `components/system/SystemDataAdminTab.tsx` | Tab Quản trị Dữ liệu hợp nhất Data Studio 12 bảng và Danh mục Thu/Chi Tùy chỉnh | **STABLE** |
| `components/system/SystemFamilyHubTab.tsx` | Tab FamilyHub, Cloud Sync & Bảng Admin Phê duyệt Tài khoản | **STABLE** |

### 4.4. Desktop Dashboard, SKYONE, Gold & Interior Widgets (`components/`)
| Tệp mã nguồn | Trách nhiệm chính | Trạng thái |
| :--- | :--- | :--- |
| `components/dashboard/UnifiedNetWorthBanner.tsx` | Thẻ Tổng Gia Sản Hộ Gia Đình Hợp Nhất 4 Sub-App (Thanh khoản ngay ↔ Tổng gia sản), hỗ trợ 100% Privacy Mode | **STABLE** |
| `components/dashboard/SummaryCards.tsx` | 4 thẻ chỉ số tài chính: Tài sản ròng, Tổng thu, Tổng chi, Tiết kiệm tích lũy | **STABLE** |
| `components/dashboard/DualCreditCardsWidget.tsx` | Widget quản lý trực quan 2 thẻ tín dụng | **STABLE** |
| `components/dashboard/FamilyCashflowWidget.tsx` | Thước đo dòng tiền tổ ấm và Widget hạn mức chi tiêu ngày thích ứng (*Adaptive Daily Limit*) | **STABLE** |
| `components/dashboard/MonthlyTrendChart.tsx` | Biểu đồ cột Recharts thể hiện xu hướng thu nhập và chi tiêu qua các tháng | **STABLE** |
| `components/dashboard/ExpensePieChart.tsx` | Biểu đồ Donut Recharts thể hiện tỷ trọng chi tiêu theo từng danh mục | **STABLE** |
| `components/dashboard/IncomePieChart.tsx` | Biểu đồ Donut Recharts thể hiện cơ cấu các nguồn thu nhập của 2 thành viên | **STABLE** |
| `components/dashboard/TrendLineCharts.tsx` | Bộ 3 đồ thị đường biểu diễn biến động số dư và chi tiêu lũy kế trong tháng | **STABLE** |
| `components/dashboard/AssetDebtGoalsWidgets.tsx`| Khối Bento phân bổ: Cơ cấu tài sản, Đầu tư, Nợ cần thu/trả, Mục tiêu tiết kiệm | **STABLE** |
| `components/dashboard/RecentActivitySection.tsx`| Danh sách giao dịch mới nhất kèm bộ lọc nhanh | **STABLE** |
| `components/dashboard/FilterBar.tsx` | Thanh công cụ lọc theo tháng, tài khoản, loại thu/chi | **STABLE** |
| `components/dashboard/AdvancedAnalyticsSuite.tsx` | Bộ widget phân tích chuyên sâu dòng tiền | **STABLE** |
| `components/dashboard/FinancialCalendarCard.tsx` | Lịch nhắc thanh toán thẻ, định kỳ & kỳ trả nợ trên Dashboard | **STABLE** |
| `components/dashboard/FinancialInsightsCard.tsx` | Thẻ phân tích sức khỏe tài chính tháng | **STABLE** |
| `components/dashboard/IncomeVsExpenseAnalyticsWidget.tsx` | Biểu đồ phân tích tương quan Thu vs Chi theo kỳ | **STABLE** |
| `components/dashboard/MonthlyExpenseComparisonWidget.tsx` | Biểu đồ so sánh chi tiêu đa danh mục qua 6 tháng | **STABLE** |
| `components/dashboard/PeriodComparisonCompact.tsx` | Thẻ đối chiếu nhanh biến động MoM/YoY | **STABLE** |
| `components/dashboard/QuickAddCard.tsx` | Thẻ ghi nhanh giao dịch ngay trên Dashboard | **STABLE** |
| `components/dashboard/SixMonthIncomeExpenseLineChart.tsx` | Biểu đồ đường Thu/Chi 6 tháng | **STABLE** |
| `components/dashboard/SpendingForecastCard.tsx` | Thẻ dự báo chi tiêu 3 tháng tới | **STABLE** |
| `components/dashboard/SpendingTrendsOverTimeWidget.tsx` | Widget xu hướng chi tiêu theo thời gian & trung bình trượt | **STABLE** |
| `components/dashboard/TransactionList.tsx` | Bảng & thẻ danh sách giao dịch chuẩn hợp nhất (Dashboard & Sổ giao dịch) | **STABLE** |
| `components/dashboard/SkyOneAmortizationChart.tsx` | Biểu đồ Recharts kết hợp Cột Gốc/Lãi và Đường tỷ lệ dư nợ giảm dần SKYONE | **STABLE** |
| `components/dashboard/SkyOneCashflowScheduleTable.tsx` | Bảng chi tiết dòng tiền Amortization Schedule SKYONE theo Năm / Tháng | **STABLE** |
| `components/skyone/LoanChart.tsx` | Biểu đồ minh họa dư nợ và lộ trình trả góp khoản vay | **STABLE** |
| `components/skyone/SkyOneAiToolsPanel.tsx` | Bộ công cụ AI cho Sub-App SKYONE: Quét thông báo thu nợ/lãi suất (OCR) & Cố vấn chiến lược | **STABLE** |
| `components/skyone/SkyOneBottomNavBar.tsx` | Bottom Navigation di động chuyên biệt cho Sub-App SKYONE | **STABLE** |
| `components/skyone/SkyOneMobileHeader.tsx` | Header di động chuyên biệt cho Sub-App SKYONE | **STABLE** |
| `components/skyone/SkyOneSidebar.tsx` | Sidebar Desktop chuyên biệt cho Sub-App SKYONE | **STABLE** |
| `components/skyone/SkyOneTermReductionPanel.tsx` | Bảng mô phỏng rút ngắn kỳ hạn vay BĐS | **STABLE** |
| `components/skyone/SkyOneDtiMilestonesPanel.tsx` | Bảng chỉ số DTI, cột mốc giảm dư nợ & điểm hòa vốn tách từ `SkyOneAdvisorView` | **STABLE** |
| `components/skyone/SkyOneStrategyChartPanel.tsx` | Biểu đồ so sánh kịch bản lãi suất & chiến lược trả nợ tách từ `SkyOneAdvisorView` | **STABLE** |
| `components/skyone/SkyOneComparisonRoadmapPanel.tsx` | Bảng đối chiếu lộ trình & khuyến nghị tối ưu khoản vay theo năm tách từ `SkyOneAdvisorView` | **STABLE** |
| `components/skyone/SkyOneTopBar.tsx` | TopBar Desktop chuyên biệt cho Sub-App SKYONE | **STABLE** |
| `components/skyone/tabs/SkyOneContractTab.tsx` | Tab cấu hình hợp đồng vay BĐS | **STABLE** |
| `components/skyone/tabs/SkyOneOverviewTab.tsx` | Tab tổng quan khoản vay, Equity, LTV, DTI & Stress-test | **STABLE** |
| `components/skyone/tabs/SkyOnePrepaymentTab.tsx` | Tab mô phỏng trả gốc trước hạn | **STABLE** |
| `components/skyone/tabs/SkyOneScheduleTab.tsx` | Tab lịch trả nợ từng kỳ & xác nhận thanh toán | **STABLE** |
| `components/skyone/schedule/scheduleTableConfig.ts` | Cấu hình cột, bộ lọc, nhóm, sắp xếp, mật độ hiển thị và lưu trữ góc nhìn cho Lịch trả nợ SKYONE | **STABLE** |
| `components/skyone/schedule/ScheduleViewToolbar.tsx` | Thanh công cụ góc nhìn Lịch trả nợ SKYONE: View tabs, tìm kiếm, DensitySwitcher, Properties & Bộ lọc | **STABLE** |
| `components/skyone/schedule/SchedulePropertiesPopover.tsx` | Popover ẩn/hiện & sắp xếp thứ tự cột Lịch trả nợ SKYONE | **STABLE** |
| `components/skyone/schedule/ScheduleBulkActionBar.tsx` | Thanh thao tác hàng loạt nổi đáy bảng khi chọn nhiều kỳ trả nợ SKYONE | **STABLE** |
| `components/skyone/schedule/ScheduleCompactHud.tsx` | Thanh HUD tóm tắt trạng thái kỳ vay & giải ngân bổ sung trên Lịch trả nợ SKYONE | **STABLE** |
| `components/skyone/schedule/ScheduleKpiStrip.tsx` | Dải KPI tiến độ gốc/lãi & trạng thái kỳ vay SKYONE tách từ `SkyOneScheduleTab` | **STABLE** |
| `components/skyone/schedule/ScheduleMobileCardList.tsx` | Danh sách thẻ lịch trả nợ SKYONE tối ưu trên màn hình di động | **STABLE** |
| `components/skyone/schedule/ScheduleYearlyTable.tsx` | Bảng tổng hợp lịch trả nợ SKYONE theo từng năm vay | **STABLE** |
| `components/skyone/schedule/ScheduleSidePeek.tsx` | Ngăn kéo chi tiết & ghi chú từng kỳ trả nợ SKYONE | **STABLE** |
| `components/interior/InteriorBoqAiAndPaymentPanel.tsx` | Bộ công cụ AI & Quyết toán cho Sub-App INTERIOR: Quét báo giá nhà thầu & thanh toán đợt sang FINANCE | **STABLE** |
| `components/interior/BoqItemSidePeek.tsx` | Ngăn kéo Side Peek xem nhanh & chỉnh sửa đầy đủ hạng mục BOQ, nhà cung cấp và lịch sử đợt chi | **STABLE** |
| `components/interior/InteriorSpecSheetPrintPortal.tsx` | Cổng in hồ sơ kỹ thuật nội thất & bản vẽ | **STABLE** |
| `components/interior/SnagListPrintPortal.tsx` | Cổng in biên bản kiểm tra lỗi bàn giao Snag List | **STABLE** |
| `components/interior/tabs/ArchitectureEditorPanel.tsx` | Panel tùy chỉnh tường, cửa & sàn căn hộ | **STABLE** |
| `components/interior/tabs/BoqProcurementTab.tsx` | Tab dự toán BOQ & theo dõi đặt hàng từng hạng mục | **STABLE** |
| `components/interior/boq/BoqMobileCardList.tsx` | Danh sách thẻ BOQ nội thất tối ưu cho di động tách từ `BoqProcurementTab` | **STABLE** |
| `components/interior/boq/BoqModals.tsx` | Hộp thoại thêm hạng mục ngoài & thanh toán đợt BOQ tách từ `BoqProcurementTab` | **STABLE** |
| `components/interior/tabs/FurnitureInspectorPanel.tsx` | Panel điều chỉnh kích thước, chất liệu & vị trí nội thất | **STABLE** |
| `components/interior/tabs/HandoverChecklistTab.tsx` | Tab checklist nghiệm thu bàn giao & ảnh Snag List | **STABLE** |
| `components/interior/tabs/HandoverReadinessTab.tsx` | Tab cầu nối sẵn sàng tài chính bàn giao 4 phân hệ | **STABLE** |
| `components/interior/tabs/StudioWorkspaceTab.tsx` | Tab không gian thiết kế 3D/2D chính của Interior Studio | **STABLE** |

### 4.5. Mobile-First Components (`components/mobile/`)
| Tệp mã nguồn | Trách nhiệm chính | Trạng thái |
| :--- | :--- | :--- |
| `components/mobile/MobileHeader.tsx` | Thanh header cô đọng cho điện thoại với avatar thành viên, nút mở menu | **STABLE** |
| `components/mobile/MobileMonthSelector.tsx` | Thanh chọn kỳ/tháng cuộn ngang tối ưu ngón cái cho giao diện tổng quan và giao dịch di động | **STABLE** |
| `components/mobile/sheets/MobileNumpadSheet.tsx` | Bàn phím số 3 giây nhập liệu nhanh bằng ngón cái với phím tắt mệnh giá | **STABLE** |
| `components/mobile/sheets/TransactionDetailSheet.tsx`| Sheet xem chi tiết và sửa/xóa giao dịch trên di động | **STABLE** |
| `components/mobile/sheets/CreditCardRepaymentSheet.tsx`| Sheet thanh toán dư nợ thẻ tín dụng nhanh | **STABLE** |
| `components/mobile/sheets/GoalDepositSheet.tsx` | Sheet nạp thêm tiền vào mục tiêu tiết kiệm | **STABLE** |
| `components/mobile/sheets/MobileNotificationSheet.tsx` | Bottom sheet thông báo cảnh báo thẻ/ngân sách & ghi sổ nhanh định kỳ trên di động | **STABLE** |
| `components/auth/LoginGateView.tsx` | Màn hình khóa PIN/Face ID nội bộ cho thành viên đã xác thực Cloud (Code 4-6 số, WebAuthn, ảnh nền cá nhân) | **STABLE** |
| `components/auth/StepUpAuthModal.tsx` | Modal xác thực nâng cao (Code 4-6 số hoặc Face ID) bảo vệ thao tác xóa hàng loạt, Reset và ghi đè dữ liệu | **STABLE** |
| `components/mobile/views/MobileOverviewView.tsx` | Màn hình Tổng quan Bento tối ưu di động với thẻ Net Worth, thẻ tín dụng, Hạn mức ngày | **STABLE** |
| `components/mobile/views/MobileTransactionsView.tsx` | Sổ giao dịch dạng thẻ danh sách di động dễ vuốt chạm | **STABLE** |
| `components/mobile/views/MobileAccountsView.tsx` | Màn hình danh sách ví và thẻ tín dụng di động | **STABLE** |
| `components/mobile/views/MobilePlanningView.tsx` | Màn hình quản lý ngân sách 6 hũ và mục tiêu tiết kiệm di động | **STABLE** |

### 4.6. Transaction Modals & Tables (`components/transactions/`)
| Tệp mã nguồn | Trách nhiệm chính | Trạng thái |
| :--- | :--- | :--- |
| `components/transactions/TransactionFormModal.tsx` | Modal nhập liệu giao dịch đầy đủ tính năng cho Desktop | **STABLE** |
| `components/transactions/TransactionCenterPeekModal.tsx` | Center Peek kết hợp thông tin đối soát chỉ đọc và biểu mẫu chỉnh sửa / nhân bản giao dịch cho Desktop | **STABLE** |
| `components/transactions/ReceiptScannerModal.tsx` | Modal quét và bóc tách hóa đơn tự động bằng Google Gemini Vision AI | **STABLE** |

### 4.7. Main Feature Views (`components/views/`)
| Tệp mã nguồn | Trách nhiệm chính | Trạng thái |
| :--- | :--- | :--- |
| `components/views/OverviewView.tsx` | Màn hình Tổng quan Desktop quy tụ đầy đủ các widget thống kê | **STABLE** |
| `components/views/TransactionsView.tsx` | Sổ giao dịch Desktop với Bảng 8 cột, tìm kiếm, phân trang và bộ lọc | **STABLE** |
| `components/views/AccountsView.tsx` | Quản lý danh mục tài khoản ngân hàng, ví tiền mặt, thẻ tín dụng | **STABLE** |
| `components/views/PlanningView.tsx` | Thiết lập ngân sách danh mục, quy tắc 6 hũ, tiến độ các mục tiêu tiết kiệm | **STABLE** |
| `components/views/DebtsInvestView.tsx` | Theo dõi sổ nợ (Ai nợ mình / Mình nợ ai) và danh mục đầu tư (Vàng, Cổ phiếu, Tiết kiệm) | **STABLE** |
| `components/debts-invest/debtsInvestConfig.ts` | Cấu hình cột, bộ lọc, mật độ và kiểu dữ liệu cho phân hệ Công nợ & Đầu tư | **STABLE** |
| `components/debts-invest/DebtsSection.tsx` | Phân khu quản lý bảng Sổ nợ tách từ `DebtsInvestView` | **STABLE** |
| `components/debts-invest/InvestmentsSection.tsx` | Phân khu quản lý bảng Danh mục Đầu tư tách từ `DebtsInvestView` | **STABLE** |
| `components/debts-invest/DebtAndInvestModals.tsx` | Các hộp thoại thêm/sửa/trả nợ và giao dịch đầu tư tách từ `DebtsInvestView` | **STABLE** |
| `components/views/SkyOneLoanView.tsx` | Tab chuyên biệt Khoản vay BĐS (5 phân khu: Tổng quan & Stress-Test, Lịch trả nợ, Trả gốc trước hạn, Hợp đồng & Lãi suất, Dòng tiền) | **STABLE** |
| `components/views/SkyOneAdvisorView.tsx` | Màn hình Cố vấn chiến lược khoản vay chuyên sâu | **STABLE** |
| `components/views/FamilyHub.tsx` | Trung tâm Tổ ấm, ghép đôi thành viên, đồng bộ Cloud & quản trị phê duyệt Admin | **STABLE** |
| `components/views/GuideView.tsx` | Cẩm nang tài chính gia đình: Lời khuyên chi tiêu, hướng dẫn dùng thẻ tín dụng 45 ngày | **STABLE** |
| `components/views/SettingsView.tsx` | Quản lý thành viên, Privacy Mode & PIN, quản lý danh mục, kiểm tra AI Server & sao lưu JSON | **STABLE** |
| `components/views/DataAdminView.tsx` | Studio Quản trị Dữ liệu đa bảng với kiểm toán Event Sourcing | **STABLE** |
| `components/data-admin/DataAdminCoreRegistryTables.tsx` | Bảng quản trị thực thể cốt lõi (Ngân sách, Mục tiêu, Khoản nợ, Đầu tư, Ví, Giao dịch) tách từ `DataAdminView` | **STABLE** |
| `components/data-admin/DataAdminFinancePlanTables.tsx` | Bảng quản trị chi tiết kế hoạch tài chính (Ngân sách, Mục tiêu, Khoản nợ, Đầu tư, Ví, Giao dịch định kỳ) tách từ `DataAdminView` | **STABLE** |
| `components/data-admin/DataAdminTransactionTable.tsx` | Bảng kiểm toán & sửa nhanh sổ giao dịch trong Data Studio tách từ `DataAdminView` | **STABLE** |
| `components/data-admin/DataAdminEcosystemTables.tsx` | Bảng quản trị kiểm toán hệ sinh thái (SKYONE, Kho Vàng, Nội thất 3D, Outbox DLQ) tách từ `DataAdminView` | **STABLE** |
| `components/data-admin/DataAdminModals.tsx` | Các modal thêm/sửa bản ghi Data Studio tách từ `DataAdminView` | **STABLE** |
| `components/views/AppLauncherView.tsx` | Màn hình Điều phối Hệ sinh thái 4 Sub-app hiển thị KPI tổng hợp Gia sản, Khoản vay, Kho Vàng & BOQ Nội thất 3D | **STABLE** |
| `components/views/GoldVaultView.tsx` | Sub-app `GOLD` (5 phân khu: Tổng quan, Sổ lô vàng, Bảng giá & XAU/USD, Kế hoạch DCA, Giả lập thanh khoản) | **STABLE** |
| `components/gold/GoldSidebar.tsx` | Thanh điều hướng Desktop chuyên biệt cho Sub-app Kho Tích Sản Vàng | **STABLE** |
| `components/gold/GoldTopBar.tsx` | Thanh tiêu đề Desktop Sub-app Vàng tích hợp nút làm mới giá tham chiếu server & chuyển đổi Sub-app | **STABLE** |
| `components/gold/GoldMobileHeader.tsx` | Header cô đọng trên Mobile cho Sub-app Kho Tích Sản Vàng | **STABLE** |
| `components/gold/GoldBottomNavBar.tsx` | Bottom Navigation tối ưu ngón cái trên Mobile cho 5 tab Sub-app Vàng | **STABLE** |
| `components/gold/tabs/goldConstants.ts` | Hằng số đơn vị & phân loại vàng chuẩn hóa | **STABLE** |
| `components/gold/tabs/GoldOverviewTab.tsx` | Tab tổng quan danh mục Kho Vàng | **STABLE** |
| `components/gold/tabs/GoldLotsTab.tsx` | Tab sổ cái từng lô vàng mua vào | **STABLE** |
| `components/gold/tabs/GoldLotSidePeek.tsx` | Ngăn kéo Side Peek định giá, chứng từ seri & lịch sử bán cho từng lô vàng | **STABLE** |
| `components/gold/tabs/GoldLotModal.tsx` | Modal thêm/sửa lô vàng | **STABLE** |
| `components/gold/tabs/GoldSellModal.tsx` | Modal tất toán/bán vàng FIFO/WAC/Specific-Lot | **STABLE** |
| `components/gold/tabs/GoldPricesTab.tsx` | Tab bảng giá vàng tham chiếu & chênh lệch XAU/USD | **STABLE** |
| `components/gold/tabs/GoldDcaTab.tsx` | Tab kế hoạch tích lũy DCA vàng | **STABLE** |
| `components/gold/tabs/GoldSimulatorTab.tsx` | Tab giả lập thanh khoản vàng chốt lời | **STABLE** |
| `components/gold/tabs/GoldStocktakePanel.tsx` | Panel kiểm kê đối soát két vàng vật lý | **STABLE** |
| `components/gold/tabs/GoldVaultPrintPortal.tsx` | Cổng in sổ kiểm kê Kho Vàng | **STABLE** |
| `components/views/InteriorStudioView.tsx` | Sub-app `INTERIOR` (lazy-loaded): Studio 3D/2D song hành, Dự toán BOQ, Sẵn sàng Bàn giao & Checklist | **STABLE** |
| `components/interior/Interior3DViewport.tsx` | Khung nhìn Three.js 3D tương tác (Orbit/Walkthrough/Cutaway/Sun/PNG) | **STABLE** |
| `components/interior/Interior2DBlueprint.tsx` | Trình chỉnh sửa mặt bằng CAD 2D SVG kèm lớp ảnh nền bảo mật qua API proxy | **STABLE** |
| `components/interior/Interior2DToolbar.tsx` | Thanh công cụ điều khiển chế độ lớp ảnh, snap lưới, zoom & công cụ đo 2D tách từ `Interior2DBlueprint` | **STABLE** |
| `components/interior/Interior2DCanvasLayers.tsx` | Lớp dựng SVG mặt bằng kiến trúc, vùng công năng, đồ nội thất & tia dẫn hướng tách từ `Interior2DBlueprint` | **STABLE** |
| `components/interior/InteriorSidebar.tsx` | Thanh điều hướng Desktop chuyên biệt cho 3D Interior Studio | **STABLE** |
| `components/interior/InteriorTopBar.tsx` | Thanh tiêu đề Desktop Studio Nội thất với bộ chuyển nhanh Phương án A/B & chế độ 3D/2D | **STABLE** |
| `components/interior/InteriorMobileHeader.tsx` | Header cô đọng trên Mobile cho 3D Interior Studio | **STABLE** |
| `components/interior/InteriorBottomNavBar.tsx` | Bottom Navigation tối ưu ngón cái trên Mobile cho 4 tab Studio Nội thất | **STABLE** |

### 4.8. Release Engineering & Developer Skills
| Tệp mã nguồn | Trách nhiệm chính | Trạng thái |
| :--- | :--- | :--- |
| `scripts/verify-project-state.ts` | Công cụ tự động đối soát tính toàn vẹn giữa PROJECT_STATE.md, mã nguồn thực tế và `SW_VERSION` parity | **STABLE** |
| `scripts/sync-release-meta.mjs` | Script đồng bộ tự động số phiên bản SSOT từ `constants/appVersion.ts` sang `version.json`, `sw.js` và `sw-bootstrap.js` | **STABLE** |
| `scripts/generate-release-meta.mjs` | Script sinh metadata phát hành, Conventional Commits song ngữ EN/VI và 2-5 điểm đặc trưng | **STABLE** |
| `scripts/check-bundle-budget.ts` | Cổng kiểm soát ngân sách bundle Vite JS/CSS (từng chunk & tổng gzip) chạy trong CI và phát hành | **STABLE** |
| `scripts/security-audit.ts` | Bộ kiểm toán bảo mật & chất lượng tĩnh tự động (Zero-Any, DOM/eval sinks, dialog cấm, secret scan & npm/bun audit) | **STABLE** |
| `playwright.config.ts` | Cấu hình Playwright E2E chạy độc lập trên cổng 3100 cho Desktop (`1440x900`) & Mobile (`390x844`) | **STABLE** |
| `e2e/app.spec.ts` | Bộ kiểm thử End-to-End xuyên suốt 4 Sub-App (FINANCE, SKYONE, GOLD, INTERIOR + WebGL recovery), Sao lưu mã hóa AES-GCM, Dọn bộ nhớ, Outbox DLQ, A11y & Mobile | **STABLE** |
| `.agents/skills/home-moni-ais-git-release/SKILL.md` | Skill phát hành mã nguồn chuẩn quốc tế kết nối GitHub repo fin.ais.tracking-moni | **STABLE** |
| `.gemini/rules/00-project-state-rule.md` | Quy tắc cưỡng chế AI Agent đọc và cập nhật PROJECT_STATE.md theo vòng đời | **STABLE** |
| `public/manifest.webmanifest` | Web App Manifest định danh PWA cài đặt toàn màn hình | **STABLE** |
| `public/theme-init.js` | Script ngoài khởi tạo Dark/Light mode trước khi mount React (tuân thủ CSP không dùng inline script) | **STABLE** |
| `public/sw-bootstrap.js` | Script ngoài dọn cache Service Worker cũ và đăng ký `/sw.js` khi khởi động | **STABLE** |
| `public/sw.js` | Service Worker quản lý bộ nhớ đệm ngoại tuyến Stale-While-Revalidate kèm vòng đời `waiting` an toàn | **STABLE** |
| `public/icons/icon.svg` | Icon nhận diện thương hiệu tổ ấm chuẩn Calm Slate Fintech đa kích cỡ | **STABLE** |
| `public/apple-touch-icon.png` | Icon chuẩn Apple 180x180 px cho iPhone 14 Pro Max Super Retina XDR WebClip | **STABLE** |
| `public/icons/icon-192.png` | Icon chuẩn PWA 192x192 px sắc nét cho Android & Web App Launcher | **STABLE** |
| `public/icons/icon-512.png` | Icon chuẩn PWA 512x512 px độ phân giải cao cho màn hình Splash PWA | **STABLE** |
| `public/icons/icon-maskable-512.png` | Icon thích ứng PWA Maskable 512x512 px (vùng an toàn Safe Zone 80%) | **STABLE** |

---

## 5. DATA ENGINE & STORAGE SPECIFICATIONS

### 5.1. Cấu trúc Khóa Lưu trữ LocalStorage V4
* **Storage Key:** `HOME_MONI_DATA_V4` (tự động nâng cấp từ `homemoni_data_v3`)
* **Schema Contract:** Được kiểm định bằng `storedDataV4Schema` (và alias tương thích `storedDataV3Schema`) trong `lib/validations.ts`:
```json
{
  "categories": [ ... ],
  "accounts": [ ... ],
  "transactions": [ ... ],
  "budgets": [ ... ],
  "goals": [ ... ],
  "debts": [ ... ],
  "investments": [ ... ],
  "recurringRules": [ ... ],
  "settings": {
    "currency": "VND",
    "theme": "blue",
    "husbandName": "Thành viên 1",
    "wifeName": "Thành viên 2",
    "monthlyIncomeTarget": 50000000,
    "sharedSplitRatioHusband": 50,
    "privacyMode": false
  },
  "skyoneLoan": { ... },
  "goldPortfolio": { ... },
  "interiorStudio": { ... }
}
```

### 5.2. Hạn Mức Chi Tiêu Ngày Thích Ứng (Adaptive Daily Limit Formula)
Mỗi khi người dùng mở ứng dụng, hệ thống tính toán ngân sách an toàn cho ngày hôm nay dựa trên:
$$D_{\text{remaining}} = \max(1, \text{DaysInMonth} - \text{CurrentDay} + 1)$$
$$\text{RemainingBudget} = \max(0, \text{TotalMonthlyBudget} - \text{TotalSpentSoFar})$$
$$\text{SafeDailyLimit} = \frac{\text{RemainingBudget}}{D_{\text{remaining}}}$$
* Nếu khoản chi trong ngày của gia đình $\le \text{SafeDailyLimit}$: Trạng thái **An toàn (Xanh)**.
* Nếu khoản chi trong ngày vượt quá mức này: Trạng thái **Cảnh báo (Cam/Đỏ)** để 2 vợ chồng chủ động điều chỉnh các ngày tiếp theo.

---

## 6. MILESTONE ROADMAP & VISION 2035 STRATEGY

```
┌────────────────────────────────────────────────────────────────────────────────────────┐
│              LỘ TRÌNH CHIẾN LƯỢC TÀI CHÍNH TỔ ẤM HIỆN ĐẠI (2026 - 2035)                │
├─────────────────────┬─────────────────────┬─────────────────────┬──────────────────────┤
│ KỶ NGUYÊN 1         │ KỶ NGUYÊN 2         │ KỶ NGUYÊN 3         │ KỶ NGUYÊN 4          │
│ (2026)              │ (2027 - 2028)       │ (2029 - 2031)       │ (2032 - 2035)        │
│ Nền Tảng Kỷ Luật    │ Ngân Hàng Mở &      │ AI Twin Tài Chính & │ Private Sovereign    │
│ & Di Động Tiện Ích  │ Gia Sản Thời Gian   │ Tự Động Đầu Tư      │ Wealth Vault         │
├─────────────────────┼─────────────────────┼─────────────────────┼──────────────────────┤
│ • Event Sourcing    │ • VietQR & Open     │ • AI Agent Copilot  │ • Local LLM Offline  │
│ • 2 Thẻ BIDV (<30%) │   Banking Sync      │   chủ động đàm phán │   hoàn toàn trên NAS │
│ • PWA Installable   │ • Multi-device Cloud│ • Tự động tái cân   │ • Zero-Knowledge     │
│ • Gemini 2.5 Flash  │   Supabase Realtime │   bằng danh mục đầu │   Proof chia sẻ dữ   │
│   Multimodal OCR    │ • Trợ lý tối ưu nợ  │   tư (Vàng/Cổ phiếu)│   liệu ngân hàng     │
│ • Daily Smart Limit │   thẻ & lãi suất vay│ • Quản trị gia sản  │ • Module giáo dục tài│
│                     │ • Family Cashflow AI│   cho thế hệ con cái│   chính Gamified F2  │
└─────────────────────┴─────────────────────┴─────────────────────┴──────────────────────┘
```

* **v2.0.0-arch-hardening-complete — Phase 4 Modular Engines, Encrypted Backup, Safe Compaction, Cross-App E2E & CI Budgets (2026-12-16 - Hoàn tất 100%):**
  * Hoàn tất trọn vẹn lộ trình cải thiện 4 Giai đoạn: tách sạch các View lớn còn lại (`PlanningView`, `DataAdminView`, `SkyOneAdvisorView`, `Interior2DBlueprint`), `lib/supabaseService.ts` và 4 Domain Engine (`goldEngine`, `mortgageEngine`, `interiorFloorplan`, `interiorBoqEngine`) giữ nguyên tương thích ngược 100%.
  * Bổ sung sao lưu JSON mã hóa mật khẩu chuẩn `PBKDF2-SHA256` (210k vòng) + `AES-256-GCM` (`lib/backupCrypto.ts`), tiện ích dọn rác bộ nhớ trình duyệt an toàn (`lib/storageCompaction.ts`), unit test xung đột CAS 2 máy (`lib/cloudSyncCas.test.ts`), bộ E2E Playwright bao phủ đủ 4 Sub-App + Outbox + Backup và cổng CI Bundle Budget + Security Audit.
* **v1.0.0 — Foundation Core (2026-10-29 - Hoàn tất 100%):**
  * Xây dựng trọn vẹn kiến trúc Dual-Member, Event Sourcing accounting, Calm Slate Fintech UI, 8 widget Recharts và 3-Second Quick Numpad mobile sheet.
  * Thiết lập tệp chủ `PROJECT_STATE.md`, script đối soát `verify-project-state.ts`, và skill `home-moni-ais-git-release`.
  * Liên kết kho lưu trữ GitHub chính thức: `https://github.com/TrNgclone-lab9262/fin.ais.tracking-moni`.
  * Đồng bộ môi trường publish Google AI Studio: `https://app-home-moni.ai.studio`.
* **v1.1.0 — Progressive Web App (PWA) & Gemini Vision OCR (Hiện tại - Hoàn tất 100%):**
  * Thêm `public/manifest.webmanifest`, bộ icon đa kích cỡ (`public/icons/icon.svg`), và `public/sw.js` (Service Worker) hỗ trợ cài đặt toàn màn hình và offline caching 0ms.
  * Tích hợp hook `usePWAInstall.ts`, banner cài đặt `PWAInstallBanner.tsx` và modal hướng dẫn cho iPhone/iPad `IOSInstallModal.tsx`.
  * Kích hoạt sẵn tính năng Quét Hóa Đơn bằng Google Gemini Vision AI (`lib/geminiReceiptService.ts`, `components/transactions/ReceiptScannerModal.tsx`) với nút camera 📷 trên thanh ghi chép nhanh di động và TopBar.
* **v1.6.0 — Tab Chuyên Biệt Phú Đông SKYONE (Hiện tại - Hoàn tất 100%):**
  * Xây dựng module quản lý khoản vay căn hộ **Phú Đông SKYONE** (`lib/mortgageEngine.ts`, `components/views/SkyOneLoanView.tsx`) chuẩn ngân hàng (dư nợ giảm dần không ân hạn gốc, 2 giai đoạn cố định/thả nổi, mốc điều chỉnh lãi suất không làm sai snapshot các kỳ đã đóng).
  * Trang bị phân tích BĐS & tài chính thực chiến: Equity %, LTV %, DTI % tự động từ thu nhập gia đình, Stress-test biến động lãi thả nổi (+1%, +2%, +3%), biểu đồ cơ cấu Gốc/Lãi & đường cong giảm dư nợ, mô phỏng trả gốc trước hạn kèm tính phí phạt theo năm.
  * Đồng bộ xuyên suốt toàn app: thẻ truy cập nhanh trên Tổng quan Desktop & Mobile + Mobile Drawer, theo dõi độc lập với tùy chọn ghi kèm Sổ giao dịch, lưu trữ LocalStorage V4, sao lưu JSON & Gói hợp nhất 2 máy.
* **v1.5.0 — iPhone `/login` Responsive, Mobile Parity, 100% Privacy & Couple Sync (Hoàn tất 100%):**
  * Tối ưu toàn diện trang `/login` trên mọi kích thước màn hình iPhone (SE 375px đến Pro Max 430px) và chế độ PWA `viewport-fit=cover`: safe-area padding, dải đồng hồ/chào 1 dòng gọn gàng trên mobile, bàn phím số và hàng nút Face ID + Xác nhận vừa khít 1 màn hình không cần cuộn.
  * Bổ sung đầy đủ parity trên Mobile: `MobileMonthSelector.tsx`, thẻ đối soát quỹ chung & tất toán 1 chạm, tổng kết AI kỳ này (`generateMonthlyDigest`) và ghi sổ định kỳ 1 chạm ngay trên `MobileOverviewView.tsx`.
  * Phủ kín Chế độ Riêng tư 100% (`formatVNDMasked` / `formatShortVNDMasked`) across toàn bộ giao dịch Desktop, Sheet di động và toàn bộ biểu đồ Recharts; dọn sạch 100% kiểu `any`.
  * Triển khai Gói đồng bộ 2 máy (Smart Merge chống trùng ID + xem trước chênh lệch + giữ nguyên bảo mật máy cục bộ) trong `ExportImportModal.tsx` cùng tùy chọn bảo vệ Step-Up (`StepUpAuthModal.tsx`) cho thao tác Reset, xóa hàng loạt và ghi đè dữ liệu.
* **v1.4.0 — Secure Couple `/login`, Mobile Face ID & Custom Wallpapers (Hoàn tất 100%):**
  * Thiết kế màn hình khóa `/login` (`components/auth/LoginGateView.tsx`) phong cách Calm Slate Glass-Minimalist bo góc hiện đại cho **Thành viên 1** & **Thành viên 2** với hồ sơ tách biệt, mã Code 4–6 chữ số băm SHA-256 + muối (`lib/authSecurity.ts`), WebAuthn Face ID trên mobile kèm mã Code dự phòng, và tải ảnh cá nhân trực tiếp từ thư viện thiết bị làm hình nền khóa.
  * Tích hợp tự động khóa khi rảnh (`autoLockMinutes`), khóa khi thu gọn nền (`lockOnBackground`), đồng bộ URL `/login`, trung tâm thông báo di động (`MobileNotificationSheet.tsx`), nút ghi sổ tất cả định kỳ 1 chạm và xuất báo cáo CSV/Excel (`exportTransactionsToCsv`).
* **v1.3.0 — Mobile PWA 1-Tap Auto-Update (Hoàn tất 100%):**
  * Triển khai hệ thống phát hiện bản mới tức thì khi mở app qua endpoint `/api/app-version` (`no-store`) + `/version.json` kết hợp vòng đời Service Worker (`waiting` -> `SKIP_WAITING`).
  * Bổ sung `PWAUpdateContext.tsx`, banner `PWAUpdateBanner.tsx` (1 chạm "Cập nhật ngay"), modal `ReleaseNotesModal.tsx` và Trung tâm Phiên bản & Kiểm tra cập nhật thủ công trong `SettingsView.tsx` + `GuideView.tsx`.
* **v1.2.0 — Data Studio, Couple Settlement & Server-Side Gemini AI (Hoàn tất 100%):**
  * Triển khai Backend Express (`server.ts`) với các endpoint `/api/health`, `/api/ai/scan-receipt`, `/api/ai/parse-transaction`, `/api/ai/monthly-digest` bảo mật khóa API trên server.
  * Tách toàn bộ phép tính tài chính thuần túy sang `lib/financeEngine.ts` (hạn mức ngày động, chu kỳ sao kê 45 ngày BIDV, đối soát chi tiêu chung 2 vợ chồng, kiểm toán Event Sourcing) kèm bộ unit test `lib/financeEngine.test.ts`.
  * Bổ sung **Data Studio (`DataAdminView.tsx`)** cho phép Add / Modify / Delete đồng bộ xuyên suốt 8 bảng dữ liệu (Ngân sách, Mục tiêu, Khoản nợ, Đầu tư, Giao dịch, Ví/Thẻ, Danh mục, Giao dịch định kỳ), Privacy Mode, khóa PIN 4 số và quản lý Thu/Chi định kỳ.

---

## 7. LIVING CHANGELOG & CHANGE PROTOCOL

### Giao Thức Thay Đổi (Change Protocol Bắt Buộc Cho AI & Dev)
Khi có bất kỳ thay đổi nào liên quan đến cấu trúc file, mô hình dữ liệu hoặc tính năng mới:
1. **Bước 1:** Kiểm tra 6 Quy tắc Bất Biến tại Mục 2.
2. **Bước 2:** Cập nhật bảng Ma trận Thành phần tại Mục 4 tương ứng với file thêm/sửa/xóa.
3. **Bước 3:** Chạy `npm run state:verify` để đảm bảo tệp chủ đồng bộ $100\%$ với mã nguồn thực tế.
4. **Bước 4:** Ghi nhận phiên bản và nội dung thay đổi vào Changelog bên dưới.

### Lịch Sử Phiên Bản (Living Changelog)
* **v2.0.0-arch-hardening-complete — Phase 4 Domain Modularization, Encrypted Backup, Safe Compaction, Cross-App E2E & CI Gates (2026-12-16):**
  * **Phase 4A — View, Service & Domain Engine Decomposition (`components/planning/*`, `components/data-admin/*`, `components/skyone/*`, `components/interior/*`, `lib/supabase/*`, `lib/gold/*`, `lib/mortgage/*`, `lib/interior/*`):** Phân rã `PlanningView`, `DataAdminView`, `SkyOneAdvisorView`, `Interior2DBlueprint`, `lib/supabaseService.ts` (4 module) và 4 Domain Engine lớn (`goldEngine`, `mortgageEngine`, `interiorFloorplan`, `interiorBoqEngine`) thành các module đơn trách nhiệm mà vẫn giữ 100% façade/barrel tương thích ngược.
  * **Phase 4B — Password-Encrypted JSON Backup (`lib/backupCrypto.ts`, `lib/backupCrypto.test.ts`, `components/common/ExportImportModal.tsx`):** Triển khai sao lưu & khôi phục mã hóa mật khẩu Web Crypto (`PBKDF2-SHA256` 210.000 vòng + `AES-256-GCM`, envelope `HOME_MONI_ENCRYPTED_BACKUP_V1`, xác thực Zod), tự động nhận diện file mã hóa khi nhập và giữ nguyên tương thích 100% với bản sao lưu JSON thường + Smart Merge Diff.
  * **Phase 4C — Safe Storage Compaction & CAS Conflict Tests (`lib/storageCompaction.ts`, `lib/snagPhotoVault.ts`, `lib/interiorGlbVault.ts`, `components/system/SystemGeneralSettingsTab.tsx`, `lib/cloudSyncCas.test.ts`):** Bổ sung tính năng Quét & Dọn rác bộ nhớ 1 chạm trong Cài đặt chung (bảo vệ tuyệt đối dữ liệu V4 đang dùng, Outbox và media hợp lệ) cùng bộ unit test CAS giải quyết xung đột đa thiết bị & chuyển tiếp Outbox DLQ.
  * **Phase 4D — Expanded Cross-App E2E & CI Release Gates (`e2e/app.spec.ts`, `scripts/check-bundle-budget.ts`, `scripts/security-audit.ts`, `.github/workflows/ci.yml`, `constants/appVersion.ts`):** Mở rộng kiểm thử Playwright E2E qua đủ 4 phân hệ (FINANCE, SKYONE, GOLD, INTERIOR + WebGL loss/recovery), Outbox DLQ, Encrypted Backup, Storage Compaction & Mobile responsive; thiết lập cổng kiểm tra ngân sách bundle CI (`check:bundle`), kiểm toán bảo mật tĩnh (`audit:security`) và chốt phát hành **`v2.0.0` (`v2.0.0-arch-hardening-complete`)**.
* **Phase 3 — Performance Slices, View Decomposition, A11y/PWA/3D Resilience, Observability & E2E (2026-12-16):**
  * **Context Slice Decomposition & Lazy Tab Loading (`context/FinanceContext.tsx`, `components/system/SystemHubModal.tsx`):** Chia tách 5 slice hooks độc lập (`useFinanceShell`, `useFinanceCloud`, `useFinanceLedger`, `useFinanceEcosystem`, `useFinanceAnalytics`) giảm re-render chéo và lazy-load 5 tab trong `SystemHubModal`, vẫn giữ nguyên `useFinance()` façade tương thích ngược 100%.
  * **Oversized View Decomposition (`components/debts-invest/*`, `components/skyone/schedule/*`, `components/interior/boq/*`, `components/data-admin/*`):** Phân rã 4 màn hình `> 2.000` dòng (`DebtsInvestView`, `SkyOneScheduleTab`, `BoqProcurementTab`, `DataAdminView`) thành các module chuyên trách nhỏ gọn, dễ kiểm thử và bảo trì.
  * **Accessibility, WebGL Recovery & Offline Diagnostics (`src/index.css`, `app/page.tsx`, `lib/three/interiorSceneController.ts`, `components/interior/Interior3DViewport.tsx`, `lib/storageDiagnostics.ts`, `components/common/OfflineStatusIndicator.tsx`):** Chuẩn hóa `:focus-visible`, skip link `#main-content`, `aria-current="page"`, `@media (prefers-reduced-motion: reduce)` CSS & Three.js damping, phục hồi WebGL `webglcontextrestored` + nút khôi phục 3D thủ công, và chỉ báo ngoại tuyến / cảnh báo quota 80%-95% / Outbox DLQ.
  * **Observability, SW Parity & Playwright E2E (`server/app.ts`, `scripts/verify-project-state.ts`, `playwright.config.ts`, `e2e/app.spec.ts`, `.github/workflows/ci.yml`):** Gắn `X-Request-Id` correlation + structured JSON log cho `/api/*`, kiểm định đồng bộ `SW_VERSION` 4 tệp trong `state:verify`, và thiết lập bộ Playwright E2E Desktop & Mobile tích hợp vào CI.
* **Phase 2 — Modular Architecture, Strict TypeScript & Bundle Hardening (2026-12-16):**
  * **Backend Modularization (`server.ts`, `server/*.ts`, `server/serverApp.test.ts`):** Phân tách `server.ts` (~2.257 dòng) thành entrypoint gọn nhẹ kết hợp `server/app.ts` factory và 7 module chuyên biệt (`geminiService.ts`, `securityMiddleware.ts`, `goldRouter.ts`, `adminAssetsRouter.ts`, `aiVisionRouter.ts`, `aiAdvisoryRouter.ts`, `aiRouter.ts`) kèm HTTP integration tests kiểm định cổng bảo mật Dev/Prod, Zod validation và `/api/gold/reference-prices`.
  * **State & Context Decomposition (`context/FinanceContext.tsx`, `context/financeDomainHelpers.ts`, `context/use*.ts`):** Phân rã `FinanceContext` (>5.200 dòng) thành các domain hooks tách biệt (`useCloudSyncDomain.ts`, `useSecurityAndShellDomain.ts`, `useFinanceLedgerDomain.ts`, `useFinanceAnalyticsAndAlerts.ts`) và tầng hàm thuần túy (`financeDomainHelpers.ts` + `financeDomainHelpers.test.ts`), giữ nguyên `useFinance()` façade tương thích ngược 100%.
  * **Strict TypeScript, Error Boundaries & Chunk Splitting (`tsconfig.json`, `components/common/ModuleChunkErrorBoundary.tsx`, `app/page.tsx`, `vite.config.ts`):** Bật `"strict": true`, xóa bỏ ngoại lệ `any` cuối cùng ở `lazyWithRetry`, bọc toàn bộ phân hệ & modal lazy-loaded trong `ModuleChunkErrorBoundary`, cấu hình Vite `manualChunks` (`vendor-three`, `vendor-charts`, `vendor-pdf`, `vendor-supabase`, `vendor-motion`, `vendor-icons`).
  * **SSOT & CI Gate Discipline (`PROJECT_STATE.md`, `scripts/verify-project-state.ts`, `package.json`, `.github/workflows/ci.yml`):** Bổ sung đầy đủ 19 tệp tồn đọng + toàn bộ module mới Phase 2 vào ma trận SSOT, giám sát thêm thư mục `server/`, chuẩn hóa lệnh `npm test` và mở rộng CI chạy kiểm thử server/context.
* **v1.9.2-security-sync-hardening (2026-12-09):**
  * **P0 — Siết chặt Bảo mật & Fail-Closed Production (`supabase/schema.sql`, `server.ts`, `lib/serverSecurity.ts`):** Loại bỏ lỗ hổng leo thang quyền `OR v_is_owner` trong `claim_initial_admin_if_eligible()` bằng `pg_advisory_xact_lock`, siết `SET search_path = public, pg_temp` + `REVOKE ALL FROM PUBLIC` cho toàn bộ RPC nhạy cảm, bổ sung bảng `admin_audit_logs` + `FORCE ROW LEVEL SECURITY` và cơ chế fail-closed tuyệt đối trên server khi thiếu cấu hình Supabase/Admin env ở non-dev (`bootstrap-family-seed` đã gỡ bỏ hoàn toàn khỏi server và client).
  * **P0 — Zero-Exposure Hygiene & Local-Only Mode (`FinanceContext.tsx`, `LocalOnlyNoticeBanner.tsx`, `app/page.tsx`):** Xóa sạch toàn bộ dữ liệu gia đình mặc định (khởi tạo trống) và gỡ bỏ tài liệu/hình ảnh riêng tư khỏi repo; khi chưa kết nối Supabase, ứng dụng vào thẳng `LOCAL_ONLY_MODE` kèm banner cảnh báo nhắc sao lưu JSON và hướng dẫn cấu hình Cloud.
  * **P1 — Đồng bộ Tuần tự, Transaction Nguyên tử & CSP/PWA (`lib/cloudMutationQueue.ts`, `lib/offlineOutbox.ts`, `lib/supabaseService.ts`, `public/sw.js`):** Tuần tự hóa hàng đợi ghi Cloud theo `entityKey`, gắn `schemaVersion` cho `OutboxEntry`, thêm RPC `push_full_household_state` xử lý khôi phục toàn bộ trạng thái trong 1 transaction PostgreSQL, gỡ bỏ `'unsafe-inline' 'unsafe-eval'` khỏi production CSP (`public/theme-init.js`, `public/sw-bootstrap.js`), chuẩn hóa Service Worker `waiting` và nâng cấp `dompurify` lên bản an toàn (`bun audit` 0 lỗ hổng).
  * **P2 — Tái cấu trúc Modular & Tối ưu Bundle (`context/useSkyOneDomain.ts`, `context/useGoldDomain.ts`, `context/useInteriorDomain.ts`, `context/financeContextTypes.ts`, `components/views/FamilyHub.tsx`):** Tách `FinanceContext.tsx` theo miền nghiệp vụ ít rủi ro, xóa tệp Next.js dư thừa (`app/layout.tsx`), lazy-load 51.8 KB `schema.sql` trong `FamilyHub`, bổ sung `minWidth={0} minHeight={0}` cho toàn bộ `<ResponsiveContainer>` và đồng bộ script `verify-project-state.ts` + `sync-release-meta.mjs`.
* **v1.12.7-login-tab-layout-smooth (2026-12-08):**
  * **Khắc phục triệt để lỗi giật phình khung khi chuyển tab Đăng nhập / Đăng ký (`CloudAuthForm.tsx`, `CloudGateScreen.tsx`):** Chuyển các khối đóng/mở theo chế độ (`signup-profile-fields`, `password-and-remember`, `magic-link-section` và các banner thông báo) sang co giãn chiều cao mượt `height: 0 ↔ "auto"` trong `overflow-hidden` kèm padding nội bộ thay cho `space-y-*` gây nhảy lề tức thì; nâng chiều cao tối thiểu khung trái Desktop (`md:min-h-[572px]`) để giữ cố định tỷ lệ 2 cột khi chuyển tab; tách hiệu ứng nhấn `whileTap` khỏi thẻ chứa `layoutId` thanh chọn tab để việc bấm chuyển nhanh luôn trơn tru.
* **v1.12.6-login-direction1-motion (2026-12-08):**
  * **Hoàn thiện hệ chuyển động Hướng 1 ("Thư thái, ấm áp, sang trọng") (`CloudGateScreen.tsx`, `CloudAuthForm.tsx`):** Bổ sung **Crossfade + Blur Dissolve nhẹ (`blur(4px)` trong `550ms`)** tách lớp khỏi chuyển động Ken Burns nhằm tối ưu pin & độ mượt Safari/PWA; đồng bộ **Slide & Settle** cho chuyển tab Đăng nhập/Đăng ký/Quên mật khẩu (kèm `layoutId` trượt thanh chọn chế độ), chuyển tab Kết nối Tổ ấm (Nhập Mã mời / Tạo Tổ ấm mới), mọi banner cảnh báo/trạng thái và màn hình `PasswordRecoveryScreen`; đồng bộ **Tactile Press** trên toàn bộ nút đổi ảnh, nút "Đổi Email", tab chế độ, thẻ vai trò thành viên và các nút hành động chính/phụ trong form.
* **v1.12.5-login-calm-motion (2026-12-08):**
  * **Nâng cấp hiệu ứng chuyển cảnh Calm Sanctuary Motion (`CloudGateScreen.tsx`):** Bổ sung Crossfade 700ms hòa lớp (`AnimatePresence mode="sync"`) kết hợp hiệu ứng Ken Burns thu phóng nhẹ trên 10 artwork, nhịp chữ nối tiếp Editorial Stagger (`Tiêu đề ngắn → Trích dẫn → Tác giả`) đồng bộ cho cả Desktop lẫn đầu màn hình Mobile, tự động luân phiên mỗi 14 giây biết tạm dừng khi người dùng nhập form / di chuột vào khung ảnh / ẩn tab, tải ngầm ảnh kế tiếp và tuân thủ `useReducedMotion`.
* **v1.12.4-login-showcase-expanded (2026-12-08):**
  * **Mở rộng bộ sưu tập màn hình đăng nhập (`CloudGateScreen.tsx`):** Gỡ bỏ dải tiến trình 3 bước để khung hiển thị thoáng gọn; mở rộng bộ trích dẫn từ 8 lên **20 câu tục ngữ/ca dao Việt Nam & danh ngôn kinh điển** về tài chính – gia đình kèm tiêu đề ngắn 4–6 chữ đồng bộ lên đầu giao diện di động; mở rộng bộ artwork luân phiên lên **10 khung hình** (9 artwork 3:4 tông xanh đen – ánh đèn ấm + 1 khung kiến trúc vòm đêm CSS đồng bộ).
* **v1.12.3-login-showcase-minimal (2026-12-07):**
  * **Nâng cấp khung hiển thị trái màn hình đăng nhập (`CloudGateScreen.tsx`):** Kết hợp Kiểu 1 (3 artwork kiến trúc/tổ ấm tông tối tỷ lệ `3:4` luân phiên từ `src/assets/images/*.jpg`) và Kiểu 2 (dải 4 icon vector gọn của 4 phân hệ) trong khung viền `rounded-3xl border border-white/15` hiện hữu; thay văn bản mô tả dài bằng tiêu đề ngắn 4–6 chữ ở góc dưới, bộ 8 câu tục ngữ/ca dao & trích dẫn kèm tác giả xác thực, nút chuyển nhanh artwork/trích dẫn và lớp dự phòng khi ảnh lỗi.
* **v1.12.2-table-ux-wave3 (2026-12-07):**
  * **Đợt 3 (Nâng cấp Side Peek Form hoàn chỉnh):** Xây dựng primitive dùng chung `TableSidePeekDrawer.tsx` (hỗ trợ Split/Overlay, điều hướng Prev/Next dòng, bảo vệ thay đổi chưa lưu không dùng `window.confirm`, `Esc` thông minh khi lồng `ConfirmDialog` và banner đã lưu); nâng cấp `ScheduleSidePeek.tsx` + `SkyOneScheduleTab.tsx` bổ sung form chỉnh sửa dòng tiền từng kỳ khi mở khóa (`paidAt`, `appliedRate`, `principal`, `interest`, `note`, khôi phục gốc, hoàn tác Ctrl+Z); xây dựng `BoqItemSidePeek.tsx` tích hợp trực tiếp vào `BoqProcurementTab.tsx` (thay accordion phụ tản mạn bằng form chỉnh sửa đầy đủ hạng mục, NCC, tiến độ, bảo hành, đợt chi và flash dòng đã lưu); xây dựng `GoldLotSidePeek.tsx` tích hợp vào `GoldLotsTab.tsx` / `GoldVaultView.tsx` (hiển thị định giá Bid/WAC/P&L chỉ đọc cùng biểu mẫu sửa lô, số seri, chứng từ và lịch sử bán).
* **v1.12.1-table-ux-wave2 (2026-12-07):**
  * **Đợt 2 (Hệ thống Multi-Select & Contextual Bulk Bar thống nhất):** Xây dựng `useRowSelection.ts`, `SelectionCheckboxCell.tsx` (`Shift+Click` chọn dải liên tiếp + tri-state header) và `ContextualBulkBar.tsx` (chỉ hiện khi chọn ≥1 dòng, `Esc` bỏ chọn, nút `"Chọn tất cả N đang lọc"`); bổ sung batch context mutations (`updateTransactionsBatch`, `bulkUpdateGoldLots`, `bulkDeleteGoldLots`, `bulkUpdateBoqItems`, `bulkDeleteExtraBoqItems`) trong `FinanceContext.tsx` và xuất CSV chỉ các dòng đã chọn tuân thủ Privacy Mode; chuẩn hóa `ScheduleBulkActionBar.tsx` + `SkyOneScheduleTab.tsx` lên primitive dùng chung và triển khai đầy đủ Multi-Select + Bulk Actions cho `TransactionList.tsx`/`TransactionsView.tsx`, `BoqProcurementTab.tsx` và `GoldLotsTab.tsx`/`GoldVaultView.tsx`.
* **v1.12.0-table-ux-wave1 (2026-12-07):**
  * **Đợt 1 (Inline Confirmation & Transaction Center Peek):** Bổ sung `useSavedCellFlash.ts` & `InlineEditableCell.tsx` (`✓ / ✕`, `Enter/Esc`, highlight sau khi lưu) vào `components/common/table/`; chuyển `unitPrice` & `contingencyPercent` của `BoqProcurementTab.tsx` sang nhập nháp xác nhận thay cho ghi trực tiếp theo phím bấm kèm flash ở trạng thái/giai đoạn; bổ sung nút `✓ / ✕`, flash xanh ô đã lưu và micro-indicator `"Đã lưu ... ✓"` trên `SkyOneScheduleTab.tsx`; thay thế mobile sheet trên Desktop `TransactionsView.tsx` bằng `TransactionCenterPeekModal.tsx` (Chỉ đọc + Chỉnh sửa + Nhân bản/Xóa) kèm flash dòng vừa lưu trên `TransactionList.tsx`.
* **v1.11.0-enterprise-data-tables (2026-12-06):**
  * **Wave 0 (Shared Table Primitives):** Chuẩn hóa bộ thành phần bảng dùng chung `components/common/table/*` (`tableDensity.ts` 40px/48px/56px, `DensitySwitcher.tsx`, `HighlightText.tsx` hỗ trợ tiếng Việt có/không dấu, `SortableHeaderCell.tsx`, `ColumnVisibilityMenu.tsx`, `TableStickyFooter.tsx`), dọn `localStorage` phân vùng khi đăng xuất trong `lib/storage.ts`.
  * **Wave 1 (Quick Wins):** Nâng cấp 11 bảng tại `DebtsInvestView.tsx`, `AccountsView.tsx`, `DataAdminView.tsx` với tiêu đề dính, chân bảng tổng hợp dính tuân thủ Privacy Mode, `tabular-nums`, hover discoverability và sửa lỗi enum `E_WALLET`.
  * **Wave 2 (Core Operational Tables):** Sửa lỗi sắp xếp trước khi phân trang trên toàn bộ tập lọc của `TransactionList.tsx` & `TransactionsView.tsx`, bổ sung `DensitySwitcher`, `ColumnVisibilityMenu`, `HighlightText` và chân bảng tổng hợp; tích hợp mật độ hiển thị + tô sáng từ khóa cho `SkyOneScheduleTab.tsx`; nâng cấp tìm kiếm, sắp xếp, ẩn/hiện cột & `TableStickyFooter` cho `BoqProcurementTab.tsx`.
  * **Wave 3 (Kho Vàng & SKYONE Analysis Tables):** Nâng cấp toàn bộ bảng `GoldLotsTab.tsx`, `GoldStocktakePanel.tsx`, `GoldPricesTab.tsx`, `GoldSimulatorTab.tsx`, `SkyOneOverviewTab.tsx`, `SkyOneTermReductionPanel.tsx` và `SkyOneAdvisorView.tsx` (giữ nguyên các cổng in PDF).
  * **Wave 4 (QA Gate & SSOT Sync):** Bổ sung unit test `components/common/table/tablePrimitives.test.ts` và đăng ký đầy đủ ma trận `components/skyone/schedule/*` vào `PROJECT_STATE.md`.
* **v1.10.0-zero-exposure-cloud-rbac (2026-12-01):**
  * **Cloud-First Gate & Admin Approval RBAC:** Triển khai cổng chặn tuyệt đối `CloudGateScreen.tsx` & `PendingApprovalView.tsx` — trình duyệt mới/ẩn danh chỉ thấy màn hình đăng nhập Cloud, bắt buộc `access_status === 'APPROVED'` + `household_id` hợp lệ trước khi render workspace, đăng ký Realtime hay gọi `/api/ai/*`, `/api/admin/*`. Bổ sung bảng điều khiển phê duyệt Admin trong `SystemFamilyHubTab.tsx`.
  * **Multi-Email Quick Chooser & Scoped Cache:** Triển khai `lib/savedCloudEmails.ts` lưu danh sách email đã đăng nhập (opt-in, không bao giờ lưu mật khẩu/token/PIN) và phân vùng toàn bộ `localStorage` (`HOME_MONI_DATA_V4`, `Outbox`, `Wallpapers`, `Lockout`, `InteriorViewState`) theo `{ userId, householdId }`.
  * **Zero-Exposure Cleanup & Protected Assets Proxy:** Loại bỏ 100% dữ liệu gia đình, tên riêng, mã căn hộ, số tài khoản ngân hàng và ảnh riêng tư khỏi bundle client; cách ly ảnh mặt bằng sang `private_assets/aistudio/` phục vụ qua `/api/protected-assets/:filename` có kiểm tra JWT + Approval và tách dữ liệu thử nghiệm sang `constants/testFixtures.ts`.
* **v1.9.0-fullstack-ecosystem (2026-11-22):**
  * **Wave 1 (Backend Hardening & Version SSOT):** Bổ sung `lib/apiSchemas.ts` (Zod validation end-to-end cho toàn bộ `/api/ai/*`, unified error contract `{ ok: false, code, message }`, `SlidingWindowRateLimiter` 2 tầng), security headers, timeout `AbortController`, disk-backed calibrated `GET /api/gold/reference-prices`, nâng cấp `GET /api/health`, và đồng bộ SSOT phiên bản `1.9.0`.
  * **Wave 2 (Cloud Sync Chống Ghi Đè, Dead-Letter Outbox & Media Đa Thiết Bị):** Nâng cấp `supabase/schema.sql` với cột `revision` + trigger chống ghi đè cho 3 bảng JSONB (`skyone_loans`, `gold_portfolios`, `interior_studios`), Smart Merge tự động khi 2 máy sửa đồng thời, kéo Realtime tăng dần theo bảng (`fetchSingleTablePatch`), nâng cấp `lib/offlineOutbox.ts` chuẩn Dead-Letter Queue kèm `SyncOutboxInspector.tsx`, và bổ sung bucket private `household-media` + đồng bộ Hybrid Local-First/Cloud cho `lib/snagPhotoVault.ts` & `lib/interiorGlbVault.ts`.
  * **Wave 3 (Full-Stack & AI Parity 4 Sub-App):** Thêm 3 endpoint AI mới (`POST /api/ai/scan-loan-statement`, `POST /api/ai/skyone-strategy`, `POST /api/ai/scan-boq-quote`), giao diện `SkyOneAiToolsPanel.tsx` (OCR thông báo BIDV & Cố vấn liên thông SKYONE × GOLD × FINANCE), `InteriorBoqAiAndPaymentPanel.tsx` (OCR báo giá nhà thầu & cầu nối quyết toán Nội thất ↔ FINANCE), và bộ hiệu chỉnh biên độ nội địa Nhẫn 9999/SJC trong `GoldPricesTab.tsx`.
  * **Wave 4 (Hệ Sinh Thái Hợp Nhất):** Triển khai `computeUnifiedHouseholdNetWorth` (chống đếm trùng vàng cũ) + `UnifiedNetWorthBanner.tsx` trên Desktop/Mobile Overview & AppLauncher, Trung tâm Cảnh báo Hợp nhất 4 Sub-App (`lib/unifiedAlertsEngine.ts`) tích hợp trên `TopBar.tsx` & `MobileNotificationSheet.tsx`, và mở rộng `DataAdminView.tsx` thêm 4 tab kiểm toán (`SKYONE Loan`, `Kho Vàng`, `Nội thất 3D`, `Sync Outbox`).
* **v1.8.0-bank-grade-gold (2026-11-21):**
  * Nâng cấp lõi Kho Tích Sản Vàng chuẩn Bank-Grade với số học nguyên tỷ lệ micro-chỉ cho 6 đơn vị (Lượng, Chỉ, Phân, Ly, Gram, Troy Oz), kiểm toán 7 bất biến sổ cái (`verifyGoldPortfolioIntegrity`, `calculateLedgerIntegrity`) kèm đối soát két vật lý trên UI và phục hồi an toàn `parseGoldPortfolioSafely` trong `lib/validations.ts`.
* **v1.7.0-gold-interior-3d (2026-11-20):**
  * Mở rộng hệ sinh thái HOME MONI từ 2 lên **4 Sub-app liên thông** (`FINANCE`, `SKYONE`, `GOLD`, `INTERIOR`) trên `AppLauncherView.tsx`, `AppSwitcherWaffle.tsx`, `MobileDrawer.tsx`, `lib/appRegistry.ts` và `lib/appRouting.ts`.
  * Triển khai **Sub-app `GOLD` (`/gold/*`)** với `lib/goldEngine.ts`, `components/views/GoldVaultView.tsx`, endpoint tham chiếu `GET /api/gold/reference-prices` (cache 15 phút), hạch toán WAC/FIFO/Specific-Lot, định giá theo giá Mua vào (Bid), phân tích chênh lệch XAU/USD và giả lập thanh khoản Q3/2027.
  * Triển khai **Sub-app `INTERIOR` (`/interior/*` · Three.js Core lazy-loaded)** cho căn hộ mẫu (Loại A2 51.0m²/55.3m²) với `lib/three/*`, `Interior3DViewport.tsx`, `Interior2DBlueprint.tsx`, `InteriorStudioView.tsx`: 2 phương án 3D so sánh trực tiếp (**PA-A Phòng Ngủ 2 Linh Hoạt ~118tr** & **PA-B Dual Growth Studio 2 dàn PC/Laptop cho 2 thành viên ~140tr**), ánh nắng Đông Nam 4 mốc giờ, Walkthrough 1.6m, BOQ live 100–150tr và Cầu nối Sẵn sàng Bàn giao Q3/2027.
* **v1.6.0-phudong-skyone (2026-11-13):**
  * Thêm hợp đồng vay căn hộ `MortgageContract` (`skyoneLoan`) vào `types/finance.ts`, Zod contract `lib/validations.ts`, `lib/storage.ts` (kèm Smart Merge chống trùng kỳ đã đóng / đợt trả trước hạn / mốc lãi suất) và `FinanceContext.tsx`.
  * Xây dựng engine thuần túy `lib/mortgageEngine.ts` + bộ test `lib/mortgageEngine.test.ts` cho công thức dư nợ giảm dần không ân hạn gốc, 2 giai đoạn cố định/thả nổi, Equity %, DTI %, Stress-test lãi suất và mô phỏng trả gốc trước hạn.
  * Triển khai `components/views/SkyOneLoanView.tsx` (100% Privacy Mode, nhắc lịch nội bộ tab, lọc kỳ/nhảy tới kỳ hiện tại/đóng hàng loạt, biểu đồ Recharts, cấu hình hợp đồng) cùng thẻ truy cập nhanh trên `OverviewView.tsx`, `MobileOverviewView.tsx`, `Sidebar.tsx`, `MobileDrawer.tsx`.
* **v1.5.0-mobile-iphone-parity (2026-11-13):**
  * Tối ưu `/login` responsive mọi dòng iPhone (`index.html` `viewport-fit=cover`, `app/globals.css` `pt-safe`/`pb-safe`/`touch-action: manipulation`, `LoginGateView.tsx` bố cục `min-h-[100dvh]` vừa khít 1 màn hình trên iPhone SE/15/Pro Max).
  * Nâng cấp Mobile Parity: thêm `MobileMonthSelector.tsx`, đối soát quỹ chung & tất toán 1 chạm, tóm tắt AI kỳ này và nút ghi sổ định kỳ 1 chạm trên `MobileOverviewView.tsx` + `MobileTransactionsView.tsx`.
  * Phủ kín Privacy Mode 100% cho `TransactionsView.tsx`, `TransactionList.tsx`, `RecentActivitySection.tsx`, `TransactionDetailSheet.tsx`, `GoalDepositSheet.tsx`, `CreditCardRepaymentSheet.tsx` (kèm sửa ngày sao kê/hạn trả động) và 5 widget biểu đồ Recharts; loại bỏ triệt để toàn bộ kiểu `any`.
  * Triển khai Couple Sync Package (`mergeFinanceData`, `previewMergeDiff`, `parseSyncBundleText` trong `lib/storage.ts`) với UI sao chép/dán/xem trước trong `ExportImportModal.tsx`, cùng tùy chọn bảo vệ thao tác nguy hiểm (`requireAuthForDangerActions` + `StepUpAuthModal.tsx`).
* **v1.4.0-login-security (2026-11-13):**
  * Ra mắt màn hình khóa `/login` bo góc hiện đại (`components/auth/LoginGateView.tsx`) cùng mô hình bảo mật đôi cho 2 thành viên trong `lib/authSecurity.ts`: mã Code 4–6 số băm SHA-256 + muối, Face ID WebAuthn trên di động có fallback dự phòng, và tùy chỉnh hình nền khóa từ ảnh cá nhân trong thiết bị (nén Canvas lưu riêng tại `HOME_MONI_WALLPAPERS_V1`).
  * Nâng cấp `SettingsView.tsx`, `TopBar.tsx`, `MobileHeader.tsx`, `Sidebar.tsx`, `MobileDrawer.tsx` để cấu hình từng người, khóa nhanh `/login` và cấu hình tự động khóa phiên.
  * Bổ sung `MobileNotificationSheet.tsx`, loại bỏ mốc tháng cứng trong `FinanceContext.tsx` sang dải tháng động theo dữ liệu thực tế, thêm nút ghi sổ định kỳ hàng loạt (`applyAllPendingRecurringRules`) và xuất báo cáo CSV/Excel trong `ExportImportModal.tsx`.
* **v1.3.0-pwa-autoupdate (2026-10-31):**
  * Nâng cấp Service Worker (`public/sw.js`) với cơ chế giữ phiên bản mới ở trạng thái chờ (`waiting`), bỏ qua cache cho `/api/*`, `/version.json`, `/sw.js`, và áp dụng Network-First cho trang HTML để tránh kẹt giao diện cũ.
  * Bổ sung `GET /api/app-version` (`no-store`), `constants/appVersion.ts` (SSOT phiên bản & changelog) và `context/PWAUpdateContext.tsx` tự kiểm tra bản mới mỗi lần mở app, quay lại từ nền hoặc lấy lại mạng.
  * Ra mắt `PWAUpdateBanner.tsx` (1 chạm "Cập nhật ngay"), `ReleaseNotesModal.tsx` (xem ghi chú thay đổi) và thẻ **Phiên Bản & Cập Nhật Ứng Dụng** trong `SettingsView.tsx` kèm nút kiểm tra thủ công và hướng dẫn cập nhật trên iPhone/Android.
* **v1.2.0-data-studio (2026-10-30):**
  * Sửa triệt để các chỉ số giả/cứng trên Mobile & Desktop (hạn mức ngày động, ngày sao kê/hạn thanh toán BIDV, liên kết Sửa giao dịch trên mobile, nạp mục tiêu & trả/thu nợ chuẩn Event Sourcing).
  * Bổ sung Backend Express `/api/ai/*` (Quét hóa đơn đa dòng, Nhập liệu ngôn ngữ tự nhiên, Trợ lý phân tích tài chính tháng), Đối soát quỹ chung 2 vợ chồng, Quản lý Thu/Chi định kỳ, Privacy Mode & Khóa PIN 4 số.
  * Ra mắt tab **Quản trị Dữ liệu (`DataAdminView.tsx`)** theo phong cách Supabase Studio/Airtable kết nối trực tiếp `FinanceContext` cùng kiểm toán toàn vẹn Event Sourcing 100%.
* **v1.1.0-pwa (2026-10-30):**
  * Chuyển đổi HOME MONI thành Progressive Web App (PWA) cài đặt trực tiếp lên iPhone/Android, chạy độc lập toàn màn hình.
  * Tích hợp Service Worker (`public/sw.js`) lưu bộ nhớ đệm ngoại tuyến Stale-While-Revalidate mở app tức thì 0ms.
  * Xuất trọn bộ icon PNG chất lượng cao (`public/apple-touch-icon.png` 180x180 px cho iPhone, `icon-192.png`, `icon-512.png`, `icon-maskable-512.png`).
  * Tạo bộ icon nhận diện thương hiệu tổ ấm chuẩn Calm Slate Fintech (`public/icons/icon.svg`).
  * Xây dựng hook `usePWAInstall.ts`, banner `PWAInstallBanner.tsx` và modal hướng dẫn Safari iOS `IOSInstallModal.tsx`.
  * Tích hợp dịch vụ bóc tách hóa đơn `lib/geminiReceiptService.ts` và modal `ReceiptScannerModal.tsx`.
  * Kích hoạt nút chụp ảnh hóa đơn (icon 📷) trên thanh ghi chép nhanh di động (`MobileNumpadSheet.tsx`), thanh tiêu đề di động (`MobileHeader.tsx`) và Desktop TopBar (`TopBar.tsx`).
* **v1.0.0-foundation (2026-10-29):**
  * Thiết lập hệ thống nền tảng hoàn chỉnh cho HOME MONI.
  * Phân tách Dual-Shell (Desktop & Mobile) giải quyết triệt để lỗi vòng lặp `Maximum update depth exceeded` và lỗi Recharts $0 \times 0$.
  * Hoàn thành bộ 7 màn hình nghiệp vụ, 8 widget phân tích tài chính, bàn phím số 3 giây và cơ chế Event Sourcing.
  * Ban hành tệp chủ `PROJECT_STATE.md` và script đối soát `verify-project-state.ts`.
  * Đóng gói Skill `home-moni-ais-git-release` theo chuẩn GitHub Flow + CI Verification cho kho lưu trữ `https://github.com/TrNgclone-lab9262/fin.ais.tracking-moni` và môi trường `https://app-home-moni.ai.studio`.
  * Hoàn thiện Kế hoạch Chiến lược Tầm nhìn Tài chính Gia đình Hiện đại 2035.
