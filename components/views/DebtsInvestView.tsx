"use client";

import React, { useState, useMemo, useRef, useEffect } from "react";
import { Plus, Trash2, Pencil, X, Copy, ClipboardCopy, CheckCircle2, Search, Download } from "lucide-react";
import { useFinance } from "@/context/FinanceContext";
import { DebtItem, DebtType, FamilyMember, InvestmentItem, InvestmentType } from "@/types/finance";
import { formatVNDMasked, formatDateVN } from "@/lib/formatters";
import { copyTextToClipboard } from "@/lib/rowClipboard";
import { getScopedStorageKey } from "@/lib/storage";
import { downloadUtf8Csv } from "@/lib/tableCsv";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { MotionDialog } from "@/components/common/MotionPrimitives";
import {
  ActiveFilterChipItem,
  ActiveFilterChips,
  ColumnVisibilityMenu,
  createSavedFlashKey,
  DensitySwitcher,
  HighlightText,
  InlineEditableCell,
  QuickStatusTabs,
  RowActionMenu,
  SortableHeaderCell,
  SortDirection,
  TableColumnToggleItem,
  TableEmptyState,
  TablePagination,
  TableShortcutsHelp,
  TableStickyFooter,
  useSavedCellFlash,
  useTableDensity,
  useTableKeyboardNavigation,
  useTablePagination,
} from "@/components/common/table";

type DebtColumnId =
  | "type"
  | "name"
  | "totalAmount"
  | "remaining"
  | "dueDate"
  | "interestRate"
  | "status";

type InvestColumnId =
  | "name"
  | "type"
  | "amount"
  | "currentValue"
  | "roi"
  | "startDate"
  | "status";

const DEBTS_COLS_STORAGE_KEY = "HOME_MONI_TABLE_COLS_V2::debts";
const INVEST_COLS_STORAGE_KEY = "HOME_MONI_TABLE_COLS_V2::investments";

const DEFAULT_DEBT_COLUMNS: TableColumnToggleItem[] = [
  { id: "type", label: "Phân loại", visible: true, hideable: true },
  { id: "name", label: "Tên khoản nợ", visible: true, hideable: false },
  { id: "totalAmount", label: "Tổng giá trị", visible: true, hideable: true },
  { id: "remaining", label: "Còn lại & Tiến độ", visible: true, hideable: true },
  { id: "dueDate", label: "Đáo hạn", visible: true, hideable: true },
  { id: "interestRate", label: "Lãi suất", visible: true, hideable: true },
  { id: "status", label: "Trạng thái", visible: true, hideable: true },
];

const DEFAULT_INVEST_COLUMNS: TableColumnToggleItem[] = [
  { id: "name", label: "Tên khoản đầu tư", visible: true, hideable: false },
  { id: "type", label: "Loại", visible: true, hideable: true },
  { id: "amount", label: "Số vốn gốc", visible: true, hideable: true },
  { id: "currentValue", label: "Giá trị hiện tại", visible: true, hideable: true },
  { id: "roi", label: "ROI thực tế", visible: true, hideable: true },
  { id: "startDate", label: "Ngày bắt đầu", visible: true, hideable: true },
  { id: "status", label: "Trạng thái", visible: true, hideable: true },
];

function readStoredCols<T extends string>(
  storageKey: string,
  defaults: Record<T, boolean>,
  requiredKey: T
): Record<T, boolean> {
  if (typeof window === "undefined") return defaults;
  try {
    const key = getScopedStorageKey(storageKey) || storageKey;
    const raw = window.localStorage.getItem(key);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<Record<T, boolean>>;
    const next = { ...defaults };
    for (const k of Object.keys(defaults) as T[]) {
      if (k === requiredKey) {
        next[k] = true;
      } else if (typeof parsed[k] === "boolean") {
        next[k] = parsed[k] as boolean;
      }
    }
    return next;
  } catch {
    return defaults;
  }
}

