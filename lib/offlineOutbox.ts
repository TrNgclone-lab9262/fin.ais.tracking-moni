import {
  Account,
  AppSettings,
  Category,
  CategoryBudget,
  DebtItem,
  GoldPortfolioState,
  InteriorStudioState,
  InvestmentItem,
  MortgageContract,
  RecurringRule,
  SavingsChallenge,
  SavingsGoal,
  Transaction,
} from "@/types/finance";
import { getScopedStorageKey } from "./storage";

export const OUTBOX_STORAGE_KEY = "HOME_MONI_OUTBOX_V1";
export const CURRENT_OUTBOX_SCHEMA_VERSION = 1;
export const MAX_OUTBOX_RETRIES = 3;
export const MAX_OUTBOX_ENTRIES = 500;

export function getScopedOutboxStorageKey(): string | null {
  return getScopedStorageKey(OUTBOX_STORAGE_KEY);
}

export type OutboxEntryStatus = "PENDING" | "FAILED" | "PAUSED_SCHEMA_MISMATCH";

export interface OutboxCapacityInfo {
  total: number;
  pending: number;
  failed: number;
  pausedSchemaMismatch: number;
  maxEntries: number;
  overflowed: boolean;
  overflowCount: number;
  warningMessage: string | null;
}

export function isProtectedJsonbOutboxKey(key: string): boolean {
  return (
    key.startsWith("skyone:") ||
    key.startsWith("gold:") ||
    key.startsWith("interior:") ||
    key.startsWith("settings:")
  );
}

export function getOutboxCapacityInfo(
  entries: OutboxEntry[],
  maxEntries: number = MAX_OUTBOX_ENTRIES
): OutboxCapacityInfo {
  let pending = 0;
  let failed = 0;
  let pausedSchemaMismatch = 0;
  for (const item of entries) {
    if (item.status === "FAILED") failed += 1;
    else if (item.status === "PAUSED_SCHEMA_MISMATCH") pausedSchemaMismatch += 1;
    else pending += 1;
  }
  const overflowCount = Math.max(0, entries.length - maxEntries);
  const overflowed = overflowCount > 0;
  return {
    total: entries.length,
    pending,
    failed,
    pausedSchemaMismatch,
    maxEntries,
    overflowed,
    overflowCount,
    warningMessage: overflowed
      ? `Hàng đợi đồng bộ ngoại tuyến đang vượt ngưỡng ${maxEntries} mục (${pending} mục PENDING được giữ nguyên an toàn, không xóa dữ liệu). Hãy kết nối mạng để xả đồng bộ lên Cloud.`
      : null,
  };
}

export type CloudMutation =
  | { type: "UPSERT_CATEGORY"; payload: Category }
  | { type: "UPSERT_CATEGORIES_BATCH"; payload: Category[] }
  | { type: "DELETE_CATEGORY"; id: string }
  | { type: "UPSERT_ACCOUNT"; payload: Account }
  | { type: "UPSERT_ACCOUNTS_BATCH"; payload: Account[] }
  | { type: "DELETE_ACCOUNT"; id: string }
  | { type: "UPSERT_TRANSACTION"; payload: Transaction }
  | { type: "UPSERT_TRANSACTIONS_BATCH"; payload: Transaction[] }
  | { type: "DELETE_TRANSACTION"; id: string }
  | { type: "DELETE_TRANSACTIONS_BATCH"; ids: string[] }
  | { type: "UPSERT_BUDGET"; payload: CategoryBudget }
  | { type: "UPSERT_BUDGETS_BATCH"; payload: CategoryBudget[] }
  | { type: "DELETE_BUDGET"; categoryId: string; month: string }
  | { type: "UPSERT_GOAL"; payload: SavingsGoal }
  | { type: "DELETE_GOAL"; id: string }
  | { type: "UPSERT_DEBT"; payload: DebtItem }
  | { type: "DELETE_DEBT"; id: string }
  | { type: "UPSERT_INVESTMENT"; payload: InvestmentItem }
  | { type: "DELETE_INVESTMENT"; id: string }
  | { type: "UPSERT_RECURRING_RULE"; payload: RecurringRule }
  | { type: "UPSERT_RECURRING_RULES_BATCH"; payload: RecurringRule[] }
  | { type: "DELETE_RECURRING_RULE"; id: string }
  | { type: "UPSERT_SAVINGS_CHALLENGE"; payload: SavingsChallenge }
  | { type: "UPSERT_SAVINGS_CHALLENGES_BATCH"; payload: SavingsChallenge[] }
  | { type: "DELETE_SAVINGS_CHALLENGE"; id: string }
  | { type: "UPSERT_SKYONE_LOAN"; payload: MortgageContract }
  | { type: "UPSERT_GOLD_PORTFOLIO"; payload: GoldPortfolioState }
  | { type: "UPSERT_INTERIOR_STUDIO"; payload: InteriorStudioState }
  | { type: "UPSERT_SETTINGS"; payload: AppSettings };

