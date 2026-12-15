"use client";

import React, { useState, useMemo, useEffect, useRef } from "react";
import {
  Database,
  ShieldCheck,
  AlertTriangle,
  Plus,
  Pencil,
  Trash2,
  Search,
  Download,
  Copy,
  ClipboardCopy,
  CheckCircle2,
  Power,
  Repeat,
  Coins,
  X,
} from "lucide-react";
import { useFinance } from "@/context/FinanceContext";
import {
  Account,
  AccountType,
  Category,
  CategoryBudget,
  DataAdminCollectionKey,
  DebtItem,
  DebtType,
  ExpenseScope,
  FamilyMember,
  InvestmentItem,
  InvestmentType,
  RecurringRule,
  SavingsGoal,
  Transaction,
  TransactionType,
} from "@/types/finance";
import { formatVNDMasked, formatDateVN, getCurrentMonthKey, getMonthDisplayLabel } from "@/lib/formatters";
import { exportSelectedTransactionsToCsv } from "@/lib/storage";
import { copyTextToClipboard } from "@/lib/rowClipboard";
import { calculateLedgerIntegrity, shiftMonthKey } from "@/lib/financeEngine";
import { computeGoldPortfolioMetrics, formatChiWeight, verifyGoldPortfolioIntegrity } from "@/lib/goldEngine";
import { calculateScenarioBoq } from "@/lib/interiorBoqEngine";
import { generateMortgageSchedule } from "@/lib/mortgageEngine";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { MotionDialog } from "@/components/common/MotionPrimitives";
import { ModalFooter } from "@/components/common/ModalFooter";
import { SyncOutboxInspector } from "@/components/common/SyncOutboxInspector";
import { StepUpAuthModal } from "@/components/auth/StepUpAuthModal";
import { TransactionFormModal } from "@/components/transactions/TransactionFormModal";
import { GoalDepositSheet } from "@/components/mobile/sheets/GoalDepositSheet";
import {
  createSavedFlashKey,
  HighlightText,
  InlineEditableCell,
  RowActionMenu,
  TableDisplayOptionsPopover,
  TableEmptyState,
  TablePagination,
  TableStickyFooter,
  useSavedCellFlash,
  useTableDensity,
  useTablePagination,
} from "@/components/common/table";

export type CollectionKey = DataAdminCollectionKey;

type ModalMode =
  | { kind: "budget"; item?: CategoryBudget }
  | { kind: "goal"; item?: SavingsGoal }
  | { kind: "debt"; item?: DebtItem }
  | { kind: "investment"; item?: InvestmentItem }
  | { kind: "account"; item?: Account }
  | { kind: "category"; item?: Category }
  | { kind: "recurring"; item?: RecurringRule }
  | null;

export interface DataAdminViewProps {
  initialCollection?: CollectionKey;
  embeddedMode?: boolean;
}

