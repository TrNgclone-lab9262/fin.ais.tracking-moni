/**
 * @file unifiedAlertsEngine.ts
 * @description Bộ tổng hợp cảnh báo thuần túy (100% Node-Testable) cho cả 4 Sub-App
 * trong hệ sinh thái HOME MONI: FINANCE, SKYONE, GOLD, INTERIOR.
 */

import {
  Account,
  AppNotification,
  AppSettings,
  BudgetProgressItem,
  GoldPortfolioState,
  InteriorStudioState,
  MortgageContract,
  RecurringRule,
  SubAppId,
  Transaction,
} from '@/types/finance';
import type { PerspectiveMode } from '@/context/financeContextTypes';
import {
  buildCoupleActivityEvents,
  coupleActivityToEcosystemAlerts,
} from './coupleActivityAlerts';
import { calculateCreditCardCycleInfo } from './financeEngine';
import {
  computeGoldPortfolioMetrics,
  evaluateGoldAlerts,
  verifyGoldPortfolioIntegrity,
} from './goldEngine';
import { calculateScenarioBoq } from './interiorBoqEngine';
import { generateMortgageSchedule } from './mortgageEngine';

export type UnifiedAlertSeverity = 'critical' | 'warning' | 'info';

export interface UnifiedEcosystemAlert {
  id: string;
  app: SubAppId;
  severity: UnifiedAlertSeverity;
  title: string;
  description: string;
  actionLabel: string;
  targetTab: string;
  /** Nếu có liên kết sang một thao tác nội bộ (VD: 'outbox' | 'recurring' | 'credit_due') */
  metaKey?: string;
  /** ID tài khoản liên quan (VD: thẻ tín dụng cần thanh toán) */
  accountId?: string;
  /** Khóa khử trùng lặp giữa Cảnh báo Hệ sinh thái và Hộp thư Thông báo */
  dedupeKey?: string;
}

export type UnifiedInboxAction =
  | {
      kind: 'APPLY_RECURRING';
      label: string;
      ruleId: string;
      monthKey: string;
    }
  | {
      kind: 'PAY_INSTALLMENT';
      label: string;
      period: number;
    }
  | {
      kind: 'OPEN_CREDIT_REPAYMENT';
      label: string;
      accountId: string;
    }
  | {
      kind: 'NAVIGATE_ECOSYSTEM';
      label: string;
      alert: UnifiedEcosystemAlert;
    };

export interface UnifiedInboxItem {
  id: string;
  dismissId: string;
  secondaryDismissId?: string;
  app: SubAppId;
  severity: UnifiedAlertSeverity;
  /** True cho cảnh báo/nhắc hạn cần chú ý (tính vào badge đỏ); False cho tin trạng thái an toàn (info) */
  countsTowardBadge: boolean;
  title: string;
  description: string;
  dateLabel?: string;
  action?: UnifiedInboxAction;
}

export interface UnifiedInboxSummary {
  items: UnifiedInboxItem[];
  actionableCount: number;
  infoCount: number;
  totalVisibleCount: number;
}

export interface UnifiedAlertsInput {
  accounts: Account[];
  budgetItems: BudgetProgressItem[];
  recurringRules: RecurringRule[];
  currentMonthKey: string; // YYYY-MM
  skyoneLoan: MortgageContract;
  goldPortfolio: GoldPortfolioState;
  interiorStudio: InteriorStudioState;
  failedOutboxCount?: number;
  now?: Date;
  transactions?: Transaction[];
  settings?: AppSettings;
  activePerspective?: PerspectiveMode;
}

const SEVERITY_RANK: Record<UnifiedAlertSeverity, number> = {
  critical: 0,
  warning: 1,
  info: 2,
};

