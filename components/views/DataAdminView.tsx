"use client";

import React, { useState, useMemo, useEffect, useRef } from "react";
import {
  Database,
  ShieldCheck,
  AlertTriangle,
  Plus,
  Trash2,
  Search,
  Download,
  Copy,
  CheckCircle2,
  X,
} from "lucide-react";
import {
  useFinanceAnalytics,
  useFinanceCloud,
  useFinanceEcosystem,
  useFinanceLedger,
  useFinanceShell,
} from "@/context/FinanceContext";
import {
  AccountType,
  DataAdminCollectionKey,
  DebtItem,
  DebtType,
  ExpenseScope,
  FamilyMember,
  InvestmentType,
  SavingsGoal,
  Transaction,
  TransactionType,
} from "@/types/finance";
import { formatVNDMasked, getCurrentMonthKey, getMonthDisplayLabel } from "@/lib/formatters";
import { calculateLedgerIntegrity, shiftMonthKey } from "@/lib/financeEngine";
import { computeGoldPortfolioMetrics, verifyGoldPortfolioIntegrity } from "@/lib/goldEngine";
import { generateMortgageSchedule } from "@/lib/mortgageEngine";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { StepUpAuthModal } from "@/components/auth/StepUpAuthModal";
import { TransactionFormModal } from "@/components/transactions/TransactionFormModal";
import { GoalDepositSheet } from "@/components/mobile/sheets/GoalDepositSheet";
import { DataAdminFinancePlanTables } from "@/components/data-admin/DataAdminFinancePlanTables";
import { DataAdminTransactionTable } from "@/components/data-admin/DataAdminTransactionTable";
import { DataAdminCoreRegistryTables } from "@/components/data-admin/DataAdminCoreRegistryTables";
import { DataAdminEcosystemTables } from "@/components/data-admin/DataAdminEcosystemTables";
import { DataAdminModalMode, DataAdminModals } from "@/components/data-admin/DataAdminModals";
import {
  TableDisplayOptionsPopover,
  TablePagination,
  useSavedCellFlash,
  useTableDensity,
  useTablePagination,
} from "@/components/common/table";

export type CollectionKey = DataAdminCollectionKey;

type ModalMode = DataAdminModalMode;

export interface DataAdminViewProps {
  initialCollection?: CollectionKey;
  embeddedMode?: boolean;
}

