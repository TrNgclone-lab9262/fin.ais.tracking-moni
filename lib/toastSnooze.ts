import { Account, AppSettings, MortgageContract } from "@/types/finance";
import { UnifiedDueReminder } from "./browserNotifications";
import { MortgageScheduleSummary, SkyOneReminderItem } from "./mortgageEngine";
import { resolveUpcomingDueDayInfo } from "./unifiedAlertsEngine";

export type FloatingToastSeverity = "urgent" | "warning" | "info";

export type FloatingToastAction =
  | {
      kind: "QUICK_APPLY_RECURRING";
      label: string;
      ruleId: string;
      monthKey: string;
    }
  | {
      kind: "QUICK_PAY_INSTALLMENT";
      label: string;
      period: number;
    }
  | {
      kind: "OPEN_CREDIT_REPAYMENT";
      label: string;
      accountId: string;
    }
  | {
      kind: "GOTO_FINANCE_ACCOUNTS";
      label: string;
    }
  | {
      kind: "GOTO_SKYONE_PERIOD";
      label: string;
      period: number;
    }
  | {
      kind: "GOTO_SKYONE_PREPAYMENT";
      label: string;
    }
  | {
      kind: "GOTO_FINANCE_PLANNING";
      label: string;
    };

export interface FloatingToastItem {
  id: string;
  app: "FINANCE" | "SKYONE";
  severity: FloatingToastSeverity;
  urgencyRank: number; // 0 = overdue/urgent, 1 = due today, 2 = due soon, 3 = advisory
  daysUntilDue: number;
  title: string;
  subtitle: string;
  amount?: number;
  timingLabel: string;
  attributedTo?: string;
  primaryAction: FloatingToastAction;
  secondaryAction?: FloatingToastAction;
}

const LOGIN_SESSION_PREFIX = "HOME_MONI_LOGIN_SESSION_ID_V1::";
const SNOOZE_STORAGE_PREFIX = "HOME_MONI_TOAST_SNOOZE_V1::";

interface StoredSnoozePayload {
  dateKey: string;
  ids: string[];
}