function daysBetweenIso(fromDate: Date, targetIso: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(targetIso)) return null;
  const target = new Date(`${targetIso}T00:00:00`);
  if (Number.isNaN(target.getTime())) return null;
  const start = new Date(fromDate.getFullYear(), fromDate.getMonth(), fromDate.getDate());
  return Math.round((target.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
}

export function resolveUpcomingDueDayInfo(
  now: Date,
  dueDay: number
): { daysUntilDue: number; dueDateLabel: string } {
  const safeDay = Math.min(28, Math.max(1, dueDay));
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const thisMonthDue = new Date(now.getFullYear(), now.getMonth(), safeDay);
  let targetDate = thisMonthDue;
  let diff = Math.round((thisMonthDue.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
  if (diff < 0) {
    targetDate = new Date(now.getFullYear(), now.getMonth() + 1, safeDay);
    diff = Math.round((targetDate.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
  }
  const dd = String(targetDate.getDate()).padStart(2, '0');
  const mm = String(targetDate.getMonth() + 1).padStart(2, '0');
  return {
    daysUntilDue: diff,
    dueDateLabel: `${dd}/${mm}`,
  };
}

export function buildUnifiedEcosystemAlerts(
  input: UnifiedAlertsInput
): UnifiedEcosystemAlert[] {
  const now = input.now ?? new Date();
  const alerts: UnifiedEcosystemAlert[] = [];

  // -------------------------------------------------------------------------
  // 0. HỆ THỐNG ĐỒNG BỘ (OUTBOX DEAD-LETTER)
  // -------------------------------------------------------------------------
  if ((input.failedOutboxCount ?? 0) > 0) {
    alerts.push({
      id: 'sys-outbox-failed',
      app: 'FINANCE',
      severity: 'critical',
      title: `${input.failedOutboxCount} thay đổi đồng bộ Cloud đang chờ xử lý`,
      description:
        'Một số thao tác ngoại tuyến gặp lỗi sau nhiều lần thử lại. Mở Quản trị dữ liệu → Sync Outbox để thử lại hoặc bỏ qua.',
      actionLabel: 'Mở Outbox',
      targetTab: 'data_admin',
      metaKey: 'outbox',
      dedupeKey: 'sys:outbox',
    });
  }

  // -------------------------------------------------------------------------
  // 1. SUB-APP FINANCE: Thẻ tín dụng BIDV, Ngân sách, Định kỳ chờ ghi sổ
  // -------------------------------------------------------------------------
  for (const acc of input.accounts) {
    if (acc.type !== 'CREDIT_CARD') continue;
    const status = calculateCreditCardCycleInfo(acc, input.currentMonthKey);
    if (status.usagePercentage > 30) {
      alerts.push({
        id: `fin-card-util-${acc.id}`,
        app: 'FINANCE',
        severity: status.usagePercentage >= 60 ? 'critical' : 'warning',
        title: `${acc.name} vượt mốc an toàn 30% (${status.usagePercentage}%)`,
        description: `Đã dùng ${status.usedAmount.toLocaleString('vi-VN')} đ / ${status.creditLimit.toLocaleString('vi-VN')} đ. Ưu tiên tất toán sớm trước ngày sao kê ${status.statementDay}.`,
        actionLabel: 'Xem ví & thẻ',
        targetTab: 'accounts',
        accountId: acc.id,
        dedupeKey: `card_util:${acc.owner}:${acc.id}`,
      });
    }
    const { daysUntilDue: daysToDue, dueDateLabel } = resolveUpcomingDueDayInfo(now, status.dueDay);
    if (status.usedAmount > 0 && daysToDue <= 5) {
      alerts.push({
        id: `fin-card-due-${acc.id}`,
        app: 'FINANCE',
        severity: daysToDue <= 2 ? 'critical' : 'warning',
        title:
          daysToDue === 0
            ? `Đến hạn thanh toán ${acc.name} hôm nay`
            : `Sắp đến hạn thanh toán ${acc.name} (còn ${daysToDue} ngày)`,
        description: `Hạn chót miễn lãi: ngày ${String(status.dueDay).padStart(2, '0')} (${dueDateLabel}). Dư nợ hiện tại: ${status.usedAmount.toLocaleString('vi-VN')} đ.`,
        actionLabel: 'Thanh toán thẻ',
        targetTab: 'accounts',
        metaKey: 'credit_due',
        accountId: acc.id,
        dedupeKey: `card_due:${acc.id}`,
      });
    }
  }

  for (const b of input.budgetItems) {
    if (b.percentage >= 100) {
      alerts.push({
        id: `fin-budget-over-${b.categoryId}`,
        app: 'FINANCE',
        severity: 'critical',
        title: `Vượt trần ngân sách "${b.categoryName}" (${Math.round(b.percentage)}%)`,
        description: `Đã chi ${b.spentAmount.toLocaleString('vi-VN')} đ / hạn mức ${b.limitAmount.toLocaleString('vi-VN')} đ.`,
        actionLabel: 'Xem kế hoạch',
        targetTab: 'planning',
        dedupeKey: `budget:${b.categoryId}`,
      });
    } else if (b.percentage >= 80) {
      alerts.push({
        id: `fin-budget-warn-${b.categoryId}`,
        app: 'FINANCE',
        severity: 'warning',
        title: `Gần chạm trần ngân sách "${b.categoryName}" (${Math.round(b.percentage)}%)`,
        description: `Còn lại ${Math.max(0, b.limitAmount - b.spentAmount).toLocaleString('vi-VN')} đ cho đến cuối tháng.`,
        actionLabel: 'Xem kế hoạch',
        targetTab: 'planning',
        dedupeKey: `budget:${b.categoryId}`,
      });
    }
  }

  const pendingRecurring = input.recurringRules.filter(
    (r) => r.isActive && r.lastAppliedMonth !== input.currentMonthKey
  );
  if (pendingRecurring.length > 0) {
    alerts.push({
      id: `fin-recurring-pending-${input.currentMonthKey}`,
      app: 'FINANCE',
      severity: 'info',
      title: `${pendingRecurring.length} khoản thu/chi định kỳ kỳ ${input.currentMonthKey} chưa ghi sổ`,
      description: pendingRecurring
        .slice(0, 3)
        .map((r) => r.name)
        .join(', '),
      actionLabel: 'Ghi sổ định kỳ',
      targetTab: 'planning',
      metaKey: 'recurring',
      dedupeKey: `recurring_pending:${input.currentMonthKey}`,
    });
  }

  // -------------------------------------------------------------------------
  // 2. SUB-APP SKYONE: Kỳ trả nợ sắp đến hạn & Chuyển sang lãi thả nổi
  // -------------------------------------------------------------------------
  const skySummary = generateMortgageSchedule(input.skyoneLoan);
  const nextRow = skySummary.nextUnpaidInstallment;
  if (nextRow) {
    const diffDays = daysBetweenIso(now, nextRow.dueDate);
    if (diffDays !== null && diffDays <= 7) {
      alerts.push({
        id: `skyone-due-p${nextRow.period}`,
        app: 'SKYONE',
        severity: diffDays <= 2 ? 'critical' : 'warning',
        title:
          diffDays < 0
            ? `Quá hạn kỳ #${nextRow.period} vay SKYONE (${Math.abs(diffDays)} ngày)`
            : diffDays === 0
            ? `Đến hạn kỳ #${nextRow.period} vay SKYONE hôm nay`
            : `Kỳ #${nextRow.period} vay SKYONE (còn ${diffDays} ngày)`,
        description: `Ngày thu nợ ${nextRow.dueDate} · Tổng gốc + lãi dự kiến ${nextRow.totalPayment.toLocaleString('vi-VN')} đ.`,
        actionLabel: 'Mở SKYONE',
        targetTab: 'SCHEDULE',
        dedupeKey: `skyone_period:${nextRow.period}`,
      });
    }

    if (skySummary.remainingFixedMonths > 0 && skySummary.remainingFixedMonths <= 3) {
      alerts.push({
        id: 'skyone-floating-soon',
        app: 'SKYONE',
        severity: 'warning',
        title: `Sắp hết ưu đãi lãi cố định SKYONE (còn ${skySummary.remainingFixedMonths} kỳ)`,
        description: `Sau kỳ #${input.skyoneLoan.fixedRateMonths}, khoản vay chuyển sang lãi thả nổi dự kiến ${(input.skyoneLoan.floatingBaseRate + input.skyoneLoan.floatingSpread).toFixed(2)}%/năm.`,
        actionLabel: 'Mô phỏng lãi',
        targetTab: 'PREPAYMENT',
        dedupeKey: 'skyone:floating_soon',
      });
    }
  }

  // -------------------------------------------------------------------------
  // 3. SUB-APP GOLD: Quy tắc GoldAlertRule (SSOT evaluateGoldAlerts) & Toàn vẹn Sổ cái Vàng
  // -------------------------------------------------------------------------
  const goldMetrics = computeGoldPortfolioMetrics(input.goldPortfolio);
  const evaluatedGoldAlerts = evaluateGoldAlerts(input.goldPortfolio, goldMetrics);

  for (const evaluated of evaluatedGoldAlerts) {
    if (!evaluated.triggered) continue;
    alerts.push({
      id: `gold-rule-${evaluated.rule.id}`,
      app: 'GOLD',
      severity: evaluated.rule.condition === 'SPREAD_ABOVE_PCT' ? 'warning' : 'info',
      title: `Kho Vàng chạm mốc: ${evaluated.rule.label}`,
      description: `Hiện tại ${evaluated.currentValueLabel} (ngưỡng cài đặt ${evaluated.thresholdLabel}).`,
      actionLabel: 'Mở Kho Vàng',
      targetTab: 'PRICES',
      dedupeKey: `gold_rule:${evaluated.rule.id}`,
    });
  }

  if (input.goldPortfolio.dcaPlan?.enabled && input.goldPortfolio.dcaPlan.monthlyBudgetVnd > 0) {
    const targetDay = 10;
    const dayDiff = targetDay - now.getDate();
    if (dayDiff >= 0 && dayDiff <= 3) {
      alerts.push({
        id: 'gold-dca-due',
        app: 'GOLD',
        severity: 'info',
        title: `Sắp đến lịch DCA vàng định kỳ (ngày ${targetDay})`,
        description: `Mục tiêu tháng: ${input.goldPortfolio.dcaPlan.monthlyBudgetVnd.toLocaleString('vi-VN')} đ ưu tiên Nhẫn trơn 9999.`,
        actionLabel: 'Mở kế hoạch DCA',
        targetTab: 'DCA',
        dedupeKey: 'gold:dca_due',
      });
    }
  }

  const goldAudit = verifyGoldPortfolioIntegrity(input.goldPortfolio);
  if (!goldAudit.ok) {
    alerts.push({
      id: 'gold-integrity-error',
      app: 'GOLD',
      severity: 'critical',
      title: `Phát hiện ${goldAudit.errorCount} sai lệch sổ cái Kho Vàng`,
      description: goldAudit.summary,
      actionLabel: 'Kiểm toán Kho Vàng',
      targetTab: 'LOTS',
      dedupeKey: 'gold:integrity_error',
    });
  }

  // -------------------------------------------------------------------------
  // 4. SUB-APP INTERIOR: Lỗi Snag mức nghiêm trọng chưa đóng & Vượt trần BOQ
  // -------------------------------------------------------------------------
  const activeScenario =
    input.interiorStudio.scenarios.find((s) => s.id === input.interiorStudio.activeScenarioId) ||
    input.interiorStudio.scenarios[0];

  if (activeScenario) {
    const boq = calculateScenarioBoq(activeScenario);
    if (boq.budgetStatus === 'OVER_BUDGET' && boq.varianceFromMaxVnd > 0) {
      alerts.push({
        id: `interior-boq-over-${activeScenario.id}`,
        app: 'INTERIOR',
        severity: 'warning',
        title: `Dự toán BOQ "${activeScenario.name}" vượt trần ngân sách`,
        description: `Tổng BOQ ${boq.grandTotalWithContingency.toLocaleString('vi-VN')} đ vượt trần ${boq.targetBudgetMaxVnd.toLocaleString('vi-VN')} đ (+${boq.varianceFromMaxVnd.toLocaleString('vi-VN')} đ).`,
        actionLabel: 'Mở dự toán BOQ',
        targetTab: 'BOQ',
        dedupeKey: `interior_boq:${activeScenario.id}`,
      });
    }
  }

  const criticalSnags = (input.interiorStudio.handoverChecklist || []).filter(
    (item) => !item.checked && item.status === 'DEFECT_CRITICAL'
  );
  if (criticalSnags.length > 0) {
    alerts.push({
      id: 'interior-snags-high',
      app: 'INTERIOR',
      severity: 'warning',
      title: `${criticalSnags.length} lỗi nghiệm thu bàn giao nghiêm trọng chưa xử lý`,
      description: criticalSnags
        .slice(0, 2)
        .map((s) => s.title)
        .join(' · '),
      actionLabel: 'Xem Snag List',
      targetTab: 'CHECKLIST',
      dedupeKey: 'interior:snags_high',
    });
  }

  // -------------------------------------------------------------------------
  // 5. HOẠT ĐỘNG VỢ CHỒNG (Khoản chi lớn, trả nợ thẻ, trả nợ SKYONE trong 7 ngày)
  // -------------------------------------------------------------------------
  if (input.transactions && input.transactions.length > 0) {
    const coupleEvents = buildCoupleActivityEvents({
      transactions: input.transactions,
      accounts: input.accounts,
      settings: input.settings,
      activePerspective: input.activePerspective ?? 'ALL',
      now,
    });
    alerts.push(...coupleActivityToEcosystemAlerts(coupleEvents, 5));
  }

  return alerts.sort((a, b) => SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity]);
}

function mapNotifSeverity(type: AppNotification['type']): UnifiedAlertSeverity {
  if (type === 'danger') return 'critical';
  if (type === 'warning') return 'warning';
  return 'info';
}

function resolveNotificationDedupeKey(
  notif: AppNotification,
  accounts: Account[]
): string | null {
  if (notif.id === 'warn_husband_credit_high' || notif.id === 'watch_husband_credit_30') {
    const husbandCard =
      accounts.find((a) => a.id === 'acc_husband_bidv_credit') ||
      accounts.find((a) => a.type === 'CREDIT_CARD' && a.owner === 'HUSBAND');
    return husbandCard ? `card_util:HUSBAND:${husbandCard.id}` : 'card_util:HUSBAND';
  }
  if (notif.id === 'warn_wife_credit_high' || notif.id === 'watch_wife_credit_30') {
    const wifeCard =
      accounts.find((a) => a.id === 'acc_wife_bidv_credit') ||
      accounts.find((a) => a.type === 'CREDIT_CARD' && a.owner === 'WIFE');
    return wifeCard ? `card_util:WIFE:${wifeCard.id}` : 'card_util:WIFE';
  }
  if (notif.id.startsWith('budget_warn_')) {
    const rest = notif.id.slice('budget_warn_'.length);
    const match = rest.match(/^(.+)_\d{4}-\d{2}$/);
    const categoryId = match ? match[1] : rest;
    return `budget:${categoryId}`;
  }
  if (notif.id.startsWith('rec_pending_')) {
    const monthKey = notif.id.slice('rec_pending_'.length);
    return `recurring_pending:${monthKey}`;
  }
  if (notif.actionType === 'PAY_INSTALLMENT' && notif.installmentPeriod !== undefined) {
    return `skyone_period:${notif.installmentPeriod}`;
  }
  if (notif.actionType === 'APPLY_RECURRING' && notif.recurringRuleId) {
    return `recurring_due:${notif.recurringRuleId}:${notif.monthKey || ''}`;
  }
  return null;
}

/**
 * Bộ hợp nhất Hộp thư Chuông (Single Source of Truth cho Desktop Bell & Mobile Sheet).
 * - Khử trùng lặp giữa Cảnh báo Hệ sinh thái và danh sách Thông báo Thu Chi -> 1 dòng duy nhất/sự kiện
 * - Giữ nguyên nút Ghi sổ nhanh 1 chạm cho khoản định kỳ & kỳ trả góp SKYONE
 * - Gắn cờ countsTowardBadge = false cho tin trạng thái an toàn (info) để không cộng vào badge đỏ
 */
export function buildUnifiedNotificationInbox(params: {
  ecosystemAlerts: UnifiedEcosystemAlert[];
  notifications: AppNotification[];
  accounts: Account[];
  recurringRules: RecurringRule[];
  currentMonthKey: string;
  readIds: Set<string>;
}): UnifiedInboxSummary {
  const {
    ecosystemAlerts,
    notifications,
    accounts,
    recurringRules,
    currentMonthKey,
    readIds,
  } = params;

  const notifByDedupeKey = new Map<string, AppNotification>();
  const standaloneNotifs: AppNotification[] = [];
  const dueRecurringRuleIds = new Set<string>();

  for (const notif of notifications) {
    if (notif.actionType === 'APPLY_RECURRING' && notif.recurringRuleId) {
      dueRecurringRuleIds.add(notif.recurringRuleId);
      continue;
    }
    const key = resolveNotificationDedupeKey(notif, accounts);
    if (key && !notifByDedupeKey.has(key)) {
      notifByDedupeKey.set(key, notif);
    } else {
      standaloneNotifs.push(notif);
    }
  }

  // Kiểm tra xem có khoản định kỳ chờ ghi sổ nào chưa nằm trong rec_due_* không
  const otherPendingCount = recurringRules.filter(
    (r) => r.isActive && r.lastAppliedMonth !== currentMonthKey && !dueRecurringRuleIds.has(r.id)
  ).length;

  const items: UnifiedInboxItem[] = [];
  const consumedNotifKeys = new Set<string>();

  // 1. Đưa các khoản định kỳ sắp đến hạn (có Ghi sổ nhanh) lên nhóm actionable
  for (const notif of notifications) {
    if (notif.actionType !== 'APPLY_RECURRING' || !notif.recurringRuleId) continue;
    if (readIds.has(notif.id)) continue;

    items.push({
      id: notif.id,
      dismissId: notif.id,
      app: 'FINANCE',
      severity: mapNotifSeverity(notif.type),
      countsTowardBadge: notif.type !== 'info',
      title: notif.title,
      description: notif.message,
      dateLabel: notif.date,
      action: {
        kind: 'APPLY_RECURRING',
        label: 'Ghi sổ nhanh',
        ruleId: notif.recurringRuleId,
        monthKey: notif.monthKey || currentMonthKey,
      },
    });
  }

  // 2. Duyệt Cảnh báo Hệ sinh thái, gộp với thông báo Thu Chi tương ứng nếu trùng sự kiện
  for (const alert of ecosystemAlerts) {
    const dedupeKey = alert.dedupeKey;
    const matchedNotif = dedupeKey ? notifByDedupeKey.get(dedupeKey) : undefined;
    if (dedupeKey && matchedNotif) {
      consumedNotifKeys.add(dedupeKey);
    }

    // Nếu mọi khoản định kỳ chờ đều đã hiện chi tiết ở nhóm rec_due_* (Ghi sổ nhanh) -> bỏ dòng tổng hợp trùng
    if (dedupeKey?.startsWith('recurring_pending:') && otherPendingCount === 0 && dueRecurringRuleIds.size > 0) {
      continue;
    }

    const dismissId = matchedNotif ? matchedNotif.id : alert.id;
    const secondaryDismissId = matchedNotif && matchedNotif.id !== alert.id ? alert.id : undefined;
    if (readIds.has(dismissId) || readIds.has(alert.id)) {
      continue;
    }

    // Gộp SKYONE kỳ sắp hạn với nút Ghi sổ nhanh nếu kỳ đó nằm trong cửa sổ 3 ngày/quá hạn
    if (
      matchedNotif &&
      matchedNotif.actionType === 'PAY_INSTALLMENT' &&
      matchedNotif.installmentPeriod !== undefined
    ) {
      items.push({
        id: alert.id,
        dismissId: matchedNotif.id,
        secondaryDismissId: alert.id,
        app: 'SKYONE',
        severity: mapNotifSeverity(matchedNotif.type),
        countsTowardBadge: true,
        title: matchedNotif.title,
        description: matchedNotif.message,
        dateLabel: matchedNotif.date,
        action: {
          kind: 'PAY_INSTALLMENT',
          label: 'Ghi sổ nhanh',
          period: matchedNotif.installmentPeriod,
        },
      });
      continue;
    }

    // Gộp nhắc hạn miễn lãi thẻ tín dụng với nút Thanh toán thẻ trực tiếp
    if (alert.metaKey === 'credit_due' && alert.accountId) {
      items.push({
        id: alert.id,
        dismissId: alert.id,
        app: 'FINANCE',
        severity: alert.severity,
        countsTowardBadge: true,
        title: alert.title,
        description: alert.description,
        action: {
          kind: 'OPEN_CREDIT_REPAYMENT',
          label: 'Thanh toán thẻ',
          accountId: alert.accountId,
        },
      });
      continue;
    }

    // Gộp cảnh báo vượt ngưỡng thẻ > 30% -> ưu tiên Thanh toán thẻ nếu có dư nợ
    if (dedupeKey?.startsWith('card_util:') && alert.accountId) {
      items.push({
        id: alert.id,
        dismissId,
        secondaryDismissId,
        app: 'FINANCE',
        severity: alert.severity,
        countsTowardBadge: true,
        title: alert.title,
        description: alert.description,
        dateLabel: matchedNotif?.date,
        action: {
          kind: 'OPEN_CREDIT_REPAYMENT',
          label: 'Thanh toán thẻ',
          accountId: alert.accountId,
        },
      });
      continue;
    }

    // Các cảnh báo còn lại (Ngân sách 80%/100%, SKYONE 4-7 ngày, Kho Vàng, Nội Thất, Outbox)
    items.push({
      id: alert.id,
      dismissId,
      secondaryDismissId,
      app: alert.app,
      severity: alert.severity,
      countsTowardBadge: alert.severity !== 'info',
      title: alert.title,
      description: alert.description,
      dateLabel: matchedNotif?.date,
      action: {
        kind: 'NAVIGATE_ECOSYSTEM',
        label: alert.actionLabel,
        alert,
      },
    });
  }

  // 3. Các thông báo Thu Chi chưa được tiêu thụ (VD: Chu kỳ thẻ tín dụng <= 30% An toàn, kỳ trả góp nếu chưa có alert SKYONE)
  for (const [key, notif] of notifByDedupeKey.entries()) {
    if (consumedNotifKeys.has(key)) continue;
    if (readIds.has(notif.id)) continue;

    items.push({
      id: notif.id,
      dismissId: notif.id,
      app: notif.actionType === 'PAY_INSTALLMENT' ? 'SKYONE' : 'FINANCE',
      severity: mapNotifSeverity(notif.type),
      countsTowardBadge: notif.type !== 'info',
      title: notif.title,
      description: notif.message,
      dateLabel: notif.date,
      action:
        notif.actionType === 'PAY_INSTALLMENT' && notif.installmentPeriod !== undefined
          ? {
              kind: 'PAY_INSTALLMENT',
              label: 'Ghi sổ nhanh',
              period: notif.installmentPeriod,
            }
          : undefined,
    });
  }

  for (const notif of standaloneNotifs) {
    if (readIds.has(notif.id)) continue;
    items.push({
      id: notif.id,
      dismissId: notif.id,
      app: 'FINANCE',
      severity: mapNotifSeverity(notif.type),
      countsTowardBadge: notif.type !== 'info',
      title: notif.title,
      description: notif.message,
      dateLabel: notif.date,
    });
  }

  items.sort((a, b) => {
    if (a.countsTowardBadge !== b.countsTowardBadge) {
      return a.countsTowardBadge ? -1 : 1;
    }
    return SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity];
  });

  const actionableCount = items.filter((item) => item.countsTowardBadge).length;
  const infoCount = items.length - actionableCount;

  return {
    items,
    actionableCount,
    infoCount,
    totalVisibleCount: items.length,
  };
}