export function DataAdminView({
  initialCollection,
  embeddedMode = false,
}: DataAdminViewProps = {}) {
  const {
    isPrivacyMode,
    hasPasscodeProtection,
    switchSubApp,
    closeSystemHub,
  } = useFinanceShell();
  const { outboxEntries } = useFinanceCloud();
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
    settings,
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
  } = useFinanceLedger();
  const { skyoneLoan, goldPortfolio, interiorStudio } = useFinanceEcosystem();
  const { getCategoryById, getAccountById } = useFinanceAnalytics();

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
          {/* TABLES 1-4: BUDGETS, GOALS, DEBTS, INVESTMENTS */}
          {(activeCollection === "budgets" ||
            activeCollection === "goals" ||
            activeCollection === "debts" ||
            activeCollection === "investments") && (
            <DataAdminFinancePlanTables
              activeCollection={activeCollection}
              search={search}
              isCollectionFiltered={isCollectionFiltered}
              isPrivacyMode={isPrivacyMode}
              budgetMonthFilter={budgetMonthFilter}
              densityConfig={densityConfig}
              accounts={accounts}
              spentByCatInMonth={spentByCatInMonth}
              filteredBudgets={filteredBudgets}
              pagedBudgets={pagedBudgets}
              filteredGoals={filteredGoals}
              pagedGoals={pagedGoals}
              filteredDebts={filteredDebts}
              pagedDebts={pagedDebts}
              filteredInvestments={filteredInvestments}
              pagedInvestments={pagedInvestments}
              getCategoryById={getCategoryById}
              onResetCollectionFilters={handleResetCollectionFilters}
              onCreatePrimary={handleCreatePrimary}
              onOpenModal={openModal}
              onSetDepositGoal={setDepositGoal}
              onStartPayDebt={(debt, defaultAccountId) => {
                setPayDebtTarget(debt);
                setPayDebtAmt("");
                setPayDebtAccId(defaultAccountId);
                setPayDebtError(null);
              }}
              onSetPendingDelete={(payload) => setPendingDelete(payload)}
              onFlashToast={flashToast}
              triggerAdminFlash={triggerAdminFlash}
              isAdminFlashed={isAdminFlashed}
              setCategoryBudget={setCategoryBudget}
              deleteBudget={deleteBudget}
              updateGoal={updateGoal}
              deleteGoal={deleteGoal}
              deleteDebt={deleteDebt}
              updateInvestment={updateInvestment}
              deleteInvestment={deleteInvestment}
            />
          )}

          {/* TABLE 5: TRANSACTIONS */}
          {activeCollection === "transactions" && (
            <DataAdminTransactionTable
              search={search}
              isCollectionFiltered={isCollectionFiltered}
              isPrivacyMode={isPrivacyMode}
              densityConfig={densityConfig}
              categories={categories}
              accounts={accounts}
              settings={settings}
              filteredTxRows={filteredTxRows}
              pagedTxRows={pagedTxRows}
              selectedTxIds={selectedTxIds}
              setSelectedTxIds={setSelectedTxIds}
              getCategoryById={getCategoryById}
              getAccountById={getAccountById}
              onResetCollectionFilters={handleResetCollectionFilters}
              onCreatePrimary={handleCreatePrimary}
              onEditTransaction={(tx) => {
                setEditingTx(tx);
                setIsTxModalOpen(true);
              }}
              onSetPendingDelete={(payload) => setPendingDelete(payload)}
              onFlashToast={flashToast}
              addTransaction={addTransaction}
              deleteTransaction={deleteTransaction}
            />
          )}

          {/* TABLES 6-8: ACCOUNTS, CATEGORIES, RECURRING RULES */}
          {(activeCollection === "accounts" ||
            activeCollection === "categories" ||
            activeCollection === "recurringRules") && (
            <DataAdminCoreRegistryTables
              activeCollection={activeCollection}
              search={search}
              isCollectionFiltered={isCollectionFiltered}
              isPrivacyMode={isPrivacyMode}
              budgetMonthFilter={budgetMonthFilter}
              settings={settings}
              densityConfig={densityConfig}
              filteredAccounts={filteredAccounts}
              pagedAccounts={pagedAccounts}
              filteredCategories={filteredCategories}
              pagedCategories={pagedCategories}
              filteredRules={filteredRules}
              pagedRules={pagedRules}
              onResetCollectionFilters={handleResetCollectionFilters}
              onCreatePrimary={handleCreatePrimary}
              onOpenModal={openModal}
              onSetPendingDelete={(payload) => setPendingDelete(payload)}
              onSetActionError={setActionError}
              onFlashToast={flashToast}
              deleteAccount={deleteAccount}
              deleteCategory={deleteCategory}
              updateRecurringRule={updateRecurringRule}
              addRecurringRule={addRecurringRule}
              deleteRecurringRule={deleteRecurringRule}
              applyRecurringRule={applyRecurringRule}
            />
          )}

          {/* TABLES 9-12: SKYONE, GOLD, INTERIOR & SYNC OUTBOX */}
          {(activeCollection === "skyone" ||
            activeCollection === "gold" ||
            activeCollection === "interior" ||
            activeCollection === "outbox") && (
            <DataAdminEcosystemTables
              activeCollection={activeCollection}
              search={search}
              isPrivacyMode={isPrivacyMode}
              densityConfig={densityConfig}
              skyoneLoan={skyoneLoan}
              skyoneSummary={skyoneSummary}
              goldPortfolio={goldPortfolio}
              goldMetrics={goldMetrics}
              goldIntegrity={goldIntegrity}
              interiorStudio={interiorStudio}
              closeSystemHub={closeSystemHub}
              switchSubApp={switchSubApp}
            />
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

      <DataAdminModals
        modal={modal}
        onCloseModal={() => setModal(null)}
        modalError={modalError}
        onSubmitModal={handleSaveModal}
        categories={categories}
        accounts={accounts}
        settings={settings}
        fName={fName}
        onChangeFName={setFName}
        fAmount={fAmount}
        onChangeFAmount={setFAmount}
        fAmount2={fAmount2}
        onChangeFAmount2={setFAmount2}
        fMonth={fMonth}
        onChangeFMonth={setFMonth}
        fCategoryId={fCategoryId}
        onChangeFCategoryId={setFCategoryId}
        fAccountId={fAccountId}
        onChangeFAccountId={setFAccountId}
        fMemberId={fMemberId}
        onChangeFMemberId={setFMemberId}
        fType={fType}
        onChangeFType={setFType}
        fDate1={fDate1}
        onChangeFDate1={setFDate1}
        fDate2={fDate2}
        onChangeFDate2={setFDate2}
        fNumber1={fNumber1}
        onChangeFNumber1={setFNumber1}
        fNumber2={fNumber2}
        onChangeFNumber2={setFNumber2}
        fColor={fColor}
        onChangeFColor={setFColor}
        fAutoPost={fAutoPost}
        onChangeFAutoPost={setFAutoPost}
        formatMoneyInput={formatMoneyInput}
        formatSignedMoneyInput={formatSignedMoneyInput}
        payDebtTarget={payDebtTarget}
        onClosePayDebtModal={() => {
          setPayDebtError(null);
          setPayDebtTarget(null);
        }}
        payDebtAmt={payDebtAmt}
        onChangePayDebtAmt={setPayDebtAmt}
        payDebtAccId={payDebtAccId}
        onChangePayDebtAccId={setPayDebtAccId}
        payDebtError={payDebtError}
        onSubmitPayDebt={(e) => {
          e.preventDefault();
          if (!payDebtTarget) return;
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
      />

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