export interface OutboxEntry {
  key: string;
  queuedAt: string;
  mutation: CloudMutation;
  status: OutboxEntryStatus;
  retryCount: number;
  schemaVersion?: number;
  lastError?: string;
  lastAttemptAt?: string;
}

export interface OutboxFlushReport {
  succeeded: number;
  retried: number;
  deadLettered: number;
  pausedSchemaMismatch?: number;
  remainingEntries: OutboxEntry[];
  lastError: string | null;
}

function isStorageAvailable(): boolean {
  return typeof window !== "undefined" && typeof window.localStorage !== "undefined";
}

function normalizeOutboxEntry(raw: unknown): OutboxEntry | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  if (typeof obj.key !== "string" || !obj.key || !obj.mutation || typeof obj.mutation !== "object") {
    return null;
  }
  const status: OutboxEntryStatus =
    obj.status === "FAILED"
      ? "FAILED"
      : obj.status === "PAUSED_SCHEMA_MISMATCH"
        ? "PAUSED_SCHEMA_MISMATCH"
        : "PENDING";
  const retryCount =
    typeof obj.retryCount === "number" && Number.isFinite(obj.retryCount) && obj.retryCount >= 0
      ? Math.floor(obj.retryCount)
      : 0;
  return {
    key: obj.key,
    queuedAt: typeof obj.queuedAt === "string" ? obj.queuedAt : new Date().toISOString(),
    mutation: obj.mutation as CloudMutation,
    status,
    retryCount,
    schemaVersion:
      typeof obj.schemaVersion === "number" && Number.isFinite(obj.schemaVersion)
        ? obj.schemaVersion
        : undefined,
    lastError: typeof obj.lastError === "string" ? obj.lastError : undefined,
    lastAttemptAt: typeof obj.lastAttemptAt === "string" ? obj.lastAttemptAt : undefined,
  };
}

export function getOutboxMutationKey(mutation: CloudMutation): string {
  switch (mutation.type) {
    case "UPSERT_CATEGORY":
      return `category:${mutation.payload.id}`;
    case "UPSERT_CATEGORIES_BATCH":
      return `categories_batch:${mutation.payload.map((c) => c.id).sort().join(",")}`;
    case "DELETE_CATEGORY":
      return `category:${mutation.id}`;
    case "UPSERT_ACCOUNT":
      return `account:${mutation.payload.id}`;
    case "DELETE_ACCOUNT":
      return `account:${mutation.id}`;
    case "UPSERT_ACCOUNTS_BATCH":
      return `accounts_batch:${mutation.payload.map((a) => a.id).sort().join(",")}`;
    case "UPSERT_TRANSACTION":
      return `tx:${mutation.payload.id}`;
    case "DELETE_TRANSACTION":
      return `tx:${mutation.id}`;
    case "UPSERT_TRANSACTIONS_BATCH":
      return `tx_batch:${mutation.payload.map((t) => t.id).sort().join(",")}`;
    case "DELETE_TRANSACTIONS_BATCH":
      return `tx_del_batch:${mutation.ids.slice().sort().join(",")}`;
    case "UPSERT_BUDGET":
      return `budget:${mutation.payload.categoryId}:${mutation.payload.month}`;
    case "DELETE_BUDGET":
      return `budget:${mutation.categoryId}:${mutation.month}`;
    case "UPSERT_BUDGETS_BATCH":
      return `budgets_batch:${mutation.payload
        .map((b) => `${b.categoryId}_${b.month}`)
        .sort()
        .join(",")}`;
    case "UPSERT_GOAL":
      return `goal:${mutation.payload.id}`;
    case "DELETE_GOAL":
      return `goal:${mutation.id}`;
    case "UPSERT_DEBT":
      return `debt:${mutation.payload.id}`;
    case "DELETE_DEBT":
      return `debt:${mutation.id}`;
    case "UPSERT_INVESTMENT":
      return `inv:${mutation.payload.id}`;
    case "DELETE_INVESTMENT":
      return `inv:${mutation.id}`;
    case "UPSERT_RECURRING_RULE":
      return `rec:${mutation.payload.id}`;
    case "DELETE_RECURRING_RULE":
      return `rec:${mutation.id}`;
    case "UPSERT_RECURRING_RULES_BATCH":
      return `rec_batch:${mutation.payload.map((r) => r.id).sort().join(",")}`;
    case "UPSERT_SAVINGS_CHALLENGE":
      return `challenge:${mutation.payload.id}`;
    case "UPSERT_SAVINGS_CHALLENGES_BATCH":
      return `challenges_batch:${mutation.payload.map((c) => c.id).sort().join(",")}`;
    case "DELETE_SAVINGS_CHALLENGE":
      return `challenge:${mutation.id}`;
    case "UPSERT_SKYONE_LOAN":
      return `skyone:${mutation.payload.id || "skyone_default"}`;
    case "UPSERT_GOLD_PORTFOLIO":
      return "gold:default";
    case "UPSERT_INTERIOR_STUDIO":
      return "interior:default";
    case "UPSERT_SETTINGS":
      return "settings:household";
  }
}

