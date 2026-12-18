/**
 * @file coupleActivityAlerts.ts
 * @description Bộ phát hiện hoạt động tài chính quan trọng giữa 2 vợ chồng (chi lớn, trả nợ thẻ,
 * đóng kỳ vay SKYONE, hoặc khoản thu lớn) trong 7 ngày gần nhất.
 */

import type { Account, AppSettings, FamilyMember, Transaction } from "@/types/finance";
import type { PerspectiveMode } from "@/context/financeContextTypes";
import type { UnifiedEcosystemAlert } from "@/lib/unifiedAlertsEngine";

export const COUPLE_BIG_EXPENSE_THRESHOLD_VND = 1_000_000;
export const COUPLE_BIG_INCOME_THRESHOLD_VND = 3_000_000;
export const COUPLE_ACTIVITY_WINDOW_DAYS = 7;

export type CoupleActivityKind =
  | "BIG_EXPENSE"
  | "DEBT_REPAYMENT"
  | "MORTGAGE_PAYMENT"
  | "BIG_INCOME";

export interface CoupleActivityEvent {
  id: string;
  alertId: string;
  transactionId: string;
  kind: CoupleActivityKind;
  actorMember: FamilyMember;
  actorName: string;
  amount: number;
  date: string;
  daysAgo: number;
  title: string;
  description: string;
  accountName: string;
  tx: Transaction;
}

function normalizeText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase();
}

function resolveDaysAgo(now: Date, isoDate: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return null;
  const parsed = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return null;
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((todayStart.getTime() - parsed.getTime()) / (1000 * 60 * 60 * 24));
}

function formatActorName(member: FamilyMember, settings?: AppSettings): string {
  if (member === "HUSBAND") return settings?.husbandName || "Chồng";
  if (member === "WIFE") return settings?.wifeName || "Vợ";
  return "Quỹ chung";
}

function formatShortDate(isoDate: string): string {
  const [y, m, d] = isoDate.split("-");
  if (!y || !m || !d) return isoDate;
  return `${d}/${m}`;
}

export function buildCoupleActivityEvents(params: {
  transactions: Transaction[];
  accounts: Account[];
  settings?: AppSettings;
  activePerspective?: PerspectiveMode;
  now?: Date;
  windowDays?: number;
  bigExpenseThresholdVnd?: number;
  bigIncomeThresholdVnd?: number;
}): CoupleActivityEvent[] {
  const {
    transactions,
    accounts,
    settings,
    activePerspective = "ALL",
    now = new Date(),
    windowDays = COUPLE_ACTIVITY_WINDOW_DAYS,
    bigExpenseThresholdVnd = COUPLE_BIG_EXPENSE_THRESHOLD_VND,
    bigIncomeThresholdVnd = COUPLE_BIG_INCOME_THRESHOLD_VND,
  } = params;

  if (!transactions || transactions.length === 0) return [];

  const accountMap = new Map(accounts.map((a) => [a.id, a]));
  const events: CoupleActivityEvent[] = [];

  for (const tx of transactions) {
    if (!tx || tx.amount <= 0) continue;

    const daysAgo = resolveDaysAgo(now, tx.date);
    if (daysAgo === null || daysAgo < 0 || daysAgo > windowDays) continue;

    // Khi đang xem góc nhìn của 1 người -> ưu tiên lọc các hoạt động do người kia thực hiện
    if (activePerspective === "HUSBAND" && tx.memberId === "HUSBAND") continue;
    if (activePerspective === "WIFE" && tx.memberId === "WIFE") continue;

    const normNote = normalizeText(tx.note || "");
    const fromAcc = accountMap.get(tx.accountId);
    const toAcc = tx.toAccountId ? accountMap.get(tx.toAccountId) : undefined;

    const isMortgageHint =
      /\b(skyone|phu dong|tra gop can ho|ky #\d+|tat toan khoan vay|tra no truoc han)\b/i.test(
        normNote
      );
    const isCreditTransfer = tx.type === "TRANSFER" && toAcc?.type === "CREDIT_CARD";
    const isDebtNote =
      tx.tag === "DEBT" ||
      /\b(tra no|thanh toan the|tra the|tat toan the|quyet toan)\b/i.test(normNote);

    let kind: CoupleActivityKind | null = null;
    if (isMortgageHint && tx.type !== "INCOME") {
      kind = "MORTGAGE_PAYMENT";
    } else if (isCreditTransfer || (isDebtNote && tx.type !== "INCOME")) {
      kind = "DEBT_REPAYMENT";
    } else if (tx.type === "EXPENSE" && tx.amount >= bigExpenseThresholdVnd) {
      kind = "BIG_EXPENSE";
    } else if (tx.type === "INCOME" && tx.amount >= bigIncomeThresholdVnd) {
      kind = "BIG_INCOME";
    }

    if (!kind) continue;

    // Chỉ lấy giao dịch cá nhân/vợ/chồng hoặc trả nợ/trả góp chung
    if (tx.memberId === "SHARED" && kind !== "MORTGAGE_PAYMENT" && kind !== "DEBT_REPAYMENT") {
      continue;
    }

    const actorName = formatActorName(tx.memberId, settings);
    const dateLabel = daysAgo === 0 ? "Hôm nay" : daysAgo === 1 ? "Hôm qua" : formatShortDate(tx.date);
    const accountName = toAcc ? `${fromAcc?.name || "Ví"} → ${toAcc.name}` : fromAcc?.name || "Ví gia đình";
    const amountLabel = `${tx.amount.toLocaleString("vi-VN")} đ`;
    const alertId = `couple_act:${tx.id}`;

    let title = "";
    if (kind === "MORTGAGE_PAYMENT") {
      title = `${actorName} vừa đóng khoản vay SKYONE (${amountLabel})`;
    } else if (kind === "DEBT_REPAYMENT") {
      title = `${actorName} vừa trả nợ ${toAcc?.type === "CREDIT_CARD" ? "thẻ tín dụng" : ""} (${amountLabel})`;
    } else if (kind === "BIG_EXPENSE") {
      title = `${actorName} vừa ghi khoản chi lớn (${amountLabel})`;
    } else {
      title = `${actorName} vừa ghi khoản thu lớn (${amountLabel})`;
    }

    const notePreview = tx.note?.trim() ? `${tx.note.trim()} · ` : "";
    const description = `${notePreview}${accountName} · ${dateLabel}`;

    events.push({
      id: tx.id,
      alertId,
      transactionId: tx.id,
      kind,
      actorMember: tx.memberId,
      actorName,
      amount: tx.amount,
      date: tx.date,
      daysAgo,
      title,
      description,
      accountName,
      tx,
    });
  }

  return events.sort((a, b) => {
    if (a.date !== b.date) return b.date.localeCompare(a.date);
    return b.amount - a.amount;
  });
}

export function coupleActivityToEcosystemAlerts(
  events: CoupleActivityEvent[],
  maxItems = 5
): UnifiedEcosystemAlert[] {
  return events.slice(0, maxItems).map((ev) => ({
    id: ev.alertId,
    app: ev.kind === "MORTGAGE_PAYMENT" ? "SKYONE" : "FINANCE",
    severity: ev.kind === "BIG_INCOME" ? "info" : "warning",
    title: ev.title,
    description: ev.description,
    actionLabel: ev.kind === "MORTGAGE_PAYMENT" ? "Mở SKYONE" : "Xem sổ GD",
    targetTab: ev.kind === "MORTGAGE_PAYMENT" ? "SCHEDULE" : "transactions",
    metaKey: "couple_activity",
    accountId: ev.tx.accountId,
    dedupeKey: ev.alertId,
  }));
}