export function DebtsInvestView() {
  const {
    debts,
    investments,
    accounts,
    isPrivacyMode,
    settings,
    addDebt,
    updateDebt,
    payDebt,
    deleteDebt,
    addInvestment,
    updateInvestment,
    deleteInvestment,
  } = useFinance();

  const [isDebtModalOpen, setIsDebtModalOpen] = useState(false);
  const [editingDebt, setEditingDebt] = useState<DebtItem | null>(null);
  const [isInvestModalOpen, setIsInvestModalOpen] = useState(false);
  const [editingInvest, setEditingInvest] = useState<InvestmentItem | null>(null);
  const [payTargetDebt, setPayTargetDebt] = useState<DebtItem | null>(null);
  const [payAmount, setPayAmount] = useState("");
  const [paySourceAccountId, setPaySourceAccountId] = useState("");
  const [deleteDebtId, setDeleteDebtId] = useState<string | null>(null);
  const [deleteInvestId, setDeleteInvestId] = useState<string | null>(null);

  // Debt Form
  const [debtName, setDebtName] = useState("");
  const [debtType, setDebtType] = useState<DebtType>("BORROW");
  const [debtMemberId, setDebtMemberId] = useState<FamilyMember>("SHARED");
  const [debtTotal, setDebtTotal] = useState("");
  const [debtInterest, setDebtInterest] = useState("0");
  const [debtStartDate, setDebtStartDate] = useState("");
  const [debtDueDate, setDebtDueDate] = useState("");

  // Investment Form
  const [invName, setInvName] = useState("");
  const [invType, setInvType] = useState<InvestmentType>("SAVINGS");
  const [invMemberId, setInvMemberId] = useState<FamilyMember>("SHARED");
  const [invAmount, setInvAmount] = useState("");
  const [invCurrentValue, setInvCurrentValue] = useState("");
  const [invProfit, setInvProfit] = useState("6.5");
  const [invStartDate, setInvStartDate] = useState("");

  const debtTotals = useMemo(() => {
    const borrowRemaining = debts
      .filter((d) => d.type !== "LEND" && d.status === "ACTIVE")
      .reduce((s, d) => s + Math.max(0, d.totalAmount - d.paidAmount), 0);
    const lendRemaining = debts
      .filter((d) => d.type === "LEND" && d.status === "ACTIVE")
      .reduce((s, d) => s + Math.max(0, d.totalAmount - d.paidAmount), 0);
    const totalPaid = debts.reduce((sum, d) => sum + d.paidAmount, 0);
    return { borrowRemaining, lendRemaining, totalPaid };
  }, [debts]);

  const [debtFormError, setDebtFormError] = useState<string | null>(null);
  const [investFormError, setInvestFormError] = useState<string | null>(null);
  const [payFormError, setPayFormError] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);
  const [isDebtShortcutsOpen, setIsDebtShortcutsOpen] = useState(false);
  const debtSearchInputRef = useRef<HTMLInputElement>(null);
  const noticeTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (noticeTimerRef.current !== null) {
        window.clearTimeout(noticeTimerRef.current);
      }
    };
  }, []);

  const flashNotice = (msg: string) => {
    setNoticeMsg(msg);
    if (noticeTimerRef.current !== null) {
      window.clearTimeout(noticeTimerRef.current);
    }
    noticeTimerRef.current = window.setTimeout(() => {
      setNoticeMsg(null);
      noticeTimerRef.current = null;
    }, 3000);
  };

  const investTotals = useMemo(() => {
    const active = investments.filter((i) => i.status === "ACTIVE");
    const totalInvested = active.reduce((sum, i) => sum + i.amount, 0);
    const totalMarketValue = active.reduce((sum, i) => sum + (i.currentValue ?? i.amount), 0);
    const totalGain = totalMarketValue - totalInvested;
    const roiPct = totalInvested > 0 ? Math.round((totalGain / totalInvested) * 1000) / 10 : 0;
    return { totalInvested, totalMarketValue, totalGain, roiPct };
  }, [investments]);

  type DebtSortField = "name" | "totalAmount" | "remaining" | "dueDate" | "interestRate";
  type InvestSortField = "name" | "amount" | "currentValue" | "roi" | "startDate";

  const { density, setDensity, config: densityConfig } = useTableDensity("debts_invest");
  const { triggerFlash: triggerInvestFlash, isFlashed: isInvestFlashed } = useSavedCellFlash();

  const [debtQuickTab, setDebtQuickTab] = useState<"ALL" | "BORROW" | "LEND" | "PAID">("ALL");
  const [debtSearch, setDebtSearch] = useState("");
  const [debtSortField, setDebtSortField] = useState<DebtSortField>("dueDate");
  const [debtSortDir, setDebtSortDir] = useState<SortDirection>("asc");
  const [debtColVisibility, setDebtColVisibility] = useState<Record<DebtColumnId, boolean>>(() =>
    readStoredCols<DebtColumnId>(
      DEBTS_COLS_STORAGE_KEY,
      {
        type: true,
        name: true,
        totalAmount: true,
        remaining: true,
        dueDate: true,
        interestRate: true,
        status: true,
      },
      "name"
    )
  );

  const [investQuickTab, setInvestQuickTab] = useState<"ALL" | "ACTIVE" | "CLOSED">("ALL");
  const [investSearch, setInvestSearch] = useState("");
  const [investSortField, setInvestSortField] = useState<InvestSortField>("startDate");
  const [investSortDir, setInvestSortDir] = useState<SortDirection>("desc");
  const [investColVisibility, setInvestColVisibility] = useState<Record<InvestColumnId, boolean>>(
    () =>
      readStoredCols<InvestColumnId>(
        INVEST_COLS_STORAGE_KEY,
        {
          name: true,
          type: true,
          amount: true,
          currentValue: true,
          roi: true,
          startDate: true,
          status: true,
        },
        "name"
      )
  );

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const key = getScopedStorageKey(DEBTS_COLS_STORAGE_KEY) || DEBTS_COLS_STORAGE_KEY;
      window.localStorage.setItem(key, JSON.stringify(debtColVisibility));
    } catch {
      // Ignore quota errors
    }
  }, [debtColVisibility]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const key = getScopedStorageKey(INVEST_COLS_STORAGE_KEY) || INVEST_COLS_STORAGE_KEY;
      window.localStorage.setItem(key, JSON.stringify(investColVisibility));
    } catch {
      // Ignore quota errors
    }
  }, [investColVisibility]);

  const debtColumnToggleItems = useMemo<TableColumnToggleItem[]>(
    () =>
      DEFAULT_DEBT_COLUMNS.map((c) => ({
        ...c,
        visible: debtColVisibility[c.id as DebtColumnId] ?? true,
      })),
    [debtColVisibility]
  );

  const investColumnToggleItems = useMemo<TableColumnToggleItem[]>(
    () =>
      DEFAULT_INVEST_COLUMNS.map((c) => ({
        ...c,
        visible: investColVisibility[c.id as InvestColumnId] ?? true,
      })),
    [investColVisibility]
  );

  const handleToggleDebtCol = (colId: string) => {
    const id = colId as DebtColumnId;
    if (id === "name") return;
    setDebtColVisibility((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleResetDebtCols = () => {
    setDebtColVisibility({
      type: true,
      name: true,
      totalAmount: true,
      remaining: true,
      dueDate: true,
      interestRate: true,
      status: true,
    });
  };

  const handleToggleInvestCol = (colId: string) => {
    const id = colId as InvestColumnId;
    if (id === "name") return;
    setInvestColVisibility((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleResetInvestCols = () => {
    setInvestColVisibility({
      name: true,
      type: true,
      amount: true,
      currentValue: true,
      roi: true,
      startDate: true,
      status: true,
    });
  };

  const debtTotalCols =
    (["type", "name", "totalAmount", "remaining", "dueDate", "interestRate", "status"] as DebtColumnId[]).filter(
      (c) => debtColVisibility[c]
    ).length + 1;
  const debtLeadingColSpan = (debtColVisibility.type ? 1 : 0) + 1;
  const debtTrailingColSpan =
    (debtColVisibility.dueDate ? 1 : 0) +
    (debtColVisibility.interestRate ? 1 : 0) +
    (debtColVisibility.status ? 1 : 0) +
    1;

  const investTotalCols =
    (["name", "type", "amount", "currentValue", "roi", "startDate", "status"] as InvestColumnId[]).filter(
      (c) => investColVisibility[c]
    ).length + 1;
  const investLeadingColSpan = 1 + (investColVisibility.type ? 1 : 0);
  const investTrailingColSpan =
    (investColVisibility.startDate ? 1 : 0) + (investColVisibility.status ? 1 : 0) + 1;

  const handleSortDebts = (field: DebtSortField) => {
    if (debtSortField === field) {
      setDebtSortDir((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setDebtSortField(field);
      setDebtSortDir(field === "name" || field === "dueDate" ? "asc" : "desc");
    }
    setDebtPage(1);
  };

  const handleSortInvestments = (field: InvestSortField) => {
    if (investSortField === field) {
      setInvestSortDir((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setInvestSortField(field);
      setInvestSortDir(field === "name" ? "asc" : "desc");
    }
    setInvestPage(1);
  };

  const debtTabCounts = useMemo(() => {
    const q = debtSearch.trim().toLowerCase();
    const counts = { ALL: 0, BORROW: 0, LEND: 0, PAID: 0 };
    for (const d of debts) {
      if (q) {
        const hay = `${d.name} ${d.type === "LEND" ? "cho vay" : "đi vay"}`.toLowerCase();
        if (!hay.includes(q)) continue;
      }
      counts.ALL += 1;
      const remaining = Math.max(0, d.totalAmount - d.paidAmount);
      const isPaid = d.status === "PAID" || remaining === 0;
      if (isPaid) {
        counts.PAID += 1;
      } else if (d.type === "LEND") {
        counts.LEND += 1;
      } else {
        counts.BORROW += 1;
      }
    }
    return counts;
  }, [debts, debtSearch]);

  const sortedDebts = useMemo(() => {
    const q = debtSearch.trim().toLowerCase();
    const filtered = debts.filter((d) => {
      const remaining = Math.max(0, d.totalAmount - d.paidAmount);
      const isPaid = d.status === "PAID" || remaining === 0;
      if (debtQuickTab === "PAID" && !isPaid) return false;
      if (debtQuickTab === "BORROW" && (isPaid || d.type === "LEND")) return false;
      if (debtQuickTab === "LEND" && (isPaid || d.type !== "LEND")) return false;
      if (q) {
        const hay = `${d.name} ${d.type === "LEND" ? "cho vay" : "đi vay"}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const dir = debtSortDir === "asc" ? 1 : -1;
    return [...filtered].sort((a, b) => {
      let cmp = 0;
      if (debtSortField === "name") {
        cmp = a.name.localeCompare(b.name, "vi");
      } else if (debtSortField === "totalAmount") {
        cmp = a.totalAmount - b.totalAmount;
      } else if (debtSortField === "remaining") {
        cmp = Math.max(0, a.totalAmount - a.paidAmount) - Math.max(0, b.totalAmount - b.paidAmount);
      } else if (debtSortField === "interestRate") {
        cmp = a.interestRate - b.interestRate;
      } else {
        cmp = (a.dueDate || "").localeCompare(b.dueDate || "");
      }
      if (cmp !== 0) return cmp * dir;
      return a.name.localeCompare(b.name, "vi");
    });
  }, [debts, debtQuickTab, debtSearch, debtSortField, debtSortDir]);

  const investTabCounts = useMemo(() => {
    const q = investSearch.trim().toLowerCase();
    const counts = { ALL: 0, ACTIVE: 0, CLOSED: 0 };
    for (const i of investments) {
      if (q) {
        const typeLabel =
          i.type === "GOLD"
            ? "vàng"
            : i.type === "SAVINGS"
            ? "tiết kiệm"
            : i.type === "STOCK"
            ? "chứng khoán"
            : "khác";
        if (!`${i.name} ${typeLabel}`.toLowerCase().includes(q)) continue;
      }
      counts.ALL += 1;
      if (i.status === "ACTIVE") counts.ACTIVE += 1;
      else counts.CLOSED += 1;
    }
    return counts;
  }, [investments, investSearch]);

  const sortedInvestments = useMemo(() => {
    const q = investSearch.trim().toLowerCase();
    const filtered = investments.filter((i) => {
      if (investQuickTab === "ACTIVE" && i.status !== "ACTIVE") return false;
      if (investQuickTab === "CLOSED" && i.status === "ACTIVE") return false;
      if (q) {
        const typeLabel =
          i.type === "GOLD"
            ? "vàng"
            : i.type === "SAVINGS"
            ? "tiết kiệm"
            : i.type === "STOCK"
            ? "chứng khoán"
            : "khác";
        if (!`${i.name} ${typeLabel}`.toLowerCase().includes(q)) return false;
      }
      return true;
    });

    const dir = investSortDir === "asc" ? 1 : -1;
    return [...filtered].sort((a, b) => {
      let cmp = 0;
      const curA = a.currentValue ?? a.amount;
      const curB = b.currentValue ?? b.amount;
      const roiA = a.amount > 0 ? (curA - a.amount) / a.amount : 0;
      const roiB = b.amount > 0 ? (curB - b.amount) / b.amount : 0;

      if (investSortField === "name") {
        cmp = a.name.localeCompare(b.name, "vi");
      } else if (investSortField === "amount") {
        cmp = a.amount - b.amount;
      } else if (investSortField === "currentValue") {
        cmp = curA - curB;
      } else if (investSortField === "roi") {
        cmp = roiA - roiB;
      } else {
        cmp = (a.startDate || "").localeCompare(b.startDate || "");
      }
      if (cmp !== 0) return cmp * dir;
      return a.name.localeCompare(b.name, "vi");
    });
  }, [investments, investQuickTab, investSearch, investSortField, investSortDir]);

  const {
    currentPage: debtPage,
    setCurrentPage: setDebtPage,
    pageSize: debtPageSize,
    setPageSize: setDebtPageSize,
    totalPages: debtTotalPages,
    startIndex: debtStartIndex,
    endIndex: debtEndIndex,
  } = useTablePagination("debts", sortedDebts.length, 25);

  const paginatedDebts = useMemo(
    () => sortedDebts.slice(debtStartIndex, debtEndIndex),
    [sortedDebts, debtStartIndex, debtEndIndex]
  );

  const {
    currentPage: investPage,
    setCurrentPage: setInvestPage,
    pageSize: investPageSize,
    setPageSize: setInvestPageSize,
    totalPages: investTotalPages,
    startIndex: investStartIndex,
    endIndex: investEndIndex,
  } = useTablePagination("investments", sortedInvestments.length, 25);

  const paginatedInvestments = useMemo(
    () => sortedInvestments.slice(investStartIndex, investEndIndex),
    [sortedInvestments, investStartIndex, investEndIndex]
  );

  const debtActiveChips = useMemo<ActiveFilterChipItem[]>(() => {
    const chips: ActiveFilterChipItem[] = [];
    const tabLabels: Record<typeof debtQuickTab, string> = {
      ALL: "Tất cả",
      BORROW: "Đi vay",
      LEND: "Cho vay",
      PAID: "Đã tất toán",
    };
    if (debtQuickTab !== "ALL") {
      chips.push({
        id: "tab",
        label: "Nhóm",
        value: tabLabels[debtQuickTab],
        onRemove: () => {
          setDebtQuickTab("ALL");
          setDebtPage(1);
        },
      });
    }
    if (debtSearch.trim()) {
      chips.push({
        id: "search",
        label: "Từ khóa",
        value: debtSearch.trim(),
        onRemove: () => {
          setDebtSearch("");
          setDebtPage(1);
        },
      });
    }
    return chips;
  }, [debtQuickTab, debtSearch, setDebtPage]);

  const investActiveChips = useMemo<ActiveFilterChipItem[]>(() => {
    const chips: ActiveFilterChipItem[] = [];
    if (investQuickTab !== "ALL") {
      chips.push({
        id: "tab",
        label: "Trạng thái",
        value: investQuickTab === "ACTIVE" ? "Đang đầu tư" : "Đã tất toán",
        onRemove: () => {
          setInvestQuickTab("ALL");
          setInvestPage(1);
        },
      });
    }
    if (investSearch.trim()) {
      chips.push({
        id: "search",
        label: "Từ khóa",
        value: investSearch.trim(),
        onRemove: () => {
          setInvestSearch("");
          setInvestPage(1);
        },
      });
    }
    return chips;
  }, [investQuickTab, investSearch, setInvestPage]);

  const handleResetDebtFilters = () => {
    setDebtQuickTab("ALL");
    setDebtSearch("");
    setDebtPage(1);
  };

  const handleResetInvestFilters = () => {
    setInvestQuickTab("ALL");
    setInvestSearch("");
    setInvestPage(1);
  };

  const allDebtSummary = useMemo(() => {
    const totalOriginal = sortedDebts.reduce((s, d) => s + d.totalAmount, 0);
    const totalRemaining = sortedDebts.reduce((s, d) => s + Math.max(0, d.totalAmount - d.paidAmount), 0);
    const totalPaid = sortedDebts.reduce((s, d) => s + d.paidAmount, 0);
    return { totalOriginal, totalRemaining, totalPaid };
  }, [sortedDebts]);

  const allInvestSummary = useMemo(() => {
    const totalPrincipal = sortedInvestments.reduce((s, i) => s + i.amount, 0);
    const totalCurrent = sortedInvestments.reduce((s, i) => s + (i.currentValue ?? i.amount), 0);
    const totalGain = totalCurrent - totalPrincipal;
    const totalRoiPct =
      totalPrincipal > 0 ? Math.round((totalGain / totalPrincipal) * 1000) / 10 : 0;
    return { totalPrincipal, totalCurrent, totalGain, totalRoiPct };
  }, [sortedInvestments]);

  const visibleDebtIds = useMemo(
    () => paginatedDebts.map((d) => d.id),
    [paginatedDebts]
  );

  const { focusedRowId: focusedDebtId } = useTableKeyboardNavigation({
    rowIds: visibleDebtIds,
    searchInputRef: debtSearchInputRef,
    onOpenRow: (id) => {
      const target = paginatedDebts.find((d) => d.id === id);
      if (target) handleOpenEditDebt(target);
    },
    onToggleShortcutsHelp: () => setIsDebtShortcutsOpen((prev) => !prev),
  });

  const handleExportDebtsCsv = () => {
    if (sortedDebts.length === 0) return;
    const headers = [
      "Mã khoản nợ",
      "Phân loại",
      "Tên khoản nợ",
      "Tổng giá trị (VND)",
      "Đã trả/thu (VND)",
      "Còn lại (VND)",
      "Lãi suất (%/năm)",
      "Ngày đáo hạn",
      "Trạng thái",
    ];
    const rows = sortedDebts.map((d) => {
      const remaining = Math.max(0, d.totalAmount - d.paidAmount);
      const isPaid = d.status === "PAID" || remaining === 0;
      return [
        d.id,
        d.type === "LEND" ? "Cho vay" : "Đi vay",
        d.name,
        isPrivacyMode ? "***" : d.totalAmount,
        isPrivacyMode ? "***" : d.paidAmount,
        isPrivacyMode ? "***" : remaining,
        d.interestRate,
        d.dueDate || "",
        isPaid ? "Hoàn tất" : "Đang hiệu lực",
      ];
    });
    downloadUtf8Csv(
      `home_moni_so_no_${new Date().toISOString().slice(0, 10)}.csv`,
      headers,
      rows
    );
    flashNotice(`Đã xuất CSV ${sortedDebts.length} khoản nợ ✓`);
  };

  const handleExportInvestmentsCsv = () => {
    if (sortedInvestments.length === 0) return;
    const headers = [
      "Mã đầu tư",
      "Tên khoản đầu tư",
      "Loại hình",
      "Vốn gốc (VND)",
      "Giá trị hiện tại (VND)",
      "ROI (%)",
      "Ngày bắt đầu",
      "Trạng thái",
    ];
    const rows = sortedInvestments.map((i) => {
      const curVal = i.currentValue ?? i.amount;
      const roi = i.amount > 0 ? Math.round(((curVal - i.amount) / i.amount) * 1000) / 10 : 0;
      const typeLabel =
        i.type === "GOLD"
          ? "Vàng"
          : i.type === "SAVINGS"
          ? "Tiết kiệm"
          : i.type === "STOCK"
          ? "Chứng khoán"
          : "Khác";
      return [
        i.id,
        i.name,
        typeLabel,
        isPrivacyMode ? "***" : i.amount,
        isPrivacyMode ? "***" : curVal,
        `${roi}%`,
        i.startDate || "",
        i.status === "ACTIVE" ? "Đang đầu tư" : "Đã tất toán",
      ];
    });
    downloadUtf8Csv(
      `home_moni_dau_tu_${new Date().toISOString().slice(0, 10)}.csv`,
      headers,
      rows
    );
    flashNotice(`Đã xuất CSV ${sortedInvestments.length} khoản đầu tư ✓`);
  };

  const handleOpenAddDebt = () => {
    setEditingDebt(null);
    setDebtFormError(null);
    setDebtName("");
    setDebtType("BORROW");
    setDebtMemberId("SHARED");
    setDebtTotal("");
    setDebtInterest("0");
    setDebtStartDate(new Date().toISOString().split("T")[0]);
    setDebtDueDate("");
    setIsDebtModalOpen(true);
  };

  const handleOpenEditDebt = (d: DebtItem) => {
    setEditingDebt(d);
    setDebtFormError(null);
    setDebtName(d.name);
    setDebtType(d.type || "BORROW");
    setDebtMemberId(d.memberId || "SHARED");
    setDebtTotal(new Intl.NumberFormat("vi-VN").format(d.totalAmount));
    setDebtInterest(String(d.interestRate || 0));
    setDebtStartDate(d.startDate || "");
    setDebtDueDate(d.dueDate || "");
    setIsDebtModalOpen(true);
  };

  const handleDuplicateDebt = (d: DebtItem) => {
    setEditingDebt(null);
    setDebtFormError(null);
    setDebtName(`${d.name} (Bản sao)`);
    setDebtType(d.type || "BORROW");
    setDebtMemberId(d.memberId || "SHARED");
    setDebtTotal(new Intl.NumberFormat("vi-VN").format(d.totalAmount));
    setDebtInterest(String(d.interestRate || 0));
    setDebtStartDate(new Date().toISOString().split("T")[0]);
    setDebtDueDate(d.dueDate || "");
    setIsDebtModalOpen(true);
  };

  const handleCopyDebtSummary = async (d: DebtItem) => {
    const remaining = Math.max(0, d.totalAmount - d.paidAmount);
    const kindLabel = d.type === "LEND" ? "Cho vay" : "Đi vay";
    const summary = [
      `[${kindLabel}] ${d.name}`,
      `Tổng: ${formatVNDMasked(d.totalAmount, isPrivacyMode)}`,
      `Còn lại: ${formatVNDMasked(remaining, isPrivacyMode)}`,
      `Đáo hạn: ${formatDateVN(d.dueDate)}`,
      `Lãi suất: ${d.interestRate}%/năm`,
    ].join(" | ");
    const ok = await copyTextToClipboard(summary);
    flashNotice(
      ok ? "Đã sao chép tóm tắt khoản nợ ✓" : "Không thể truy cập Clipboard trên trình duyệt."
    );
  };

  const handleSaveDebt = (e: React.FormEvent) => {
    e.preventDefault();
    if (!debtName.trim()) {
      setDebtFormError("Vui lòng nhập tên khoản nợ.");
      return;
    }

    const total = parseFloat(debtTotal.replace(/[^0-9]/g, "")) || 0;
    if (total <= 0) {
      setDebtFormError("Số tiền gốc phải lớn hơn 0.");
      return;
    }
    const interest = Math.max(0, parseFloat(debtInterest) || 0);
    setDebtFormError(null);

    if (editingDebt) {
      updateDebt(editingDebt.id, {
        name: debtName.trim(),
        type: debtType,
        memberId: debtMemberId,
        totalAmount: total,
        interestRate: interest,
        startDate: debtStartDate,
        dueDate: debtDueDate,
      });
    } else {
      addDebt({
        name: debtName.trim(),
        type: debtType,
        memberId: debtMemberId,
        totalAmount: total,
        paidAmount: 0,
        interestRate: interest,
        startDate: debtStartDate || new Date().toISOString().split("T")[0],
        dueDate: debtDueDate || new Date().toISOString().split("T")[0],
        status: "ACTIVE",
      });
    }

    setIsDebtModalOpen(false);
    setEditingDebt(null);
  };

  const handlePayDebtSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!payTargetDebt) return;

    const amt = parseFloat(payAmount.replace(/[^0-9]/g, "")) || 0;
    if (amt <= 0) {
      setPayFormError("Số tiền thanh toán phải lớn hơn 0.");
      return;
    }
    setPayFormError(null);
    payDebt(payTargetDebt.id, amt, paySourceAccountId || undefined);
    setPayTargetDebt(null);
    setPayAmount("");
    setPaySourceAccountId("");
  };

  const handleOpenAddInvest = () => {
    setEditingInvest(null);
    setInvestFormError(null);
    setInvName("");
    setInvType("SAVINGS");
    setInvMemberId("SHARED");
    setInvAmount("");
    setInvCurrentValue("");
    setInvProfit("6.5");
    setInvStartDate(new Date().toISOString().split("T")[0]);
    setIsInvestModalOpen(true);
  };

  const handleOpenEditInvest = (inv: InvestmentItem) => {
    setEditingInvest(inv);
    setInvestFormError(null);
    setInvName(inv.name);
    setInvType(inv.type);
    setInvMemberId(inv.memberId || "SHARED");
    setInvAmount(new Intl.NumberFormat("vi-VN").format(inv.amount));
    setInvCurrentValue(
      new Intl.NumberFormat("vi-VN").format(inv.currentValue ?? inv.amount)
    );
    setInvProfit(String(inv.expectedProfitRate || 0));
    setInvStartDate(inv.startDate || "");
    setIsInvestModalOpen(true);
  };

  const handleDuplicateInvest = (inv: InvestmentItem) => {
    setEditingInvest(null);
    setInvestFormError(null);
    setInvName(`${inv.name} (Bản sao)`);
    setInvType(inv.type);
    setInvMemberId(inv.memberId || "SHARED");
    setInvAmount(new Intl.NumberFormat("vi-VN").format(inv.amount));
    setInvCurrentValue(
      new Intl.NumberFormat("vi-VN").format(inv.currentValue ?? inv.amount)
    );
    setInvProfit(String(inv.expectedProfitRate || 0));
    setInvStartDate(new Date().toISOString().split("T")[0]);
    setIsInvestModalOpen(true);
  };

  const handleCopyInvestSummary = async (inv: InvestmentItem) => {
    const curVal = inv.currentValue ?? inv.amount;
    const roi = inv.amount > 0 ? Math.round(((curVal - inv.amount) / inv.amount) * 1000) / 10 : 0;
    const typeLabel =
      inv.type === "GOLD"
        ? "Vàng"
        : inv.type === "SAVINGS"
        ? "Tiết kiệm"
        : inv.type === "STOCK"
        ? "Chứng khoán"
        : "Khác";
    const summary = [
      `[${typeLabel}] ${inv.name}`,
      `Vốn: ${formatVNDMasked(inv.amount, isPrivacyMode)}`,
      `Hiện tại: ${formatVNDMasked(curVal, isPrivacyMode)}`,
      `ROI: ${roi >= 0 ? "+" : ""}${roi}%`,
      `Ngày bắt đầu: ${formatDateVN(inv.startDate)}`,
    ].join(" | ");
    const ok = await copyTextToClipboard(summary);
    flashNotice(
      ok ? "Đã sao chép tóm tắt khoản đầu tư ✓" : "Không thể truy cập Clipboard trên trình duyệt."
    );
  };

  const handleSaveInvest = (e: React.FormEvent) => {
    e.preventDefault();
    if (!invName.trim()) {
      setInvestFormError("Vui lòng nhập tên khoản đầu tư.");
      return;
    }

    const amt = parseFloat(invAmount.replace(/[^0-9]/g, "")) || 0;
    if (amt <= 0) {
      setInvestFormError("Số tiền vốn gốc phải lớn hơn 0.");
      return;
    }
    const profit = parseFloat(invProfit) || 0;
    const rawCur = invCurrentValue.replace(/[^0-9]/g, "");
    const parsedCur = rawCur !== "" ? parseFloat(rawCur) : NaN;
    const currentVal = !isNaN(parsedCur) && parsedCur >= 0 ? parsedCur : Math.round(amt * (1 + profit / 100));
    setInvestFormError(null);

    if (editingInvest) {
      updateInvestment(editingInvest.id, {
        name: invName.trim(),
        type: invType,
        memberId: invMemberId,
        amount: amt,
        currentValue: currentVal,
        expectedProfitRate: profit,
        startDate: invStartDate,
      });
    } else {
      addInvestment({
        name: invName.trim(),
        type: invType,
        memberId: invMemberId,
        amount: amt,
        currentValue: currentVal,
        expectedProfitRate: profit,
        startDate: invStartDate || new Date().toISOString().split("T")[0],
        status: "ACTIVE",
      });
    }

    setIsInvestModalOpen(false);
    setEditingInvest(null);
  };

  return (
    <div className="space-y-8">
      {noticeMsg && (
        <div
          role="status"
          className="px-3.5 py-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs font-bold flex items-center justify-between gap-2 shadow-xs"
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{noticeMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => setNoticeMsg(null)}
            aria-label="Đóng thông báo"
            className="p-0.5 text-emerald-600 dark:text-emerald-300 hover:opacity-80 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* PHẦN 1: QUẢN LÝ KHOẢN NỢ (ĐI VAY & CHO VAY) */}
      <section className="space-y-4">
        <div className="bg-white dark:bg-slate-900 rounded-xl p-6 border border-[#DCE4EE] dark:border-slate-800 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-6 sm:gap-10">
            <div>
              <span className="text-xs font-bold text-rose-600 dark:text-rose-400 uppercase tracking-wider block">
                Đi vay còn phải trả
              </span>
              <span className="text-xl sm:text-2xl font-black text-rose-600 dark:text-rose-400 mt-0.5 block">
                {formatVNDMasked(debtTotals.borrowRemaining, isPrivacyMode)}
              </span>
            </div>
            <div>
              <span className="text-xs font-bold text-blue-600 dark:text-blue-400 uppercase tracking-wider block">
                Cho vay chờ thu hồi
              </span>
              <span className="text-xl sm:text-2xl font-black text-blue-600 dark:text-blue-400 mt-0.5 block">
                {formatVNDMasked(debtTotals.lendRemaining, isPrivacyMode)}
              </span>
            </div>
            <div>
              <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider block">
                Đã thanh toán / thu hồi
              </span>
              <span className="text-xl sm:text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-0.5 block">
                {formatVNDMasked(debtTotals.totalPaid, isPrivacyMode)}
              </span>
            </div>
          </div>

          <button
            onClick={handleOpenAddDebt}
            className="flex items-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-md text-xs sm:text-sm font-bold shadow-xs active:scale-95 transition-all self-start sm:self-auto cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Thêm khoản nợ</span>
          </button>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-xl border border-[#DCE4EE] dark:border-slate-800 shadow-xs overflow-hidden">
          <div className="px-4 pt-2 pb-3 border-b border-slate-100 dark:border-slate-800 space-y-2.5 bg-slate-50/40 dark:bg-slate-900">
            <QuickStatusTabs
              accentTone="blue"
              ariaLabel="Lọc nhanh khoản vay và cho vay"
              activeId={debtQuickTab}
              onChange={(id) => {
                setDebtQuickTab(id as "ALL" | "BORROW" | "LEND" | "PAID");
                setDebtPage(1);
              }}
              items={[
                { id: "ALL", label: "Tất cả", count: debtTabCounts.ALL },
                { id: "BORROW", label: "Đi vay", count: debtTabCounts.BORROW },
                { id: "LEND", label: "Cho vay", count: debtTabCounts.LEND },
                { id: "PAID", label: "Đã tất toán", count: debtTabCounts.PAID },
              ]}
            />
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[200px]">
                <div className="relative w-full sm:w-64">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    ref={debtSearchInputRef}
                    type="text"
                    value={debtSearch}
                    onChange={(e) => {
                      setDebtSearch(e.target.value);
                      setDebtPage(1);
                    }}
                    placeholder="Tìm tên khoản nợ... (/)"
                    aria-label="Tìm tên khoản nợ"
                    className="w-full h-9 sm:h-8 pl-8 pr-7 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-800 dark:text-slate-100 placeholder:text-slate-400 outline-none focus:border-blue-500"
                  />
                  {debtSearch && (
                    <button
                      type="button"
                      onClick={() => {
                        setDebtSearch("");
                        setDebtPage(1);
                      }}
                      aria-label="Xóa từ khóa tìm khoản nợ"
                      className="absolute right-1.5 top-1/2 -translate-y-1/2 p-0.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
                <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap">
                  {sortedDebts.length}/{debts.length} khoản
                </span>
              </div>
              <div className="flex items-center gap-2">
                {sortedDebts.length > 0 && (
                  <button
                    type="button"
                    onClick={handleExportDebtsCsv}
                    className="min-h-[32px] px-2.5 py-1 rounded-lg border border-[#DCE4EE] dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-[11px] font-bold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5 shrink-0" />
                    <span>{isPrivacyMode ? "CSV (Ẩn)" : "CSV"}</span>
                  </button>
                )}
                <div className="hidden md:inline-flex">
                  <ColumnVisibilityMenu
                    columns={debtColumnToggleItems}
                    onToggleColumn={handleToggleDebtCol}
                    onResetColumns={handleResetDebtCols}
                  />
                </div>
                <DensitySwitcher value={density} onChange={setDensity} />
                <TableShortcutsHelp
                  isOpen={isDebtShortcutsOpen}
                  onOpenChange={setIsDebtShortcutsOpen}
                />
              </div>
            </div>
            <ActiveFilterChips
              chips={debtActiveChips}
              onClearAll={handleResetDebtFilters}
              accentTone="blue"
            />
          </div>

          {/* Mobile Debts Dual-View Card List (< md) */}
          <div className="md:hidden p-3 space-y-2.5">
            {sortedDebts.length === 0 ? (
              <TableEmptyState
                compact
                accentTone="blue"
                mode={debtActiveChips.length > 0 ? "filtered" : "empty"}
                title={
                  debtActiveChips.length > 0
                    ? "Không tìm thấy khoản nợ nào khớp bộ lọc"
                    : "Chưa có khoản vay hoặc cho vay nào"
                }
                description={
                  debtActiveChips.length > 0
                    ? "Thử đặt lại bộ lọc trạng thái hoặc xóa từ khóa tìm kiếm."
                    : "Thêm khoản vay hoặc cho vay đầu tiên để theo dõi dư nợ và lịch đáo hạn."
                }
                onResetFilters={
                  debtActiveChips.length > 0 ? handleResetDebtFilters : undefined
                }
                primaryAction={{
                  label: "Thêm khoản nợ",
                  onClick: handleOpenAddDebt,
                }}
              />
            ) : (
              <>
                {paginatedDebts.map((d) => {
                  const remaining = Math.max(0, d.totalAmount - d.paidAmount);
                  const isPaid = d.status === "PAID" || remaining === 0;
                  const isLend = d.type === "LEND";
                  const progressPct =
                    d.totalAmount > 0
                      ? Math.min(100, Math.round((d.paidAmount / d.totalAmount) * 100))
                      : 0;

                  return (
                    <article
                      key={`mobile-debt-${d.id}`}
                      className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 space-y-2.5"
                    >
                      <div className="flex items-start justify-between gap-2.5">
                        <div className="min-w-0 space-y-0.5">
                          <h4 className="text-sm font-extrabold text-slate-900 dark:text-white leading-snug">
                            <HighlightText text={d.name} query={debtSearch} />
                          </h4>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                            <span className={isLend ? "font-bold text-blue-600 dark:text-blue-400" : "font-bold text-rose-600 dark:text-rose-400"}>
                              {isLend ? "Cho vay" : "Đi vay"}
                            </span>
                            {" · "}Đáo hạn {formatDateVN(d.dueDate)}
                            {d.interestRate > 0 ? ` · ${d.interestRate}%/năm` : ""}
                            {" · "}
                            <span className={isPaid ? "text-emerald-600 dark:text-emerald-400 font-semibold" : "text-amber-700 dark:text-amber-400 font-semibold"}>
                              {isPaid ? "Hoàn tất" : "Đang hiệu lực"}
                            </span>
                          </p>
                        </div>

                        <div className="text-right shrink-0 tabular-nums space-y-0.5">
                          <p className={`text-sm font-black ${isPaid ? "text-emerald-600 dark:text-emerald-400" : isLend ? "text-blue-600 dark:text-blue-400" : "text-rose-600 dark:text-rose-400"}`}>
                            {isPaid ? "0 ₫" : formatVNDMasked(remaining, isPrivacyMode)}
                          </p>
                          <p className="text-[10.5px] text-slate-500 dark:text-slate-400">
                            Tổng {formatVNDMasked(d.totalAmount, isPrivacyMode)}
                          </p>
                        </div>
                      </div>

                      <div className="space-y-1">
                        <div className="w-full h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              isPaid ? "bg-emerald-500" : isLend ? "bg-blue-600" : "bg-rose-500"
                            }`}
                            style={{ width: `${progressPct}%` }}
                          />
                        </div>
                        <div className="flex items-center justify-between text-[10.5px] text-slate-500 dark:text-slate-400 tabular-nums">
                          <span>Đã xử lý {progressPct}%</span>
                          <span>{formatVNDMasked(d.paidAmount, isPrivacyMode)}</span>
                        </div>
                      </div>

                      <div className="pt-2 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-end gap-1.5">
                        <RowActionMenu
                          primaryAction={
                            !isPaid
                              ? {
                                  label: isLend ? "Thu nợ" : "Trả nợ",
                                  tone: "emerald",
                                  onClick: () => {
                                    setPayTargetDebt(d);
                                    setPayAmount("");
                                    setPayFormError(null);
                                    setPaySourceAccountId(accounts[0]?.id || "");
                                  },
                                }
                              : {
                                  label: "Sửa",
                                  icon: Pencil,
                                  onClick: () => handleOpenEditDebt(d),
                                }
                          }
                          menuAriaLabel={`Thao tác khác cho ${d.name}`}
                          menuItems={[
                            ...(!isPaid
                              ? [
                                  {
                                    id: "edit",
                                    label: "Chỉnh sửa khoản nợ",
                                    icon: Pencil,
                                    onClick: () => handleOpenEditDebt(d),
                                  },
                                ]
                              : []),
                            {
                              id: "duplicate",
                              label: "Nhân bản khoản nợ",
                              icon: Copy,
                              onClick: () => handleDuplicateDebt(d),
                            },
                            {
                              id: "copy-summary",
                              label: "Sao chép tóm tắt",
                              icon: ClipboardCopy,
                              separatorBefore: true,
                              groupLabel: "Tiện ích",
                              onClick: () => handleCopyDebtSummary(d),
                            },
                            {
                              id: "delete",
                              label: "Xóa khoản nợ",
                              icon: Trash2,
                              tone: "danger" as const,
                              separatorBefore: true,
                              onClick: () => setDeleteDebtId(d.id),
                            },
                          ]}
                        />
                      </div>
                    </article>
                  );
                })}

                <div className="rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 p-3 flex items-center justify-between gap-2 text-xs tabular-nums">
                  <div className="space-y-0.5">
                    <p className="font-extrabold text-slate-900 dark:text-white">
                      Tổng bộ lọc ({sortedDebts.length} khoản)
                    </p>
                    <p className="text-[11px] text-emerald-700 dark:text-emerald-400">
                      Đã thanh toán: {formatVNDMasked(allDebtSummary.totalPaid, isPrivacyMode)}
                    </p>
                  </div>
                  <div className="text-right space-y-0.5">
                    <p className="font-black text-rose-600 dark:text-rose-400">
                      Còn: {formatVNDMasked(allDebtSummary.totalRemaining, isPrivacyMode)}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Gốc: {formatVNDMasked(allDebtSummary.totalOriginal, isPrivacyMode)}
                    </p>
                  </div>
                </div>
              </>
            )}
          </div>

          <div className="hidden md:block overflow-x-auto max-h-[480px] overflow-y-auto">
            <table className={`w-full text-left border-collapse ${densityConfig.textSizeClass}`}>
              <thead className="sticky top-0 z-10 bg-slate-50/95 dark:bg-slate-800/95 backdrop-blur-xs text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider border-b border-slate-200 dark:border-slate-700 shadow-[0_1px_0_rgba(15,23,42,0.06)] dark:shadow-[0_1px_0_rgba(255,255,255,0.06)]">
                <tr>
                  {debtColVisibility.type && (
                    <th className={`${densityConfig.headerPaddingClass} text-left whitespace-nowrap`}>
                      Phân loại
                    </th>
                  )}
                  <SortableHeaderCell
                    label="Tên khoản nợ"
                    align="left"
                    active={debtSortField === "name"}
                    direction={debtSortDir}
                    onSort={() => handleSortDebts("name")}
                    paddingClassName={densityConfig.headerPaddingClass}
                  />
                  {debtColVisibility.totalAmount && (
                    <SortableHeaderCell
                      label="Tổng giá trị"
                      unitLabel="(VNĐ)"
                      align="right"
                      active={debtSortField === "totalAmount"}
                      direction={debtSortDir}
                      onSort={() => handleSortDebts("totalAmount")}
                      paddingClassName={densityConfig.headerPaddingClass}
                    />
                  )}
                  {debtColVisibility.remaining && (
                    <SortableHeaderCell
                      label="Còn lại & Tiến độ"
                      align="right"
                      active={debtSortField === "remaining"}
                      direction={debtSortDir}
                      onSort={() => handleSortDebts("remaining")}
                      paddingClassName={densityConfig.headerPaddingClass}
                    />
                  )}
                  {debtColVisibility.dueDate && (
                    <SortableHeaderCell
                      label="Đáo hạn"
                      align="left"
                      active={debtSortField === "dueDate"}
                      direction={debtSortDir}
                      onSort={() => handleSortDebts("dueDate")}
                      paddingClassName={densityConfig.headerPaddingClass}
                    />
                  )}
                  {debtColVisibility.interestRate && (
                    <SortableHeaderCell
                      label="Lãi suất"
                      unitLabel="(%/năm)"
                      align="right"
                      active={debtSortField === "interestRate"}
                      direction={debtSortDir}
                      onSort={() => handleSortDebts("interestRate")}
                      paddingClassName={densityConfig.headerPaddingClass}
                    />
                  )}
                  {debtColVisibility.status && (
                    <th className={`${densityConfig.headerPaddingClass} text-left whitespace-nowrap`}>
                      Trạng thái
                    </th>
                  )}
                  <th className={`${densityConfig.headerPaddingClass} text-right whitespace-nowrap`}>
                    Thao tác
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {sortedDebts.length === 0 ? (
                  <tr>
                    <td colSpan={debtTotalCols} className="p-0">
                      <TableEmptyState
                        compact
                        accentTone="blue"
                        mode={debtActiveChips.length > 0 ? "filtered" : "empty"}
                        title={
                          debtActiveChips.length > 0
                            ? "Không tìm thấy khoản nợ nào khớp bộ lọc"
                            : "Chưa có khoản vay hoặc cho vay nào"
                        }
                        description={
                          debtActiveChips.length > 0
                            ? "Thử đặt lại bộ lọc trạng thái hoặc xóa từ khóa tìm kiếm."
                            : "Thêm khoản vay hoặc cho vay đầu tiên để theo dõi dư nợ và lịch đáo hạn."
                        }
                        onResetFilters={
                          debtActiveChips.length > 0 ? handleResetDebtFilters : undefined
                        }
                        primaryAction={{
                          label: "Thêm khoản nợ",
                          onClick: handleOpenAddDebt,
                        }}
                      />
                    </td>
                  </tr>
                ) : (
                  paginatedDebts.map((d) => {
                    const remaining = Math.max(0, d.totalAmount - d.paidAmount);
                    const isPaid = d.status === "PAID" || remaining === 0;
                    const isLend = d.type === "LEND";
                    const isKeyboardFocused = focusedDebtId === d.id;

                    return (
                      <tr
                        key={d.id}
                        className={`group transition-colors ${
                          isKeyboardFocused
                            ? "bg-blue-50/70 dark:bg-blue-950/30 ring-2 ring-inset ring-blue-500/60"
                            : "hover:bg-slate-50 dark:hover:bg-slate-800/60"
                        }`}
                      >
                        {debtColVisibility.type && (
                          <td className={`${densityConfig.cellPaddingClass} whitespace-nowrap`}>
                            <span
                              className={`inline-block px-2 py-0.5 rounded-md text-[10px] font-bold ${
                                isLend
                                  ? "bg-blue-50 dark:bg-blue-500/15 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-500/30"
                                  : "bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-500/30"
                              }`}
                            >
                              {isLend ? "Cho vay" : "Đi vay"}
                            </span>
                          </td>
                        )}
                        <td className={`${densityConfig.cellPaddingClass} font-bold text-slate-800 dark:text-slate-100`}>
                          <HighlightText text={d.name} query={debtSearch} />
                        </td>
                        {debtColVisibility.totalAmount && (
                          <td className={`${densityConfig.cellPaddingClass} text-right font-black text-slate-800 dark:text-slate-100 tabular-nums whitespace-nowrap`}>
                            {formatVNDMasked(d.totalAmount, isPrivacyMode)}
                          </td>
                        )}
                        {debtColVisibility.remaining && (
                          <td className={`${densityConfig.cellPaddingClass} min-w-[160px]`}>
                            <div className="space-y-1">
                              <span className="text-[11px] text-slate-600 dark:text-slate-300 font-semibold tabular-nums block text-right">
                                {isPaid ? "0 ₫" : formatVNDMasked(remaining, isPrivacyMode)}
                              </span>
                              <div className="w-full h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                                <div
                                  className={`h-full rounded-full ${
                                    isPaid ? "bg-emerald-500" : isLend ? "bg-blue-600" : "bg-rose-500"
                                  }`}
                                  style={{
                                    width: `${Math.min(
                                      100,
                                      d.totalAmount > 0 ? Math.round((d.paidAmount / d.totalAmount) * 100) : 0
                                    )}%`,
                                  }}
                                />
                              </div>
                            </div>
                          </td>
                        )}
                        {debtColVisibility.dueDate && (
                          <td className={`${densityConfig.cellPaddingClass} text-slate-600 dark:text-slate-300 font-medium tabular-nums whitespace-nowrap`}>
                            {formatDateVN(d.dueDate)}
                          </td>
                        )}
                        {debtColVisibility.interestRate && (
                          <td className={`${densityConfig.cellPaddingClass} text-right font-bold text-slate-700 dark:text-slate-200 tabular-nums whitespace-nowrap`}>
                            {d.interestRate}%
                          </td>
                        )}
                        {debtColVisibility.status && (
                          <td className={`${densityConfig.cellPaddingClass} text-left whitespace-nowrap`}>
                            <span
                              className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                                isPaid
                                  ? "bg-emerald-50 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/30"
                                  : "bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-500/30"
                              }`}
                            >
                              {isPaid ? "Hoàn tất" : "Đang hiệu lực"}
                            </span>
                          </td>
                        )}
                        <td className={`${densityConfig.cellPaddingClass} text-right whitespace-nowrap`}>
                          <RowActionMenu
                            primaryAction={
                              !isPaid
                                ? {
                                    label: isLend ? "Thu nợ" : "Trả nợ",
                                    tone: "emerald",
                                    onClick: () => {
                                      setPayTargetDebt(d);
                                      setPayAmount("");
                                      setPayFormError(null);
                                      setPaySourceAccountId(accounts[0]?.id || "");
                                    },
                                  }
                                : {
                                    label: "Sửa",
                                    icon: Pencil,
                                    onClick: () => handleOpenEditDebt(d),
                                  }
                            }
                            menuAriaLabel={`Thao tác khác cho ${d.name}`}
                            menuItems={[
                              ...(!isPaid
                                ? [
                                    {
                                      id: "edit",
                                      label: "Chỉnh sửa khoản nợ",
                                      icon: Pencil,
                                      onClick: () => handleOpenEditDebt(d),
                                    },
                                  ]
                                : []),
                              {
                                id: "duplicate",
                                label: "Nhân bản khoản nợ",
                                icon: Copy,
                                onClick: () => handleDuplicateDebt(d),
                              },
                              {
                                id: "copy-summary",
                                label: "Sao chép tóm tắt",
                                icon: ClipboardCopy,
                                separatorBefore: true,
                                groupLabel: "Tiện ích",
                                onClick: () => handleCopyDebtSummary(d),
                              },
                              {
                                id: "delete",
                                label: "Xóa khoản nợ",
                                icon: Trash2,
                                tone: "danger" as const,
                                separatorBefore: true,
                                onClick: () => setDeleteDebtId(d.id),
                              },
                            ]}
                          />
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
              {sortedDebts.length > 0 && (
                <TableStickyFooter>
                  <tr>
                    <td colSpan={debtLeadingColSpan} className="py-2.5 px-4 text-left text-slate-600 dark:text-slate-300">
                      Tổng bộ lọc ({sortedDebts.length} khoản)
                    </td>
                    {debtColVisibility.totalAmount && (
                      <td className="py-2.5 px-4 text-right font-black text-slate-900 dark:text-white whitespace-nowrap">
                        {formatVNDMasked(allDebtSummary.totalOriginal, isPrivacyMode)}
                      </td>
                    )}
                    {debtColVisibility.remaining && (
                      <td className="py-2.5 px-4 text-right font-black text-rose-600 dark:text-rose-400 whitespace-nowrap">
                        Còn: {formatVNDMasked(allDebtSummary.totalRemaining, isPrivacyMode)}
                      </td>
                    )}
                    <td colSpan={debtTrailingColSpan} className="py-2.5 px-4 text-right text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
                      Đã thanh toán: {formatVNDMasked(allDebtSummary.totalPaid, isPrivacyMode)}
                    </td>
                  </tr>
                </TableStickyFooter>
              )}
            </table>
          </div>
          <div className="px-4 py-2 border-t border-slate-100 dark:border-slate-800 empty:hidden">
            <TablePagination
              currentPage={debtPage}
              totalPages={debtTotalPages}
              totalItems={sortedDebts.length}
              pageSize={debtPageSize}
              onPageChange={setDebtPage}
              onPageSizeChange={setDebtPageSize}
              accentTone="blue"
              itemLabel="khoản nợ"
            />
          </div>
        </div>
      </section>

      {/* PHẦN 2: QUẢN LÝ ĐẦU TƯ */}
      <section className="space-y-4">
        <div className="bg-white dark:bg-slate-900 rounded-xl p-6 border border-[#DCE4EE] dark:border-slate-800 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-6 sm:gap-10">
            <div>
              <span className="text-xs font-bold text-slate-400 uppercase tracking-wider block">
                Vốn đầu tư đang nắm giữ
              </span>
              <span className="text-xl sm:text-2xl font-black text-slate-700 dark:text-slate-100 mt-0.5 block">
                {formatVNDMasked(investTotals.totalInvested, isPrivacyMode)}
              </span>
            </div>
            <div>
              <span className="text-xs font-bold text-blue-600 dark:text-blue-400 uppercase tracking-wider block">
                Giá trị thị trường hiện tại
              </span>
              <span className="text-xl sm:text-2xl font-black text-blue-600 dark:text-blue-400 mt-0.5 block">
                {formatVNDMasked(investTotals.totalMarketValue, isPrivacyMode)}
              </span>
            </div>
            <div>
              <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider block">
                Lãi/Lỗ tạm tính (ROI)
              </span>
              <span
                className={`text-xl sm:text-2xl font-black mt-0.5 block ${
                  investTotals.totalGain >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"
                }`}
              >
                {investTotals.totalGain >= 0 ? "+" : ""}
                {formatVNDMasked(investTotals.totalGain, isPrivacyMode)} ({investTotals.roiPct}%)
              </span>
            </div>
          </div>

          <button
            onClick={handleOpenAddInvest}
            className="flex items-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-md text-xs sm:text-sm font-bold shadow-xs active:scale-95 transition-all self-start sm:self-auto cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Thêm khoản đầu tư</span>
          </button>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-xl border border-[#DCE4EE] dark:border-slate-800 shadow-xs overflow-hidden">
          <div className="px-4 pt-2 pb-3 border-b border-slate-100 dark:border-slate-800 space-y-2.5 bg-slate-50/40 dark:bg-slate-900">
            <QuickStatusTabs
              accentTone="blue"
              ariaLabel="Lọc nhanh danh mục đầu tư"
              activeId={investQuickTab}
              onChange={(id) => {
                setInvestQuickTab(id as "ALL" | "ACTIVE" | "CLOSED");
                setInvestPage(1);
              }}
              items={[
                { id: "ALL", label: "Tất cả", count: investTabCounts.ALL },
                { id: "ACTIVE", label: "Đang đầu tư", count: investTabCounts.ACTIVE },
                { id: "CLOSED", label: "Đã tất toán", count: investTabCounts.CLOSED },
              ]}
            />
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[200px]">
                <div className="relative w-full sm:w-64">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={investSearch}
                    onChange={(e) => {
                      setInvestSearch(e.target.value);
                      setInvestPage(1);
                    }}
                    placeholder="Tìm tên hoặc loại hình đầu tư..."
                    aria-label="Tìm khoản đầu tư"
                    className="w-full h-8 pl-8 pr-7 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-800 dark:text-slate-100 placeholder:text-slate-400 outline-none focus:border-blue-500"
                  />
                  {investSearch && (
                    <button
                      type="button"
                      onClick={() => {
                        setInvestSearch("");
                        setInvestPage(1);
                      }}
                      aria-label="Xóa từ khóa tìm khoản đầu tư"
                      className="absolute right-1.5 top-1/2 -translate-y-1/2 p-0.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
                <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap">
                  {sortedInvestments.length}/{investments.length} khoản
                </span>
              </div>
              <div className="flex items-center gap-2">
                {sortedInvestments.length > 0 && (
                  <button
                    type="button"
                    onClick={handleExportInvestmentsCsv}
                    className="min-h-[32px] px-2.5 py-1 rounded-lg border border-[#DCE4EE] dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-[11px] font-bold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5 shrink-0" />
                    <span>{isPrivacyMode ? "CSV (Ẩn)" : "CSV"}</span>
                  </button>
                )}
                <div className="hidden md:inline-flex">
                  <ColumnVisibilityMenu
                    columns={investColumnToggleItems}
                    onToggleColumn={handleToggleInvestCol}
                    onResetColumns={handleResetInvestCols}
                  />
                </div>
                <DensitySwitcher value={density} onChange={setDensity} />
              </div>
            </div>
            <ActiveFilterChips
              chips={investActiveChips}
              onClearAll={handleResetInvestFilters}
              accentTone="blue"
            />
          </div>

          {/* Mobile Investments Dual-View Card List (< md) */}
          <div className="md:hidden p-3 space-y-2.5">
            {sortedInvestments.length === 0 ? (
              <TableEmptyState
                compact
                accentTone="blue"
                mode={investActiveChips.length > 0 ? "filtered" : "empty"}
                title={
                  investActiveChips.length > 0
                    ? "Không tìm thấy khoản đầu tư nào khớp bộ lọc"
                    : "Danh mục đầu tư chưa có khoản nào"
                }
                description={
                  investActiveChips.length > 0
                    ? "Thử đặt lại bộ lọc trạng thái hoặc xóa từ khóa tìm kiếm."
                    : "Thêm khoản gửi tiết kiệm, chứng khoán hoặc tài sản đầu tư đầu tiên để theo dõi ROI."
                }
                onResetFilters={
                  investActiveChips.length > 0 ? handleResetInvestFilters : undefined
                }
                primaryAction={{
                  label: "Thêm khoản đầu tư",
                  onClick: handleOpenAddInvest,
                }}
              />
            ) : (
              <>
                {paginatedInvestments.map((i) => {
                  const isActive = i.status === "ACTIVE";
                  const curVal = i.currentValue ?? i.amount;
                  const roi = i.amount > 0 ? Math.round(((curVal - i.amount) / i.amount) * 1000) / 10 : 0;
                  const typeLabel =
                    i.type === "GOLD"
                      ? "Vàng"
                      : i.type === "SAVINGS"
                      ? "Tiết kiệm"
                      : i.type === "STOCK"
                      ? "Chứng khoán"
                      : "Khác";

                  return (
                    <article
                      key={`mobile-invest-${i.id}`}
                      className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 space-y-2.5"
                    >
                      <div className="flex items-start justify-between gap-2.5">
                        <div className="min-w-0 space-y-0.5">
                          <h4 className="text-sm font-extrabold text-slate-900 dark:text-white leading-snug">
                            <HighlightText text={i.name} query={investSearch} />
                          </h4>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                            <HighlightText text={typeLabel} query={investSearch} />
                            {" · "}Bắt đầu {formatDateVN(i.startDate)}
                            {" · "}
                            <span className={isActive ? "text-emerald-600 dark:text-emerald-400 font-semibold" : "text-slate-500 font-semibold"}>
                              {isActive ? "Đang đầu tư" : "Đã tất toán"}
                            </span>
                          </p>
                        </div>

                        <div className="text-right shrink-0 tabular-nums space-y-0.5">
                          <p className="text-sm font-black text-blue-700 dark:text-blue-400">
                            {formatVNDMasked(curVal, isPrivacyMode)}
                          </p>
                          <p
                            className={`text-[11px] font-extrabold ${
                              roi >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"
                            }`}
                          >
                            ROI {roi >= 0 ? "+" : ""}
                            {roi}%
                          </p>
                        </div>
                      </div>

                      <div className="pt-2 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-2 text-xs tabular-nums">
                        <span className="text-[11px] text-slate-500 dark:text-slate-400">
                          Vốn gốc:{" "}
                          <strong className="text-slate-700 dark:text-slate-200">
                            {formatVNDMasked(i.amount, isPrivacyMode)}
                          </strong>
                        </span>
                        <RowActionMenu
                          primaryAction={{
                            label: isActive ? "Tất toán" : "Kích hoạt lại",
                            tone: isActive ? "default" : "blue",
                            onClick: () => {
                              updateInvestment(i.id, { status: isActive ? "CLOSED" : "ACTIVE" });
                              flashNotice(
                                isActive
                                  ? `Đã đánh dấu tất toán "${i.name}" ✓`
                                  : `Đã kích hoạt lại khoản đầu tư "${i.name}" ✓`
                              );
                            },
                          }}
                          menuAriaLabel={`Thao tác khác cho ${i.name}`}
                          menuItems={[
                            {
                              id: "edit",
                              label: "Chỉnh sửa khoản đầu tư",
                              icon: Pencil,
                              onClick: () => handleOpenEditInvest(i),
                            },
                            {
                              id: "duplicate",
                              label: "Nhân bản khoản đầu tư",
                              icon: Copy,
                              onClick: () => handleDuplicateInvest(i),
                            },
                            {
                              id: "copy-summary",
                              label: "Sao chép tóm tắt",
                              icon: ClipboardCopy,
                              separatorBefore: true,
                              groupLabel: "Tiện ích",
                              onClick: () => handleCopyInvestSummary(i),
                            },
                            {
                              id: "delete",
                              label: "Xóa khoản đầu tư",
                              icon: Trash2,
                              tone: "danger",
                              separatorBefore: true,
                              onClick: () => setDeleteInvestId(i.id),
                            },
                          ]}
                        />
                      </div>
                    </article>
                  );
                })}

                <div className="rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 p-3 flex items-center justify-between gap-2 text-xs tabular-nums">
                  <div className="space-y-0.5">
                    <p className="font-extrabold text-slate-900 dark:text-white">
                      Tổng danh mục ({sortedInvestments.length} khoản)
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Vốn: {formatVNDMasked(allInvestSummary.totalPrincipal, isPrivacyMode)}
                    </p>
                  </div>
                  <div className="text-right space-y-0.5">
                    <p className="font-black text-blue-700 dark:text-blue-400">
                      {formatVNDMasked(allInvestSummary.totalCurrent, isPrivacyMode)}
                    </p>
                    <p
                      className={`text-[11px] font-extrabold ${
                        allInvestSummary.totalGain >= 0
                          ? "text-emerald-700 dark:text-emerald-400"
                          : "text-rose-600 dark:text-rose-400"
                      }`}
                    >
                      ROI {allInvestSummary.totalGain >= 0 ? "+" : ""}
                      {allInvestSummary.totalRoiPct}%
                    </p>
                  </div>
                </div>
              </>
            )}
          </div>

          <div className="hidden md:block overflow-x-auto max-h-[480px] overflow-y-auto">
            <table className={`w-full text-left border-collapse ${densityConfig.textSizeClass}`}>
              <thead className="sticky top-0 z-10 bg-slate-50/95 dark:bg-slate-800/95 backdrop-blur-xs text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider border-b border-slate-200 dark:border-slate-700 shadow-[0_1px_0_rgba(15,23,42,0.06)] dark:shadow-[0_1px_0_rgba(255,255,255,0.06)]">
                <tr>
                  <SortableHeaderCell
                    label="Tên khoản đầu tư"
                    align="left"
                    active={investSortField === "name"}
                    direction={investSortDir}
                    onSort={() => handleSortInvestments("name")}
                    paddingClassName={densityConfig.headerPaddingClass}
                  />
                  {investColVisibility.type && (
                    <th className={`${densityConfig.headerPaddingClass} text-left whitespace-nowrap`}>
                      Loại
                    </th>
                  )}
                  {investColVisibility.amount && (
                    <SortableHeaderCell
                      label="Số vốn gốc"
                      unitLabel="(VNĐ)"
                      align="right"
                      active={investSortField === "amount"}
                      direction={investSortDir}
                      onSort={() => handleSortInvestments("amount")}
                      paddingClassName={densityConfig.headerPaddingClass}
                    />
                  )}
                  {investColVisibility.currentValue && (
                    <SortableHeaderCell
                      label="Giá trị hiện tại"
                      unitLabel="(VNĐ)"
                      align="right"
                      active={investSortField === "currentValue"}
                      direction={investSortDir}
                      onSort={() => handleSortInvestments("currentValue")}
                      paddingClassName={densityConfig.headerPaddingClass}
                    />
                  )}
                  {investColVisibility.roi && (
                    <SortableHeaderCell
                      label="ROI thực tế"
                      align="right"
                      active={investSortField === "roi"}
                      direction={investSortDir}
                      onSort={() => handleSortInvestments("roi")}
                      paddingClassName={densityConfig.headerPaddingClass}
                    />
                  )}
                  {investColVisibility.startDate && (
                    <SortableHeaderCell
                      label="Ngày bắt đầu"
                      align="left"
                      active={investSortField === "startDate"}
                      direction={investSortDir}
                      onSort={() => handleSortInvestments("startDate")}
                      paddingClassName={densityConfig.headerPaddingClass}
                    />
                  )}
                  {investColVisibility.status && (
                    <th className={`${densityConfig.headerPaddingClass} text-left whitespace-nowrap`}>
                      Trạng thái
                    </th>
                  )}
                  <th className={`${densityConfig.headerPaddingClass} text-right whitespace-nowrap`}>
                    Thao tác
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {sortedInvestments.length === 0 ? (
                  <tr>
                    <td colSpan={investTotalCols} className="p-0">
                      <TableEmptyState
                        compact
                        accentTone="blue"
                        mode={investActiveChips.length > 0 ? "filtered" : "empty"}
                        title={
                          investActiveChips.length > 0
                            ? "Không tìm thấy khoản đầu tư nào khớp bộ lọc"
                            : "Danh mục đầu tư chưa có khoản nào"
                        }
                        description={
                          investActiveChips.length > 0
                            ? "Thử đặt lại bộ lọc trạng thái hoặc xóa từ khóa tìm kiếm."
                            : "Thêm khoản gửi tiết kiệm, chứng khoán hoặc tài sản đầu tư đầu tiên để theo dõi ROI."
                        }
                        onResetFilters={
                          investActiveChips.length > 0 ? handleResetInvestFilters : undefined
                        }
                        primaryAction={{
                          label: "Thêm khoản đầu tư",
                          onClick: handleOpenAddInvest,
                        }}
                      />
                    </td>
                  </tr>
                ) : (
                paginatedInvestments.map((i) => {
                  const isActive = i.status === "ACTIVE";
                  const curVal = i.currentValue ?? i.amount;
                  const roi = i.amount > 0 ? Math.round(((curVal - i.amount) / i.amount) * 1000) / 10 : 0;
                  const typeLabel =
                    i.type === "GOLD"
                      ? "Vàng"
                      : i.type === "SAVINGS"
                      ? "Tiết kiệm"
                      : i.type === "STOCK"
                      ? "Chứng khoán"
                      : "Khác";

                  return (
                    <tr
                      key={i.id}
                      className="group hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors"
                    >
                      <td className={`${densityConfig.cellPaddingClass} font-bold text-slate-800 dark:text-slate-100`}>
                        <HighlightText text={i.name} query={investSearch} />
                      </td>
                      {investColVisibility.type && (
                        <td className={`${densityConfig.cellPaddingClass} font-medium text-slate-600 dark:text-slate-300 whitespace-nowrap`}>
                          <HighlightText text={typeLabel} query={investSearch} />
                        </td>
                      )}
                      {investColVisibility.amount && (
                        <td className={`${densityConfig.cellPaddingClass} text-right font-bold text-slate-700 dark:text-slate-200 tabular-nums whitespace-nowrap`}>
                          {formatVNDMasked(i.amount, isPrivacyMode)}
                        </td>
                      )}
                      {investColVisibility.currentValue && (
                        <td className={`${densityConfig.cellPaddingClass} text-right tabular-nums whitespace-nowrap`}>
                          <InlineEditableCell
                            value={curVal}
                            displayContent={
                              <span className="font-black text-blue-700 dark:text-blue-400 tabular-nums">
                                {formatVNDMasked(curVal, isPrivacyMode)}
                              </span>
                            }
                            onCommit={(nextRaw) => {
                              const parsed = Math.round(Number(nextRaw));
                              if (!Number.isFinite(parsed) || parsed < 0 || parsed === curVal) {
                                return false;
                              }
                              updateInvestment(i.id, { currentValue: parsed });
                              triggerInvestFlash(createSavedFlashKey(i.id, "currentValue"));
                              flashNotice(`Đã cập nhật giá trị "${i.name}" ✓`);
                              return true;
                            }}
                            inputType="number"
                            min={0}
                            step={100000}
                            align="right"
                            isSavedFlash={isInvestFlashed(createSavedFlashKey(i.id, "currentValue"))}
                            ariaLabel={`Sửa giá trị hiện tại cho ${i.name}`}
                            inputWidthClassName="w-32"
                          />
                        </td>
                      )}
                      {investColVisibility.roi && (
                        <td
                          className={`${densityConfig.cellPaddingClass} text-right font-bold tabular-nums whitespace-nowrap ${
                            roi >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"
                          }`}
                        >
                          {roi >= 0 ? "+" : ""}
                          {roi}%
                        </td>
                      )}
                      {investColVisibility.startDate && (
                        <td className={`${densityConfig.cellPaddingClass} text-slate-600 dark:text-slate-300 font-medium tabular-nums whitespace-nowrap`}>
                          {formatDateVN(i.startDate)}
                        </td>
                      )}
                      {investColVisibility.status && (
                        <td className={`${densityConfig.cellPaddingClass} text-left whitespace-nowrap`}>
                          <span
                            className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                              isActive
                                ? "bg-emerald-50 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/30"
                                : "bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-700"
                            }`}
                          >
                            {isActive ? "Đang đầu tư" : "Đã tất toán"}
                          </span>
                        </td>
                      )}
                      <td className={`${densityConfig.cellPaddingClass} text-right whitespace-nowrap`}>
                        <RowActionMenu
                          primaryAction={{
                            label: isActive ? "Tất toán" : "Kích hoạt lại",
                            tone: isActive ? "default" : "blue",
                            onClick: () => {
                              updateInvestment(i.id, { status: isActive ? "CLOSED" : "ACTIVE" });
                              flashNotice(
                                isActive
                                  ? `Đã đánh dấu tất toán "${i.name}" ✓`
                                  : `Đã kích hoạt lại khoản đầu tư "${i.name}" ✓`
                              );
                            },
                          }}
                          menuAriaLabel={`Thao tác khác cho ${i.name}`}
                          menuItems={[
                            {
                              id: "edit",
                              label: "Chỉnh sửa khoản đầu tư",
                              icon: Pencil,
                              onClick: () => handleOpenEditInvest(i),
                            },
                            {
                              id: "duplicate",
                              label: "Nhân bản khoản đầu tư",
                              icon: Copy,
                              onClick: () => handleDuplicateInvest(i),
                            },
                            {
                              id: "copy-summary",
                              label: "Sao chép tóm tắt",
                              icon: ClipboardCopy,
                              separatorBefore: true,
                              groupLabel: "Tiện ích",
                              onClick: () => handleCopyInvestSummary(i),
                            },
                            {
                              id: "delete",
                              label: "Xóa khoản đầu tư",
                              icon: Trash2,
                              tone: "danger",
                              separatorBefore: true,
                              onClick: () => setDeleteInvestId(i.id),
                            },
                          ]}
                        />
                      </td>
                    </tr>
                  );
                })
                )}
              </tbody>
              {sortedInvestments.length > 0 && (
                <TableStickyFooter>
                  <tr>
                    <td colSpan={investLeadingColSpan} className="py-2.5 px-4 text-left text-slate-600 dark:text-slate-300">
                      Tổng danh mục ({sortedInvestments.length} khoản)
                    </td>
                    {investColVisibility.amount && (
                      <td className="py-2.5 px-4 text-right font-bold text-slate-800 dark:text-slate-100 whitespace-nowrap">
                        {formatVNDMasked(allInvestSummary.totalPrincipal, isPrivacyMode)}
                      </td>
                    )}
                    {investColVisibility.currentValue && (
                      <td className="py-2.5 px-4 text-right font-black text-blue-700 dark:text-blue-400 whitespace-nowrap">
                        {formatVNDMasked(allInvestSummary.totalCurrent, isPrivacyMode)}
                      </td>
                    )}
                    {investColVisibility.roi && (
                      <td
                        className={`py-2.5 px-4 text-right font-black whitespace-nowrap ${
                          allInvestSummary.totalGain >= 0
                            ? "text-emerald-600 dark:text-emerald-400"
                            : "text-rose-600 dark:text-rose-400"
                        }`}
                      >
                        {allInvestSummary.totalGain >= 0 ? "+" : ""}
                        {allInvestSummary.totalRoiPct}%
                      </td>
                    )}
                    <td colSpan={investTrailingColSpan} className="py-2.5 px-4 text-right text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      Lãi/Lỗ:{" "}
                      <span
                        className={
                          allInvestSummary.totalGain >= 0
                            ? "text-emerald-600 dark:text-emerald-400 font-black"
                            : "text-rose-600 dark:text-rose-400 font-black"
                        }
                      >
                        {allInvestSummary.totalGain >= 0 ? "+" : ""}
                        {formatVNDMasked(allInvestSummary.totalGain, isPrivacyMode)}
                      </span>
                    </td>
                  </tr>
                </TableStickyFooter>
              )}
            </table>
          </div>
          <div className="px-4 py-2 border-t border-slate-100 dark:border-slate-800 empty:hidden">
            <TablePagination
              currentPage={investPage}
              totalPages={investTotalPages}
              totalItems={sortedInvestments.length}
              pageSize={investPageSize}
              onPageChange={setInvestPage}
              onPageSizeChange={setInvestPageSize}
              accentTone="blue"
              itemLabel="khoản đầu tư"
            />
          </div>
        </div>
      </section>

      {/* Modal Trả / Thu Nợ (có kết nối ví Event Sourcing) */}
      <MotionDialog
        isOpen={payTargetDebt !== null}
        onClose={() => setPayTargetDebt(null)}
        zIndexClass="z-[55]"
        backdropClassName="bg-black/60 backdrop-blur-xs"
        panelClassName="w-full max-w-sm bg-white dark:bg-slate-900 rounded-xl shadow-2xl p-6 border border-[#DCE4EE] dark:border-slate-800 max-h-[90dvh] overflow-y-auto"
        ariaLabel={payTargetDebt ? `${payTargetDebt.type === "LEND" ? "Ghi nhận thu nợ" : "Ghi nhận trả nợ"} - ${payTargetDebt.name}` : "Thanh toán nợ"}
      >
        {payTargetDebt && (
          <>
            <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100 mb-1">
              {payTargetDebt.type === "LEND" ? "Ghi nhận thu nợ" : "Ghi nhận trả nợ"} - {payTargetDebt.name}
            </h3>
            <p className="text-xs text-slate-400 dark:text-slate-400 mb-4">
              Còn lại: {formatVNDMasked(payTargetDebt.totalAmount - payTargetDebt.paidAmount, isPrivacyMode)}
            </p>

            <form onSubmit={handlePayDebtSubmit} className="space-y-3.5">
              {payFormError && (
                <p role="alert" className="text-xs font-semibold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 rounded-lg px-3 py-2">
                  {payFormError}
                </p>
              )}
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Số tiền đợt này (VND)
                </label>
                <input
                  type="text"
                  autoFocus
                  required
                  value={payAmount}
                  onChange={(e) => {
                    const raw = e.target.value.replace(/[^0-9]/g, "");
                    setPayAmount(raw ? new Intl.NumberFormat("vi-VN").format(parseInt(raw, 10)) : "");
                  }}
                  placeholder="0"
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3.5 py-2 text-sm font-bold text-slate-800 dark:text-slate-100 outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Ghi nhận dòng tiền từ ví / ngân hàng
                </label>
                <select
                  value={paySourceAccountId}
                  onChange={(e) => setPaySourceAccountId(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100"
                >
                  <option value="">Chỉ cập nhật sổ nợ (Không trừ/cộng ví)</option>
                  {accounts
                    .filter((a) => a.type !== "CREDIT_CARD")
                    .map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name} ({formatVNDMasked(a.currentBalance, isPrivacyMode)})
                      </option>
                    ))}
                </select>
              </div>

              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setPayTargetDebt(null)}
                  className="flex-1 py-2.5 text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 rounded-md hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 text-xs font-bold bg-emerald-600 text-white rounded-md shadow-md hover:bg-emerald-700 transition-colors cursor-pointer"
                >
                  Xác nhận
                </button>
              </div>
            </form>
          </>
        )}
      </MotionDialog>

      {/* Modal Thêm / Sửa Khoản Nợ */}
      <MotionDialog
        isOpen={isDebtModalOpen}
        onClose={() => {
          setIsDebtModalOpen(false);
          setEditingDebt(null);
        }}
        zIndexClass="z-[55]"
        backdropClassName="bg-black/60 backdrop-blur-xs"
        panelClassName="w-full max-w-md bg-white dark:bg-slate-900 rounded-xl shadow-2xl p-6 border border-[#DCE4EE] dark:border-slate-800 max-h-[90dvh] overflow-y-auto"
        ariaLabel={editingDebt ? "Chỉnh sửa khoản nợ" : "Thêm khoản nợ mới"}
      >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <h3 className="text-base font-bold text-slate-800 dark:text-slate-100">
                {editingDebt ? "Chỉnh sửa khoản nợ" : "Thêm khoản nợ mới"}
              </h3>
              <button
                onClick={() => {
                  setIsDebtModalOpen(false);
                  setEditingDebt(null);
                }}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveDebt} className="space-y-3.5 pt-4">
              {debtFormError && (
                <p role="alert" className="text-xs font-semibold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 rounded-lg px-3 py-2">
                  {debtFormError}
                </p>
              )}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setDebtType("BORROW")}
                  className={`py-2 rounded-lg text-xs font-bold border cursor-pointer ${
                    debtType === "BORROW"
                      ? "bg-rose-600 text-white border-rose-600"
                      : "bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700"
                  }`}
                >
                  Đi vay (Phải trả)
                </button>
                <button
                  type="button"
                  onClick={() => setDebtType("LEND")}
                  className={`py-2 rounded-lg text-xs font-bold border cursor-pointer ${
                    debtType === "LEND"
                      ? "bg-blue-600 text-white border-blue-600"
                      : "bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700"
                  }`}
                >
                  Cho vay (Chờ thu)
                </button>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Tên khoản nợ</label>
                <input
                  type="text"
                  required
                  value={debtName}
                  onChange={(e) => setDebtName(e.target.value)}
                  placeholder="VD: Vay mua xe, Cho bạn mượn..."
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3.5 py-2 text-sm text-slate-800 dark:text-slate-100 outline-none focus:border-blue-500 font-semibold"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Số tiền gốc (VND)</label>
                  <input
                    type="text"
                    required
                    value={debtTotal}
                    onChange={(e) => {
                      const raw = e.target.value.replace(/[^0-9]/g, "");
                      setDebtTotal(raw ? new Intl.NumberFormat("vi-VN").format(parseInt(raw, 10)) : "");
                    }}
                    placeholder="0"
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3.5 py-2 text-sm text-slate-800 dark:text-slate-100 outline-none focus:border-blue-500 font-bold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Thành viên</label>
                  <select
                    value={debtMemberId}
                    onChange={(e) => setDebtMemberId(e.target.value as FamilyMember)}
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100"
                  >
                    <option value="SHARED">Tổ ấm chung</option>
                    <option value="HUSBAND">{settings.husbandName}</option>
                    <option value="WIFE">{settings.wifeName}</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Ngày phát sinh</label>
                  <input
                    type="date"
                    required
                    value={debtStartDate}
                    onChange={(e) => setDebtStartDate(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-800 dark:text-slate-100 outline-none focus:border-blue-500 font-semibold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Ngày đáo hạn</label>
                  <input
                    type="date"
                    required
                    value={debtDueDate}
                    onChange={(e) => setDebtDueDate(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-800 dark:text-slate-100 outline-none focus:border-blue-500 font-semibold"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Lãi suất (%/năm)</label>
                <input
                  type="number"
                  step="0.1"
                  value={debtInterest}
                  onChange={(e) => setDebtInterest(e.target.value)}
                  placeholder="0"
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3.5 py-2 text-sm text-slate-800 dark:text-slate-100 outline-none focus:border-blue-500 font-semibold"
                />
              </div>

              <div className="pt-2 flex gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setIsDebtModalOpen(false);
                    setEditingDebt(null);
                  }}
                  className="flex-1 py-2.5 rounded-md text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 rounded-md text-xs font-bold bg-blue-600 text-white hover:bg-blue-700 shadow-md shadow-blue-600/25 transition-colors cursor-pointer"
                >
                  {editingDebt ? "Lưu thay đổi" : "Lưu khoản nợ"}
                </button>
              </div>
            </form>
      </MotionDialog>

      {/* Modal Thêm / Sửa Đầu Tư */}
      <MotionDialog
        isOpen={isInvestModalOpen}
        onClose={() => {
          setIsInvestModalOpen(false);
          setEditingInvest(null);
        }}
        zIndexClass="z-[55]"
        backdropClassName="bg-black/60 backdrop-blur-xs"
        panelClassName="w-full max-w-md bg-white dark:bg-slate-900 rounded-xl shadow-2xl p-6 border border-[#DCE4EE] dark:border-slate-800 max-h-[90dvh] overflow-y-auto"
        ariaLabel={editingInvest ? "Chỉnh sửa khoản đầu tư" : "Thêm khoản đầu tư"}
      >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <h3 className="text-base font-bold text-slate-800 dark:text-slate-100">
                {editingInvest ? "Chỉnh sửa khoản đầu tư" : "Thêm khoản đầu tư"}
              </h3>
              <button
                onClick={() => {
                  setIsInvestModalOpen(false);
                  setEditingInvest(null);
                }}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveInvest} className="space-y-3.5 pt-4">
              {investFormError && (
                <p role="alert" className="text-xs font-semibold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 rounded-lg px-3 py-2">
                  {investFormError}
                </p>
              )}
              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Tên khoản đầu tư</label>
                <input
                  type="text"
                  required
                  value={invName}
                  onChange={(e) => setInvName(e.target.value)}
                  placeholder="VD: Vàng SJC, Cổ phiếu FPT..."
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3.5 py-2 text-sm text-slate-800 dark:text-slate-100 outline-none focus:border-blue-500 font-semibold"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Loại đầu tư</label>
                  <select
                    value={invType}
                    onChange={(e) => setInvType(e.target.value as InvestmentType)}
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-800 dark:text-slate-100 outline-none focus:border-blue-500 font-semibold cursor-pointer"
                  >
                    <option value="GOLD">Vàng</option>
                    <option value="SAVINGS">Tiết kiệm ngân hàng</option>
                    <option value="STOCK">Cổ phiếu / Chứng khoán</option>
                    <option value="OTHER">Khác</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Thành viên</label>
                  <select
                    value={invMemberId}
                    onChange={(e) => setInvMemberId(e.target.value as FamilyMember)}
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100"
                  >
                    <option value="SHARED">Tổ ấm chung</option>
                    <option value="HUSBAND">{settings.husbandName}</option>
                    <option value="WIFE">{settings.wifeName}</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Số tiền vốn gốc (VND)</label>
                  <input
                    type="text"
                    required
                    value={invAmount}
                    onChange={(e) => {
                      const raw = e.target.value.replace(/[^0-9]/g, "");
                      setInvAmount(raw ? new Intl.NumberFormat("vi-VN").format(parseInt(raw, 10)) : "");
                    }}
                    placeholder="0"
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-800 dark:text-slate-100 outline-none focus:border-blue-500 font-bold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Giá trị hiện tại (VND)</label>
                  <input
                    type="text"
                    value={invCurrentValue}
                    onChange={(e) => {
                      const raw = e.target.value.replace(/[^0-9]/g, "");
                      setInvCurrentValue(raw ? new Intl.NumberFormat("vi-VN").format(parseInt(raw, 10)) : "");
                    }}
                    placeholder="Tự tính nếu trống"
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-sm text-blue-700 dark:text-blue-400 outline-none focus:border-blue-500 font-bold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Lợi nhuận kỳ vọng (%)</label>
                  <input
                    type="number"
                    step="0.1"
                    value={invProfit}
                    onChange={(e) => setInvProfit(e.target.value)}
                    placeholder="6.5"
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3.5 py-2 text-sm text-slate-800 dark:text-slate-100 outline-none focus:border-blue-500 font-semibold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Ngày bắt đầu</label>
                  <input
                    type="date"
                    required
                    value={invStartDate}
                    onChange={(e) => setInvStartDate(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-800 dark:text-slate-100 outline-none focus:border-blue-500 font-semibold"
                  />
                </div>
              </div>

              <div className="pt-2 flex gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setIsInvestModalOpen(false);
                    setEditingInvest(null);
                  }}
                  className="flex-1 py-2.5 rounded-md text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 rounded-md text-xs font-bold bg-blue-600 text-white hover:bg-blue-700 shadow-md shadow-blue-600/25 transition-colors cursor-pointer"
                >
                  {editingInvest ? "Lưu thay đổi" : "Lưu đầu tư"}
                </button>
              </div>
            </form>
      </MotionDialog>

      <ConfirmDialog
        isOpen={deleteDebtId !== null}
        title="Xóa khoản nợ này?"
        message="Khoản nợ này sẽ bị xóa khỏi danh sách theo dõi."
        confirmLabel="Xóa"
        cancelLabel="Hủy"
        isDanger={true}
        onConfirm={() => {
          if (deleteDebtId) {
            deleteDebt(deleteDebtId);
            setDeleteDebtId(null);
          }
        }}
        onCancel={() => setDeleteDebtId(null)}
      />

      <ConfirmDialog
        isOpen={deleteInvestId !== null}
        title="Xóa khoản đầu tư này?"
        message="Khoản đầu tư này sẽ bị xóa khỏi danh mục của bạn."
        confirmLabel="Xóa"
        cancelLabel="Hủy"
        isDanger={true}
        onConfirm={() => {
          if (deleteInvestId) {
            deleteInvestment(deleteInvestId);
            setDeleteInvestId(null);
          }
        }}
        onCancel={() => setDeleteInvestId(null)}
      />
    </div>
  );
}