export function describeOutboxMutation(mutation: CloudMutation): string {
  switch (mutation.type) {
    case "UPSERT_CATEGORY":
      return `Cập nhật danh mục "${mutation.payload.name}"`;
    case "UPSERT_CATEGORIES_BATCH":
      return `Đồng bộ ${mutation.payload.length} danh mục`;
    case "DELETE_CATEGORY":
      return `Xóa danh mục (${mutation.id})`;
    case "UPSERT_ACCOUNT":
      return `Cập nhật ví/thẻ "${mutation.payload.name}"`;
    case "UPSERT_ACCOUNTS_BATCH":
      return `Đồng bộ ${mutation.payload.length} ví/thẻ`;
    case "DELETE_ACCOUNT":
      return `Xóa ví/thẻ (${mutation.id})`;
    case "UPSERT_TRANSACTION":
      return `Ghi giao dịch ${mutation.payload.amount.toLocaleString("vi-VN")} đ`;
    case "UPSERT_TRANSACTIONS_BATCH":
      return `Ghi hàng loạt ${mutation.payload.length} giao dịch`;
    case "DELETE_TRANSACTION":
      return `Xóa giao dịch (${mutation.id})`;
    case "DELETE_TRANSACTIONS_BATCH":
      return `Xóa ${mutation.ids.length} giao dịch`;
    case "UPSERT_BUDGET":
      return `Cập nhật ngân sách ${mutation.payload.month}`;
    case "UPSERT_BUDGETS_BATCH":
      return `Cập nhật ${mutation.payload.length} ngân sách`;
    case "DELETE_BUDGET":
      return `Xóa ngân sách ${mutation.month}`;
    case "UPSERT_GOAL":
      return `Cập nhật mục tiêu "${mutation.payload.name}"`;
    case "DELETE_GOAL":
      return `Xóa mục tiêu (${mutation.id})`;
    case "UPSERT_DEBT":
      return `Cập nhật sổ nợ "${mutation.payload.name}"`;
    case "DELETE_DEBT":
      return `Xóa sổ nợ (${mutation.id})`;
    case "UPSERT_INVESTMENT":
      return `Cập nhật đầu tư "${mutation.payload.name}"`;
    case "DELETE_INVESTMENT":
      return `Xóa đầu tư (${mutation.id})`;
    case "UPSERT_RECURRING_RULE":
      return `Cập nhật định kỳ "${mutation.payload.name}"`;
    case "UPSERT_RECURRING_RULES_BATCH":
      return `Đồng bộ ${mutation.payload.length} lịch định kỳ`;
    case "DELETE_RECURRING_RULE":
      return `Xóa lịch định kỳ (${mutation.id})`;
    case "UPSERT_SAVINGS_CHALLENGE":
      return `Cập nhật thử thách "${mutation.payload.name}"`;
    case "UPSERT_SAVINGS_CHALLENGES_BATCH":
      return `Đồng bộ ${mutation.payload.length} thử thách tiết kiệm`;
    case "DELETE_SAVINGS_CHALLENGE":
      return `Xóa thử thách (${mutation.id})`;
    case "UPSERT_SKYONE_LOAN":
      return `Đồng bộ hợp đồng vay SKYONE (${mutation.payload.projectName})`;
    case "UPSERT_GOLD_PORTFOLIO":
      return `Đồng bộ Kho Vàng (${mutation.payload.lots.length} lô)`;
    case "UPSERT_INTERIOR_STUDIO":
      return `Đồng bộ Studio Nội thất 3D (${mutation.payload.scenarios.length} PA)`;
    case "UPSERT_SETTINGS":
      return "Đồng bộ cài đặt Tổ ấm";
  }
}