export function getLocalDateKey(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function getSessionStorageSafe(): Storage | null {
  if (typeof window === "undefined") return null;
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

function normalizeUserKey(userId?: string | null): string {
  const trimmed = (userId || "").trim();
  return trimmed.length > 0 ? trimmed : "local";
}

function makeLoginSessionId(): string {
  return `sess_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function getOrCreateLoginSessionId(userId?: string | null): string {
  const storage = getSessionStorageSafe();
  const key = `${LOGIN_SESSION_PREFIX}${normalizeUserKey(userId)}`;
  if (!storage) return "ssr_session";
  try {
    const existing = storage.getItem(key);
    if (existing && existing.trim().length > 0) return existing;
    const created = makeLoginSessionId();
    storage.setItem(key, created);
    return created;
  } catch {
    return makeLoginSessionId();
  }
}

export function rotateLoginSessionId(userId?: string | null): string {
  const storage = getSessionStorageSafe();
  const userKey = normalizeUserKey(userId);
  const created = makeLoginSessionId();
  if (!storage) return created;
  try {
    clearLoginSessionSnooze(userKey);
    storage.setItem(`${LOGIN_SESSION_PREFIX}${userKey}`, created);
  } catch {
    // ignore
  }
  return created;
}

export function clearLoginSessionSnooze(userId?: string | null): void {
  const storage = getSessionStorageSafe();
  if (!storage) return;
  try {
    const targetUser = userId ? normalizeUserKey(userId) : null;
    const keysToRemove: string[] = [];
    for (let i = 0; i < storage.length; i += 1) {
      const k = storage.key(i);
      if (!k) continue;
      if (k.startsWith(LOGIN_SESSION_PREFIX) || k.startsWith(SNOOZE_STORAGE_PREFIX)) {
        if (!targetUser || k.includes(`::${targetUser}`)) {
          keysToRemove.push(k);
        }
      }
    }
    for (const k of keysToRemove) {
      storage.removeItem(k);
    }
  } catch {
    // ignore
  }
}

function getSnoozeStorageKey(userId: string | null | undefined, loginSessionId: string): string {
  return `${SNOOZE_STORAGE_PREFIX}${normalizeUserKey(userId)}::${loginSessionId}`;
}

export function getSnoozedToastIds(params: {
  userId?: string | null;
  loginSessionId: string;
  dateKey: string;
}): string[] {
  const storage = getSessionStorageSafe();
  if (!storage) return [];
  const key = getSnoozeStorageKey(params.userId, params.loginSessionId);
  try {
    const raw = storage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as Partial<StoredSnoozePayload>;
    // Sang ngày mới -> tự động reset danh sách tạm ẩn để nhắc lại khoản chưa thanh toán
    if (!parsed || parsed.dateKey !== params.dateKey) {
      storage.setItem(key, JSON.stringify({ dateKey: params.dateKey, ids: [] }));
      return [];
    }
    return Array.isArray(parsed.ids)
      ? parsed.ids.filter((id): id is string => typeof id === "string" && id.length > 0)
      : [];
  } catch {
    return [];
  }
}

export function snoozeToastIdInSession(params: {
  userId?: string | null;
  loginSessionId: string;
  dateKey: string;
  toastId: string;
}): string[] {
  const current = getSnoozedToastIds(params);
  if (current.includes(params.toastId)) return current;
  const next = [...current, params.toastId];
  const storage = getSessionStorageSafe();
  if (storage) {
    try {
      const key = getSnoozeStorageKey(params.userId, params.loginSessionId);
      storage.setItem(key, JSON.stringify({ dateKey: params.dateKey, ids: next }));
    } catch {
      // ignore
    }
  }
  return next;
}

export function clearSnoozedToastIds(params: {
  userId?: string | null;
  loginSessionId: string;
  dateKey: string;
}): void {
  const storage = getSessionStorageSafe();
  if (!storage) return;
  try {
    const key = getSnoozeStorageKey(params.userId, params.loginSessionId);
    storage.setItem(key, JSON.stringify({ dateKey: params.dateKey, ids: [] }));
  } catch {
    // ignore
  }
}

export function formatUnitCodeLabel(unitCode?: string): string | undefined {
  const trimmed = (unitCode || "").trim();
  if (!trimmed) return undefined;
  if (/^căn(\s+hộ)?\b/i.test(trimmed)) return trimmed;
  return `Căn ${trimmed}`;
}

function getAccountOwnerLabel(owner: Account["owner"], settings: AppSettings): string {
  return owner === "HUSBAND"
    ? settings.husbandName
    : owner === "WIFE"
    ? settings.wifeName
    : "Chung";
}

function getAccountAttribution(
  accountId: string | undefined,
  accounts: Account[],
  settings: AppSettings
): string | undefined {
  if (!accountId) return undefined;
  const acc = accounts.find((a) => a.id === accountId);
  if (!acc) return undefined;
  return `${acc.name} · ${getAccountOwnerLabel(acc.owner, settings)}`;
}

function parseReferenceDate(referenceDateKey?: string): Date {
  if (referenceDateKey && /^\d{4}-\d{2}-\d{2}$/.test(referenceDateKey)) {
    const [y, m, d] = referenceDateKey.split("-").map(Number);
    return new Date(y, m - 1, d);
  }
  return new Date();
}

export function buildFloatingToastQueue(params: {
  unifiedDueReminders: UnifiedDueReminder[];
  skyoneReminders: SkyOneReminderItem[];
  skyoneLoan: MortgageContract;
  skyoneSchedule: MortgageScheduleSummary;
  accounts: Account[];
  settings: AppSettings;
  snoozedIds: string[];
  maxVisible: number;
  referenceDateKey?: string;
}): {
  visible: FloatingToastItem[];
  allActive: FloatingToastItem[];
  overflowCount: number;
  snoozedActiveCount: number;
} {
  const {
    unifiedDueReminders,
    skyoneReminders,
    skyoneLoan,
    skyoneSchedule,
    accounts,
    settings,
    snoozedIds,
    maxVisible,
    referenceDateKey,
  } = params;

  const items: FloatingToastItem[] = [];
  const coveredSkyOnePeriods = new Set<number>();
  const refDate = parseReferenceDate(referenceDateKey);

  // 1. Nhắc hạn định kỳ & kỳ trả góp (≤ 3 ngày hoặc quá hạn) -> có Ghi sổ nhanh 1 chạm
  for (const rem of unifiedDueReminders) {
    const isOverdue = rem.status === "OVERDUE";
    const isToday = rem.status === "DUE_TODAY";
    const severity: FloatingToastSeverity = isOverdue ? "urgent" : "warning";
    const urgencyRank = isOverdue ? 0 : isToday ? 1 : 2;
    const timingLabel = isOverdue
      ? `Quá hạn ${Math.abs(rem.daysUntilDue)} ngày (${rem.dueDateLabel})`
      : isToday
      ? `Đến hạn hôm nay (${rem.dueDateLabel})`
      : `Còn ${rem.daysUntilDue} ngày · Hạn ${rem.dueDateLabel}`;

    if (rem.source === "MORTGAGE_INSTALLMENT" && rem.installmentPeriod !== undefined) {
      coveredSkyOnePeriods.add(rem.installmentPeriod);
      items.push({
        id: rem.id,
        app: "SKYONE",
        severity,
        urgencyRank,
        daysUntilDue: rem.daysUntilDue,
        title: `Kỳ #${rem.installmentPeriod} · ${skyoneLoan.projectName}`,
        subtitle: `${skyoneLoan.bankName} (kỳ ${rem.installmentPeriod}/${skyoneSchedule.totalScheduledMonths})`,
        amount: rem.amount,
        timingLabel,
        attributedTo:
          formatUnitCodeLabel(skyoneLoan.unitCode) ||
          getAccountAttribution(rem.accountId, accounts, settings) ||
          skyoneLoan.bankName,
        primaryAction: {
          kind: "QUICK_PAY_INSTALLMENT",
          label: "Ghi sổ nhanh",
          period: rem.installmentPeriod,
        },
        secondaryAction: {
          kind: "GOTO_SKYONE_PERIOD",
          label: `Tới kỳ #${rem.installmentPeriod}`,
          period: rem.installmentPeriod,
        },
      });
    } else if (rem.source === "RECURRING_RULE" && rem.rule) {
      items.push({
        id: rem.id,
        app: "FINANCE",
        severity,
        urgencyRank,
        daysUntilDue: rem.daysUntilDue,
        title: rem.title,
        subtitle: `Chi định kỳ kỳ ${rem.monthKey}`,
        amount: rem.amount,
        timingLabel,
        attributedTo: getAccountAttribution(rem.accountId, accounts, settings),
        primaryAction: {
          kind: "QUICK_APPLY_RECURRING",
          label: "Ghi sổ nhanh",
          ruleId: rem.rule.id,
          monthKey: rem.monthKey,
        },
        secondaryAction: {
          kind: "GOTO_FINANCE_PLANNING",
          label: "Chi tiết",
        },
      });
    }
  }

  // 2. Nhắc hạn miễn lãi thẻ tín dụng (trước 5 ngày khi có dư nợ > 0) -> Thanh toán thẻ 1 chạm
  for (const acc of accounts) {
    if (acc.type !== "CREDIT_CARD") continue;
    const usedAmount = Math.max(0, acc.currentBalance);
    if (usedAmount <= 0) continue;

    const dueDay = acc.dueDay || 6;
    const { daysUntilDue, dueDateLabel } = resolveUpcomingDueDayInfo(refDate, dueDay);
    if (daysUntilDue > 5) continue;

    const ownerLabel = getAccountOwnerLabel(acc.owner, settings);
    const isUrgent = daysUntilDue <= 2;
    const isToday = daysUntilDue === 0;

    items.push({
      id: `fin-card-due-${acc.id}`,
      app: "FINANCE",
      severity: isUrgent ? "urgent" : "warning",
      urgencyRank: isToday ? 1 : 2,
      daysUntilDue,
      title: `Thanh toán ${acc.name}`,
      subtitle: `Hạn miễn lãi ${dueDateLabel}`,
      amount: usedAmount,
      timingLabel: isToday
        ? `Miễn lãi hôm nay (${dueDateLabel})`
        : `Còn ${daysUntilDue} ngày · Miễn lãi ${dueDateLabel}`,
      attributedTo: `Thẻ ${ownerLabel}`,
      primaryAction: {
        kind: "OPEN_CREDIT_REPAYMENT",
        label: "Thanh toán thẻ",
        accountId: acc.id,
      },
      secondaryAction: {
        kind: "GOTO_FINANCE_ACCOUNTS",
        label: "Chi tiết",
      },
    });
  }

  // 3. Nhắc hạn SKYONE tầm xa hơn (VD: còn 4–7 ngày đến hạn kỳ #16 hoặc sắp hết ưu đãi cố định)
  for (const sky of skyoneReminders) {
    if (sky.targetPeriod !== undefined && coveredSkyOnePeriods.has(sky.targetPeriod)) {
      continue;
    }

    if (sky.id === "skyone_overdue" && coveredSkyOnePeriods.size > 0) {
      continue;
    }

    const row = sky.targetPeriod
      ? skyoneSchedule.rows.find((r) => r.period === sky.targetPeriod)
      : undefined;

    if (sky.targetPeriod !== undefined) {
      const daysUntilDue = row?.daysUntilDue ?? 7;
      const conciseTitle =
        daysUntilDue < 0
          ? `Quá hạn kỳ #${sky.targetPeriod} SKYONE (${Math.abs(daysUntilDue)} ngày)`
          : daysUntilDue === 0
          ? `Đến hạn kỳ #${sky.targetPeriod} SKYONE hôm nay`
          : `Kỳ #${sky.targetPeriod} vay SKYONE · Còn ${daysUntilDue} ngày`;

      items.push({
        id: sky.id,
        app: "SKYONE",
        severity: sky.severity === "danger" ? "urgent" : "warning",
        urgencyRank: sky.severity === "danger" ? 0 : 2,
        daysUntilDue,
        title: conciseTitle,
        subtitle: `Ngân hàng ${skyoneLoan.bankName} · Kỳ ${sky.targetPeriod}/${skyoneSchedule.totalScheduledMonths}`,
        amount: row?.totalPayment,
        timingLabel: row ? `Hạn ${row.dueDate}` : sky.title,
        attributedTo: formatUnitCodeLabel(skyoneLoan.unitCode) || skyoneLoan.projectName,
        primaryAction: {
          kind: "GOTO_SKYONE_PERIOD",
          label: `Tới kỳ #${sky.targetPeriod}`,
          period: sky.targetPeriod,
        },
      });
    } else if (sky.id === "skyone_fixed_ending") {
      items.push({
        id: sky.id,
        app: "SKYONE",
        severity: "warning",
        urgencyRank: 3,
        daysUntilDue: Math.max(1, skyoneSchedule.remainingFixedMonths * 30),
        title: sky.title,
        subtitle: sky.message,
        timingLabel: `Còn ${skyoneSchedule.remainingFixedMonths} kỳ ưu đãi`,
        attributedTo: skyoneLoan.bankName,
        primaryAction: {
          kind: "GOTO_SKYONE_PREPAYMENT",
          label: "Mô phỏng lãi",
        },
      });
    }
  }

  // Sắp xếp theo mức độ khẩn cấp -> số ngày đến hạn -> số tiền lớn hơn trước
  const allActive = items.sort((a, b) => {
    if (a.urgencyRank !== b.urgencyRank) return a.urgencyRank - b.urgencyRank;
    if (a.daysUntilDue !== b.daysUntilDue) return a.daysUntilDue - b.daysUntilDue;
    return (b.amount || 0) - (a.amount || 0);
  });

  const snoozedSet = new Set(snoozedIds);
  const unsnoozed = allActive.filter((item) => !snoozedSet.has(item.id));
  const snoozedActiveCount = allActive.length - unsnoozed.length;

  const limit = Math.max(1, maxVisible);
  const visible = unsnoozed.slice(0, limit);
  const overflowCount = Math.max(0, unsnoozed.length - visible.length);

  return {
    visible,
    allActive,
    overflowCount,
    snoozedActiveCount,
  };
}