export function DataAdminView({
  initialCollection,
  embeddedMode = false,
}: DataAdminViewProps = {}) {
  const {
    accounts,
    transactions,
    categories,
    budgets,
    goals,
    debts,
    investments,
    recurringRules,
    selectedMonth,
    isPrivacyMode,
    settings,
    hasPasscodeProtection,
    exportBackup,
    setCategoryBudget,
    deleteBudget,
    copyBudgetsFromMonth,
    addGoal,
    updateGoal,
    deleteGoal,
    addDebt,
    updateDebt,
    payDebt,
    deleteDebt,
    addInvestment,
    updateInvestment,
    deleteInvestment,
    addTransaction,
    deleteTransaction,
    deleteTransactionsBatch,
    addAccount,
    updateAccount,
    deleteAccount,
    addCategory,
    updateCategory,
    deleteCategory,
    addRecurringRule,
    updateRecurringRule,
    deleteRecurringRule,
    applyRecurringRule,
    getCategoryById,
    getAccountById,
    skyoneLoan,
    goldPortfolio,
    interiorStudio,
    outboxEntries,
    switchSubApp,
    closeSystemHub,
  } = useFinance();

  const [activeCollection, setActiveCollection] = useState<CollectionKey>(
    initialCollection || "budgets"
  );
  const [search, setSearch] = useState("");
  const [budgetMonthFilter, setBudgetMonthFilter] = useState<string>(
    selectedMonth === "ALL" ? getCurrentMonthKey() : selectedMonth
  );

  useEffect(() => {
    if (initialCollection) {
      setActiveCollection(initialCollection);
      setSearch("");
    }
  }, [initialCollection]);
  const [selectedTxIds, setSelectedTxIds] = useState<string[]>([]);
  const [txTypeFilter, setTxTypeFilter] = useState<"ALL" | TransactionType>("ALL");
  const { density, setDensity, config: densityConfig } = useTableDensity("data_admin");
  const { triggerFlash: triggerAdminFlash, isFlashed: isAdminFlashed } = useSavedCellFlash();

  // Modals & Action sheets
  const [modal, setModal] = useState<ModalMode>(null);
  const [isTxModalOpen, setIsTxModalOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [depositGoal, setDepositGoal] = useState<SavingsGoal | null>(null);
  const [payDebtTarget, setPayDebtTarget] = useState<DebtItem | null>(null);
  const [payDebtAmt, setPayDebtAmt] = useState("");
  const [payDebtAccId, setPayDebtAccId] = useState("");
  const [payDebtError, setPayDebtError] = useState<string | null>(null);

  const [pendingDelete, setPendingDelete] = useState<{
    label: string;
    requireStepUp?: boolean;
    onConfirm: () => void;
  } | null>(null);
  const [pendingStepUpAction, setPendingStepUpAction] = useState<{
    title: string;
    description: string;
    onVerified: () => void;
  } | null>(null);

  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const flashToast = (msg: string) => {
    setActionError(null);
    setToastMsg(msg);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMsg(null);
      toastTimerRef.current = null;
    }, 3000);
  };

  // Shared Form States for Entity Modals
  const [fName, setFName] = useState("");
  const [fAmount, setFAmount] = useState("");
  const [fAmount2, setFAmount2] = useState("");
  const [fMonth, setFMonth] = useState(budgetMonthFilter);
  const [fCategoryId, setFCategoryId] = useState("");
  const [fAccountId, setFAccountId] = useState("");
  const [fMemberId, setFMemberId] = useState<FamilyMember>("SHARED");
  const [fScope, setFScope] = useState<ExpenseScope>("FAMILY");
  const [fType, setFType] = useState<string>("EXPENSE");
  const [fDate1, setFDate1] = useState("");
  const [fDate2, setFDate2] = useState("");
  const [fNumber1, setFNumber1] = useState("0");
  const [fNumber2, setFNumber2] = useState("6");
  const [fColor, setFColor] = useState("#2563EB");
  const [fNote, setFNote] = useState("");
  const [fAutoPost, setFAutoPost] = useState(true);

  const integrity = useMemo(
    () => calculateLedgerIntegrity(accounts, transactions),
    [accounts, transactions]
  );

  const skyoneSummary = useMemo(() => generateMortgageSchedule(skyoneLoan), [skyoneLoan]);
  const goldMetrics = useMemo(() => computeGoldPortfolioMetrics(goldPortfolio), [goldPortfolio]);
  const goldIntegrity = useMemo(() => verifyGoldPortfolioIntegrity(goldPortfolio), [goldPortfolio]);

  const collections: { key: CollectionKey; label: string; count: number }[] = [
    { key: "budgets", label: "Ngân sách", count: budgets.length },
    { key: "goals", label: "Mục tiêu", count: goals.length },
    { key: "debts", label: "Khoản nợ", count: debts.length },
    { key: "investments", label: "Đầu tư", count: investments.length },
    { key: "transactions", label: "Giao dịch", count: transactions.length },
    { key: "accounts", label: "Ví & Thẻ", count: accounts.length },
    { key: "categories", label: "Danh mục", count: categories.length },
    { key: "recurringRules", label: "Định kỳ", count: recurringRules.length },
    { key: "skyone", label: "SKYONE Loan", count: skyoneLoan.paidRecords.length },
    { key: "gold", label: "Kho Vàng", count: goldPortfolio.lots.length },
    { key: "interior", label: "Nội thất 3D", count: interiorStudio.scenarios.length },
    { key: "outbox", label: "Sync Outbox", count: outboxEntries.length },
  ];

  const q = search.toLowerCase().trim();

  // Spent lookup for selected budget month
  const spentByCatInMonth = useMemo(() => {
    const map = new Map<string, number>();
    for (const tx of transactions) {
      if (tx.type === "EXPENSE" && tx.date.startsWith(budgetMonthFilter)) {
        map.set(tx.categoryId, (map.get(tx.categoryId) || 0) + tx.amount);
      }
    }
    return map;
  }, [transactions, budgetMonthFilter]);

  const filteredBudgets = useMemo(() => {
    return budgets
      .filter((b) => b.month === budgetMonthFilter)
      .filter((b) => {
        if (!q) return true;
        const cat = getCategoryById(b.categoryId);
        return (cat?.name || b.categoryId).toLowerCase().includes(q);
      });
  }, [budgets, budgetMonthFilter, q, getCategoryById]);

  const filteredGoals = useMemo(
    () => goals.filter((g) => !q || g.name.toLowerCase().includes(q)),
    [goals, q]
  );

  const filteredDebts = useMemo(
    () => debts.filter((d) => !q || d.name.toLowerCase().includes(q)),
    [debts, q]
  );

  const filteredInvestments = useMemo(
    () => investments.filter((i) => !q || i.name.toLowerCase().includes(q) || i.type.toLowerCase().includes(q)),
    [investments, q]
  );

  const filteredTxRows = useMemo(() => {
    return transactions
      .filter((tx) => {
        if (txTypeFilter !== "ALL" && tx.type !== txTypeFilter) return false;
        if (!q) return true;
        const cat = getCategoryById(tx.categoryId)?.name || "";
        const acc = getAccountById(tx.accountId)?.name || "";
        return (
          (tx.note || "").toLowerCase().includes(q) ||
          cat.toLowerCase().includes(q) ||
          acc.toLowerCase().includes(q) ||
          tx.id.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [transactions, txTypeFilter, q, getCategoryById, getAccountById]);

  const filteredAccounts = useMemo(
    () => accounts.filter((a) => !q || a.name.toLowerCase().includes(q) || a.type.toLowerCase().includes(q)),
    [accounts, q]
  );

  const filteredCategories = useMemo(
    () => categories.filter((c) => !q || c.name.toLowerCase().includes(q) || c.id.toLowerCase().includes(q)),
    [categories, q]
  );

  const filteredRules = useMemo(
    () => recurringRules.filter((r) => !q || r.name.toLowerCase().includes(q)),
    [recurringRules, q]
  );

  const isPaginatedCollection =
    activeCollection !== "skyone" &&
    activeCollection !== "gold" &&
    activeCollection !== "interior" &&
    activeCollection !== "outbox";

  const activeCollectionTotal = useMemo(() => {
    switch (activeCollection) {
      case "budgets":
        return filteredBudgets.length;
      case "goals":
        return filteredGoals.length;
      case "debts":
        return filteredDebts.length;
      case "investments":
        return filteredInvestments.length;
      case "transactions":
        return filteredTxRows.length;
      case "accounts":
        return filteredAccounts.length;
      case "categories":
        return filteredCategories.length;
      case "recurringRules":
        return filteredRules.length;
      default:
        return 0;
    }
  }, [
    activeCollection,
    filteredBudgets.length,
    filteredGoals.length,
    filteredDebts.length,
    filteredInvestments.length,
    filteredTxRows.length,
    filteredAccounts.length,
    filteredCategories.length,
    filteredRules.length,
  ]);

  const activeCollectionItemLabel = useMemo(() => {
    switch (activeCollection) {
      case "budgets":
        return "hạn mức";
      case "goals":
        return "mục tiêu";
      case "debts":
        return "khoản nợ";
      case "investments":
        return "khoản đầu tư";
      case "transactions":
        return "giao dịch";
      case "accounts":
        return "tài khoản";
      case "categories":
        return "danh mục";
      case "recurringRules":
        return "quy tắc";
      default:
        return "bản ghi";
    }
  }, [activeCollection]);

  const {
    currentPage: adminPage,
    setCurrentPage: setAdminPage,
    pageSize: adminPageSize,
    setPageSize: setAdminPageSize,
    totalPages: adminTotalPages,
    startIndex: adminStartIndex,
    endIndex: adminEndIndex,
  } = useTablePagination("data_admin", activeCollectionTotal, 25);

  const pagedBudgets = useMemo(
    () => filteredBudgets.slice(adminStartIndex, adminEndIndex),
    [filteredBudgets, adminStartIndex, adminEndIndex]
  );
  const pagedGoals = useMemo(
    () => filteredGoals.slice(adminStartIndex, adminEndIndex),
    [filteredGoals, adminStartIndex, adminEndIndex]
  );
  const pagedDebts = useMemo(
    () => filteredDebts.slice(adminStartIndex, adminEndIndex),
    [filteredDebts, adminStartIndex, adminEndIndex]
  );
  const pagedInvestments = useMemo(
    () => filteredInvestments.slice(adminStartIndex, adminEndIndex),
    [filteredInvestments, adminStartIndex, adminEndIndex]
  );
  const pagedTxRows = useMemo(
    () => filteredTxRows.slice(adminStartIndex, adminEndIndex),
    [filteredTxRows, adminStartIndex, adminEndIndex]
  );
  const pagedAccounts = useMemo(
    () => filteredAccounts.slice(adminStartIndex, adminEndIndex),
    [filteredAccounts, adminStartIndex, adminEndIndex]
  );
  const pagedCategories = useMemo(
    () => filteredCategories.slice(adminStartIndex, adminEndIndex),
    [filteredCategories, adminStartIndex, adminEndIndex]
  );
  const pagedRules = useMemo(
    () => filteredRules.slice(adminStartIndex, adminEndIndex),
    [filteredRules, adminStartIndex, adminEndIndex]
  );

  const isCollectionFiltered =
    Boolean(q) || (activeCollection === "transactions" && txTypeFilter !== "ALL");

  const handleResetCollectionFilters = () => {
    setSearch("");
    setTxTypeFilter("ALL");
    setAdminPage(1);
  };

  // Open Create / Edit modal prefillers
  const openModal = (next: ModalMode) => {
    setModalError(null);
    if (!next) {
      setModal(null);
      return;
    }
    const today = new Date().toISOString().slice(0, 10);

    if (next.kind === "budget") {
      const b = next.item;
      const firstExpense = categories.find((c) => c.type === "EXPENSE")?.id || "";
      setFCategoryId(b?.categoryId || firstExpense);
      setFMonth(b?.month || budgetMonthFilter);
      setFAmount(b ? new Intl.NumberFormat("vi-VN").format(b.limitAmount) : "3.000.000");
    } else if (next.kind === "goal") {
      const g = next.item;
      setFName(g?.name || "");
      setFAmount(g ? new Intl.NumberFormat("vi-VN").format(g.targetAmount) : "50.000.000");
      setFAmount2(g ? new Intl.NumberFormat("vi-VN").format(g.currentAmount) : "0");
      setFDate1(g?.deadline || "");
      setFMemberId(g?.memberId || "SHARED");
    } else if (next.kind === "debt") {
      const d = next.item;
      setFName(d?.name || "");
      setFType(d?.type || "BORROW");
      setFMemberId(d?.memberId || "SHARED");
      setFAmount(d ? new Intl.NumberFormat("vi-VN").format(d.totalAmount) : "");
      setFAmount2(d ? new Intl.NumberFormat("vi-VN").format(d.paidAmount) : "0");
      setFNumber1(d ? String(d.interestRate) : "0");
      setFDate1(d?.startDate || today);
      setFDate2(d?.dueDate || today);
    } else if (next.kind === "investment") {
      const inv = next.item;
      setFName(inv?.name || "");
      setFType(inv?.type || "SAVINGS");
      setFMemberId(inv?.memberId || "SHARED");
      setFAmount(inv ? new Intl.NumberFormat("vi-VN").format(inv.amount) : "");
      setFAmount2(inv ? new Intl.NumberFormat("vi-VN").format(inv.currentValue ?? inv.amount) : "");
      setFNumber1(inv ? String(inv.expectedProfitRate) : "7.0");
      setFDate1(inv?.startDate || today);
    } else if (next.kind === "account") {
      const acc = next.item;
      setFName(acc?.name || "");
      setFType(acc?.type || "BANK");
      setFMemberId(acc?.owner || "HUSBAND");
      setFAmount(acc ? formatSignedMoneyInput(String(acc.initialBalance)) : "0");
      setFAmount2(acc?.creditLimit ? new Intl.NumberFormat("vi-VN").format(acc.creditLimit) : "50.000.000");
      setFNumber1(String(acc?.statementDay || 20));
      setFNumber2(String(acc?.dueDay || 6));
      setFColor(acc?.color || "#2563EB");
      setFNote(acc?.accountNumber || "");
    } else if (next.kind === "category") {
      const cat = next.item;
      setFName(cat?.name || "");
      setFType(cat?.type || "EXPENSE");
      setFColor(cat?.color || "#2563EB");
    } else if (next.kind === "recurring") {
      const r = next.item;
      setFName(r?.name || "");
      setFAmount(r ? new Intl.NumberFormat("vi-VN").format(r.amount) : "");
      setFType(r?.type || "EXPENSE");
      setFCategoryId(r?.categoryId || categories[0]?.id || "");
      setFAccountId(r?.accountId || accounts[0]?.id || "");
      setFMemberId(r?.memberId || "HUSBAND");
      setFScope(r?.scope || "FAMILY");
      setFNumber1(String(r?.dayOfMonth || 5));
      setFNote(r?.note || "");
      setFAutoPost(r?.autoPost ?? true);
    }

    setModal(next);
  };

  const handleCreatePrimary = () => {
    if (activeCollection === "transactions") {
      setEditingTx(null);
      setIsTxModalOpen(true);
      return;
    }
    const mapKind: Partial<
      Record<Exclude<CollectionKey, "transactions">, Exclude<ModalMode, null>["kind"]>
    > = {
      budgets: "budget",
      goals: "goal",
      debts: "debt",
      investments: "investment",
      accounts: "account",
      categories: "category",
      recurringRules: "recurring",
    };
    const kind = mapKind[activeCollection];
    if (!kind) return;
    openModal({ kind } as ModalMode);
  };

  const parseMoney = (s: string) => parseFloat(s.replace(/[^0-9]/g, "")) || 0;
  const formatMoneyInput = (raw: string) => {
    const digits = raw.replace(/[^0-9]/g, "");
    return digits ? new Intl.NumberFormat("vi-VN").format(parseInt(digits, 10)) : "";
  };
  const parseSignedMoney = (s: string) => {
    const isNeg = s.trim().startsWith("-");
    const digits = s.replace(/[^0-9]/g, "");
    const num = parseInt(digits, 10) || 0;
    return isNeg ? -num : num;
  };
  const formatSignedMoneyInput = (raw: string) => {
    const trimmed = raw.trim();
    const isNeg = trimmed.startsWith("-");
    const digits = trimmed.replace(/[^0-9]/g, "");
    if (!digits) return isNeg ? "-" : "";
    const formatted = new Intl.NumberFormat("vi-VN").format(parseInt(digits, 10));
    return isNeg ? `-${formatted}` : formatted;
  };

  const handleSaveModal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!modal) return;
    setModalError(null);

    if (modal.kind === "budget") {
      const limit = parseMoney(fAmount);
      if (!fCategoryId) {
        setModalError("Vui lòng chọn danh mục chi.");
        return;
      }
      if (limit <= 0) {
        setModalError("Hạn mức ngân sách phải lớn hơn 0.");
        return;
      }
      setCategoryBudget(fCategoryId, limit, fMonth);
      flashToast("Đã cập nhật bản ghi ngân sách.");
    } else if (modal.kind === "goal") {
      const target = parseMoney(fAmount);
      const current = parseMoney(fAmount2);
      if (!fName.trim()) {
        setModalError("Vui lòng nhập tên mục tiêu tiết kiệm.");
        return;
      }
      if (target <= 0) {
        setModalError("Số tiền mục tiêu phải lớn hơn 0.");
        return;
      }
      if (modal.item) {
        updateGoal(modal.item.id, {
          name: fName.trim(),
          targetAmount: target,
          currentAmount: current,
          deadline: fDate1 || undefined,
          memberId: fMemberId,
        });
      } else {
        addGoal({
          name: fName.trim(),
          targetAmount: target,
          currentAmount: current,
          deadline: fDate1 || undefined,
          memberId: fMemberId,
        });
      }
      flashToast("Đã lưu mục tiêu tiết kiệm.");
    } else if (modal.kind === "debt") {
      const total = parseMoney(fAmount);
      const paid = parseMoney(fAmount2);
      const rate = parseFloat(fNumber1) || 0;
      if (!fName.trim()) {
        setModalError("Vui lòng nhập tên khoản nợ.");
        return;
      }
      if (total <= 0) {
        setModalError("Tổng gốc khoản nợ phải lớn hơn 0.");
        return;
      }
      if (modal.item) {
        updateDebt(modal.item.id, {
          name: fName.trim(),
          type: fType as DebtType,
          memberId: fMemberId,
          totalAmount: total,
          paidAmount: Math.min(total, paid),
          interestRate: rate,
          startDate: fDate1,
          dueDate: fDate2,
        });
      } else {
        addDebt({
          name: fName.trim(),
          type: fType as DebtType,
          memberId: fMemberId,
          totalAmount: total,
          paidAmount: Math.min(total, paid),
          interestRate: rate,
          startDate: fDate1,
          dueDate: fDate2,
          status: paid >= total ? "PAID" : "ACTIVE",
        });
      }
      flashToast("Đã lưu bản ghi khoản nợ.");
    } else if (modal.kind === "investment") {
      const amt = parseMoney(fAmount);
      const cur = fAmount2.trim() === "" ? amt : parseMoney(fAmount2);
      const profit = parseFloat(fNumber1) || 0;
      if (!fName.trim()) {
        setModalError("Vui lòng nhập tên tài sản đầu tư.");
        return;
      }
      if (amt <= 0) {
        setModalError("Vốn gốc đầu tư phải lớn hơn 0.");
        return;
      }
      if (modal.item) {
        updateInvestment(modal.item.id, {
          name: fName.trim(),
          type: fType as InvestmentType,
          memberId: fMemberId,
          amount: amt,
          currentValue: cur,
          expectedProfitRate: profit,
          startDate: fDate1,
        });
      } else {
        addInvestment({
          name: fName.trim(),
          type: fType as InvestmentType,
          memberId: fMemberId,
          amount: amt,
          currentValue: cur,
          expectedProfitRate: profit,
          startDate: fDate1,
          status: "ACTIVE",
        });
      }
      flashToast("Đã lưu bản ghi đầu tư.");
    } else if (modal.kind === "account") {
      const initBal = parseSignedMoney(fAmount);
      const limit = fType === "CREDIT_CARD" ? parseMoney(fAmount2) : undefined;
      const stDay = fType === "CREDIT_CARD" ? Math.min(28, Math.max(1, parseInt(fNumber1, 10) || 20)) : undefined;
      const duDay = fType === "CREDIT_CARD" ? Math.min(28, Math.max(1, parseInt(fNumber2, 10) || 6)) : undefined;
      if (!fName.trim()) {
        setModalError("Vui lòng nhập tên tài khoản / ví.");
        return;
      }
      if (fType === "CREDIT_CARD" && (!limit || limit <= 0)) {
        setModalError("Hạn mức thẻ tín dụng phải lớn hơn 0.");
        return;
      }
      if (modal.item) {
        updateAccount(modal.item.id, {
          name: fName.trim(),
          owner: fMemberId,
          initialBalance: initBal,
          creditLimit: limit,
          statementDay: stDay,
          dueDay: duDay,
          color: fColor,
          accountNumber: fNote.trim() || undefined,
        });
      } else {
        addAccount({
          name: fName.trim(),
          type: fType as AccountType,
          owner: fMemberId,
          initialBalance: initBal,
          creditLimit: limit,
          statementDay: stDay,
          dueDay: duDay,
          color: fColor,
          accountNumber: fNote.trim() || undefined,
        });
      }
      flashToast("Đã lưu tài khoản & tính lại số dư Event Sourcing.");
    } else if (modal.kind === "category") {
      if (!fName.trim()) {
        setModalError("Vui lòng nhập tên danh mục.");
        return;
      }
      if (modal.item) {
        updateCategory(modal.item.id, {
          name: fName.trim(),
          type: fType as "INCOME" | "EXPENSE",
          color: fColor,
        });
      } else {
        addCategory({
          name: fName.trim(),
          type: fType as "INCOME" | "EXPENSE",
          color: fColor,
        });
      }
      flashToast("Đã lưu danh mục.");
    } else if (modal.kind === "recurring") {
      const amt = parseMoney(fAmount);
      const day = Math.min(28, Math.max(1, parseInt(fNumber1, 10) || 1));
      const resolvedAccountId = fAccountId || accounts[0]?.id || "";
      if (!fName.trim()) {
        setModalError("Vui lòng nhập tên quy tắc định kỳ.");
        return;
      }
      if (amt <= 0) {
        setModalError("Số tiền quy tắc định kỳ phải lớn hơn 0.");
        return;
      }
      if (!fCategoryId) {
        setModalError("Vui lòng chọn danh mục áp dụng.");
        return;
      }
      if (!resolvedAccountId) {
        setModalError("Cần ít nhất 1 tài khoản / ví để gắn quy tắc định kỳ.");
        return;
      }
      const payload = {
        name: fName.trim(),
        amount: amt,
        type: fType as TransactionType,
        categoryId: fCategoryId,
        accountId: resolvedAccountId,
        memberId: fMemberId,
        scope: fScope,
        dayOfMonth: day,
        isActive: modal.item ? modal.item.isActive : true,
        autoPost: fAutoPost,
        note: fNote.trim() || undefined,
      };
      if (modal.item) {
        updateRecurringRule(modal.item.id, payload);
      } else {
        addRecurringRule(payload);
      }
      flashToast("Đã lưu quy tắc định kỳ.");
    }

    setModalError(null);
    setModal(null);
  };

  return (
    <div className="space-y-4">
      {/* 1. Data Studio Header & Ledger Integrity Audit */}
      <div
        className={`bg-white dark:bg-slate-900 rounded-xl border border-[#DCE4EE] dark:border-slate-800 shadow-xs space-y-4 ${
          embeddedMode ? "p-4" : "p-5"
        }`}
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            {!embeddedMode && (
              <div className="w-10 h-10 rounded-xl bg-[#1E3A8A] text-white flex items-center justify-center shrink-0 shadow-xs">
                <Database className="w-5 h-5" />
              </div>
            )}
            <div>
              <div className="flex flex-wrap items-center gap-2">
                {!embeddedMode && (
                  <h2 className="text-base sm:text-lg font-black text-[#172B4D] dark:text-slate-100">
                    Data Studio — Quản Trị Cơ Sở Dữ Liệu
                  </h2>
                )}
                {integrity.isValid ? (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    Toàn vẹn Event Sourcing 100% ({integrity.checkedAccounts} ví)
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/30 text-rose-700 dark:text-rose-300 text-[11px] font-bold">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    Lệch {integrity.mismatches.length} ví
                  </span>
                )}
              </div>
              {!embeddedMode && (
                <p className="text-xs text-slate-500 dark:text-slate-400 font-medium mt-0.5">
                  Thêm, sửa, xóa trực tiếp mọi bảng dữ liệu thực tế và đồng bộ xuyên suốt toàn bộ Dashboard
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={exportBackup}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Xuất JSON</span>
            </button>
            {activeCollection !== "skyone" &&
              activeCollection !== "gold" &&
              activeCollection !== "interior" &&
              activeCollection !== "outbox" && (
                <button
                  type="button"
                  onClick={handleCreatePrimary}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-xs cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Thêm bản ghi</span>
                </button>
              )}
          </div>
        </div>

        {toastMsg && (
          <div className="px-3.5 py-2 rounded-lg bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs font-bold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{toastMsg}</span>
          </div>
        )}

        {actionError && (
          <div
            role="alert"
            className="px-3.5 py-2 rounded-lg bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/30 text-rose-700 dark:text-rose-300 text-xs font-bold flex items-center justify-between gap-2"
          >
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{actionError}</span>
            </div>
            <button
              type="button"
              onClick={() => setActionError(null)}
              aria-label="Đóng thông báo lỗi"
              className="p-0.5 text-rose-500 hover:text-rose-700 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Collection Tabs (8 Tables) */}
        <div
          role="tablist"
          aria-label="Bảng dữ liệu hệ thống"
          className="flex items-center gap-1.5 overflow-x-auto pb-1 border-b border-[#E9EEF5] dark:border-slate-800"
        >
          {collections.map((col) => {
            const active = activeCollection === col.key;
            return (
              <button
                key={col.key}
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setActiveCollection(col.key);
                  setSearch("");
                  setAdminPage(1);
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-t-lg text-xs font-bold whitespace-nowrap border-b-2 transition-all cursor-pointer ${
                  active
                    ? "border-blue-600 text-blue-700 dark:text-blue-400 bg-blue-50/70 dark:bg-blue-500/15"
                    : "border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/60"
                }`}
              >
                <span>{col.label}</span>
                <span
                  className={`px-1.5 py-0.5 rounded text-[10px] font-black ${
                    active ? "bg-blue-600 text-white" : "bg-slate-200/80 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                  }`}
                >
                  {col.count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Search & Collection Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 min-w-[200px] max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setAdminPage(1);
              }}
              placeholder={`Tìm kiếm trong bảng ${collections.find((c) => c.key === activeCollection)?.label}...`}
              className="w-full pl-9 pr-8 py-2 bg-slate-50 dark:bg-slate-800 border border-[#DCE4EE] dark:border-slate-700 rounded-lg text-xs font-medium text-slate-800 dark:text-slate-100 outline-none focus:border-blue-500"
            />
            {search && (
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setAdminPage(1);
                }}
                aria-label="Xóa từ khóa tìm kiếm"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {activeCollection === "budgets" && (
              <>
                <input
                  type="month"
                  value={budgetMonthFilter}
                  onChange={(e) => {
                    setBudgetMonthFilter(e.target.value);
                    setAdminPage(1);
                  }}
                  className="bg-slate-50 dark:bg-slate-800 border border-[#DCE4EE] dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-bold text-slate-800 dark:text-slate-100"
                />
                <button
                  type="button"
                  onClick={() => {
                    const prev = shiftMonthKey(budgetMonthFilter, -1);
                    const n = copyBudgetsFromMonth(prev, budgetMonthFilter);
                    flashToast(
                      n > 0
                        ? `Đã sao chép ${n} hạn mức từ ${getMonthDisplayLabel(prev)}.`
                        : `Không có mục mới cần sao chép từ ${getMonthDisplayLabel(prev)}.`
                    );
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-50 dark:bg-blue-500/15 hover:bg-blue-100 dark:hover:bg-blue-500/25 text-blue-700 dark:text-blue-300 text-xs font-bold cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy tháng trước</span>
                </button>
              </>
            )}

            {activeCollection === "transactions" && (
              <select
                value={txTypeFilter}
                onChange={(e) => {
                  setTxTypeFilter(e.target.value as "ALL" | TransactionType);
                  setAdminPage(1);
                }}
                aria-label="Lọc loại giao dịch"
                className="bg-slate-50 dark:bg-slate-800 border border-[#DCE4EE] dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-bold text-slate-700 dark:text-slate-200"
              >
                <option value="ALL">Tất cả loại</option>
                <option value="EXPENSE">Chi tiêu</option>
                <option value="INCOME">Thu nhập</option>
                <option value="TRANSFER">Chuyển ví</option>
              </select>
            )}

            {activeCollection !== "outbox" && (
              <TableDisplayOptionsPopover
                accentTone="blue"
                density={density}
                onDensityChange={setDensity}
                showShortcutsSection={false}
              />
            )}
          </div>
        </div>

        {/* Bulk Action Bar (Contextual when rows selected) */}
        {activeCollection === "transactions" && selectedTxIds.length > 0 && (
          <div className="px-3.5 py-2 rounded-lg bg-blue-50 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-800 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-bold text-blue-800 dark:text-blue-200 tabular-nums">
              Đã chọn <strong>{selectedTxIds.length}</strong> / {filteredTxRows.length} giao dịch đang hiển thị
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setSelectedTxIds([])}
                className="px-2.5 py-1 rounded-md border border-blue-200 dark:border-blue-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 font-semibold cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                Bỏ chọn
              </button>
              <button
                type="button"
                onClick={() =>
                  setPendingDelete({
                    label: `Xóa ${selectedTxIds.length} giao dịch đã chọn?`,
                    requireStepUp: true,
                    onConfirm: () => {
                      deleteTransactionsBatch(selectedTxIds);
                      setSelectedTxIds([]);
                      flashToast("Đã xóa hàng loạt giao dịch.");
                    },
                  })
                }
                className="inline-flex items-center gap-1 px-3 py-1 rounded-md bg-rose-600 hover:bg-rose-700 text-white font-bold cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Xóa ({selectedTxIds.length})</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* 2. Collection Data Grid */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-[#DCE4EE] dark:border-slate-800 shadow-xs overflow-hidden">
        <div className="overflow-x-auto max-h-[560px] overflow-y-auto">
          {/* TABLE 1: BUDGETS */}
          {activeCollection === "budgets" && (() => {
            const totalLimit = filteredBudgets.reduce((s, b) => s + b.limitAmount, 0);
            const totalSpent = filteredBudgets.reduce(
              (s, b) => s + (spentByCatInMonth.get(b.categoryId) || 0),
              0
            );
            const avgPct = totalLimit > 0 ? Math.round((totalSpent / totalLimit) * 100) : 0;

            return (
              <table className={`w-full text-left border-collapse ${densityConfig.textSizeClass}`}>
                <thead className="sticky top-0 z-10 bg-slate-50 dark:bg-slate-800 text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider border-b border-slate-200 dark:border-slate-700">
                  <tr>
                    <th className={`${densityConfig.headerPaddingClass} text-left`}>Danh mục</th>
                    <th className={`${densityConfig.headerPaddingClass} text-left whitespace-nowrap`}>Kỳ ngân sách</th>
                    <th className={`${densityConfig.headerPaddingClass} text-right whitespace-nowrap`}>Hạn mức (VNĐ)</th>
                    <th className={`${densityConfig.headerPaddingClass} text-right whitespace-nowrap`}>Đã chi thực tế</th>
                    <th className={`${densityConfig.headerPaddingClass} text-right whitespace-nowrap`}>Tỷ lệ dùng</th>
                    <th className={`${densityConfig.headerPaddingClass} text-right whitespace-nowrap`}>Thao tác</th>
                  </tr>
                </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {pagedBudgets.map((b) => {
                  const cat = getCategoryById(b.categoryId);
                  const spent = spentByCatInMonth.get(b.categoryId) || 0;
                  const pct = b.limitAmount > 0 ? Math.round((spent / b.limitAmount) * 100) : 0;
                  return (
                    <tr key={`${b.month}_${b.categoryId}`} className="group hover:bg-slate-50 dark:hover:bg-slate-800/60">
                      <td className={`${densityConfig.cellPaddingClass} font-bold text-slate-800 dark:text-slate-100`}>
                        <div className="flex items-center gap-2">
                          <span
                            className="w-3 h-3 rounded-full shrink-0"
                            style={{ backgroundColor: cat?.color || "#94A3B8" }}
                          />
                          <HighlightText text={cat?.name || b.categoryId} query={search} />
                        </div>
                      </td>
                      <td className={`${densityConfig.cellPaddingClass} font-mono text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap`}>
                        {b.month}
                      </td>
                      <td className={`${densityConfig.cellPaddingClass} text-right tabular-nums whitespace-nowrap`}>
                        <InlineEditableCell
                          value={b.limitAmount}
                          displayContent={
                            <span className="font-black text-slate-800 dark:text-slate-100 tabular-nums">
                              {formatVNDMasked(b.limitAmount, isPrivacyMode)}
                            </span>
                          }
                          onCommit={(nextRaw) => {
                            const parsed = Math.round(Number(nextRaw));
                            if (
                              !Number.isFinite(parsed) ||
                              parsed <= 0 ||
                              parsed === b.limitAmount
                            ) {
                              return false;
                            }
                            setCategoryBudget(b.categoryId, parsed, b.month);
                            triggerAdminFlash(
                              createSavedFlashKey(`${b.month}_${b.categoryId}`, "limit")
                            );
                            flashToast(`Đã cập nhật hạn mức "${cat?.name || b.categoryId}" ✓`);
                            return true;
                          }}
                          inputType="number"
                          min={1000}
                          step={100000}
                          align="right"
                          isSavedFlash={isAdminFlashed(
                            createSavedFlashKey(`${b.month}_${b.categoryId}`, "limit")
                          )}
                          ariaLabel={`Sửa hạn mức ngân sách cho ${cat?.name || b.categoryId}`}
                          inputWidthClassName="w-32"
                        />
                      </td>
                      <td className={`${densityConfig.cellPaddingClass} text-right font-bold text-rose-600 dark:text-rose-400 tabular-nums whitespace-nowrap`}>
                        {formatVNDMasked(spent, isPrivacyMode)}
                      </td>
                      <td className={`${densityConfig.cellPaddingClass} min-w-[150px]`}>
                        <div className="flex items-center justify-end gap-2">
                          <div className="flex-1 h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                            <div
                              className={`h-full rounded-full ${pct >= 100 ? "bg-rose-500" : "bg-blue-600"}`}
                              style={{ width: `${Math.min(100, pct)}%` }}
                            />
                          </div>
                          <span className={`font-bold tabular-nums w-10 text-right ${pct >= 100 ? "text-rose-600 dark:text-rose-400" : "text-slate-600 dark:text-slate-300"}`}>
                            {pct}%
                          </span>
                        </div>
                      </td>
                      <td className={`${densityConfig.cellPaddingClass} text-right whitespace-nowrap`}>
                        <RowActionMenu
                          primaryAction={{
                            label: "Sửa",
                            icon: Pencil,
                            onClick: () => openModal({ kind: "budget", item: b }),
                          }}
                          menuAriaLabel={`Thao tác khác cho ${cat?.name || b.categoryId}`}
                          menuItems={[
                            {
                              id: "delete",
                              label: "Xóa hạn mức",
                              icon: Trash2,
                              tone: "danger",
                              onClick: () =>
                                setPendingDelete({
                                  label: `Xóa hạn mức "${cat?.name || b.categoryId}" kỳ ${b.month}?`,
                                  onConfirm: () => {
                                    deleteBudget(b.categoryId, b.month);
                                    flashToast("Đã xóa ngân sách.");
                                  },
                                }),
                            },
                          ]}
                        />
                      </td>
                    </tr>
                  );
                })}
                {filteredBudgets.length === 0 && (
                  <tr>
                    <td colSpan={6} className="p-0">
                      <TableEmptyState
                        compact
                        accentTone="blue"
                        mode={isCollectionFiltered ? "filtered" : "empty"}
                        title={
                          isCollectionFiltered
                            ? "Không tìm thấy hạn mức ngân sách khớp từ khóa"
                            : `Chưa có ngân sách nào cho kỳ ${budgetMonthFilter}`
                        }
                        description={
                          isCollectionFiltered
                            ? "Thử xóa từ khóa tìm kiếm hoặc chuyển sang tháng khác."
                            : "Thêm hạn mức cho từng danh mục hoặc sao chép nhanh từ tháng trước."
                        }
                        onResetFilters={isCollectionFiltered ? handleResetCollectionFilters : undefined}
                        primaryAction={{ label: "Thêm hạn mức", onClick: handleCreatePrimary }}
                      />
                    </td>
                  </tr>
                )}
              </tbody>
              {filteredBudgets.length > 0 && (
                <TableStickyFooter>
                  <tr>
                    <td colSpan={2} className="py-2.5 px-4 text-left text-slate-600 dark:text-slate-300">
                      Tổng ({filteredBudgets.length} danh mục)
                    </td>
                    <td className="py-2.5 px-4 text-right font-black text-slate-900 dark:text-white whitespace-nowrap">
                      {formatVNDMasked(totalLimit, isPrivacyMode)}
                    </td>
                    <td className="py-2.5 px-4 text-right font-black text-rose-600 dark:text-rose-400 whitespace-nowrap">
                      {formatVNDMasked(totalSpent, isPrivacyMode)}
                    </td>
                    <td className="py-2.5 px-4 text-right font-black whitespace-nowrap">
                      {avgPct}%
                    </td>
                    <td className="py-2.5 px-4" />
                  </tr>
                </TableStickyFooter>
              )}
            </table>
            );
          })()}

          {/* TABLE 2: GOALS */}
          {activeCollection === "goals" && (() => {
            const totalSaved = filteredGoals.reduce((s, g) => s + g.currentAmount, 0);
            const totalTarget = filteredGoals.reduce((s, g) => s + g.targetAmount, 0);
            const totalPct = totalTarget > 0 ? Math.min(100, Math.round((totalSaved / totalTarget) * 100)) : 0;

            return (
              <table className={`w-full text-left border-collapse ${densityConfig.textSizeClass}`}>
                <thead className="sticky top-0 z-10 bg-slate-50 dark:bg-slate-800 text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider border-b border-slate-200 dark:border-slate-700">
                  <tr>
                    <th className={`${densityConfig.headerPaddingClass} text-left`}>Tên mục tiêu</th>
                    <th className={`${densityConfig.headerPaddingClass} text-right whitespace-nowrap`}>Đã tích lũy (VNĐ)</th>
                    <th className={`${densityConfig.headerPaddingClass} text-right whitespace-nowrap`}>Mục tiêu (VNĐ)</th>
                    <th className={`${densityConfig.headerPaddingClass} text-right whitespace-nowrap`}>Tiến độ</th>
                    <th className={`${densityConfig.headerPaddingClass} text-left whitespace-nowrap`}>Hạn</th>
                    <th className={`${densityConfig.headerPaddingClass} text-left whitespace-nowrap`}>Trạng thái</th>
                    <th className={`${densityConfig.headerPaddingClass} text-right whitespace-nowrap`}>Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {pagedGoals.map((g) => {
                    const pct = g.targetAmount > 0 ? Math.min(100, Math.round((g.currentAmount / g.targetAmount) * 100)) : 0;
                    return (
                      <tr key={g.id} className="group hover:bg-slate-50 dark:hover:bg-slate-800/60">
                        <td className={`${densityConfig.cellPaddingClass} font-bold text-slate-800 dark:text-slate-100`}>
                          <HighlightText text={g.name} query={search} />
                        </td>
                        <td className={`${densityConfig.cellPaddingClass} text-right font-bold text-blue-600 dark:text-blue-400 tabular-nums whitespace-nowrap`}>
                          {formatVNDMasked(g.currentAmount, isPrivacyMode)}
                        </td>
                        <td className={`${densityConfig.cellPaddingClass} text-right font-bold text-slate-700 dark:text-slate-300 tabular-nums whitespace-nowrap`}>
                          {formatVNDMasked(g.targetAmount, isPrivacyMode)}
                        </td>
                        <td className={`${densityConfig.cellPaddingClass} text-right font-black text-slate-700 dark:text-slate-200 tabular-nums whitespace-nowrap`}>
                          {pct}%
                        </td>
                        <td className={`${densityConfig.cellPaddingClass} text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap`}>
                          {g.deadline ? formatDateVN(g.deadline) : "—"}
                        </td>
                        <td className={`${densityConfig.cellPaddingClass} whitespace-nowrap`}>
                          <button
                            onClick={() => updateGoal(g.id, { isCompleted: !g.isCompleted })}
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold cursor-pointer ${
                              g.isCompleted ? "bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300" : "bg-blue-50 dark:bg-blue-500/15 text-blue-700 dark:text-blue-300"
                            }`}
                          >
                            {g.isCompleted ? "Hoàn thành" : "Đang tích lũy"}
                          </button>
                        </td>
                        <td className={`${densityConfig.cellPaddingClass} text-right whitespace-nowrap`}>
                          <RowActionMenu
                            primaryAction={{
                              label: "+Nạp",
                              tone: "emerald",
                              onClick: () => setDepositGoal(g),
                            }}
                            menuAriaLabel={`Thao tác khác cho ${g.name}`}
                            menuItems={[
                              {
                                id: "edit",
                                label: "Sửa mục tiêu",
                                icon: Pencil,
                                onClick: () => openModal({ kind: "goal", item: g }),
                              },
                              {
                                id: "toggle-complete",
                                label: g.isCompleted ? "Tiếp tục tích lũy" : "Đánh dấu hoàn thành",
                                icon: CheckCircle2,
                                separatorBefore: true,
                                groupLabel: "Trạng thái",
                                onClick: () => {
                                  updateGoal(g.id, { isCompleted: !g.isCompleted });
                                  flashToast(
                                    !g.isCompleted
                                      ? `Đã đánh dấu hoàn thành "${g.name}".`
                                      : `Đã mở lại mục tiêu "${g.name}".`
                                  );
                                },
                              },
                              {
                                id: "copy-summary",
                                label: "Sao chép tóm tắt",
                                icon: ClipboardCopy,
                                separatorBefore: true,
                                groupLabel: "Tiện ích",
                                onClick: async () => {
                                  const summary = [
                                    g.name,
                                    `Đã tích lũy: ${formatVNDMasked(g.currentAmount, isPrivacyMode)} / ${formatVNDMasked(g.targetAmount, isPrivacyMode)} (${pct}%)`,
                                    g.deadline ? `Hạn: ${formatDateVN(g.deadline)}` : null,
                                  ]
                                    .filter(Boolean)
                                    .join(" | ");
                                  const ok = await copyTextToClipboard(summary);
                                  flashToast(
                                    ok
                                      ? "Đã sao chép tóm tắt mục tiêu."
                                      : "Không thể truy cập Clipboard."
                                  );
                                },
                              },
                              {
                                id: "delete",
                                label: "Xóa mục tiêu",
                                icon: Trash2,
                                tone: "danger",
                                separatorBefore: true,
                                onClick: () =>
                                  setPendingDelete({
                                    label: `Xóa mục tiêu "${g.name}"?`,
                                    onConfirm: () => {
                                      deleteGoal(g.id);
                                      flashToast("Đã xóa mục tiêu.");
                                    },
                                  }),
                              },
                            ]}
                          />
                        </td>
                      </tr>
                    );
                  })}
                  {filteredGoals.length === 0 && (
                    <tr>
                      <td colSpan={7} className="p-0">
                        <TableEmptyState
                          compact
                          accentTone="blue"
                          mode={isCollectionFiltered ? "filtered" : "empty"}
                          title={
                            isCollectionFiltered
                              ? "Không tìm thấy mục tiêu tiết kiệm phù hợp"
                              : "Chưa có mục tiêu tiết kiệm nào"
                          }
                          onResetFilters={isCollectionFiltered ? handleResetCollectionFilters : undefined}
                          primaryAction={{ label: "Thêm mục tiêu", onClick: handleCreatePrimary }}
                        />
                      </td>
                    </tr>
                  )}
                </tbody>
                {filteredGoals.length > 0 && (
                  <TableStickyFooter>
                    <tr>
                      <td className="py-2.5 px-4 text-left text-slate-600 dark:text-slate-300">
                        Tổng ({filteredGoals.length} mục tiêu)
                      </td>
                      <td className="py-2.5 px-4 text-right font-black text-blue-600 dark:text-blue-400 whitespace-nowrap">
                        {formatVNDMasked(totalSaved, isPrivacyMode)}
                      </td>
                      <td className="py-2.5 px-4 text-right font-black text-slate-900 dark:text-white whitespace-nowrap">
                        {formatVNDMasked(totalTarget, isPrivacyMode)}
                      </td>
                      <td className="py-2.5 px-4 text-right font-black whitespace-nowrap">
                        {totalPct}%
                      </td>
                      <td colSpan={3} className="py-2.5 px-4" />
                    </tr>
                  </TableStickyFooter>
                )}
              </table>
            );
          })()}

          {/* TABLE 3: DEBTS */}
          {activeCollection === "debts" && (() => {
            const totalOriginal = filteredDebts.reduce((s, d) => s + d.totalAmount, 0);
            const totalPaid = filteredDebts.reduce((s, d) => s + d.paidAmount, 0);
            const totalRem = filteredDebts.reduce((s, d) => s + Math.max(0, d.totalAmount - d.paidAmount), 0);

            return (
              <table className={`w-full text-left border-collapse ${densityConfig.textSizeClass}`}>
                <thead className="sticky top-0 z-10 bg-slate-50 dark:bg-slate-800 text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider border-b border-slate-200 dark:border-slate-700">
                  <tr>
                    <th className={`${densityConfig.headerPaddingClass} text-left whitespace-nowrap`}>Loại</th>
                    <th className={`${densityConfig.headerPaddingClass} text-left`}>Tên khoản nợ</th>
                    <th className={`${densityConfig.headerPaddingClass} text-right whitespace-nowrap`}>Tổng gốc (VNĐ)</th>
                    <th className={`${densityConfig.headerPaddingClass} text-right whitespace-nowrap`}>Đã trả/thu</th>
                    <th className={`${densityConfig.headerPaddingClass} text-right whitespace-nowrap`}>Còn lại</th>
                    <th className={`${densityConfig.headerPaddingClass} text-left whitespace-nowrap`}>Đáo hạn</th>
                    <th className={`${densityConfig.headerPaddingClass} text-right whitespace-nowrap`}>Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {pagedDebts.map((d) => {
                    const rem = Math.max(0, d.totalAmount - d.paidAmount);
                    return (
                      <tr key={d.id} className="group hover:bg-slate-50 dark:hover:bg-slate-800/60">
                        <td className={`${densityConfig.cellPaddingClass} whitespace-nowrap`}>
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                              d.type === "LEND" ? "bg-blue-50 dark:bg-blue-500/15 text-blue-700 dark:text-blue-300" : "bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300"
                            }`}
                          >
                            {d.type === "LEND" ? "Cho vay" : "Đi vay"}
                          </span>
                        </td>
                        <td className={`${densityConfig.cellPaddingClass} font-bold text-slate-800 dark:text-slate-100`}>
                          <HighlightText text={d.name} query={search} />
                        </td>
                        <td className={`${densityConfig.cellPaddingClass} text-right font-bold text-slate-700 dark:text-slate-300 tabular-nums whitespace-nowrap`}>
                          {formatVNDMasked(d.totalAmount, isPrivacyMode)}
                        </td>
                        <td className={`${densityConfig.cellPaddingClass} text-right font-bold text-emerald-600 dark:text-emerald-400 tabular-nums whitespace-nowrap`}>
                          {formatVNDMasked(d.paidAmount, isPrivacyMode)}
                        </td>
                        <td className={`${densityConfig.cellPaddingClass} text-right font-black text-rose-600 dark:text-rose-400 tabular-nums whitespace-nowrap`}>
                          {formatVNDMasked(rem, isPrivacyMode)}
                        </td>
                        <td className={`${densityConfig.cellPaddingClass} text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap`}>
                          {formatDateVN(d.dueDate)}
                        </td>
                        <td className={`${densityConfig.cellPaddingClass} text-right whitespace-nowrap`}>
                          <RowActionMenu
                            primaryAction={
                              rem > 0
                                ? {
                                    label: d.type === "LEND" ? "Thu" : "Trả",
                                    tone: "emerald",
                                    onClick: () => {
                                      setPayDebtTarget(d);
                                      setPayDebtAmt("");
                                      setPayDebtAccId(accounts.find((a) => a.type !== "CREDIT_CARD")?.id || "");
                                      setPayDebtError(null);
                                    },
                                  }
                                : {
                                    label: "Sửa",
                                    icon: Pencil,
                                    onClick: () => openModal({ kind: "debt", item: d }),
                                  }
                            }
                            menuAriaLabel={`Thao tác khác cho ${d.name}`}
                            menuItems={[
                              ...(rem > 0
                                ? [
                                    {
                                      id: "edit",
                                      label: "Sửa khoản nợ",
                                      icon: Pencil,
                                      onClick: () => openModal({ kind: "debt", item: d }),
                                    },
                                    {
                                      id: "copy-summary",
                                      label: "Sao chép tóm tắt",
                                      icon: ClipboardCopy,
                                      separatorBefore: true,
                                      groupLabel: "Tiện ích",
                                      onClick: async () => {
                                        const kindLabel = d.type === "LEND" ? "Cho vay" : "Đi vay";
                                        const summary = [
                                          `[${kindLabel}] ${d.name}`,
                                          `Gốc: ${formatVNDMasked(d.totalAmount, isPrivacyMode)}`,
                                          `Còn: ${formatVNDMasked(rem, isPrivacyMode)}`,
                                          `Đáo hạn: ${formatDateVN(d.dueDate)}`,
                                        ].join(" | ");
                                        const ok = await copyTextToClipboard(summary);
                                        flashToast(
                                          ok
                                            ? "Đã sao chép tóm tắt khoản nợ."
                                            : "Không thể truy cập Clipboard."
                                        );
                                      },
                                    },
                                  ]
                                : []),
                              {
                                id: "delete",
                                label: "Xóa khoản nợ",
                                icon: Trash2,
                                tone: "danger" as const,
                                separatorBefore: rem > 0,
                                onClick: () =>
                                  setPendingDelete({
                                    label: `Xóa khoản nợ "${d.name}"?`,
                                    onConfirm: () => {
                                      deleteDebt(d.id);
                                      flashToast("Đã xóa khoản nợ.");
                                    },
                                  }),
                              },
                            ]}
                          />
                        </td>
                      </tr>
                    );
                  })}
                  {filteredDebts.length === 0 && (
                    <tr>
                      <td colSpan={7} className="p-0">
                        <TableEmptyState
                          compact
                          accentTone="blue"
                          mode={isCollectionFiltered ? "filtered" : "empty"}
                          title={
                            isCollectionFiltered
                              ? "Không tìm thấy khoản nợ nào khớp từ khóa"
                              : "Chưa có khoản nợ nào"
                          }
                          onResetFilters={isCollectionFiltered ? handleResetCollectionFilters : undefined}
                          primaryAction={{ label: "Thêm khoản nợ", onClick: handleCreatePrimary }}
                        />
                      </td>
                    </tr>
                  )}
                </tbody>
                {filteredDebts.length > 0 && (
                  <TableStickyFooter>
                    <tr>
                      <td colSpan={2} className="py-2.5 px-4 text-left text-slate-600 dark:text-slate-300">
                        Tổng ({filteredDebts.length} khoản)
                      </td>
                      <td className="py-2.5 px-4 text-right font-black text-slate-900 dark:text-white whitespace-nowrap">
                        {formatVNDMasked(totalOriginal, isPrivacyMode)}
                      </td>
                      <td className="py-2.5 px-4 text-right font-black text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                        {formatVNDMasked(totalPaid, isPrivacyMode)}
                      </td>
                      <td className="py-2.5 px-4 text-right font-black text-rose-600 dark:text-rose-400 whitespace-nowrap">
                        {formatVNDMasked(totalRem, isPrivacyMode)}
                      </td>
                      <td colSpan={2} className="py-2.5 px-4" />
                    </tr>
                  </TableStickyFooter>
                )}
              </table>
            );
          })()}

          {/* TABLE 4: INVESTMENTS */}
          {activeCollection === "investments" && (() => {
            const totalPrincipal = filteredInvestments.reduce((s, i) => s + i.amount, 0);
            const totalCurrent = filteredInvestments.reduce((s, i) => s + (i.currentValue ?? i.amount), 0);
            const totalRoi =
              totalPrincipal > 0
                ? Math.round(((totalCurrent - totalPrincipal) / totalPrincipal) * 1000) / 10
                : 0;

            return (
              <table className={`w-full text-left border-collapse ${densityConfig.textSizeClass}`}>
                <thead className="sticky top-0 z-10 bg-slate-50 dark:bg-slate-800 text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider border-b border-slate-200 dark:border-slate-700">
                  <tr>
                    <th className={`${densityConfig.headerPaddingClass} text-left`}>Tên tài sản</th>
                    <th className={`${densityConfig.headerPaddingClass} text-left whitespace-nowrap`}>Loại</th>
                    <th className={`${densityConfig.headerPaddingClass} text-right whitespace-nowrap`}>Vốn gốc (VNĐ)</th>
                    <th className={`${densityConfig.headerPaddingClass} text-right whitespace-nowrap`}>Giá trị hiện tại</th>
                    <th className={`${densityConfig.headerPaddingClass} text-right whitespace-nowrap`}>ROI</th>
                    <th className={`${densityConfig.headerPaddingClass} text-left whitespace-nowrap`}>Trạng thái</th>
                    <th className={`${densityConfig.headerPaddingClass} text-right whitespace-nowrap`}>Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {pagedInvestments.map((inv) => {
                    const cur = inv.currentValue ?? inv.amount;
                    const roi = inv.amount > 0 ? Math.round(((cur - inv.amount) / inv.amount) * 1000) / 10 : 0;
                    const typeLabel =
                      inv.type === "GOLD"
                        ? "Vàng"
                        : inv.type === "SAVINGS"
                        ? "Tiết kiệm"
                        : inv.type === "STOCK"
                        ? "Chứng khoán"
                        : "Khác";
                    return (
                      <tr key={inv.id} className="group hover:bg-slate-50 dark:hover:bg-slate-800/60">
                        <td className={`${densityConfig.cellPaddingClass} font-bold text-slate-800 dark:text-slate-100`}>
                          <HighlightText text={inv.name} query={search} />
                        </td>
                        <td className={`${densityConfig.cellPaddingClass} font-semibold text-slate-500 dark:text-slate-400 whitespace-nowrap`}>
                          {typeLabel}
                        </td>
                        <td className={`${densityConfig.cellPaddingClass} text-right font-bold text-slate-700 dark:text-slate-300 tabular-nums whitespace-nowrap`}>
                          {formatVNDMasked(inv.amount, isPrivacyMode)}
                        </td>
                        <td className={`${densityConfig.cellPaddingClass} text-right font-black text-blue-700 dark:text-blue-400 tabular-nums whitespace-nowrap`}>
                          {formatVNDMasked(cur, isPrivacyMode)}
                        </td>
                        <td className={`${densityConfig.cellPaddingClass} text-right font-bold tabular-nums whitespace-nowrap ${roi >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"}`}>
                          {roi >= 0 ? "+" : ""}
                          {roi}%
                        </td>
                        <td className={`${densityConfig.cellPaddingClass} whitespace-nowrap`}>
                          <button
                            onClick={() =>
                              updateInvestment(inv.id, {
                                status: inv.status === "ACTIVE" ? "CLOSED" : "ACTIVE",
                              })
                            }
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold cursor-pointer ${
                              inv.status === "ACTIVE"
                                ? "bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                                : "bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400"
                            }`}
                          >
                            {inv.status === "ACTIVE" ? "Đang đầu tư" : "Đã tất toán"}
                          </button>
                        </td>
                        <td className={`${densityConfig.cellPaddingClass} text-right whitespace-nowrap`}>
                          <RowActionMenu
                            primaryAction={{
                              label: "Sửa",
                              icon: Pencil,
                              onClick: () => openModal({ kind: "investment", item: inv }),
                            }}
                            menuAriaLabel={`Thao tác khác cho ${inv.name}`}
                            menuItems={[
                              {
                                id: "delete",
                                label: "Xóa khoản đầu tư",
                                icon: Trash2,
                                tone: "danger",
                                onClick: () =>
                                  setPendingDelete({
                                    label: `Xóa khoản đầu tư "${inv.name}"?`,
                                    onConfirm: () => {
                                      deleteInvestment(inv.id);
                                      flashToast("Đã xóa khoản đầu tư.");
                                    },
                                  }),
                              },
                            ]}
                          />
                        </td>
                      </tr>
                    );
                  })}
                  {filteredInvestments.length === 0 && (
                    <tr>
                      <td colSpan={7} className="p-0">
                        <TableEmptyState
                          compact
                          accentTone="blue"
                          mode={isCollectionFiltered ? "filtered" : "empty"}
                          title={
                            isCollectionFiltered
                              ? "Không tìm thấy khoản đầu tư nào khớp từ khóa"
                              : "Chưa có khoản đầu tư nào"
                          }
                          onResetFilters={isCollectionFiltered ? handleResetCollectionFilters : undefined}
                          primaryAction={{ label: "Thêm đầu tư", onClick: handleCreatePrimary }}
                        />
                      </td>
                    </tr>
                  )}
                </tbody>
                {filteredInvestments.length > 0 && (
                  <TableStickyFooter>
                    <tr>
                      <td colSpan={2} className="py-2.5 px-4 text-left text-slate-600 dark:text-slate-300">
                        Tổng ({filteredInvestments.length} khoản)
                      </td>
                      <td className="py-2.5 px-4 text-right font-bold text-slate-800 dark:text-slate-100 whitespace-nowrap">
                        {formatVNDMasked(totalPrincipal, isPrivacyMode)}
                      </td>
                      <td className="py-2.5 px-4 text-right font-black text-blue-700 dark:text-blue-400 whitespace-nowrap">
                        {formatVNDMasked(totalCurrent, isPrivacyMode)}
                      </td>
                      <td className={`py-2.5 px-4 text-right font-black whitespace-nowrap ${totalRoi >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"}`}>
                        {totalRoi >= 0 ? "+" : ""}
                        {totalRoi}%
                      </td>
                      <td colSpan={2} className="py-2.5 px-4" />
                    </tr>
                  </TableStickyFooter>
                )}
              </table>
            );
          })()}

          {/* TABLE 5: TRANSACTIONS */}
          {activeCollection === "transactions" && (() => {
            let totalIncome = 0;
            let totalExpense = 0;
            for (const tx of filteredTxRows) {
              if (tx.type === "INCOME") totalIncome += tx.amount;
              else if (tx.type === "EXPENSE") totalExpense += tx.amount;
            }
            const netDiff = totalIncome - totalExpense;

            return (
              <table className={`w-full text-left border-collapse ${densityConfig.textSizeClass}`}>
                <thead className="sticky top-0 z-10 bg-slate-50 dark:bg-slate-800 text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider border-b border-slate-200 dark:border-slate-700">
                  <tr>
                    <th className={`${densityConfig.headerPaddingClass} w-8 text-left`}>
                      <input
                        type="checkbox"
                        aria-label="Chọn tất cả giao dịch trang này"
                        className="accent-blue-600 cursor-pointer"
                        checked={
                          pagedTxRows.length > 0 &&
                          pagedTxRows.every((t) => selectedTxIds.includes(t.id))
                        }
                        onChange={(e) => {
                          const pageIds = pagedTxRows.map((t) => t.id);
                          setSelectedTxIds((prev) => {
                            if (e.target.checked) {
                              const next = new Set(prev);
                              pageIds.forEach((id) => next.add(id));
                              return Array.from(next);
                            }
                            const pageSet = new Set(pageIds);
                            return prev.filter((id) => !pageSet.has(id));
                          });
                        }}
                      />
                    </th>
                    <th className={`${densityConfig.headerPaddingClass} text-left whitespace-nowrap`}>Ngày</th>
                    <th className={`${densityConfig.headerPaddingClass} text-left whitespace-nowrap`}>Loại</th>
                    <th className={`${densityConfig.headerPaddingClass} text-left whitespace-nowrap`}>Danh mục</th>
                    <th className={`${densityConfig.headerPaddingClass} text-left whitespace-nowrap`}>Ví nguồn</th>
                    <th className={`${densityConfig.headerPaddingClass} text-left`}>Ghi chú</th>
                    <th className={`${densityConfig.headerPaddingClass} text-right whitespace-nowrap`}>Số tiền (VNĐ)</th>
                    <th className={`${densityConfig.headerPaddingClass} text-right whitespace-nowrap`}>Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {pagedTxRows.map((tx) => {
                    const cat = getCategoryById(tx.categoryId);
                    const acc = getAccountById(tx.accountId);
                    const checked = selectedTxIds.includes(tx.id);
                    const typeLabel =
                      tx.type === "EXPENSE" ? "Chi tiêu" : tx.type === "INCOME" ? "Thu nhập" : "Chuyển ví";
                    return (
                      <tr
                        key={tx.id}
                        className={`group transition-colors ${
                          checked
                            ? "bg-blue-50/50 dark:bg-blue-950/30 hover:bg-blue-50/80 dark:hover:bg-blue-950/50"
                            : "hover:bg-slate-50 dark:hover:bg-slate-800/60"
                        }`}
                      >
                        <td className={`${densityConfig.cellPaddingClass}`}>
                          <input
                            type="checkbox"
                            checked={checked}
                            aria-label={`Chọn giao dịch ${tx.note || tx.id}`}
                            className={`accent-blue-600 cursor-pointer transition-opacity ${
                              checked ? "opacity-100" : "md:opacity-60 group-hover:opacity-100 focus-within:opacity-100"
                            }`}
                            onChange={(e) =>
                              setSelectedTxIds((prev) =>
                                e.target.checked ? [...prev, tx.id] : prev.filter((x) => x !== tx.id)
                              )
                            }
                          />
                        </td>
                        <td className={`${densityConfig.cellPaddingClass} whitespace-nowrap font-medium text-slate-700 dark:text-slate-300 tabular-nums`}>
                          {formatDateVN(tx.date)}
                        </td>
                        <td className={`${densityConfig.cellPaddingClass} whitespace-nowrap`}>
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                              tx.type === "EXPENSE"
                                ? "bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300"
                                : tx.type === "INCOME"
                                ? "bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                                : "bg-blue-50 dark:bg-blue-500/15 text-blue-700 dark:text-blue-300"
                            }`}
                          >
                            {typeLabel}
                          </span>
                        </td>
                        <td className={`${densityConfig.cellPaddingClass} font-semibold text-slate-800 dark:text-slate-100 whitespace-nowrap`}>
                          <HighlightText text={cat?.name || tx.categoryId} query={search} />
                        </td>
                        <td className={`${densityConfig.cellPaddingClass} text-slate-600 dark:text-slate-300 whitespace-nowrap`}>
                          <HighlightText text={acc?.name || tx.accountId} query={search} />
                        </td>
                        <td className={`${densityConfig.cellPaddingClass} text-slate-600 dark:text-slate-400 max-w-[220px] truncate`}>
                          {tx.note ? <HighlightText text={tx.note} query={search} /> : "—"}
                        </td>
                        <td
                          className={`${densityConfig.cellPaddingClass} text-right font-black tabular-nums whitespace-nowrap ${
                            tx.type === "EXPENSE"
                              ? "text-rose-600 dark:text-rose-400"
                              : tx.type === "INCOME"
                              ? "text-emerald-600 dark:text-emerald-400"
                              : "text-blue-600 dark:text-blue-400"
                          }`}
                        >
                          {tx.type === "EXPENSE" ? "-" : tx.type === "INCOME" ? "+" : ""}
                          {formatVNDMasked(tx.amount, isPrivacyMode)}
                        </td>
                        <td className={`${densityConfig.cellPaddingClass} text-right whitespace-nowrap`}>
                          <RowActionMenu
                            primaryAction={{
                              label: "Sửa",
                              icon: Pencil,
                              onClick: () => {
                                setEditingTx(tx);
                                setIsTxModalOpen(true);
                              },
                            }}
                            menuAriaLabel={`Thao tác khác cho giao dịch ${tx.note || tx.id}`}
                            menuItems={[
                              {
                                id: "duplicate",
                                label: "Nhân bản giao dịch",
                                icon: Copy,
                                onClick: () => {
                                  addTransaction({
                                    amount: tx.amount,
                                    date: tx.date,
                                    type: tx.type,
                                    categoryId: tx.categoryId,
                                    accountId: tx.accountId,
                                    toAccountId: tx.toAccountId,
                                    memberId: tx.memberId,
                                    scope: tx.scope,
                                    note: tx.note?.trim() || undefined,
                                    tag: tx.tag,
                                  });
                                  flashToast("Đã nhân bản giao dịch.");
                                },
                              },
                              {
                                id: "copy-summary",
                                label: "Sao chép tóm tắt",
                                icon: ClipboardCopy,
                                separatorBefore: true,
                                groupLabel: "Tiện ích",
                                onClick: async () => {
                                  const catName =
                                    tx.type === "TRANSFER"
                                      ? "Chuyển ví"
                                      : cat?.name || tx.categoryId;
                                  const accName = acc?.name || tx.accountId;
                                  const sign =
                                    tx.type === "EXPENSE" ? "-" : tx.type === "INCOME" ? "+" : "";
                                  const summary = [
                                    formatDateVN(tx.date),
                                    tx.note?.trim() || catName,
                                    `${sign}${formatVNDMasked(tx.amount, isPrivacyMode)}`,
                                    `${catName} · ${accName}`,
                                    `ID: ${tx.id}`,
                                  ].join(" | ");
                                  const ok = await copyTextToClipboard(summary);
                                  flashToast(
                                    ok
                                      ? "Đã sao chép tóm tắt giao dịch."
                                      : "Không thể truy cập Clipboard."
                                  );
                                },
                              },
                              {
                                id: "export-csv",
                                label: "Xuất CSV dòng này",
                                icon: Download,
                                onClick: () => {
                                  exportSelectedTransactionsToCsv(
                                    [tx],
                                    categories,
                                    accounts,
                                    settings.husbandName,
                                    settings.wifeName,
                                    isPrivacyMode
                                  );
                                  flashToast("Đã xuất file CSV cho giao dịch đã chọn.");
                                },
                              },
                              {
                                id: "delete",
                                label: "Xóa giao dịch",
                                icon: Trash2,
                                tone: "danger",
                                separatorBefore: true,
                                onClick: () =>
                                  setPendingDelete({
                                    label: `Xóa giao dịch "${tx.note || tx.id}"?`,
                                    onConfirm: () => {
                                      deleteTransaction(tx.id);
                                      flashToast("Đã xóa giao dịch.");
                                    },
                                  }),
                              },
                            ]}
                          />
                        </td>
                      </tr>
                    );
                  })}
                  {filteredTxRows.length === 0 && (
                    <tr>
                      <td colSpan={8} className="p-0">
                        <TableEmptyState
                          compact
                          accentTone="blue"
                          mode={isCollectionFiltered ? "filtered" : "empty"}
                          title={
                            isCollectionFiltered
                              ? "Không tìm thấy giao dịch nào khớp bộ lọc"
                              : "Chưa có giao dịch nào"
                          }
                          onResetFilters={isCollectionFiltered ? handleResetCollectionFilters : undefined}
                          primaryAction={{ label: "Thêm giao dịch", onClick: handleCreatePrimary }}
                        />
                      </td>
                    </tr>
                  )}
                </tbody>
                {filteredTxRows.length > 0 && (
                  <TableStickyFooter>
                    <tr>
                      <td colSpan={5} className="py-2.5 px-4 text-left text-slate-600 dark:text-slate-300">
                        Tổng ({filteredTxRows.length} giao dịch)
                      </td>
                      <td colSpan={2} className="py-2.5 px-4 text-right whitespace-nowrap">
                        <span className="text-emerald-600 dark:text-emerald-400 mr-2">
                          Thu +{formatVNDMasked(totalIncome, isPrivacyMode)}
                        </span>
                        <span className="text-rose-600 dark:text-rose-400 mr-2">
                          Chi -{formatVNDMasked(totalExpense, isPrivacyMode)}
                        </span>
                        <span className="text-slate-900 dark:text-white font-black">
                          Ròng: {netDiff >= 0 ? "+" : ""}
                          {formatVNDMasked(netDiff, isPrivacyMode)}
                        </span>
                      </td>
                      <td className="py-2.5 px-4" />
                    </tr>
                  </TableStickyFooter>
                )}
              </table>
            );
          })()}

          {/* TABLE 6: ACCOUNTS */}
          {activeCollection === "accounts" && (() => {
            const totalNormalCurrent = filteredAccounts
              .filter((a) => a.type !== "CREDIT_CARD")
              .reduce((s, a) => s + a.currentBalance, 0);
            const totalCreditDebt = filteredAccounts
              .filter((a) => a.type === "CREDIT_CARD")
              .reduce((s, a) => s + a.currentBalance, 0);

            return (
              <table className={`w-full text-left border-collapse ${densityConfig.textSizeClass}`}>
                <thead className="sticky top-0 z-10 bg-slate-50 dark:bg-slate-800 text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider border-b border-slate-200 dark:border-slate-700">
                  <tr>
                    <th className={`${densityConfig.headerPaddingClass} text-left`}>Tên tài khoản</th>
                    <th className={`${densityConfig.headerPaddingClass} text-left whitespace-nowrap`}>Loại</th>
                    <th className={`${densityConfig.headerPaddingClass} text-left whitespace-nowrap`}>Chủ sở hữu</th>
                    <th className={`${densityConfig.headerPaddingClass} text-right whitespace-nowrap`}>Đầu kỳ (VNĐ)</th>
                    <th className={`${densityConfig.headerPaddingClass} text-right whitespace-nowrap`}>Hiện tại (Event Sourced)</th>
                    <th className={`${densityConfig.headerPaddingClass} text-left whitespace-nowrap`}>Hạn mức / Chu kỳ</th>
                    <th className={`${densityConfig.headerPaddingClass} text-right whitespace-nowrap`}>Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {pagedAccounts.map((acc) => {
                    const typeLabel =
                      acc.type === "CREDIT_CARD"
                        ? "Thẻ tín dụng"
                        : acc.type === "BANK"
                        ? "Ngân hàng"
                        : acc.type === "E_WALLET"
                        ? "Ví điện tử"
                        : "Tiền mặt";
                    const ownerLabel =
                      acc.owner === "HUSBAND"
                        ? settings.husbandName
                        : acc.owner === "WIFE"
                        ? settings.wifeName
                        : "Quỹ chung";
                    return (
                      <tr key={acc.id} className="group hover:bg-slate-50 dark:hover:bg-slate-800/60">
                        <td className={`${densityConfig.cellPaddingClass} font-bold text-slate-800 dark:text-slate-100`}>
                          <HighlightText text={acc.name} query={search} />
                        </td>
                        <td className={`${densityConfig.cellPaddingClass} text-slate-500 dark:text-slate-400 whitespace-nowrap`}>
                          {typeLabel}
                        </td>
                        <td className={`${densityConfig.cellPaddingClass} font-semibold text-slate-700 dark:text-slate-300 whitespace-nowrap`}>
                          {ownerLabel}
                        </td>
                        <td className={`${densityConfig.cellPaddingClass} text-right text-slate-600 dark:text-slate-400 tabular-nums whitespace-nowrap`}>
                          {formatVNDMasked(acc.initialBalance, isPrivacyMode)}
                        </td>
                        <td
                          className={`${densityConfig.cellPaddingClass} text-right font-black tabular-nums whitespace-nowrap ${
                            acc.type === "CREDIT_CARD"
                              ? "text-rose-600 dark:text-rose-400"
                              : "text-blue-600 dark:text-blue-400"
                          }`}
                        >
                          {formatVNDMasked(acc.currentBalance, isPrivacyMode)}
                        </td>
                        <td className={`${densityConfig.cellPaddingClass} text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap`}>
                          {acc.type === "CREDIT_CARD"
                            ? `${formatVNDMasked(acc.creditLimit || 0, isPrivacyMode)} (SK ${acc.statementDay || 20} / Hạn ${acc.dueDay || 6})`
                            : "—"}
                        </td>
                        <td className={`${densityConfig.cellPaddingClass} text-right whitespace-nowrap`}>
                          <RowActionMenu
                            primaryAction={{
                              label: "Sửa",
                              icon: Pencil,
                              onClick: () => openModal({ kind: "account", item: acc }),
                            }}
                            menuAriaLabel={`Thao tác khác cho ${acc.name}`}
                            menuItems={[
                              {
                                id: "delete",
                                label: "Xóa tài khoản",
                                icon: Trash2,
                                tone: "danger",
                                onClick: () =>
                                  setPendingDelete({
                                    label: `Xóa tài khoản "${acc.name}"?`,
                                    onConfirm: () => {
                                      const res = deleteAccount(acc.id);
                                      if (!res.ok) {
                                        setActionError(
                                          res.error || "Không thể xóa tài khoản đang có dữ liệu liên kết."
                                        );
                                        return;
                                      }
                                      setActionError(null);
                                      flashToast("Đã xóa tài khoản.");
                                    },
                                  }),
                              },
                            ]}
                          />
                        </td>
                      </tr>
                    );
                  })}
                  {filteredAccounts.length === 0 && (
                    <tr>
                      <td colSpan={7} className="p-0">
                        <TableEmptyState
                          compact
                          accentTone="blue"
                          mode={isCollectionFiltered ? "filtered" : "empty"}
                          title={
                            isCollectionFiltered
                              ? "Không tìm thấy tài khoản nào khớp từ khóa"
                              : "Chưa có tài khoản / ví nào"
                          }
                          onResetFilters={isCollectionFiltered ? handleResetCollectionFilters : undefined}
                          primaryAction={{ label: "Thêm tài khoản", onClick: handleCreatePrimary }}
                        />
                      </td>
                    </tr>
                  )}
                </tbody>
                {filteredAccounts.length > 0 && (
                  <TableStickyFooter>
                    <tr>
                      <td colSpan={3} className="py-2.5 px-4 text-left text-slate-600 dark:text-slate-300">
                        Tổng ({filteredAccounts.length} tài khoản)
                      </td>
                      <td colSpan={2} className="py-2.5 px-4 text-right whitespace-nowrap">
                        <span className="text-blue-600 dark:text-blue-400 mr-3">
                          Ví/NH: {formatVNDMasked(totalNormalCurrent, isPrivacyMode)}
                        </span>
                        <span className="text-rose-600 dark:text-rose-400">
                          Dư nợ thẻ: {formatVNDMasked(totalCreditDebt, isPrivacyMode)}
                        </span>
                      </td>
                      <td colSpan={2} className="py-2.5 px-4" />
                    </tr>
                  </TableStickyFooter>
                )}
              </table>
            );
          })()}

          {/* TABLE 7: CATEGORIES */}
          {activeCollection === "categories" && (
            <table className={`w-full text-left border-collapse ${densityConfig.textSizeClass}`}>
              <thead className="sticky top-0 z-10 bg-slate-50 dark:bg-slate-800 text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider border-b border-slate-200 dark:border-slate-700">
                <tr>
                  <th className={`${densityConfig.headerPaddingClass} text-left whitespace-nowrap`}>Màu</th>
                  <th className={`${densityConfig.headerPaddingClass} text-left whitespace-nowrap`}>ID</th>
                  <th className={`${densityConfig.headerPaddingClass} text-left`}>Tên danh mục</th>
                  <th className={`${densityConfig.headerPaddingClass} text-left whitespace-nowrap`}>Loại</th>
                  <th className={`${densityConfig.headerPaddingClass} text-right whitespace-nowrap`}>Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {pagedCategories.map((cat) => (
                  <tr key={cat.id} className="group hover:bg-slate-50 dark:hover:bg-slate-800/60">
                    <td className={`${densityConfig.cellPaddingClass}`}>
                      <span
                        className="inline-block w-4 h-4 rounded-full border border-slate-200 dark:border-slate-700"
                        style={{ backgroundColor: cat.color }}
                      />
                    </td>
                    <td className={`${densityConfig.cellPaddingClass} font-mono text-slate-400 dark:text-slate-500 whitespace-nowrap`}>
                      <HighlightText text={cat.id} query={search} />
                    </td>
                    <td className={`${densityConfig.cellPaddingClass} font-bold text-slate-800 dark:text-slate-100`}>
                      <HighlightText text={cat.name} query={search} />
                    </td>
                    <td className={`${densityConfig.cellPaddingClass} whitespace-nowrap`}>
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          cat.type === "EXPENSE" ? "bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300" : "bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                        }`}
                      >
                        {cat.type === "EXPENSE" ? "Chi tiêu" : "Thu nhập"}
                      </span>
                    </td>
                    <td className={`${densityConfig.cellPaddingClass} text-right whitespace-nowrap`}>
                      <RowActionMenu
                        primaryAction={{
                          label: "Sửa",
                          icon: Pencil,
                          onClick: () => openModal({ kind: "category", item: cat }),
                        }}
                        menuAriaLabel={`Thao tác khác cho ${cat.name}`}
                        menuItems={[
                          {
                            id: "delete",
                            label: "Xóa danh mục",
                            icon: Trash2,
                            tone: "danger",
                            onClick: () =>
                              setPendingDelete({
                                label: `Xóa danh mục "${cat.name}"?`,
                                onConfirm: () => {
                                  const res = deleteCategory(cat.id);
                                  if (!res.ok) {
                                    setActionError(
                                      res.error ||
                                        `Không thể xóa danh mục "${cat.name}" vì còn dữ liệu liên kết.`
                                    );
                                    return;
                                  }
                                  flashToast("Đã xóa danh mục.");
                                },
                              }),
                          },
                        ]}
                      />
                    </td>
                  </tr>
                ))}
                {filteredCategories.length === 0 && (
                  <tr>
                    <td colSpan={5} className="p-0">
                      <TableEmptyState
                        compact
                        accentTone="blue"
                        mode={isCollectionFiltered ? "filtered" : "empty"}
                        title={
                          isCollectionFiltered
                            ? "Không tìm thấy danh mục nào khớp từ khóa"
                            : "Chưa có danh mục nào"
                        }
                        onResetFilters={isCollectionFiltered ? handleResetCollectionFilters : undefined}
                        primaryAction={{ label: "Thêm danh mục", onClick: handleCreatePrimary }}
                      />
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          )}

          {/* TABLE 8: RECURRING RULES */}
          {activeCollection === "recurringRules" && (() => {
            const activeExpenseSum = filteredRules
              .filter((r) => r.isActive && r.type === "EXPENSE")
              .reduce((s, r) => s + r.amount, 0);
            const activeIncomeSum = filteredRules
              .filter((r) => r.isActive && r.type === "INCOME")
              .reduce((s, r) => s + r.amount, 0);

            return (
              <table className={`w-full text-left border-collapse ${densityConfig.textSizeClass}`}>
                <thead className="sticky top-0 z-10 bg-slate-50 dark:bg-slate-800 text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider border-b border-slate-200 dark:border-slate-700">
                  <tr>
                    <th className={`${densityConfig.headerPaddingClass} text-left`}>Tên quy tắc</th>
                    <th className={`${densityConfig.headerPaddingClass} text-left whitespace-nowrap`}>Loại</th>
                    <th className={`${densityConfig.headerPaddingClass} text-right whitespace-nowrap`}>Số tiền (VNĐ)</th>
                    <th className={`${densityConfig.headerPaddingClass} text-left whitespace-nowrap`}>Ngày / tháng</th>
                    <th className={`${densityConfig.headerPaddingClass} text-left whitespace-nowrap`}>Kỳ ghi gần nhất</th>
                    <th className={`${densityConfig.headerPaddingClass} text-left whitespace-nowrap`}>Trạng thái</th>
                    <th className={`${densityConfig.headerPaddingClass} text-right whitespace-nowrap`}>Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {pagedRules.map((r) => (
                    <tr key={r.id} className="group hover:bg-slate-50 dark:hover:bg-slate-800/60">
                      <td className={`${densityConfig.cellPaddingClass} font-bold text-slate-800 dark:text-slate-100`}>
                        <HighlightText text={r.name} query={search} />
                      </td>
                      <td className={`${densityConfig.cellPaddingClass} font-bold whitespace-nowrap`}>
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                            r.type === "EXPENSE"
                              ? "bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300"
                              : "bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                          }`}
                        >
                          {r.type === "EXPENSE" ? "Chi tiêu" : "Thu nhập"}
                        </span>
                      </td>
                      <td className={`${densityConfig.cellPaddingClass} text-right font-black text-slate-800 dark:text-slate-100 tabular-nums whitespace-nowrap`}>
                        {formatVNDMasked(r.amount, isPrivacyMode)}
                      </td>
                      <td className={`${densityConfig.cellPaddingClass} text-slate-700 dark:text-slate-300 tabular-nums whitespace-nowrap`}>
                        Ngày {r.dayOfMonth}
                      </td>
                      <td className={`${densityConfig.cellPaddingClass} font-mono text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap`}>
                        {r.lastAppliedMonth || "—"}
                      </td>
                      <td className={`${densityConfig.cellPaddingClass} whitespace-nowrap`}>
                        <button
                          onClick={() => updateRecurringRule(r.id, { isActive: !r.isActive })}
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold cursor-pointer ${
                            r.isActive ? "bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300" : "bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400"
                          }`}
                        >
                          {r.isActive ? "Đang bật" : "Tạm dừng"}
                        </button>
                      </td>
                      <td className={`${densityConfig.cellPaddingClass} text-right whitespace-nowrap`}>
                        <RowActionMenu
                          primaryAction={{
                            label: "Ghi sổ",
                            icon: Repeat,
                            tone: "blue",
                            onClick: () => {
                              applyRecurringRule(r.id, budgetMonthFilter);
                              flashToast(`Đã ghi sổ "${r.name}" vào kỳ ${budgetMonthFilter}.`);
                            },
                          }}
                          menuAriaLabel={`Thao tác khác cho ${r.name}`}
                          menuItems={[
                            {
                              id: "edit",
                              label: "Sửa quy tắc",
                              icon: Pencil,
                              onClick: () => openModal({ kind: "recurring", item: r }),
                            },
                            {
                              id: "duplicate",
                              label: "Nhân bản quy tắc",
                              icon: Copy,
                              onClick: () => {
                                addRecurringRule({
                                  name: `${r.name} (Bản sao)`,
                                  amount: r.amount,
                                  type: r.type,
                                  categoryId: r.categoryId,
                                  accountId: r.accountId,
                                  memberId: r.memberId,
                                  scope: r.scope,
                                  dayOfMonth: r.dayOfMonth,
                                  isActive: r.isActive,
                                  autoPost: r.autoPost,
                                  note: r.note,
                                });
                                flashToast(`Đã nhân bản quy tắc "${r.name}".`);
                              },
                            },
                            {
                              id: "toggle-active",
                              label: r.isActive ? "Tạm dừng quy tắc" : "Bật quy tắc",
                              icon: Power,
                              separatorBefore: true,
                              groupLabel: "Trạng thái",
                              onClick: () => {
                                updateRecurringRule(r.id, { isActive: !r.isActive });
                                flashToast(
                                  r.isActive
                                    ? `Đã tạm dừng quy tắc "${r.name}".`
                                    : `Đã kích hoạt lại quy tắc "${r.name}".`
                                );
                              },
                            },
                            {
                              id: "delete",
                              label: "Xóa quy tắc định kỳ",
                              icon: Trash2,
                              tone: "danger",
                              separatorBefore: true,
                              onClick: () =>
                                setPendingDelete({
                                  label: `Xóa quy tắc định kỳ "${r.name}"?`,
                                  onConfirm: () => {
                                    deleteRecurringRule(r.id);
                                    flashToast("Đã xóa quy tắc định kỳ.");
                                  },
                                }),
                            },
                          ]}
                        />
                      </td>
                    </tr>
                  ))}
                  {filteredRules.length === 0 && (
                    <tr>
                      <td colSpan={7} className="p-0">
                        <TableEmptyState
                          compact
                          accentTone="blue"
                          mode={isCollectionFiltered ? "filtered" : "empty"}
                          title={
                            isCollectionFiltered
                              ? "Không tìm thấy quy tắc định kỳ khớp từ khóa"
                              : "Chưa có quy tắc định kỳ nào"
                          }
                          onResetFilters={isCollectionFiltered ? handleResetCollectionFilters : undefined}
                          primaryAction={{ label: "Thêm quy tắc", onClick: handleCreatePrimary }}
                        />
                      </td>
                    </tr>
                  )}
                </tbody>
                {filteredRules.length > 0 && (
                  <TableStickyFooter>
                    <tr>
                      <td colSpan={2} className="py-2.5 px-4 text-left text-slate-600 dark:text-slate-300">
                        Định mức đang bật ({filteredRules.filter((r) => r.isActive).length}/{filteredRules.length})
                      </td>
                      <td colSpan={3} className="py-2.5 px-4 text-right whitespace-nowrap">
                        <span className="text-emerald-600 dark:text-emerald-400 mr-2">
                          Thu +{formatVNDMasked(activeIncomeSum, isPrivacyMode)}
                        </span>
                        <span className="text-rose-600 dark:text-rose-400">
                          Chi -{formatVNDMasked(activeExpenseSum, isPrivacyMode)}
                        </span>
                      </td>
                      <td colSpan={2} className="py-2.5 px-4" />
                    </tr>
                  </TableStickyFooter>
                )}
              </table>
            );
          })()}

          {/* TABLE 9: SKYONE LOAN AUDIT */}
          {activeCollection === "skyone" && (() => {
            const totalPrincipal = skyoneLoan.paidRecords.reduce((s, r) => s + r.paidPrincipal, 0);
            const totalInterest = skyoneLoan.paidRecords.reduce((s, r) => s + r.paidInterest, 0);

            return (
              <div className="p-4 sm:p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h4 className="text-sm font-extrabold text-slate-900 dark:text-slate-100">
                      Kiểm toán Hợp đồng vay {skyoneLoan.projectName}
                    </h4>
                    <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                      Dư nợ gốc còn lại: {formatVNDMasked(skyoneSummary.remainingBalance, isPrivacyMode)} · Đã tất toán {skyoneSummary.paidCount}/{skyoneSummary.totalScheduledMonths} kỳ · Trả trước hạn: {skyoneLoan.prepayments.length} đợt
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      closeSystemHub();
                      switchSubApp("SKYONE", { skyoneTab: "OVERVIEW" });
                    }}
                    className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer"
                  >
                    Mở Sub-App SKYONE
                  </button>
                </div>
                <div className="overflow-x-auto max-h-[420px] overflow-y-auto rounded-lg border border-slate-100 dark:border-slate-800">
                  <table className={`w-full text-left border-collapse ${densityConfig.textSizeClass}`}>
                    <thead className="sticky top-0 z-10 bg-slate-50 dark:bg-slate-800 text-slate-500 dark:text-slate-400 font-bold uppercase border-b border-slate-200 dark:border-slate-700">
                      <tr>
                        <th className={`${densityConfig.headerPaddingClass} text-left whitespace-nowrap`}>Kỳ #</th>
                        <th className={`${densityConfig.headerPaddingClass} text-left whitespace-nowrap`}>Ngày trả</th>
                        <th className={`${densityConfig.headerPaddingClass} text-right whitespace-nowrap`}>Gốc đã trả (VNĐ)</th>
                        <th className={`${densityConfig.headerPaddingClass} text-right whitespace-nowrap`}>Lãi đã trả (VNĐ)</th>
                        <th className={`${densityConfig.headerPaddingClass} text-right whitespace-nowrap`}>Lãi suất</th>
                        <th className={`${densityConfig.headerPaddingClass} text-left whitespace-nowrap`}>Giao dịch liên kết</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800 tabular-nums">
                      {skyoneLoan.paidRecords
                        .slice()
                        .sort((a, b) => b.period - a.period)
                        .map((rec) => (
                          <tr key={rec.period} className="hover:bg-slate-50 dark:hover:bg-slate-800/60">
                            <td className={`${densityConfig.cellPaddingClass} font-bold text-slate-800 dark:text-slate-100 whitespace-nowrap`}>
                              Kỳ #{rec.period}
                            </td>
                            <td className={`${densityConfig.cellPaddingClass} text-slate-600 dark:text-slate-300 whitespace-nowrap`}>
                              {formatDateVN(rec.paidAt)}
                            </td>
                            <td className={`${densityConfig.cellPaddingClass} text-right font-semibold text-emerald-700 dark:text-emerald-400 whitespace-nowrap`}>
                              {formatVNDMasked(rec.paidPrincipal, isPrivacyMode)}
                            </td>
                            <td className={`${densityConfig.cellPaddingClass} text-right text-amber-700 dark:text-amber-300 whitespace-nowrap`}>
                              {formatVNDMasked(rec.paidInterest, isPrivacyMode)}
                            </td>
                            <td className={`${densityConfig.cellPaddingClass} text-right text-slate-600 dark:text-slate-300 whitespace-nowrap`}>
                              {rec.appliedRate}%
                            </td>
                            <td className={`${densityConfig.cellPaddingClass} font-mono text-[11px] text-slate-500 whitespace-nowrap`}>
                              {rec.linkedTransactionId || "—"}
                            </td>
                          </tr>
                        ))}
                      {skyoneLoan.paidRecords.length === 0 && (
                        <tr>
                          <td colSpan={6} className="py-6 text-center text-slate-400">
                            Chưa có kỳ trả góp nào được ghi nhận.
                          </td>
                        </tr>
                      )}
                    </tbody>
                    {skyoneLoan.paidRecords.length > 0 && (
                      <TableStickyFooter>
                        <tr>
                          <td colSpan={2} className="py-2.5 px-4 text-left text-slate-600 dark:text-slate-300">
                            Tổng ({skyoneLoan.paidRecords.length} kỳ đã trả)
                          </td>
                          <td className="py-2.5 px-4 text-right font-black text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
                            {formatVNDMasked(totalPrincipal, isPrivacyMode)}
                          </td>
                          <td className="py-2.5 px-4 text-right font-black text-amber-700 dark:text-amber-300 whitespace-nowrap">
                            {formatVNDMasked(totalInterest, isPrivacyMode)}
                          </td>
                          <td colSpan={2} className="py-2.5 px-4" />
                        </tr>
                      </TableStickyFooter>
                    )}
                  </table>
                </div>
              </div>
            );
          })()}

          {/* TABLE 10: GOLD VAULT AUDIT */}
          {activeCollection === "gold" && (() => {
            const filteredGoldLots = goldPortfolio.lots.filter(
              (l) =>
                !q ||
                l.brand.toLowerCase().includes(q) ||
                l.category.toLowerCase().includes(q) ||
                (l.invoiceNote || "").toLowerCase().includes(q)
            );
            const totalRemainingChi = filteredGoldLots.reduce((s, l) => s + l.remainingChi, 0);
            const totalOrigChi = filteredGoldLots.reduce((s, l) => s + l.quantityChi, 0);

            return (
              <div className="p-4 sm:p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h4 className="text-sm font-extrabold text-slate-900 dark:text-slate-100">
                      Kiểm toán Kho Tích Sản Vàng (Bank-Grade Ledger)
                    </h4>
                    <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                      Tồn thực tế: {formatChiWeight(goldMetrics.totalRemainingChi)} · Giá trị Bid:{" "}
                      {formatVNDMasked(goldMetrics.totalLiquidationValueBid, isPrivacyMode)} · Toàn vẹn sổ cái:{" "}
                      <strong className={goldIntegrity.ok ? "text-emerald-600" : "text-rose-600"}>
                        {goldIntegrity.ok
                          ? "Hợp lệ 100%"
                          : `${goldIntegrity.issues.length} cảnh báo cần đối soát`}
                      </strong>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      closeSystemHub();
                      switchSubApp("GOLD", { goldTab: "LOTS" });
                    }}
                    className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold cursor-pointer"
                  >
                    Mở Sub-App GOLD
                  </button>
                </div>
                <div className="overflow-x-auto max-h-[420px] overflow-y-auto rounded-lg border border-slate-100 dark:border-slate-800">
                  <table className={`w-full text-left border-collapse ${densityConfig.textSizeClass}`}>
                    <thead className="sticky top-0 z-10 bg-slate-50 dark:bg-slate-800 text-slate-500 dark:text-slate-400 font-bold uppercase border-b border-slate-200 dark:border-slate-700">
                      <tr>
                        <th className={`${densityConfig.headerPaddingClass} text-left`}>Loại / Thương hiệu</th>
                        <th className={`${densityConfig.headerPaddingClass} text-left whitespace-nowrap`}>Ngày mua</th>
                        <th className={`${densityConfig.headerPaddingClass} text-right whitespace-nowrap`}>Còn lại / Ban đầu</th>
                        <th className={`${densityConfig.headerPaddingClass} text-right whitespace-nowrap`}>Giá vốn/chỉ</th>
                        <th className={`${densityConfig.headerPaddingClass} text-left whitespace-nowrap`}>Trạng thái</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800 tabular-nums">
                      {filteredGoldLots.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="py-8 text-center text-slate-400 dark:text-slate-500">
                            Chưa có lô vàng nào phù hợp.
                          </td>
                        </tr>
                      ) : (
                        filteredGoldLots.map((lot) => (
                          <tr key={lot.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/60">
                            <td className={`${densityConfig.cellPaddingClass} font-bold text-slate-800 dark:text-slate-100`}>
                              <HighlightText text={`${lot.brand} (${lot.category})`} query={search} />
                            </td>
                            <td className={`${densityConfig.cellPaddingClass} text-slate-600 dark:text-slate-300 whitespace-nowrap`}>
                              {formatDateVN(lot.purchaseDate)}
                            </td>
                            <td className={`${densityConfig.cellPaddingClass} text-right font-semibold text-slate-800 dark:text-slate-100 whitespace-nowrap`}>
                              {formatChiWeight(lot.remainingChi, isPrivacyMode)} / {formatChiWeight(lot.quantityChi, isPrivacyMode)}
                            </td>
                            <td className={`${densityConfig.cellPaddingClass} text-right text-slate-700 dark:text-slate-200 whitespace-nowrap`}>
                              {formatVNDMasked(lot.unitBuyPricePerChi, isPrivacyMode)}
                            </td>
                            <td className={`${densityConfig.cellPaddingClass} whitespace-nowrap`}>
                              <span
                                className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                  lot.status === "HOLDING"
                                    ? "bg-amber-50 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300"
                                    : "bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400"
                                }`}
                              >
                                {lot.status === "HOLDING" ? "Đang nắm giữ" : "Đã tất toán"}
                              </span>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                    {filteredGoldLots.length > 0 && (
                      <TableStickyFooter>
                        <tr>
                          <td colSpan={2} className="py-2.5 px-4 text-left text-slate-600 dark:text-slate-300">
                            Tổng ({filteredGoldLots.length} lô vàng)
                          </td>
                          <td className="py-2.5 px-4 text-right font-black text-slate-900 dark:text-white whitespace-nowrap">
                            {formatChiWeight(totalRemainingChi, isPrivacyMode)} / {formatChiWeight(totalOrigChi, isPrivacyMode)}
                          </td>
                          <td colSpan={2} className="py-2.5 px-4" />
                        </tr>
                      </TableStickyFooter>
                    )}
                  </table>
                </div>
              </div>
            );
          })()}

          {/* TABLE 11: INTERIOR STUDIO AUDIT */}
          {activeCollection === "interior" && (
            <div className="p-4 sm:p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h4 className="text-sm font-extrabold text-slate-900 dark:text-slate-100">
                    Kiểm toán Dự toán Nội thất 3D &amp; Snag List{" "}
                    {interiorStudio.apartmentCode ? `(${interiorStudio.apartmentCode})` : ""}
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    {interiorStudio.scenarios.length} phương án thiết kế ·{" "}
                    {
                      interiorStudio.handoverChecklist.filter(
                        (i) => i.status === "DEFECT_CRITICAL" || i.status === "DEFECT_MINOR"
                      ).length
                    }{" "}
                    lỗi Snag List đang chờ CĐT khắc phục
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    closeSystemHub();
                    switchSubApp("INTERIOR", { interiorTab: "BOQ" });
                  }}
                  className="px-3 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold cursor-pointer"
                >
                  Mở Sub-App INTERIOR
                </button>
              </div>
              <div className="overflow-x-auto max-h-[420px] overflow-y-auto rounded-lg border border-slate-100 dark:border-slate-800">
                <table className={`w-full text-left border-collapse ${densityConfig.textSizeClass}`}>
                  <thead className="sticky top-0 z-10 bg-slate-50 dark:bg-slate-800 text-slate-500 dark:text-slate-400 font-bold uppercase border-b border-slate-200 dark:border-slate-700">
                    <tr>
                      <th className={`${densityConfig.headerPaddingClass} text-left`}>Phương án</th>
                      <th className={`${densityConfig.headerPaddingClass} text-right whitespace-nowrap`}>Hạng mục (3D + BOQ)</th>
                      <th className={`${densityConfig.headerPaddingClass} text-right whitespace-nowrap`}>Tổng dự toán (VNĐ)</th>
                      <th className={`${densityConfig.headerPaddingClass} text-right whitespace-nowrap`}>Đã chi</th>
                      <th className={`${densityConfig.headerPaddingClass} text-right whitespace-nowrap`}>Còn phải chi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800 tabular-nums">
                    {interiorStudio.scenarios.map((sc) => {
                      const boq = calculateScenarioBoq(sc);
                      return (
                        <tr key={sc.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/60">
                          <td className={`${densityConfig.cellPaddingClass} font-bold text-slate-800 dark:text-slate-100`}>
                            <HighlightText text={sc.name} query={search} />
                            {sc.id === interiorStudio.activeScenarioId && (
                              <span className="ml-2 px-1.5 py-0.5 rounded bg-teal-100 dark:bg-teal-900/50 text-teal-800 dark:text-teal-300 text-[10px]">
                                Đang chọn
                              </span>
                            )}
                          </td>
                          <td className={`${densityConfig.cellPaddingClass} text-right text-slate-600 dark:text-slate-300 whitespace-nowrap`}>
                            {sc.items.length} + {sc.extraBoqItems.length}
                          </td>
                          <td className={`${densityConfig.cellPaddingClass} text-right font-bold text-slate-900 dark:text-slate-100 whitespace-nowrap`}>
                            {formatVNDMasked(boq.grandTotalWithContingency, isPrivacyMode)}
                          </td>
                          <td className={`${densityConfig.cellPaddingClass} text-right font-semibold text-emerald-700 dark:text-emerald-400 whitespace-nowrap`}>
                            {formatVNDMasked(boq.paidOrDepositedVnd, isPrivacyMode)}
                          </td>
                          <td className={`${densityConfig.cellPaddingClass} text-right font-semibold text-amber-700 dark:text-amber-300 whitespace-nowrap`}>
                            {formatVNDMasked(boq.remainingToPayVnd, isPrivacyMode)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TABLE 12: SYNC OUTBOX INSPECTOR */}
          {activeCollection === "outbox" && (
            <div className="p-4 sm:p-5">
              <SyncOutboxInspector />
            </div>
          )}
        </div>
        {isPaginatedCollection && activeCollectionTotal > 0 && (
          <div className="px-4 py-2 border-t border-slate-100 dark:border-slate-800 empty:hidden">
            <TablePagination
              currentPage={adminPage}
              totalPages={adminTotalPages}
              totalItems={activeCollectionTotal}
              pageSize={adminPageSize}
              onPageChange={setAdminPage}
              onPageSizeChange={setAdminPageSize}
              accentTone="blue"
              itemLabel={activeCollectionItemLabel}
            />
          </div>
        )}
      </div>

      {/* Generic Record Editor Modal */}
      <MotionDialog
        isOpen={Boolean(modal)}
        onClose={() => setModal(null)}
        zIndexClass="z-[60]"
        ariaLabelledBy="data-admin-record-modal-title"
        panelClassName="w-full max-w-md max-h-[90dvh] overflow-y-auto bg-white dark:bg-slate-900 rounded-2xl shadow-2xl p-5 sm:p-6 border border-[#DCE4EE] dark:border-slate-800 space-y-4"
      >
        {modal && (
          <>
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <h3 id="data-admin-record-modal-title" className="text-base font-bold text-[#172B4D] dark:text-slate-100">
                {modal.item ? "Chỉnh sửa bản ghi" : "Thêm bản ghi mới"}
              </h3>
              <button
                type="button"
                onClick={() => setModal(null)}
                aria-label="Đóng hộp thoại bản ghi"
                className="min-w-[36px] min-h-[36px] text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg p-1 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveModal} className="space-y-3">
              {modalError && (
                <div
                  role="alert"
                  className="px-3 py-2 rounded-lg bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/30 text-rose-700 dark:text-rose-300 text-xs font-bold"
                >
                  {modalError}
                </div>
              )}
              {modal.kind === "budget" && (
                <>
                  <div>
                    <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Danh mục chi</label>
                    <select
                      disabled={Boolean(modal.item)}
                      value={fCategoryId}
                      onChange={(e) => setFCategoryId(e.target.value)}
                      className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100"
                    >
                      {categories
                        .filter((c) => c.type === "EXPENSE")
                        .map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Tháng áp dụng</label>
                    <input
                      type="month"
                      disabled={Boolean(modal.item)}
                      value={fMonth}
                      onChange={(e) => setFMonth(e.target.value)}
                      className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-xs font-bold text-slate-800 dark:text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Hạn mức (VND)</label>
                    <input
                      type="text"
                      required
                      value={fAmount}
                      onChange={(e) => setFAmount(formatMoneyInput(e.target.value))}
                      className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-sm font-black text-slate-800 dark:text-slate-100"
                    />
                  </div>
                </>
              )}

              {modal.kind === "goal" && (
                <>
                  <div>
                    <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Tên mục tiêu</label>
                    <input
                      type="text"
                      required
                      value={fName}
                      onChange={(e) => setFName(e.target.value)}
                      className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-sm font-semibold text-slate-800 dark:text-slate-100"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Số tiền mục tiêu</label>
                      <input
                        type="text"
                        required
                        value={fAmount}
                        onChange={(e) => setFAmount(formatMoneyInput(e.target.value))}
                        className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-sm font-bold text-slate-800 dark:text-slate-100"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Đã tích lũy</label>
                      <input
                        type="text"
                        value={fAmount2}
                        onChange={(e) => setFAmount2(formatMoneyInput(e.target.value))}
                        className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-sm font-bold text-slate-800 dark:text-slate-100"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Hạn mục tiêu</label>
                    <input
                      type="date"
                      value={fDate1}
                      onChange={(e) => setFDate1(e.target.value)}
                      className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100"
                    />
                  </div>
                </>
              )}

              {modal.kind === "debt" && (
                <>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setFType("BORROW")}
                      className={`py-2 rounded-lg text-xs font-bold border cursor-pointer ${
                        fType === "BORROW" ? "bg-rose-600 text-white border-rose-600" : "bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700"
                      }`}
                    >
                      Đi vay
                    </button>
                    <button
                      type="button"
                      onClick={() => setFType("LEND")}
                      className={`py-2 rounded-lg text-xs font-bold border cursor-pointer ${
                        fType === "LEND" ? "bg-blue-600 text-white border-blue-600" : "bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700"
                      }`}
                    >
                      Cho vay
                    </button>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Tên khoản nợ</label>
                    <input
                      type="text"
                      required
                      value={fName}
                      onChange={(e) => setFName(e.target.value)}
                      className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-sm font-semibold text-slate-800 dark:text-slate-100"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Tổng gốc (VND)</label>
                      <input
                        type="text"
                        required
                        value={fAmount}
                        onChange={(e) => setFAmount(formatMoneyInput(e.target.value))}
                        className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-sm font-bold text-slate-800 dark:text-slate-100"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Đã trả/thu</label>
                      <input
                        type="text"
                        value={fAmount2}
                        onChange={(e) => setFAmount2(formatMoneyInput(e.target.value))}
                        className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-sm font-bold text-slate-800 dark:text-slate-100"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Lãi %</label>
                      <input
                        type="number"
                        step="0.1"
                        value={fNumber1}
                        onChange={(e) => setFNumber1(e.target.value)}
                        className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2 py-2 text-xs font-bold text-slate-800 dark:text-slate-100"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Ngày vay</label>
                      <input
                        type="date"
                        value={fDate1}
                        onChange={(e) => setFDate1(e.target.value)}
                        className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Đáo hạn</label>
                      <input
                        type="date"
                        value={fDate2}
                        onChange={(e) => setFDate2(e.target.value)}
                        className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100"
                      />
                    </div>
                  </div>
                </>
              )}

              {modal.kind === "investment" && (
                <>
                  <div>
                    <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Tên tài sản đầu tư</label>
                    <input
                      type="text"
                      required
                      value={fName}
                      onChange={(e) => setFName(e.target.value)}
                      className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-sm font-semibold text-slate-800 dark:text-slate-100"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Loại</label>
                      <select
                        value={fType}
                        onChange={(e) => setFType(e.target.value)}
                        className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100"
                      >
                        <option value="GOLD">Vàng</option>
                        <option value="SAVINGS">Tiết kiệm</option>
                        <option value="STOCK">Chứng khoán</option>
                        <option value="OTHER">Khác</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Ngày bắt đầu</label>
                      <input
                        type="date"
                        value={fDate1}
                        onChange={(e) => setFDate1(e.target.value)}
                        className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Vốn gốc (VND)</label>
                      <input
                        type="text"
                        required
                        value={fAmount}
                        onChange={(e) => setFAmount(formatMoneyInput(e.target.value))}
                        className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-sm font-bold text-slate-800 dark:text-slate-100"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Giá trị hiện tại</label>
                      <input
                        type="text"
                        value={fAmount2}
                        onChange={(e) => setFAmount2(formatMoneyInput(e.target.value))}
                        className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-sm font-bold text-blue-700 dark:text-blue-400"
                      />
                    </div>
                  </div>
                </>
              )}

              {modal.kind === "account" && (
                <>
                  <div>
                    <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Tên tài khoản / Ví</label>
                    <input
                      type="text"
                      required
                      value={fName}
                      onChange={(e) => setFName(e.target.value)}
                      className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-sm font-semibold text-slate-800 dark:text-slate-100"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Loại</label>
                      <select
                        disabled={Boolean(modal.item)}
                        value={fType}
                        onChange={(e) => setFType(e.target.value)}
                        className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100"
                      >
                        <option value="BANK">BANK</option>
                        <option value="CREDIT_CARD">CREDIT_CARD</option>
                        <option value="CASH">CASH</option>
                        <option value="E_WALLET">E_WALLET</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Chủ sở hữu</label>
                      <select
                        value={fMemberId}
                        onChange={(e) => setFMemberId(e.target.value as FamilyMember)}
                        className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100"
                      >
                        <option value="HUSBAND">{settings.husbandName}</option>
                        <option value="WIFE">{settings.wifeName}</option>
                        <option value="SHARED">Quỹ chung</option>
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                      Số dư đầu kỳ (VND, có thể nhập số âm với nợ đầu kỳ)
                    </label>
                    <input
                      type="text"
                      value={fAmount}
                      onChange={(e) => setFAmount(formatSignedMoneyInput(e.target.value))}
                      className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-sm font-bold text-slate-800 dark:text-slate-100"
                    />
                  </div>
                  {fType === "CREDIT_CARD" && (
                    <div className="grid grid-cols-3 gap-2">
                      <div>
                        <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Hạn mức</label>
                        <input
                          type="text"
                          value={fAmount2}
                          onChange={(e) => setFAmount2(formatMoneyInput(e.target.value))}
                          className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2 py-2 text-xs font-bold text-slate-800 dark:text-slate-100"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Sao kê</label>
                        <input
                          type="number"
                          min={1}
                          max={28}
                          value={fNumber1}
                          onChange={(e) => setFNumber1(e.target.value)}
                          className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2 py-2 text-xs font-bold text-slate-800 dark:text-slate-100"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Đáo hạn</label>
                        <input
                          type="number"
                          min={1}
                          max={28}
                          value={fNumber2}
                          onChange={(e) => setFNumber2(e.target.value)}
                          className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2 py-2 text-xs font-bold text-slate-800 dark:text-slate-100"
                        />
                      </div>
                    </div>
                  )}
                </>
              )}

              {modal.kind === "category" && (
                <>
                  <div>
                    <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Tên danh mục</label>
                    <input
                      type="text"
                      required
                      value={fName}
                      onChange={(e) => setFName(e.target.value)}
                      className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-sm font-semibold text-slate-800 dark:text-slate-100"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Loại</label>
                      <select
                        value={fType}
                        onChange={(e) => setFType(e.target.value)}
                        className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100"
                      >
                        <option value="EXPENSE">EXPENSE</option>
                        <option value="INCOME">INCOME</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Màu hiển thị</label>
                      <input
                        type="color"
                        value={fColor}
                        onChange={(e) => setFColor(e.target.value)}
                        className="w-full h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent cursor-pointer"
                      />
                    </div>
                  </div>
                </>
              )}

              {modal.kind === "recurring" && (
                <>
                  <div>
                    <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Tên quy tắc</label>
                    <input
                      type="text"
                      required
                      value={fName}
                      onChange={(e) => setFName(e.target.value)}
                      className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-sm font-semibold text-slate-800 dark:text-slate-100"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Số tiền</label>
                      <input
                        type="text"
                        required
                        value={fAmount}
                        onChange={(e) => setFAmount(formatMoneyInput(e.target.value))}
                        className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-sm font-bold text-slate-800 dark:text-slate-100"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Ngày trong tháng</label>
                      <input
                        type="number"
                        min={1}
                        max={28}
                        value={fNumber1}
                        onChange={(e) => setFNumber1(e.target.value)}
                        className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-sm font-bold text-slate-800 dark:text-slate-100"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Loại</label>
                      <select
                        value={fType}
                        onChange={(e) => setFType(e.target.value)}
                        className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100"
                      >
                        <option value="EXPENSE">EXPENSE</option>
                        <option value="INCOME">INCOME</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Tài khoản</label>
                      <select
                        value={fAccountId}
                        onChange={(e) => setFAccountId(e.target.value)}
                        className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100"
                      >
                        {accounts.map((a) => (
                          <option key={a.id} value={a.id}>
                            {a.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <label className="flex items-center gap-2.5 p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={fAutoPost}
                      onChange={(e) => setFAutoPost(e.target.checked)}
                      className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                    />
                    <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                      Tự động ghi sổ khi đến ngày định kỳ hàng tháng
                    </span>
                  </label>
                </>
              )}

              <ModalFooter
                onCancel={() => setModal(null)}
                confirmLabel="Lưu bản ghi"
                tone="primary"
                fullWidthOnMobile
              />
            </form>
          </>
        )}
      </MotionDialog>

      {/* Pay/Collect Debt Modal */}
      <MotionDialog
        isOpen={Boolean(payDebtTarget)}
        onClose={() => {
          setPayDebtError(null);
          setPayDebtTarget(null);
        }}
        zIndexClass="z-[60]"
        ariaLabelledBy="data-admin-pay-debt-title"
        panelClassName="w-full max-w-sm bg-white dark:bg-slate-900 rounded-2xl p-5 sm:p-6 border border-[#DCE4EE] dark:border-slate-800 shadow-2xl space-y-3"
      >
        {payDebtTarget && (
          <>
            <h3 id="data-admin-pay-debt-title" className="text-sm font-bold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
              <Coins className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <span>{payDebtTarget.type === "LEND" ? "Thu nợ" : "Trả nợ"}: {payDebtTarget.name}</span>
            </h3>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setPayDebtError(null);
                const amt = parseMoney(payDebtAmt);
                if (amt <= 0) {
                  setPayDebtError("Số tiền thu/trả nợ phải lớn hơn 0.");
                  return;
                }
                payDebt(payDebtTarget.id, amt, payDebtAccId || undefined);
                flashToast("Đã cập nhật sổ nợ & sổ giao dịch.");
                setPayDebtTarget(null);
              }}
              className="space-y-3"
            >
              {payDebtError && (
                <div
                  role="alert"
                  className="px-3 py-2 rounded-lg bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/30 text-rose-700 dark:text-rose-300 text-xs font-bold"
                >
                  {payDebtError}
                </div>
              )}
              <input
                type="text"
                autoFocus
                required
                value={payDebtAmt}
                onChange={(e) => setPayDebtAmt(formatMoneyInput(e.target.value))}
                placeholder="Số tiền VND"
                className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-sm font-bold tabular-nums text-slate-800 dark:text-slate-100"
              />
              <select
                value={payDebtAccId}
                onChange={(e) => setPayDebtAccId(e.target.value)}
                className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100"
              >
                <option value="">Chỉ cập nhật sổ nợ</option>
                {accounts
                  .filter((a) => a.type !== "CREDIT_CARD")
                  .map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
              </select>
              <ModalFooter
                onCancel={() => {
                  setPayDebtError(null);
                  setPayDebtTarget(null);
                }}
                confirmLabel="Xác nhận"
                tone="emerald"
                fullWidthOnMobile
              />
            </form>
          </>
        )}
      </MotionDialog>

      <TransactionFormModal
        isOpen={isTxModalOpen}
        onClose={() => {
          setIsTxModalOpen(false);
          setEditingTx(null);
        }}
        editTransaction={editingTx}
      />

      <GoalDepositSheet
        goal={depositGoal}
        isOpen={depositGoal !== null}
        onClose={() => setDepositGoal(null)}
      />

      <ConfirmDialog
        isOpen={pendingDelete !== null}
        title="Xác nhận xóa bản ghi?"
        message={pendingDelete?.label || ""}
        confirmLabel="Xóa ngay"
        cancelLabel="Hủy"
        isDanger={true}
        onConfirm={() => {
          const target = pendingDelete;
          setPendingDelete(null);
          if (!target) return;
          if (
            target.requireStepUp &&
            settings.requireAuthForDangerActions &&
            hasPasscodeProtection
          ) {
            setPendingStepUpAction({
              title: "Xác thực xóa hàng loạt",
              description: target.label,
              onVerified: target.onConfirm,
            });
          } else {
            target.onConfirm();
          }
        }}
        onCancel={() => setPendingDelete(null)}
      />

      <StepUpAuthModal
        isOpen={pendingStepUpAction !== null}
        title={pendingStepUpAction?.title || "Xác thực thao tác"}
        description={pendingStepUpAction?.description || ""}
        onVerified={() => {
          const act = pendingStepUpAction;
          setPendingStepUpAction(null);
          act?.onVerified();
        }}
        onCancel={() => setPendingStepUpAction(null)}
      />
    </div>
  );
}