export interface CoalesceOutboxOptions {
  maxEntries?: number;
  onOverflow?: (info: OutboxCapacityInfo) => void;
  initialStatus?: OutboxEntryStatus;
  lastError?: string;
}

type OutboxCollectionFamily =
  | "category"
  | "account"
  | "tx"
  | "budget"
  | "rec"
  | "challenge";

function extractOutboxEntityCoverage(
  mutation: CloudMutation
): { family: OutboxCollectionFamily; ids: Set<string> } | null {
  switch (mutation.type) {
    case "UPSERT_CATEGORY":
      return { family: "category", ids: new Set([mutation.payload.id]) };
    case "DELETE_CATEGORY":
      return { family: "category", ids: new Set([mutation.id]) };
    case "UPSERT_CATEGORIES_BATCH":
      return { family: "category", ids: new Set(mutation.payload.map((c) => c.id)) };
    case "UPSERT_ACCOUNT":
      return { family: "account", ids: new Set([mutation.payload.id]) };
    case "DELETE_ACCOUNT":
      return { family: "account", ids: new Set([mutation.id]) };
    case "UPSERT_ACCOUNTS_BATCH":
      return { family: "account", ids: new Set(mutation.payload.map((a) => a.id)) };
    case "UPSERT_TRANSACTION":
      return { family: "tx", ids: new Set([mutation.payload.id]) };
    case "DELETE_TRANSACTION":
      return { family: "tx", ids: new Set([mutation.id]) };
    case "UPSERT_TRANSACTIONS_BATCH":
      return { family: "tx", ids: new Set(mutation.payload.map((t) => t.id)) };
    case "DELETE_TRANSACTIONS_BATCH":
      return { family: "tx", ids: new Set(mutation.ids) };
    case "UPSERT_BUDGET":
      return {
        family: "budget",
        ids: new Set([`${mutation.payload.categoryId}:${mutation.payload.month}`]),
      };
    case "DELETE_BUDGET":
      return { family: "budget", ids: new Set([`${mutation.categoryId}:${mutation.month}`]) };
    case "UPSERT_BUDGETS_BATCH":
      return {
        family: "budget",
        ids: new Set(mutation.payload.map((b) => `${b.categoryId}:${b.month}`)),
      };
    case "UPSERT_RECURRING_RULE":
      return { family: "rec", ids: new Set([mutation.payload.id]) };
    case "DELETE_RECURRING_RULE":
      return { family: "rec", ids: new Set([mutation.id]) };
    case "UPSERT_RECURRING_RULES_BATCH":
      return { family: "rec", ids: new Set(mutation.payload.map((r) => r.id)) };
    case "UPSERT_SAVINGS_CHALLENGE":
      return { family: "challenge", ids: new Set([mutation.payload.id]) };
    case "DELETE_SAVINGS_CHALLENGE":
      return { family: "challenge", ids: new Set([mutation.id]) };
    case "UPSERT_SAVINGS_CHALLENGES_BATCH":
      return { family: "challenge", ids: new Set(mutation.payload.map((c) => c.id)) };
    default:
      return null;
  }
}

