"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Plus,
  CheckCircle2,
  X,
  Trash2,
  Edit2,
  AlertTriangle,
  BellRing,
  BellOff,
} from "lucide-react";
import { useFinance } from "@/context/FinanceContext";
import { formatVNDMasked } from "@/lib/formatters";
import { evaluateRecurringRuleDueStatus } from "@/lib/browserNotifications";
import { MotionDialog } from "@/components/common/MotionPrimitives";
import { ExpenseScope, FamilyMember, RecurringRule, TransactionType } from "@/types/finance";
import { getSelectableCategories } from "@/lib/categoryUtils";

interface PlanningRecurringSectionProps {
  activeMonthKey: string;
}

export function PlanningRecurringSection({ activeMonthKey }: PlanningRecurringSectionProps) {
  const {
    categories,
    accounts,
    recurringRules,
    isPrivacyMode,
    settings,
    addRecurringRule,
    updateRecurringRule,
    deleteRecurringRule,
    applyRecurringRule,
    applyAllPendingRecurringRules,
    autoPostNotice,
    runAutoPostForDueRules,
    recurringHistorySuggestions,
    acceptRecurringSuggestion,
    dismissRecurringSuggestion,
    getCategoryById,
    getAccountById,
    browserNotifStatus,
    browserNotifEnabled,
    enableBrowserNotifications,
    disableBrowserNotifications,
  } = useFinance();

  const [recurringFeedback, setRecurringFeedback] = useState<string | null>(null);
  const [recFormError, setRecFormError] = useState<string | null>(null);
  const recTimerRef = useRef<number | null>(null);

  const [isRecModalOpen, setIsRecModalOpen] = useState(false);
  const [editingRule, setEditingRule] = useState<RecurringRule | null>(null);
  const [recName, setRecName] = useState("");
  const [recAmount, setRecAmount] = useState("");
  const [recType, setRecType] = useState<TransactionType>("EXPENSE");
  const [recCategoryId, setRecCategoryId] = useState("cat_expense_rent");
  const [recAccountId, setRecAccountId] = useState("");
  const [recMemberId, setRecMemberId] = useState<FamilyMember>("HUSBAND");
  const [recScope, setRecScope] = useState<ExpenseScope>("FAMILY");
  const [recDay, setRecDay] = useState("5");
  const [recNote, setRecNote] = useState("");
  const [recAutoPost, setRecAutoPost] = useState(false);

  useEffect(() => {
    return () => {
      if (recTimerRef.current !== null) window.clearTimeout(recTimerRef.current);
    };
  }, []);

  const showRecurringFeedback = (msg: string, ms = 3500) => {
    if (recTimerRef.current !== null) window.clearTimeout(recTimerRef.current);
    setRecurringFeedback(msg);
    recTimerRef.current = window.setTimeout(() => {
      setRecurringFeedback(null);
      recTimerRef.current = null;
    }, ms);
  };

  const handleToggleBrowserNotifications = async () => {
    if (browserNotifEnabled) {
      disableBrowserNotifications();
      showRecurringFeedback("Đã tắt thông báo đẩy trình duyệt.", 3000);
      return;
    }
    const granted = await enableBrowserNotifications();
    if (granted) {
      showRecurringFeedback(
        "Đã bật thông báo đẩy · Hệ thống tự nhắc trước 3 ngày đến hạn và khi vượt ngưỡng ngân sách."
      );
    } else if (browserNotifStatus === "unsupported") {
      showRecurringFeedback("Trình duyệt hiện tại không hỗ trợ Notification API.");
    } else {
      showRecurringFeedback(
        "Quyền thông báo đang bị chặn. Hãy cấp quyền Notification trong cài đặt trình duyệt."
      );
    }
  };

  const openCreateRule = () => {
    setEditingRule(null);
    setRecFormError(null);
    setRecName("");
    setRecAmount("");
    setRecType("EXPENSE");
    const selectableExp = getSelectableCategories(categories, "EXPENSE");
    setRecCategoryId(selectableExp[0]?.id || "cat_expense_rent");
    setRecAccountId(accounts[0]?.id || "");
    setRecMemberId("HUSBAND");
    setRecScope("FAMILY");
    setRecDay("5");
    setRecNote("");
    setRecAutoPost(false);
    setIsRecModalOpen(true);
  };

  const openCreateRuleWithTemplate = (tpl: {
    name: string;
    categoryId: string;
    dayOfMonth: string;
    note: string;
  }) => {
    setEditingRule(null);
    setRecFormError(null);
    setRecName(tpl.name);
    setRecAmount("");
    setRecType("EXPENSE");
    const selectableExp = getSelectableCategories(categories, "EXPENSE");
    const hasCat = selectableExp.some((c) => c.id === tpl.categoryId);
    setRecCategoryId(hasCat ? tpl.categoryId : selectableExp[0]?.id || tpl.categoryId);
    setRecAccountId(accounts[0]?.id || "");
    setRecMemberId("HUSBAND");
    setRecScope("FAMILY");
    setRecDay(tpl.dayOfMonth);
    setRecNote(tpl.note);
    setRecAutoPost(true);
    setIsRecModalOpen(true);
  };

  const openEditRule = (rule: RecurringRule) => {
    setEditingRule(rule);
    setRecFormError(null);
    setRecName(rule.name);
    setRecAmount(new Intl.NumberFormat("vi-VN").format(rule.amount));
    setRecType(rule.type);
    setRecCategoryId(rule.categoryId);
    setRecAccountId(rule.accountId);
    setRecMemberId(rule.memberId);
    setRecScope(rule.scope);
    setRecDay(String(rule.dayOfMonth));
    setRecNote(rule.note || "");
    setRecAutoPost(Boolean(rule.autoPost));
    setIsRecModalOpen(true);
  };

  const handleSaveRule = (e: React.FormEvent) => {
    e.preventDefault();
    if (!recName.trim()) {
      setRecFormError("Vui lòng nhập tên khoản định kỳ.");
      return;
    }
    const amt = parseFloat(recAmount.replace(/[^0-9]/g, "")) || 0;
    if (amt <= 0) {
      setRecFormError("Số tiền định kỳ phải lớn hơn 0.");
      return;
    }
    setRecFormError(null);
    const safeDay = Math.min(28, Math.max(1, parseInt(recDay, 10) || 1));

    const payload = {
      name: recName.trim(),
      amount: amt,
      type: recType,
      categoryId: recCategoryId,
      accountId: recAccountId || accounts[0]?.id || "acc_husband_bidv",
      memberId: recMemberId,
      scope: recScope,
      dayOfMonth: safeDay,
      isActive: editingRule ? editingRule.isActive : true,
      autoPost: recAutoPost,
      note: recNote.trim() || undefined,
    };

    if (editingRule) {
      updateRecurringRule(editingRule.id, payload);
    } else {
      addRecurringRule(payload);
    }
    setIsRecModalOpen(false);
  };

  return (
    <div className="space-y-6">
      <div className="bg-white dark:bg-slate-900 rounded-xl p-6 border border-[#DCE4EE] dark:border-slate-800 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 className="text-base font-bold text-[#172B4D] dark:text-slate-100">
              Quy Tắc Thu / Chi Định Kỳ Hàng Tháng
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-medium mt-0.5">
              Tiền lương, tiền thuê nhà, internet, gửi tiết kiệm... nhắc trước hạn 3 ngày &amp; ghi sổ 1 chạm ({activeMonthKey})
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
            {recurringRules.some((r) => r.isActive && r.lastAppliedMonth !== activeMonthKey) && (
              <button
                type="button"
                onClick={() => applyAllPendingRecurringRules(activeMonthKey)}
                className="flex items-center gap-1.5 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-md text-xs sm:text-sm font-bold shadow-xs active:scale-95 transition-all whitespace-nowrap shrink-0 cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Ghi sổ tất cả</span>
              </button>
            )}
            <button
              type="button"
              onClick={openCreateRule}
              className="flex items-center gap-1.5 px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-md text-xs sm:text-sm font-bold shadow-xs active:scale-95 transition-all whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Thêm quy tắc định kỳ</span>
            </button>
          </div>
        </div>

        {/* Mẫu tạo nhanh cho các khoản chi định kỳ phổ biến */}
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
            Mẫu tạo nhanh:
          </span>
          <button
            type="button"
            onClick={() =>
              openCreateRuleWithTemplate({
                name: "Tiền thuê nhà / Phí quản lý",
                categoryId: "cat_expense_rent",
                dayOfMonth: "6",
                note: "Nhắc trước 3 ngày đến hạn tiền nhà",
              })
            }
            className="px-2.5 py-1 rounded-md bg-slate-100 dark:bg-slate-800 hover:bg-blue-50 dark:hover:bg-blue-950/50 border border-[#E9EEF5] dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer transition-colors"
          >
            + Tiền nhà
          </button>
          <button
            type="button"
            onClick={() =>
              openCreateRuleWithTemplate({
                name: "Cước Internet & Wi-Fi",
                categoryId: "cat_expense_bills",
                dayOfMonth: "20",
                note: "Hóa đơn Internet gia đình hàng tháng",
              })
            }
            className="px-2.5 py-1 rounded-md bg-slate-100 dark:bg-slate-800 hover:bg-blue-50 dark:hover:bg-blue-950/50 border border-[#E9EEF5] dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer transition-colors"
          >
            + Cước Internet
          </button>
          <button
            type="button"
            onClick={() =>
              openCreateRuleWithTemplate({
                name: "Trả góp thiết bị / Xe",
                categoryId: "cat_expense_other",
                dayOfMonth: "15",
                note: "Kỳ trả góp hàng tháng (ngoài khoản vay SKYONE)",
              })
            }
            className="px-2.5 py-1 rounded-md bg-slate-100 dark:bg-slate-800 hover:bg-blue-50 dark:hover:bg-blue-950/50 border border-[#E9EEF5] dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer transition-colors"
          >
            + Trả góp hàng tháng
          </button>
        </div>

        {/* Browser Push Notification Strip */}
        <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-[#E9EEF5] dark:border-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            {browserNotifEnabled ? (
              <BellRing className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            ) : (
              <BellOff className="w-4 h-4 text-slate-400 shrink-0" />
            )}
            <div className="min-w-0">
              <p className="text-xs font-bold text-[#172B4D] dark:text-slate-100">
                Thông báo đẩy trình duyệt cho khoản chi định kỳ
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {browserNotifStatus === "unsupported"
                  ? "Trình duyệt hiện tại không hỗ trợ Notification API (vẫn nhắc nội bộ trong app)"
                  : browserNotifStatus === "denied"
                  ? "Quyền thông báo trình duyệt đang bị chặn · Mở Cài đặt trình duyệt để cấp phép"
                  : browserNotifEnabled
                  ? "Đang bật · Tự động gửi thông báo đẩy trước ngày đến hạn 3 ngày (1 lần/tháng)"
                  : "Bật để nhận thông báo đẩy trình duyệt khi sắp đến hạn thanh toán tiền nhà, internet..."}
              </p>
            </div>
          </div>

          <button
            type="button"
            data-testid="planning-recurring-push-toggle"
            disabled={browserNotifStatus === "unsupported"}
            onClick={() => void handleToggleBrowserNotifications()}
            className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 transition-colors ${
              browserNotifEnabled
                ? "bg-emerald-600 hover:bg-emerald-700 text-white"
                : "bg-white dark:bg-slate-900 hover:bg-blue-50 dark:hover:bg-slate-700 border border-[#DCE4EE] dark:border-slate-600 text-slate-700 dark:text-slate-200"
            }`}
          >
            {browserNotifEnabled ? "Đang bật thông báo đẩy" : "Bật thông báo đẩy"}
          </button>
        </div>

        {recurringFeedback && (
          <div
            role="status"
            className="px-3 py-2 rounded-lg bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs font-semibold"
          >
            {recurringFeedback}
          </div>
        )}

        {autoPostNotice && (
          <div
            data-testid="planning-autopost-summary"
            className="px-3 py-2 rounded-lg bg-blue-50 dark:bg-blue-500/10 border border-blue-200 dark:border-blue-500/30 text-blue-800 dark:text-blue-200 text-xs font-medium"
          >
            {autoPostNotice.postedCount > 0 && (
              <span>
                Đã tự động ghi sổ {autoPostNotice.postedCount} khoản đến hạn ({autoPostNotice.postedNames.join(", ")}).{" "}
              </span>
            )}
            {autoPostNotice.skippedCount > 0 && (
              <span>
                Đã bỏ qua {autoPostNotice.skippedCount} khoản do tháng này đã nhập tay trùng khớp ({autoPostNotice.skippedNames.join(", ")}).
              </span>
            )}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] text-slate-500 dark:text-slate-400">
          <span>
            Khoản bật <strong className="text-slate-700 dark:text-slate-200">Tự ghi</strong> sẽ tự động tạo giao dịch khi đến ngày cố định và tự bỏ qua nếu tháng đó đã có giao dịch nhập tay trùng khớp.
          </span>
          {recurringRules.some((r) => r.isActive && r.autoPost && r.lastAppliedMonth !== activeMonthKey) && (
            <button
              type="button"
              data-testid="run-autopost-now-btn"
              onClick={() => {
                const res = runAutoPostForDueRules();
                if (res.postedCount === 0 && res.skippedCount === 0) {
                  showRecurringFeedback("Chưa có khoản tự ghi nào đến hạn cần xử lý hôm nay.", 4000);
                } else {
                  showRecurringFeedback(
                    `Kiểm tra tự động: đã ghi ${res.postedCount} khoản, bỏ qua trùng ${res.skippedCount} khoản.`,
                    4000
                  );
                }
              }}
              className="px-2.5 py-1 rounded-md bg-slate-100 dark:bg-slate-800 hover:bg-blue-50 dark:hover:bg-blue-950/50 border border-[#DCE4EE] dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              Kiểm tra tự ghi ngay
            </button>
          )}
        </div>
      </div>

      {/* Gợi ý khoản cố định phát hiện từ lịch sử giao dịch */}
      {recurringHistorySuggestions.length > 0 && (
        <div
          data-testid="recurring-history-suggestions-section"
          className="bg-white dark:bg-slate-900 rounded-xl p-5 border border-blue-200 dark:border-blue-500/30 shadow-xs space-y-3"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h4 className="text-sm font-bold text-[#172B4D] dark:text-slate-100">
                Gợi ý khoản cố định từ lịch sử giao dịch ({recurringHistorySuggestions.length})
              </h4>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Phát hiện các khoản thu/chi lặp lại hàng tháng quanh ngày cố định chưa có quy tắc tự động
              </p>
            </div>
          </div>

          <div className="divide-y divide-[#E9EEF5] dark:divide-slate-800 border border-[#E9EEF5] dark:border-slate-800 rounded-lg overflow-hidden">
            {recurringHistorySuggestions.map((s) => {
              const cat = getCategoryById(s.categoryId);
              const acc = getAccountById(s.accountId);
              return (
                <div
                  key={s.signature}
                  data-testid={`recurring-suggestion-${s.signature}`}
                  className="p-3.5 bg-slate-50/70 dark:bg-slate-800/40 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                      <span className="font-bold text-slate-800 dark:text-slate-100 truncate">
                        {s.suggestedName}
                      </span>
                      <span className="text-slate-300 dark:text-slate-600">·</span>
                      <span
                        className={`font-black tabular-nums ${
                          s.type === "INCOME"
                            ? "text-emerald-600 dark:text-emerald-400"
                            : "text-rose-600 dark:text-rose-400"
                        }`}
                      >
                        {s.type === "INCOME" ? "+" : "-"}
                        {formatVNDMasked(s.amount, isPrivacyMode)}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                      {s.confidenceLabel} · {cat?.name || "Danh mục"} · {acc?.name || "Ví"}
                      {s.alreadyLoggedCurrentMonth
                        ? " · Tháng này đã có (tự ghi từ tháng sau)"
                        : ""}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      data-testid={`accept-suggestion-auto-${s.signature}`}
                      onClick={() => {
                        acceptRecurringSuggestion(s, { autoPost: true });
                        showRecurringFeedback(
                          `Đã tạo quy tắc "${s.suggestedName}" và bật tự động ghi sổ ngày ${s.dayOfMonth}.`
                        );
                      }}
                      className="min-h-[36px] px-3 py-1.5 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                    >
                      Tạo &amp; Bật tự ghi
                    </button>
                    <button
                      type="button"
                      data-testid={`accept-suggestion-manual-${s.signature}`}
                      onClick={() => {
                        acceptRecurringSuggestion(s, { autoPost: false });
                        showRecurringFeedback(
                          `Đã thêm quy tắc nhắc định kỳ "${s.suggestedName}" (ghi thủ công).`
                        );
                      }}
                      className="min-h-[36px] px-3 py-1.5 rounded-md bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 border border-[#DCE4EE] dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                    >
                      Thêm nhắc tay
                    </button>
                    <button
                      type="button"
                      data-testid={`dismiss-suggestion-${s.signature}`}
                      onClick={() => dismissRecurringSuggestion(s.signature)}
                      className="min-h-[36px] px-2.5 py-1.5 rounded-md text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/15 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                    >
                      Bỏ qua
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {recurringRules.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 rounded-xl p-10 border border-dashed border-[#DCE4EE] dark:border-slate-700 text-center space-y-3">
          <p className="text-sm font-bold text-[#172B4D] dark:text-slate-100">
            Chưa có quy tắc thu/chi định kỳ nào
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            Thiết lập tiền lương, tiền thuê nhà, internet hoặc tiết kiệm hàng tháng để nhận nhắc hạn và ghi sổ 1 chạm.
          </p>
          <button
            type="button"
            onClick={openCreateRule}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Thêm quy tắc định kỳ</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {recurringRules.map((rule) => {
            const cat = getCategoryById(rule.categoryId);
            const acc = getAccountById(rule.accountId);
            const appliedThisMonth = rule.lastAppliedMonth === activeMonthKey;
            const dueEval = evaluateRecurringRuleDueStatus(rule, activeMonthKey);
            const isExpenseReminderWindow =
              rule.isActive &&
              rule.type === "EXPENSE" &&
              !appliedThisMonth &&
              (dueEval.status === "OVERDUE" ||
                dueEval.status === "DUE_TODAY" ||
                dueEval.status === "DUE_SOON");

            return (
              <div
                key={rule.id}
                className={`bg-white dark:bg-slate-900 rounded-xl p-5 border shadow-xs flex flex-col justify-between space-y-3 ${
                  !rule.isActive
                    ? "border-slate-200 dark:border-slate-800 opacity-65"
                    : isExpenseReminderWindow && dueEval.status === "OVERDUE"
                    ? "border-rose-300 dark:border-rose-500/40"
                    : isExpenseReminderWindow
                    ? "border-amber-300 dark:border-amber-500/40"
                    : "border-[#DCE4EE] dark:border-slate-800"
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] font-bold">
                      <span
                        className={
                          rule.type === "INCOME"
                            ? "text-emerald-600 dark:text-emerald-400"
                            : "text-rose-600 dark:text-rose-400"
                        }
                      >
                        {rule.type === "INCOME" ? "Thu nhập" : "Chi tiêu"}
                      </span>
                      <span className="text-slate-300 dark:text-slate-600">·</span>
                      <span className="text-slate-500 dark:text-slate-400 tabular-nums">
                        Ngày {rule.dayOfMonth} hàng tháng
                      </span>
                      {rule.isActive && rule.type === "EXPENSE" && !appliedThisMonth && (
                        <>
                          <span className="text-slate-300 dark:text-slate-600">·</span>
                          <span
                            className={`inline-flex items-center gap-1 tabular-nums ${
                              dueEval.status === "OVERDUE"
                                ? "text-rose-600 dark:text-rose-400"
                                : dueEval.status === "DUE_TODAY" || dueEval.status === "DUE_SOON"
                                ? "text-amber-700 dark:text-amber-300"
                                : "text-slate-500 dark:text-slate-400"
                            }`}
                          >
                            {dueEval.status === "OVERDUE" ? (
                              <>
                                <AlertTriangle className="w-3 h-3 shrink-0" />
                                <span>Quá hạn {Math.abs(dueEval.daysUntilDue)} ngày</span>
                              </>
                            ) : dueEval.status === "DUE_TODAY" ? (
                              <>
                                <BellRing className="w-3 h-3 shrink-0" />
                                <span>Đến hạn hôm nay</span>
                              </>
                            ) : dueEval.status === "DUE_SOON" ? (
                              <>
                                <BellRing className="w-3 h-3 shrink-0" />
                                <span>Nhắc trước hạn · Còn {dueEval.daysUntilDue} ngày</span>
                              </>
                            ) : (
                              <span>Còn {dueEval.daysUntilDue} ngày</span>
                            )}
                          </span>
                        </>
                      )}
                    </div>
                    <h4 className="font-bold text-slate-800 dark:text-slate-100 text-sm mt-1.5 truncate">
                      {rule.name}
                    </h4>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                      {cat?.name || "Danh mục"} · {acc?.name || "Ví"} ·{" "}
                      {rule.memberId === "HUSBAND"
                        ? settings.husbandName
                        : rule.memberId === "WIFE"
                        ? settings.wifeName
                        : "Quỹ chung"}
                      {rule.lastSkippedDuplicateMonth === activeMonthKey && (
                        <span className="text-blue-600 dark:text-blue-400 font-semibold">
                          {" "}· Đã nhập tay (bỏ qua tự ghi trùng)
                        </span>
                      )}
                    </p>
                  </div>

                  <div className="text-right shrink-0">
                    <span
                      className={`text-base font-black tabular-nums ${
                        rule.type === "INCOME" ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"
                      }`}
                    >
                      {rule.type === "INCOME" ? "+" : "-"}
                      {formatVNDMasked(rule.amount, isPrivacyMode)}
                    </span>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => updateRecurringRule(rule.id, { isActive: !rule.isActive })}
                      className={`text-[11px] font-bold px-2.5 py-1 rounded-md border whitespace-nowrap cursor-pointer ${
                        rule.isActive
                          ? "bg-emerald-50 dark:bg-emerald-500/15 border-emerald-200 dark:border-emerald-500/30 text-emerald-700 dark:text-emerald-300"
                          : "bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400"
                      }`}
                    >
                      {rule.isActive ? "Đang bật" : "Tạm tắt"}
                    </button>
                    <button
                      type="button"
                      data-testid={`toggle-autopost-${rule.id}`}
                      onClick={() => updateRecurringRule(rule.id, { autoPost: !rule.autoPost })}
                      title="Tự động ghi sổ khi đến ngày cố định (tự bỏ qua nếu tháng đó đã nhập tay trùng khớp)"
                      className={`text-[11px] font-bold px-2.5 py-1 rounded-md border whitespace-nowrap cursor-pointer transition-colors ${
                        rule.autoPost
                          ? "bg-blue-50 dark:bg-blue-500/15 border-blue-200 dark:border-blue-500/30 text-blue-700 dark:text-blue-300"
                          : "bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                      }`}
                    >
                      {rule.autoPost ? "Tự ghi: Bật" : "Tự ghi: Tắt"}
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditRule(rule)}
                      title="Sửa quy tắc"
                      className="p-1.5 text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-500/15 rounded-md cursor-pointer"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteRecurringRule(rule.id)}
                      title="Xóa quy tắc"
                      className="p-1.5 text-slate-300 dark:text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/15 rounded-md cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {appliedThisMonth ? (
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                      <CheckCircle2 className="w-4 h-4" /> Đã ghi {activeMonthKey}
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => applyRecurringRule(rule.id, activeMonthKey)}
                      className="px-3 py-1.5 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold whitespace-nowrap cursor-pointer"
                    >
                      Ghi sổ {activeMonthKey}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal Tạo / Sửa Recurring Rule */}
      <MotionDialog
        isOpen={isRecModalOpen}
        onClose={() => setIsRecModalOpen(false)}
        zIndexClass="z-[55]"
        backdropClassName="bg-black/60 backdrop-blur-xs"
        panelClassName="w-full max-w-md bg-white dark:bg-slate-900 rounded-xl shadow-2xl p-6 border border-[#DCE4EE] dark:border-slate-800 max-h-[90dvh] overflow-y-auto"
        ariaLabel={editingRule ? "Sửa quy tắc định kỳ" : "Thêm quy tắc định kỳ mới"}
      >
        <div className="flex items-center justify-between pb-3 border-b border-[#E9EEF5] dark:border-slate-800">
          <h3 className="text-base font-bold text-[#172B4D] dark:text-slate-100">
            {editingRule ? "Sửa quy tắc định kỳ" : "Thêm quy tắc định kỳ mới"}
          </h3>
          <button onClick={() => setIsRecModalOpen(false)} className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSaveRule} className="space-y-3 pt-4">
          {recFormError && (
            <p role="alert" className="text-xs font-semibold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 rounded-lg px-3 py-2">
              {recFormError}
            </p>
          )}
          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Tên khoản định kỳ</label>
            <input
              type="text"
              required
              value={recName}
              onChange={(e) => setRecName(e.target.value)}
              placeholder="VD: Tiền thuê nhà, Lương tháng..."
              className="w-full bg-slate-50 dark:bg-slate-800 border border-[#DCE4EE] dark:border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-800 dark:text-slate-100 font-semibold outline-none focus:border-blue-500"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Số tiền (VND)</label>
              <input
                type="text"
                required
                value={recAmount}
                onChange={(e) => {
                  const raw = e.target.value.replace(/[^0-9]/g, "");
                  setRecAmount(raw ? new Intl.NumberFormat("vi-VN").format(parseInt(raw, 10)) : "");
                }}
                className="w-full bg-slate-50 dark:bg-slate-800 border border-[#DCE4EE] dark:border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-800 dark:text-slate-100 font-bold outline-none focus:border-blue-500"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Ngày hàng tháng (1-28)</label>
              <input
                type="number"
                min={1}
                max={28}
                value={recDay}
                onChange={(e) => setRecDay(e.target.value)}
                className="w-full bg-slate-50 dark:bg-slate-800 border border-[#DCE4EE] dark:border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-800 dark:text-slate-100 font-bold outline-none focus:border-blue-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Loại</label>
              <select
                value={recType}
                onChange={(e) => {
                  const nextType = e.target.value as TransactionType;
                  setRecType(nextType);
                  const firstCat = getSelectableCategories(
                    categories,
                    nextType === "INCOME" ? "INCOME" : "EXPENSE",
                    editingRule?.categoryId
                  )[0];
                  if (firstCat) setRecCategoryId(firstCat.id);
                }}
                className="w-full bg-slate-50 dark:bg-slate-800 border border-[#DCE4EE] dark:border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-800 dark:text-slate-100 font-semibold outline-none focus:border-blue-500"
              >
                <option value="EXPENSE">Chi tiêu</option>
                <option value="INCOME">Thu nhập</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Danh mục</label>
              <select
                value={recCategoryId}
                onChange={(e) => setRecCategoryId(e.target.value)}
                className="w-full bg-slate-50 dark:bg-slate-800 border border-[#DCE4EE] dark:border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-800 dark:text-slate-100 font-semibold outline-none focus:border-blue-500"
              >
                {getSelectableCategories(
                  categories,
                  recType === "INCOME" ? "INCOME" : "EXPENSE",
                  editingRule?.categoryId
                ).map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Tài khoản</label>
              <select
                value={recAccountId}
                onChange={(e) => setRecAccountId(e.target.value)}
                className="w-full bg-slate-50 dark:bg-slate-800 border border-[#DCE4EE] dark:border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-800 dark:text-slate-100 font-semibold outline-none focus:border-blue-500"
              >
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Người thực hiện</label>
              <select
                value={recMemberId}
                onChange={(e) => setRecMemberId(e.target.value as FamilyMember)}
                className="w-full bg-slate-50 dark:bg-slate-800 border border-[#DCE4EE] dark:border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-800 dark:text-slate-100 font-semibold outline-none focus:border-blue-500"
              >
                <option value="HUSBAND">{settings.husbandName}</option>
                <option value="WIFE">{settings.wifeName}</option>
                <option value="SHARED">Quỹ chung</option>
              </select>
            </div>
          </div>

          <label className="flex items-start gap-2.5 p-3 rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-[#E9EEF5] dark:border-slate-700 cursor-pointer">
            <input
              type="checkbox"
              data-testid="rec-autopost-checkbox"
              checked={recAutoPost}
              onChange={(e) => setRecAutoPost(e.target.checked)}
              className="mt-0.5 w-4 h-4 rounded accent-blue-600 shrink-0 cursor-pointer"
            />
            <div className="min-w-0">
              <span className="block text-xs font-bold text-slate-800 dark:text-slate-100">
                Tự động ghi sổ khi đến ngày cố định
              </span>
              <span className="block text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                Hệ thống tự tạo giao dịch đúng ngày hàng tháng và tự bỏ qua nếu bạn đã nhập tay khoản trùng khớp.
              </span>
            </div>
          </label>

          <div className="flex gap-2 pt-2">
            <button
              type="button"
              onClick={() => setIsRecModalOpen(false)}
              className="flex-1 py-2.5 rounded-md text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="submit"
              className="flex-1 py-2.5 rounded-md text-xs font-bold bg-blue-600 hover:bg-blue-700 text-white cursor-pointer"
            >
              Lưu quy tắc
            </button>
          </div>
        </form>
      </MotionDialog>
    </div>
  );
}