function stripIdsFromBatchMutation(
  mutation: CloudMutation,
  supersededIds: Set<string>
): CloudMutation | null {
  switch (mutation.type) {
    case "UPSERT_CATEGORIES_BATCH": {
      const remaining = mutation.payload.filter((c) => !supersededIds.has(c.id));
      return remaining.length > 0 ? { type: "UPSERT_CATEGORIES_BATCH", payload: remaining } : null;
    }
    case "UPSERT_ACCOUNTS_BATCH": {
      const remaining = mutation.payload.filter((a) => !supersededIds.has(a.id));
      return remaining.length > 0 ? { type: "UPSERT_ACCOUNTS_BATCH", payload: remaining } : null;
    }
    case "UPSERT_TRANSACTIONS_BATCH": {
      const remaining = mutation.payload.filter((t) => !supersededIds.has(t.id));
      return remaining.length > 0
        ? { type: "UPSERT_TRANSACTIONS_BATCH", payload: remaining }
        : null;
    }
    case "DELETE_TRANSACTIONS_BATCH": {
      const remaining = mutation.ids.filter((id) => !supersededIds.has(id));
      return remaining.length > 0 ? { type: "DELETE_TRANSACTIONS_BATCH", ids: remaining } : null;
    }
    case "UPSERT_BUDGETS_BATCH": {
      const remaining = mutation.payload.filter(
        (b) => !supersededIds.has(`${b.categoryId}:${b.month}`)
      );
      return remaining.length > 0 ? { type: "UPSERT_BUDGETS_BATCH", payload: remaining } : null;
    }
    case "UPSERT_RECURRING_RULES_BATCH": {
      const remaining = mutation.payload.filter((r) => !supersededIds.has(r.id));
      return remaining.length > 0
        ? { type: "UPSERT_RECURRING_RULES_BATCH", payload: remaining }
        : null;
    }
    case "UPSERT_SAVINGS_CHALLENGES_BATCH": {
      const remaining = mutation.payload.filter((c) => !supersededIds.has(c.id));
      return remaining.length > 0
        ? { type: "UPSERT_SAVINGS_CHALLENGES_BATCH", payload: remaining }
        : null;
    }
    default:
      return mutation;
  }
}

function reconcileOutboxWithIncoming(
  entries: OutboxEntry[],
  incomingKey: string,
  incomingMutation: CloudMutation
): OutboxEntry[] {
  const incomingCoverage = extractOutboxEntityCoverage(incomingMutation);
  const reconciled: OutboxEntry[] = [];

  for (const item of entries) {
    if (item.key === incomingKey) continue;
    if (!incomingCoverage) {
      reconciled.push(item);
      continue;
    }

    const existingCoverage = extractOutboxEntityCoverage(item.mutation);
    if (!existingCoverage || existingCoverage.family !== incomingCoverage.family) {
      reconciled.push(item);
      continue;
    }

    const isBatchEntry =
      item.mutation.type.endsWith("_BATCH");
    if (!isBatchEntry) {
      // Mục đơn lẻ trùng entity ID đã bị thao tác mới ghi đè -> loại bỏ
      const singleId = Array.from(existingCoverage.ids)[0];
      if (singleId && incomingCoverage.ids.has(singleId)) {
        continue;
      }
      reconciled.push(item);
      continue;
    }

    // Mục hàng loạt cũ: tỉa bớt các ID đã có thao tác mới hơn để tránh ghi đè ngược khi replay
    const hasOverlap = Array.from(existingCoverage.ids).some((id) => incomingCoverage.ids.has(id));
    if (!hasOverlap) {
      reconciled.push(item);
      continue;
    }
    const trimmedMutation = stripIdsFromBatchMutation(item.mutation, incomingCoverage.ids);
    if (trimmedMutation) {
      reconciled.push({
        ...item,
        key: getOutboxMutationKey(trimmedMutation),
        mutation: trimmedMutation,
      });
    }
  }

  return reconciled;
}

/**
 * Thêm một mutation vào hàng đợi ngoại tuyến với cơ chế gộp đè (coalesce) và trần 500 mục an toàn:
 * 1. Luôn gộp đè các mục trùng khóa và đối soát đơn lẻ <-> hàng loạt cùng thực thể để không replay đè ngược dữ liệu mới.
 * 2. Nếu vượt trần maxEntries (mặc định 500): ưu tiên dọn các mục FAILED (Dead-Letter) cũ nhất trước
 *    (vẫn ưu tiên bảo toàn khóa JSONB khi còn mục FAILED thường khác để dọn).
 * 3. ĐIỂM BIÊN #4: Nếu sau khi gộp đè và dọn hết FAILED vẫn vượt 500 mục PENDING:
 *    TUYỆT ĐỐI KHÔNG cắt xóa im lặng dữ liệu mới hay 3 bảng JSONB — giữ nguyên toàn bộ PENDING và phát cảnh báo overflow rõ ràng.
 */
export function coalesceOutboxEntries(
  current: OutboxEntry[],
  mutation: CloudMutation,
  nowIso: string = new Date().toISOString(),
  options?: CoalesceOutboxOptions
): OutboxEntry[] {
  const maxEntries = Math.max(1, options?.maxEntries ?? MAX_OUTBOX_ENTRIES);
  const key = getOutboxMutationKey(mutation);
  const filtered = reconcileOutboxWithIncoming(current, key, mutation);
  const next: OutboxEntry[] = [
    ...filtered,
    {
      key,
      queuedAt: nowIso,
      mutation,
      status: options?.initialStatus ?? "PENDING",
      retryCount: 0,
      schemaVersion: CURRENT_OUTBOX_SCHEMA_VERSION,
      ...(options?.lastError ? { lastError: options.lastError, lastAttemptAt: nowIso } : {}),
    },
  ];

  if (next.length > maxEntries) {
    let excess = next.length - maxEntries;
    // Bước 1: Dọn các mục FAILED không phải JSONB cũ nhất trước
    for (let i = 0; i < next.length && excess > 0; ) {
      const entry = next[i];
      if (entry.status === "FAILED" && !isProtectedJsonbOutboxKey(entry.key)) {
        next.splice(i, 1);
        excess -= 1;
      } else {
        i += 1;
      }
    }
    // Bước 2: Nếu vẫn vượt trần và còn mục FAILED thuộc JSONB cũ (khác khóa vừa gộp) -> dọn sau cùng
    for (let i = 0; i < next.length && excess > 0; ) {
      const entry = next[i];
      if (entry.status === "FAILED" && entry.key !== key) {
        next.splice(i, 1);
        excess -= 1;
      } else {
        i += 1;
      }
    }
  }

  const capacity = getOutboxCapacityInfo(next, maxEntries);
  if (capacity.overflowed) {
    if (options?.onOverflow) {
      options.onOverflow(capacity);
    } else if (capacity.warningMessage) {
      console.warn(`[Outbox Overflow] ${capacity.warningMessage}`);
    }
  }

  return next;
}

/**
 * Ghi nhận một mục trong hàng đợi gặp lỗi khi xả lên Cloud.
 * Nếu vượt ngưỡng MAX_OUTBOX_RETRIES thì chuyển sang FAILED (Dead-Letter) để không chặn các mục hợp lệ phía sau.
 */
export function recordOutboxFailure(
  entry: OutboxEntry,
  errorMessage: string,
  maxRetries: number = MAX_OUTBOX_RETRIES,
  nowIso: string = new Date().toISOString()
): OutboxEntry {
  const nextRetryCount = entry.retryCount + 1;
  const status: OutboxEntryStatus = nextRetryCount >= maxRetries ? "FAILED" : "PENDING";
  return {
    ...entry,
    retryCount: nextRetryCount,
    status,
    lastError: errorMessage,
    lastAttemptAt: nowIso,
  };
}

/**
 * Xả hàng đợi không chặn đầu hàng (Non-blocking Dead-Letter Flush):
 * - Chỉ thử chạy các mục PENDING.
 * - Mục nào thành công sẽ bị gỡ khỏi hàng đợi.
 * - Mục nào lỗi sẽ tăng retryCount (chuyển FAILED khi >= maxRetries) nhưng KHÔNG chặn các mục hợp lệ phía sau!
 */
export async function flushOutboxEntriesPure(
  entries: OutboxEntry[],
  executor: (mutation: CloudMutation) => Promise<void>,
  options?: {
    maxRetries?: number;
    nowIso?: string;
    classifyError?: (err: unknown) => "SCHEMA_MISMATCH" | "RETRYABLE";
  }
): Promise<OutboxFlushReport> {
  const maxRetries = options?.maxRetries ?? MAX_OUTBOX_RETRIES;
  const nowIso = options?.nowIso ?? new Date().toISOString();

  let succeeded = 0;
  let retried = 0;
  let deadLettered = 0;
  let pausedSchemaMismatch = 0;
  let lastError: string | null = null;
  const remainingEntries: OutboxEntry[] = [];

  for (const entry of entries) {
    if (entry.status === "FAILED" || entry.status === "PAUSED_SCHEMA_MISMATCH") {
      remainingEntries.push(entry);
      continue;
    }

    if (
      entry.schemaVersion !== undefined &&
      entry.schemaVersion !== CURRENT_OUTBOX_SCHEMA_VERSION
    ) {
      const versionErr = `Phiên bản dữ liệu ngoại tuyến (v${entry.schemaVersion}) không tương thích với bản hiện tại (v${CURRENT_OUTBOX_SCHEMA_VERSION}). Vui lòng sao lưu JSON và hủy mục này.`;
      lastError = versionErr;
      deadLettered += 1;
      remainingEntries.push({
        ...entry,
        status: "FAILED",
        lastError: versionErr,
        lastAttemptAt: nowIso,
      });
      continue;
    }

    try {
      await executor(entry.mutation);
      succeeded += 1;
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Lỗi đồng bộ không xác định";
      lastError = msg;

      if (options?.classifyError?.(err) === "SCHEMA_MISMATCH") {
        pausedSchemaMismatch += 1;
        remainingEntries.push({
          ...entry,
          status: "PAUSED_SCHEMA_MISMATCH",
          lastError: `Lược đồ DB Cloud chưa tương thích (${msg}). Dữ liệu được giữ nguyên trong Outbox — hãy chạy migration SQL rồi bấm Thử lại.`,
          lastAttemptAt: nowIso,
        });
        continue;
      }

      const updated = recordOutboxFailure(entry, msg, maxRetries, nowIso);
      if (updated.status === "FAILED") {
        deadLettered += 1;
      } else {
        retried += 1;
      }
      remainingEntries.push(updated);
    }
  }

  return {
    succeeded,
    retried,
    deadLettered,
    pausedSchemaMismatch,
    remainingEntries,
    lastError,
  };
}

export function resetOutboxEntryForRetry(entries: OutboxEntry[], key: string): OutboxEntry[] {
  return entries.map((item) =>
    item.key === key
      ? { ...item, status: "PENDING", retryCount: 0, lastError: undefined }
      : item
  );
}

export function resetAllFailedOutboxEntries(entries: OutboxEntry[]): OutboxEntry[] {
  return entries.map((item) =>
    item.status === "FAILED" || item.status === "PAUSED_SCHEMA_MISMATCH"
      ? { ...item, status: "PENDING", retryCount: 0, lastError: undefined }
      : item
  );
}

export function resetAllSchemaPausedOutboxEntries(entries: OutboxEntry[]): OutboxEntry[] {
  return entries.map((item) =>
    item.status === "PAUSED_SCHEMA_MISMATCH"
      ? { ...item, status: "PENDING", retryCount: 0, lastError: undefined }
      : item
  );
}

export function removeOutboxEntryByKey(entries: OutboxEntry[], key: string): OutboxEntry[] {
  return entries.filter((item) => item.key !== key);
}

export function loadOutboxQueue(): OutboxEntry[] {
  const scopedKey = getScopedOutboxStorageKey();
  if (!isStorageAvailable() || !scopedKey) return [];
  try {
    const raw = window.localStorage.getItem(scopedKey);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const normalized: OutboxEntry[] = [];
    for (const item of parsed) {
      const valid = normalizeOutboxEntry(item);
      if (valid) normalized.push(valid);
    }
    return normalized;
  } catch {
    return [];
  }
}

export function saveOutboxQueue(entries: OutboxEntry[]): void {
  const scopedKey = getScopedOutboxStorageKey();
  if (!isStorageAvailable() || !scopedKey) return;
  try {
    if (entries.length === 0) {
      window.localStorage.removeItem(scopedKey);
    } else {
      window.localStorage.setItem(scopedKey, JSON.stringify(entries));
    }
  } catch (err) {
    console.warn("Không thể lưu hàng đợi đồng bộ ngoại tuyến:", err);
  }
}

export function enqueueOutboxMutation(
  mutation: CloudMutation,
  options?: CoalesceOutboxOptions
): OutboxEntry[] {
  const current = loadOutboxQueue();
  const next = coalesceOutboxEntries(current, mutation, undefined, options);
  saveOutboxQueue(next);
  return next;
}

export function clearOutboxQueue(): void {
  saveOutboxQueue([]);
}

export function clearScopedOutbox(): void {
  clearOutboxQueue();
}
