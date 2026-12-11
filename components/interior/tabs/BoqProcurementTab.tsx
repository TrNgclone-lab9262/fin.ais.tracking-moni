"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  ArrowRightLeft,
  Check,
  CheckCircle2,
  CheckSquare,
  ClipboardCopy,
  Copy,
  Download,
  Eye,
  FileText,
  GitCompareArrows,
  History,
  Lock,
  Plus,
  Search,
  Square,
  Trash2,
  Wallet,
  X,
  SlidersHorizontal,
} from "lucide-react";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { MotionDialog } from "@/components/common/MotionPrimitives";
import { ModalFooter } from "@/components/common/ModalFooter";
import { BoqItemSidePeek, BoqItemSidePeekPatch } from "@/components/interior/BoqItemSidePeek";
import { InteriorBoqAiAndPaymentPanel } from "@/components/interior/InteriorBoqAiAndPaymentPanel";
import {
  ActiveFilterChipItem,
  ActiveFilterChips,
  ColumnVisibilityMenu,
  ContextualBulkBar,
  createSavedFlashKey,
  DensitySwitcher,
  HighlightText,
  InlineEditableCell,
  QuickStatusTabs,
  RowActionMenu,
  RowActionMenuItem,
  SelectionHeaderCell,
  SelectionRowCell,
  SortableHeaderCell,
  SortDirection,
  TableColumnToggleItem,
  TableEmptyState,
  TablePagination,
  TableShortcutsHelp,
  TableStickyFooter,
  useRowSelection,
  useSavedCellFlash,
  useTableDensity,
  useTableKeyboardNavigation,
  useTablePagination,
} from "@/components/common/table";
import { getScopedStorageKey } from "@/lib/storage";
import { copyTextToClipboard } from "@/lib/rowClipboard";
import { useFinance } from "@/context/FinanceContext";
import {
  FamilyMember,
  InteriorBoqGroup,
  InteriorBoqPaymentStage,
  InteriorDesignScenario,
  InteriorExecutionPhase,
  InteriorProcurementStatus,
} from "@/types/finance";
import {
  BOQ_GROUP_META,
  BOQ_PAYMENT_STAGE_META,
  BoqUnifiedRow,
  EXECUTION_PHASE_META,
  ScenarioBoqSummary,
  compareInteriorScenarios,
  exportBoqToCsv,
  exportSelectedBoqRowsToCsv,
} from "@/lib/interiorBoqEngine";
import { formatChiWeight } from "@/lib/goldEngine";
import { formatShortVNDMasked, formatVNDMasked } from "@/lib/formatters";

const PROCUREMENT_STATUS_META: Record<
  InteriorProcurementStatus,
  { label: string; colorClass: string }
> = {
  PLANNED: { label: "Dự kiến", colorClass: "text-slate-600 dark:text-slate-300" },
  QUOTED: { label: "Đã báo giá", colorClass: "text-amber-700 dark:text-amber-300" },
  DEPOSITED: { label: "Đã đặt cọc", colorClass: "text-blue-700 dark:text-blue-300" },
  INSTALLED: { label: "Đã nghiệm thu", colorClass: "text-emerald-700 dark:text-emerald-300" },
};

type BoqSortField = "name" | "unitPrice" | "totalPrice" | "paid" | "status";
type BoqColumnId =
  | "name"
  | "spec"
  | "unitPrice"
  | "totalPrice"
  | "paidRemaining"
  | "status";

const BOQ_COLS_STORAGE_KEY = "HOME_MONI_TABLE_COLS_V2::interior_boq";

const DEFAULT_BOQ_COLUMNS: TableColumnToggleItem[] = [
  { id: "name", label: "Hạng mục & NCC", visible: true, hideable: false },
  { id: "spec", label: "Quy cách (cột riêng)", visible: false, hideable: true },
  { id: "unitPrice", label: "Đơn giá (VNĐ)", visible: true, hideable: true },
  { id: "totalPrice", label: "Thành tiền (VNĐ)", visible: true, hideable: true },
  { id: "paidRemaining", label: "Đã chi / Còn", visible: true, hideable: true },
  { id: "status", label: "Trạng thái", visible: true, hideable: true },
];

function readStoredBoqColumns(): Record<BoqColumnId, boolean> {
  const fallback: Record<BoqColumnId, boolean> = {
    name: true,
    spec: false,
    unitPrice: true,
    totalPrice: true,
    paidRemaining: true,
    status: true,
  };
  if (typeof window === "undefined") return fallback;
  try {
    const key = getScopedStorageKey(BOQ_COLS_STORAGE_KEY) || BOQ_COLS_STORAGE_KEY;
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<Record<BoqColumnId, boolean>>;
    return {
      name: true,
      spec: typeof parsed.spec === "boolean" ? parsed.spec : false,
      unitPrice: typeof parsed.unitPrice === "boolean" ? parsed.unitPrice : true,
      totalPrice: typeof parsed.totalPrice === "boolean" ? parsed.totalPrice : true,
      paidRemaining:
        typeof parsed.paidRemaining === "boolean" ? parsed.paidRemaining : true,
      status: typeof parsed.status === "boolean" ? parsed.status : true,
    };
  } catch {
    return fallback;
  }
}

interface BoqProcurementTabProps {
  activeScenario: InteriorDesignScenario;
  allScenarioBoqs: { scenario: InteriorDesignScenario; boq: ScenarioBoqSummary }[];
  activeBoq: ScenarioBoqSummary;
  onRequestPrintSpecSheet: () => void;
}

export function BoqProcurementTab({
  activeScenario,
  allScenarioBoqs,
  activeBoq,
  onRequestPrintSpecSheet,
}: BoqProcurementTabProps) {
  const {
    setActiveInteriorScenario,
    updateInteriorScenarioMeta,
    updateInteriorFurnitureItem,
    addInteriorExtraBoqItem,
    updateInteriorExtraBoqItem,
    deleteInteriorExtraBoqItem,
    updateBoqItemStatus,
    bulkUpdateBoqItems,
    bulkDeleteExtraBoqItems,
    recordBoqPaymentToFinance,
    deleteBoqPaymentRecord,
    accounts,
    goldPortfolio,
    interiorStudio,
    settings,
    isPrivacyMode,
  } = useFinance();

  const isScenarioLocked = Boolean(activeScenario.isLockedBaseline);
  const [boqGroupFilter, setBoqGroupFilter] = useState<InteriorBoqGroup | "ALL">("ALL");
  const [phaseFilter, setPhaseFilter] = useState<InteriorExecutionPhase | "ALL">("ALL");
  const [boqStatusFilter, setBoqStatusFilter] = useState<InteriorProcurementStatus | "ALL">("ALL");
  const [boqSearch, setBoqSearch] = useState<string>("");
  const [boqSortField, setBoqSortField] = useState<BoqSortField | null>(null);
  const [boqSortDir, setBoqSortDir] = useState<SortDirection>("desc");
  const {
    density: boqDensity,
    setDensity: setBoqDensity,
    config: boqDensityConfig,
  } = useTableDensity("interior_boq");
  const [boqColVisibility, setBoqColVisibility] = useState<Record<BoqColumnId, boolean>>(
    () => readStoredBoqColumns()
  );
  const [activePeekRowKey, setActivePeekRowKey] = useState<string | null>(null);
  const [expandedPaymentsRowKey, setExpandedPaymentsRowKey] = useState<string | null>(null);
  const [pendingDeleteExtraRow, setPendingDeleteExtraRow] = useState<BoqUnifiedRow | null>(null);
  const [pendingDeletePayment, setPendingDeletePayment] = useState<{
    origin: "3D_ITEM" | "EXTRA_LINE";
    itemId: string;
    itemName: string;
    paymentId: string;
    amountVnd: number;
    stageLabel: string;
    hasLinkedTx: boolean;
  } | null>(null);
  const [deleteLinkedWalletTx, setDeleteLinkedWalletTx] = useState<boolean>(true);
  const [isBulkDeleteBoqOpen, setIsBulkDeleteBoqOpen] = useState<boolean>(false);
  const [isAddExtraModalOpen, setIsAddExtraModalOpen] = useState<boolean>(false);
  const [isCompareModalOpen, setIsCompareModalOpen] = useState<boolean>(false);
  const [compareTargetId, setCompareTargetId] = useState<string>(() => {
    const other = allScenarioBoqs.find((x) => x.scenario.id !== activeScenario.id);
    return other ? other.scenario.id : activeScenario.id;
  });

  // Add extra BOQ modal fields
  const [extraName, setExtraName] = useState("");
  const [extraGroup, setExtraGroup] = useState<InteriorBoqGroup>("FINISHING_DECOR");
  const [extraUnit, setExtraUnit] = useState("gói");
  const [extraQty, setExtraQty] = useState("1");
  const [extraPrice, setExtraPrice] = useState("2500000");
  const [extraVendor, setExtraVendor] = useState("");
  const [extraLeadDays, setExtraLeadDays] = useState("");
  const [extraWarranty, setExtraWarranty] = useState("");
  const [extraNote, setExtraNote] = useState("");

  // Multi-tranche Payment modal fields
  const [payRow, setPayRow] = useState<BoqUnifiedRow | null>(null);
  const [payStage, setPayStage] = useState<InteriorBoqPaymentStage>("DEPOSIT");
  const [payAmount, setPayAmount] = useState("");
  const [payAccountId, setPayAccountId] = useState(
    () => accounts.find((a) => a.type !== "CREDIT_CARD")?.id || accounts[0]?.id || ""
  );
  const [payMemberId, setPayMemberId] = useState<FamilyMember>("HUSBAND");
  const [payDate, setPayDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [payNote, setPayNote] = useState("");
  const [payNotice, setPayNotice] = useState<string | null>(null);
  const [payError, setPayError] = useState<string | null>(null);
  const [extraError, setExtraError] = useState<string | null>(null);
  const [isMobileSelectMode, setIsMobileSelectMode] = useState<boolean>(false);
  const [isShortcutsOpen, setIsShortcutsOpen] = useState<boolean>(false);
  const boqSearchInputRef = useRef<HTMLInputElement>(null);
  const noticeTimerRef = useRef<number | null>(null);
  const { triggerFlash: triggerBoqFlash, isFlashed: isBoqCellFlashed } = useSavedCellFlash();

  useEffect(() => {
    return () => {
      if (noticeTimerRef.current !== null) {
        window.clearTimeout(noticeTimerRef.current);
      }
    };
  }, []);

  const flashNotice = (msg: string, durationMs = 4500) => {
    setPayNotice(msg);
    if (noticeTimerRef.current !== null) {
      window.clearTimeout(noticeTimerRef.current);
    }
    noticeTimerRef.current = window.setTimeout(() => {
      setPayNotice(null);
      noticeTimerRef.current = null;
    }, durationMs);
  };

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const key = getScopedStorageKey(BOQ_COLS_STORAGE_KEY) || BOQ_COLS_STORAGE_KEY;
      window.localStorage.setItem(key, JSON.stringify(boqColVisibility));
    } catch {
      // Ignore quota errors
    }
  }, [boqColVisibility]);

  const handleToggleBoqColumn = (colId: string) => {
    const id = colId as BoqColumnId;
    if (id === "name") return;
    setBoqColVisibility((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleResetBoqColumns = () => {
    setBoqColVisibility({
      name: true,
      spec: false,
      unitPrice: true,
      totalPrice: true,
      paidRemaining: true,
      status: true,
    });
  };

  const boqColumnToggleItems = useMemo<TableColumnToggleItem[]>(
    () =>
      DEFAULT_BOQ_COLUMNS.map((c) => ({
        ...c,
        visible: boqColVisibility[c.id as BoqColumnId] ?? true,
      })),
    [boqColVisibility]
  );

  const handleBoqSort = (field: BoqSortField) => {
    if (boqSortField === field) {
      if (boqSortDir === "desc") {
        setBoqSortDir("asc");
      } else {
        setBoqSortField(null);
      }
    } else {
      setBoqSortField(field);
      setBoqSortDir(field === "name" || field === "status" ? "asc" : "desc");
    }
    setBoqPage(1);
  };

  const nhanBidPerChi = goldPortfolio.quotes.NHAN_9999?.buyPricePerChi || 9_050_000;

  const boqStatusCounts = useMemo(() => {
    const q = boqSearch.trim().toLowerCase();
    const counts: Record<InteriorProcurementStatus | "ALL", number> = {
      ALL: 0,
      PLANNED: 0,
      QUOTED: 0,
      DEPOSITED: 0,
      INSTALLED: 0,
    };
    for (const r of activeBoq.rows) {
      const groupOk = boqGroupFilter === "ALL" || r.boqGroup === boqGroupFilter;
      const phaseOk = phaseFilter === "ALL" || r.executionPhase === phaseFilter;
      if (!groupOk || !phaseOk) continue;
      if (q) {
        const hay = [
          r.name,
          r.vendorName || "",
          r.note || "",
          r.specLabel,
          BOQ_GROUP_META[r.boqGroup].shortLabel,
          PROCUREMENT_STATUS_META[r.procurementStatus].label,
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) continue;
      }
      counts.ALL += 1;
      counts[r.procurementStatus] += 1;
    }
    return counts;
  }, [activeBoq.rows, boqGroupFilter, phaseFilter, boqSearch]);

  const filteredRows = useMemo(() => {
    const q = boqSearch.trim().toLowerCase();
    const list = activeBoq.rows.filter((r) => {
      const groupOk = boqGroupFilter === "ALL" || r.boqGroup === boqGroupFilter;
      const phaseOk = phaseFilter === "ALL" || r.executionPhase === phaseFilter;
      const statusOk =
        boqStatusFilter === "ALL" || r.procurementStatus === boqStatusFilter;
      if (!groupOk || !phaseOk || !statusOk) return false;
      if (!q) return true;
      const hay = [
        r.name,
        r.vendorName || "",
        r.note || "",
        r.specLabel,
        BOQ_GROUP_META[r.boqGroup].shortLabel,
        PROCUREMENT_STATUS_META[r.procurementStatus].label,
      ]
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });

    if (!boqSortField) return list;

    const dir = boqSortDir === "asc" ? 1 : -1;
    const statusOrder: Record<InteriorProcurementStatus, number> = {
      PLANNED: 0,
      QUOTED: 1,
      DEPOSITED: 2,
      INSTALLED: 3,
    };

    return [...list].sort((a, b) => {
      let cmp = 0;
      switch (boqSortField) {
        case "name":
          cmp = a.name.localeCompare(b.name, "vi");
          break;
        case "unitPrice":
          cmp = a.unitPriceVnd - b.unitPriceVnd;
          break;
        case "totalPrice":
          cmp = a.totalPriceVnd - b.totalPriceVnd;
          break;
        case "paid":
          cmp = a.paidAmountVnd - b.paidAmountVnd;
          break;
        case "status":
          cmp = statusOrder[a.procurementStatus] - statusOrder[b.procurementStatus];
          break;
      }
      return cmp * dir;
    });
  }, [
    activeBoq.rows,
    boqGroupFilter,
    phaseFilter,
    boqStatusFilter,
    boqSearch,
    boqSortField,
    boqSortDir,
  ]);

  const isFilteredBoq =
    boqGroupFilter !== "ALL" ||
    phaseFilter !== "ALL" ||
    boqStatusFilter !== "ALL" ||
    boqSearch.trim().length > 0;

  const boqActiveFilterChips = useMemo<ActiveFilterChipItem[]>(() => {
    const chips: ActiveFilterChipItem[] = [];
    if (boqStatusFilter !== "ALL") {
      chips.push({
        id: "status",
        label: "Trạng thái",
        value: PROCUREMENT_STATUS_META[boqStatusFilter].label,
        onRemove: () => setBoqStatusFilter("ALL"),
      });
    }
    if (boqGroupFilter !== "ALL") {
      chips.push({
        id: "group",
        label: "Nhóm",
        value: BOQ_GROUP_META[boqGroupFilter].shortLabel,
        onRemove: () => setBoqGroupFilter("ALL"),
      });
    }
    if (phaseFilter !== "ALL") {
      chips.push({
        id: "phase",
        label: "Giai đoạn",
        value: EXECUTION_PHASE_META[phaseFilter].shortLabel,
        onRemove: () => setPhaseFilter("ALL"),
      });
    }
    if (boqSearch.trim()) {
      chips.push({
        id: "search",
        label: "Từ khóa",
        value: boqSearch.trim(),
        onRemove: () => setBoqSearch(""),
      });
    }
    return chips;
  }, [boqStatusFilter, boqGroupFilter, phaseFilter, boqSearch]);

  const {
    currentPage: boqPage,
    setCurrentPage: setBoqPage,
    pageSize: boqPageSize,
    setPageSize: setBoqPageSize,
    totalPages: boqTotalPages,
    startIndex: boqStartIndex,
    endIndex: boqEndIndex,
  } = useTablePagination("interior_boq", filteredRows.length, 25);

  const paginatedBoqRows = useMemo(
    () => filteredRows.slice(boqStartIndex, boqEndIndex),
    [filteredRows, boqStartIndex, boqEndIndex]
  );

  const handleResetAllBoqFilters = () => {
    setBoqStatusFilter("ALL");
    setBoqGroupFilter("ALL");
    setPhaseFilter("ALL");
    setBoqSearch("");
    setBoqPage(1);
  };

  const filteredBoqSummary = useMemo(
    () =>
      filteredRows.reduce(
        (acc, r) => ({
          totalPriceVnd: acc.totalPriceVnd + r.totalPriceVnd,
          paidAmountVnd: acc.paidAmountVnd + r.paidAmountVnd,
          remainingAmountVnd: acc.remainingAmountVnd + r.remainingAmountVnd,
        }),
        { totalPriceVnd: 0, paidAmountVnd: 0, remainingAmountVnd: 0 }
      ),
    [filteredRows]
  );

  const boqVisibleDataCols = (
    ["name", "spec", "unitPrice", "totalPrice", "paidRemaining", "status"] as BoqColumnId[]
  ).filter((c) => boqColVisibility[c]);
  const boqTotalCols = 1 + boqVisibleDataCols.length + 1;
  const boqTotalPriceIdx = boqVisibleDataCols.indexOf("totalPrice");
  const boqPaidIdx = boqVisibleDataCols.indexOf("paidRemaining");

  const visibleBoqRowKeys = useMemo(
    () => paginatedBoqRows.map((r) => `${r.origin}_${r.id}`),
    [paginatedBoqRows]
  );

  const {
    selectedSet: selectedBoqKeys,
    allVisibleSelected: allBoqSelected,
    someVisibleSelected: someBoqSelected,
    toggleRow: toggleBoqRow,
    toggleAllVisible: toggleAllBoqVisible,
    selectAllIds: selectAllBoqIds,
    clearSelection: clearBoqSelection,
  } = useRowSelection(visibleBoqRowKeys);

  const { focusedRowId: focusedBoqRowKey } = useTableKeyboardNavigation({
    rowIds: visibleBoqRowKeys,
    searchInputRef: boqSearchInputRef,
    onOpenRow: (rowKey) => setActivePeekRowKey(rowKey),
    onToggleSelectRow: (rowKey) => toggleBoqRow(rowKey, false),
    onToggleShortcutsHelp: () => setIsShortcutsOpen((prev) => !prev),
  });

  const validSelectedBoqRows = useMemo(
    () => activeBoq.rows.filter((r) => selectedBoqKeys.has(`${r.origin}_${r.id}`)),
    [activeBoq.rows, selectedBoqKeys]
  );

  const selectedBoqSummary = useMemo(() => {
    let totalPriceVnd = 0;
    let remainingAmountVnd = 0;
    const editableItems: Array<{ origin: "3D_ITEM" | "EXTRA_LINE"; id: string }> = [];
    const extraLineIds: string[] = [];
    for (const r of validSelectedBoqRows) {
      totalPriceVnd += r.totalPriceVnd;
      remainingAmountVnd += r.remainingAmountVnd;
      if (r.source !== "DEVELOPER_INCLUDED") {
        editableItems.push({ origin: r.origin, id: r.id });
      }
      if (r.origin === "EXTRA_LINE") {
        extraLineIds.push(r.id);
      }
    }
    return {
      totalPriceVnd,
      remainingAmountVnd,
      editableItems,
      extraLineIds,
    };
  }, [validSelectedBoqRows]);

  const compareTargetScenario = useMemo(() => {
    const found = allScenarioBoqs.find((x) => x.scenario.id === compareTargetId)?.scenario;
    if (found && found.id !== activeScenario.id) return found;
    return allScenarioBoqs.find((x) => x.scenario.id !== activeScenario.id)?.scenario || null;
  }, [allScenarioBoqs, compareTargetId, activeScenario.id]);

  const diffSummary = useMemo(() => {
    if (!isCompareModalOpen || !compareTargetScenario) return null;
    return compareInteriorScenarios(activeScenario, compareTargetScenario);
  }, [isCompareModalOpen, activeScenario, compareTargetScenario]);

  const handleOpenPayModal = (row: BoqUnifiedRow) => {
    setPayError(null);
    setPayRow(row);
    const remaining = Math.max(0, row.remainingAmountVnd);
    const defaultStage: InteriorBoqPaymentStage =
      row.payments.length === 0
        ? "DEPOSIT"
        : row.payments.length === 1
          ? "DELIVERY"
          : "ACCEPTANCE";
    setPayStage(defaultStage);
    const suggested =
      row.payments.length === 0
        ? Math.round(row.totalPriceVnd * 0.4)
        : remaining > 0
          ? remaining
          : row.totalPriceVnd;
    setPayAmount(String(suggested));
    setPayAccountId(accounts.find((a) => a.type !== "CREDIT_CARD")?.id || accounts[0]?.id || "");
    setPayNote("");
  };

  const handleConfirmBoqPayment = (e: React.FormEvent) => {
    e.preventDefault();
    setPayError(null);
    if (!payRow) return;
    const resolvedAccountId = payAccountId || accounts[0]?.id || "";
    if (!resolvedAccountId) {
      setPayError("Chưa có tài khoản / ví khả dụng trong FINANCE để ghi chi.");
      return;
    }
    const amountNum = Number(payAmount.replace(/[^0-9]/g, ""));
    if (!Number.isFinite(amountNum) || amountNum <= 0) {
      setPayError("Số tiền đợt thanh toán phải lớn hơn 0.");
      return;
    }

    recordBoqPaymentToFinance({
      origin: payRow.origin,
      itemId: payRow.id,
      itemName: payRow.name,
      amountVnd: amountNum,
      accountId: resolvedAccountId,
      memberId: payMemberId,
      date: payDate,
      stage: payStage,
      note:
        payNote.trim() ||
        `${BOQ_PAYMENT_STAGE_META[payStage].label} · ${interiorStudio.apartmentCode || "SKYONE STUDIO"} (${activeScenario.shortLabel})`,
    });

    const rowName = payRow.name;
    setPayRow(null);
    setPayError(null);
    flashNotice(
      `Đã ghi nhận ${BOQ_PAYMENT_STAGE_META[payStage].label} ${formatShortVNDMasked(amountNum, isPrivacyMode)} cho "${rowName}" vào Sổ Thu Chi.`
    );
  };

  const handleCreateExtraBoq = (e: React.FormEvent) => {
    e.preventDefault();
    setExtraError(null);
    const parsedQty = Number(extraQty);
    const qty = Number.isFinite(parsedQty) && parsedQty >= 1 ? Math.round(parsedQty) : 1;
    const parsedPrice = Number(extraPrice.replace(/[^0-9]/g, ""));
    const unitPrice = Number.isFinite(parsedPrice) && parsedPrice >= 0 ? parsedPrice : 0;
    if (!extraName.trim()) {
      setExtraError("Vui lòng nhập tên hạng mục BOQ.");
      return;
    }

    const parsedLead = extraLeadDays ? Number(extraLeadDays) : NaN;
    const parsedWarranty = extraWarranty ? Number(extraWarranty) : NaN;

    addInteriorExtraBoqItem({
      name: extraName.trim(),
      roomId: "room_living_dining",
      boqGroup: extraGroup,
      source: extraGroup === "DEVELOPER_INCLUDED" ? "DEVELOPER_INCLUDED" : "NEW_PURCHASE",
      unit: extraUnit.trim() || "gói",
      quantity: qty,
      unitPriceVnd: unitPrice,
      procurementStatus: "PLANNED",
      vendorName: extraVendor.trim() || undefined,
      leadTimeDays: Number.isFinite(parsedLead) ? Math.max(0, Math.round(parsedLead)) : undefined,
      warrantyMonths: Number.isFinite(parsedWarranty) ? Math.max(0, Math.round(parsedWarranty)) : undefined,
      note: extraNote.trim() || undefined,
    });
    setExtraName("");
    setExtraVendor("");
    setExtraLeadDays("");
    setExtraWarranty("");
    setExtraNote("");
    setExtraError(null);
    setIsAddExtraModalOpen(false);
  };

  const handleRowUnitPriceCommit = (row: BoqUnifiedRow, rawValue: string): boolean => {
    const parsed = Number(rawValue.replace(/[^0-9]/g, ""));
    const val = Number.isFinite(parsed) && parsed >= 0 ? Math.round(parsed) : 0;
    if (val === row.unitPriceVnd) return false;
    if (row.origin === "3D_ITEM") {
      updateInteriorFurnitureItem(row.id, { unitPriceVnd: val });
    } else {
      updateInteriorExtraBoqItem(row.id, { unitPriceVnd: val });
    }
    const rowKey = `${row.origin}_${row.id}`;
    triggerBoqFlash(createSavedFlashKey(rowKey, "unitPrice"));
    flashNotice(
      `Đã cập nhật đơn giá "${row.name}" → ${formatVNDMasked(val, isPrivacyMode)} ✓`,
      2400
    );
    return true;
  };

  const activePeekRow = useMemo(() => {
    if (!activePeekRowKey) return null;
    return activeBoq.rows.find((r) => `${r.origin}_${r.id}` === activePeekRowKey) || null;
  }, [activeBoq.rows, activePeekRowKey]);

  const activePeekIndex = useMemo(() => {
    if (!activePeekRowKey) return -1;
    return filteredRows.findIndex((r) => `${r.origin}_${r.id}` === activePeekRowKey);
  }, [filteredRows, activePeekRowKey]);

  const handleSidePeekSave = (row: BoqUnifiedRow, patch: BoqItemSidePeekPatch): boolean => {
    if (row.origin === "3D_ITEM") {
      updateInteriorFurnitureItem(row.id, {
        ...(patch.name !== undefined ? { name: patch.name } : {}),
        ...(patch.unitPriceVnd !== undefined ? { unitPriceVnd: patch.unitPriceVnd } : {}),
        ...(patch.executionPhase !== undefined ? { executionPhase: patch.executionPhase } : {}),
        ...(patch.procurementStatus !== undefined
          ? { procurementStatus: patch.procurementStatus }
          : {}),
        vendorName: patch.vendorName,
        leadTimeDays: patch.leadTimeDays,
        warrantyMonths: patch.warrantyMonths,
        note: patch.note,
      });
    } else {
      updateInteriorExtraBoqItem(row.id, {
        ...(patch.name !== undefined ? { name: patch.name } : {}),
        ...(patch.unitPriceVnd !== undefined ? { unitPriceVnd: patch.unitPriceVnd } : {}),
        ...(patch.quantity !== undefined ? { quantity: patch.quantity } : {}),
        ...(patch.unit !== undefined ? { unit: patch.unit } : {}),
        ...(patch.executionPhase !== undefined ? { executionPhase: patch.executionPhase } : {}),
        ...(patch.procurementStatus !== undefined
          ? { procurementStatus: patch.procurementStatus }
          : {}),
        vendorName: patch.vendorName,
        leadTimeDays: patch.leadTimeDays,
        warrantyMonths: patch.warrantyMonths,
        note: patch.note,
      });
    }
    const rowKey = `${row.origin}_${row.id}`;
    triggerBoqFlash(createSavedFlashKey(rowKey, "peek"));
    flashNotice(`Đã lưu hạng mục "${patch.name || row.name}" ✓`, 2600);
    return true;
  };

  const handleToggleRowPhase = (row: BoqUnifiedRow) => {
    if (row.source === "DEVELOPER_INCLUDED") return;
    const nextPhase: InteriorExecutionPhase =
      row.executionPhase === "PHASE_2_UPGRADE" ? "PHASE_1_MOVE_IN" : "PHASE_2_UPGRADE";
    if (row.origin === "3D_ITEM") {
      updateInteriorFurnitureItem(row.id, { executionPhase: nextPhase });
    } else {
      updateInteriorExtraBoqItem(row.id, { executionPhase: nextPhase });
    }
    const rowKey = `${row.origin}_${row.id}`;
    triggerBoqFlash(createSavedFlashKey(rowKey, "phase"));
  };

  const handleDuplicateBoqRow = (row: BoqUnifiedRow) => {
    if (isScenarioLocked) return;
    const created = addInteriorExtraBoqItem({
      name: `${row.name} (Bản sao)`,
      roomId: row.roomId || "room_living_dining",
      boqGroup: row.boqGroup,
      executionPhase: row.executionPhase,
      source: row.source === "DEVELOPER_INCLUDED" ? "NEW_PURCHASE" : row.source,
      unit: row.unit || "gói",
      quantity: row.quantity || 1,
      unitPriceVnd: row.unitPriceVnd,
      procurementStatus: "PLANNED",
      vendorName: row.vendorName,
      leadTimeDays: row.leadTimeDays,
      warrantyMonths: row.warrantyMonths,
      note: row.note,
    });
    triggerBoqFlash(createSavedFlashKey(`EXTRA_LINE_${created.id}`, "peek"));
    flashNotice(`Đã nhân bản hạng mục "${row.name}" vào BOQ ✓`, 2600);
  };

  const handleAdvanceBoqStatus = (row: BoqUnifiedRow) => {
    if (isScenarioLocked || row.source === "DEVELOPER_INCLUDED") return;
    const order: InteriorProcurementStatus[] = [
      "PLANNED",
      "QUOTED",
      "DEPOSITED",
      "INSTALLED",
    ];
    const currentIdx = order.indexOf(row.procurementStatus);
    if (currentIdx === -1 || currentIdx >= order.length - 1) return;
    const nextStatus = order[currentIdx + 1];
    updateBoqItemStatus(row.origin, row.id, nextStatus);
    const rowKey = `${row.origin}_${row.id}`;
    triggerBoqFlash(createSavedFlashKey(rowKey, "status"));
    flashNotice(
      `Đã chuyển "${row.name}" → ${PROCUREMENT_STATUS_META[nextStatus].label} ✓`,
      2400
    );
  };

  const handleCopyBoqSummary = async (row: BoqUnifiedRow) => {
    const summaryLine = [
      row.name,
      row.specLabel,
      `Thành tiền: ${formatVNDMasked(row.totalPriceVnd, isPrivacyMode)}`,
      `Đã chi: ${formatVNDMasked(row.paidAmountVnd, isPrivacyMode)}`,
      PROCUREMENT_STATUS_META[row.procurementStatus].label,
      row.vendorName ? `NCC: ${row.vendorName}` : null,
      `ID: ${row.id}`,
    ]
      .filter(Boolean)
      .join(" | ");
    const ok = await copyTextToClipboard(summaryLine);
    flashNotice(
      ok ? "Đã sao chép tóm tắt hạng mục BOQ ✓" : "Không thể truy cập Clipboard.",
      2400
    );
  };

  const handleExportBoqRowCsv = (row: BoqUnifiedRow) => {
    exportSelectedBoqRowsToCsv(activeScenario, [row], {
      maskSensitive: isPrivacyMode,
    });
    flashNotice(`Đã xuất CSV cho hạng mục "${row.name}" ✓`, 2400);
  };

  const handleRowStatusChange = (
    row: BoqUnifiedRow,
    nextStatus: InteriorProcurementStatus
  ) => {
    if (nextStatus === row.procurementStatus) return;
    updateBoqItemStatus(row.origin, row.id, nextStatus);
    const rowKey = `${row.origin}_${row.id}`;
    triggerBoqFlash(createSavedFlashKey(rowKey, "status"));
  };

  const handleContingencyCommit = (rawValue: string): boolean => {
    const rawPct = Number(rawValue);
    const pct = Number.isFinite(rawPct) ? Math.max(0, Math.min(30, rawPct)) : 0;
    if (pct === activeScenario.contingencyPercent) return false;
    updateInteriorScenarioMeta(activeScenario.id, { contingencyPercent: pct });
    triggerBoqFlash(createSavedFlashKey("scenario", "contingency"));
    flashNotice(`Đã cập nhật tỷ lệ dự phòng phát sinh → ${pct}% ✓`, 2400);
    return true;
  };

  return (
    <div className="space-y-6">
      {payNotice && (
        <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-xs font-bold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{payNotice}</span>
        </div>
      )}

      {isScenarioLocked && (
        <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 text-amber-900 dark:text-amber-200 text-xs font-bold flex items-center gap-2">
          <Lock className="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400" />
          <span>
            Phương án &ldquo;{activeScenario.shortLabel}&rdquo; đã chốt thi công — Đơn giá và danh mục BOQ đang ở chế độ khóa (vẫn cho phép ghi đợt thanh toán &amp; cập nhật trạng thái mua sắm).
          </span>
        </div>
      )}

      {/* AI OCR Báo giá Nhà thầu & Quyết toán Nội thất <-> FINANCE */}
      <InteriorBoqAiAndPaymentPanel />

      {/* Scenario Comparison Strip */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {allScenarioBoqs.map(({ scenario: sc, boq }) => {
          const isActive = sc.id === activeScenario.id;
          return (
            <div
              key={sc.id}
              onClick={() => setActiveInteriorScenario(sc.id)}
              className={`p-4 sm:p-5 rounded-xl border shadow-xs transition-colors cursor-pointer ${
                isActive
                  ? "bg-teal-50/60 dark:bg-teal-950/30 border-teal-500"
                  : "bg-[var(--surface)] border-[var(--border-subtle)] hover:border-teal-400"
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-display text-xs font-black text-[var(--heading)]">{sc.name}</p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                    Dự phòng {sc.contingencyPercent}% · Đã chi{" "}
                    {formatShortVNDMasked(boq.paidOrDepositedVnd, isPrivacyMode)} · Còn{" "}
                    {formatShortVNDMasked(boq.remainingToPayVnd, isPrivacyMode)}
                  </p>
                </div>
                <p className="font-display text-lg font-black text-teal-700 dark:text-teal-300 tabular-nums">
                  {formatShortVNDMasked(boq.grandTotalWithContingency, isPrivacyMode)}
                </p>
              </div>
              <div className="mt-3 pt-2.5 border-t border-[var(--border-hairline)] grid grid-cols-3 gap-2 text-[11px] tabular-nums">
                <div>
                  <span className="text-slate-500 block">Nội thất gỗ</span>
                  <span className="font-bold text-slate-800 dark:text-slate-200">
                    {formatShortVNDMasked(boq.woodFurnitureTotal, isPrivacyMode)}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block">Điện máy</span>
                  <span className="font-bold text-slate-800 dark:text-slate-200">
                    {formatShortVNDMasked(boq.appliancesTotal, isPrivacyMode)}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block">Biên vs 150tr</span>
                  <span
                    className={`font-bold ${
                      boq.varianceFromMaxVnd >= 0
                        ? "text-emerald-600 dark:text-emerald-400"
                        : "text-rose-600"
                    }`}
                  >
                    {boq.varianceFromMaxVnd >= 0 ? "Dư " : "Vượt "}
                    {formatShortVNDMasked(Math.abs(boq.varianceFromMaxVnd), isPrivacyMode)}
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Value Engineering Split Strip (Phase 1 Move-In vs Phase 2 Upgrade) */}
      <div className="bg-[var(--surface)] border border-[var(--border-subtle)] shadow-xs rounded-xl p-4 sm:p-5 grid grid-cols-1 md:grid-cols-3 gap-4 items-center">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Value Engineering · GĐ 1 Nhận nhà ở ngay
          </p>
          <p className="font-display text-lg font-black text-teal-700 dark:text-teal-300 tabular-nums mt-0.5">
            {formatShortVNDMasked(activeBoq.phase1GrandTotalWithContingency, isPrivacyMode)}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
            Đã gồm {activeScenario.contingencyPercent}% dự phòng · ưu tiên ở ngay Q3/2027
          </p>
        </div>

        <div className="md:border-l md:border-slate-200 dark:md:border-slate-800 md:pl-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            GĐ 2 Hoãn nâng cấp sau ({activeBoq.phase2ItemCount} hạng mục)
          </p>
          <p className="text-lg font-black text-amber-700 dark:text-amber-300 tabular-nums mt-0.5">
            {activeBoq.phase2DeferredTotal > 0
              ? `Tiết kiệm ngay ${formatShortVNDMasked(activeBoq.phase2DeferredTotal, isPrivacyMode)}`
              : "Chưa hoãn hạng mục nào"}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
            {activeBoq.phase2DeferredTotal > 0
              ? `Giữ lại ~${formatChiWeight(activeBoq.phase2DeferredTotal / nhanBidPerChi, isPrivacyMode)} vàng không phải bán sớm`
              : "Chạm nút GĐ 1 ở từng dòng bên dưới để chuyển sang GĐ 2"}
          </p>
        </div>

        <div className="flex flex-wrap items-center md:justify-end gap-1.5">
          {(
            [
              { id: "ALL", label: "Cả 2 GĐ" },
              { id: "PHASE_1_MOVE_IN", label: "Chỉ GĐ 1" },
              { id: "PHASE_2_UPGRADE", label: `Chỉ GĐ 2 (${activeBoq.phase2ItemCount})` },
            ] as { id: InteriorExecutionPhase | "ALL"; label: string }[]
          ).map((pf) => (
            <button
              key={pf.id}
              type="button"
              onClick={() => {
                setPhaseFilter(pf.id);
                setBoqPage(1);
              }}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-bold border whitespace-nowrap transition-colors cursor-pointer ${
                phaseFilter === pf.id
                  ? "bg-teal-600 border-teal-600 text-white"
                  : "bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
              }`}
            >
              {pf.label}
            </button>
          ))}
        </div>
      </div>

      {/* Action Bar & BOQ Table */}
      <div className="bg-[var(--surface)] border border-[var(--border-subtle)] shadow-xs rounded-xl px-4 sm:px-5 pt-2 pb-4 sm:pb-5 space-y-3.5">
        <QuickStatusTabs
          accentTone="teal"
          ariaLabel="Lọc nhanh hạng mục theo trạng thái mua sắm"
          activeId={boqStatusFilter}
          onChange={(id) => {
            setBoqStatusFilter(id as InteriorProcurementStatus | "ALL");
            setBoqPage(1);
          }}
          items={[
            { id: "ALL", label: "Tất cả", count: boqStatusCounts.ALL },
            { id: "PLANNED", label: "Dự kiến", count: boqStatusCounts.PLANNED },
            { id: "QUOTED", label: "Đã báo giá", count: boqStatusCounts.QUOTED },
            { id: "DEPOSITED", label: "Đã đặt cọc", count: boqStatusCounts.DEPOSITED },
            { id: "INSTALLED", label: "Đã nghiệm thu", count: boqStatusCounts.INSTALLED },
          ]}
        />

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              ["ALL", "WOOD_FURNITURE", "APPLIANCES", "FINISHING_DECOR", "DEVELOPER_INCLUDED"] as const
            ).map((grp) => (
              <button
                key={grp}
                type="button"
                onClick={() => {
                  setBoqGroupFilter(grp);
                  setBoqPage(1);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                  boqGroupFilter === grp
                    ? "bg-slate-900 dark:bg-teal-500 text-white dark:text-slate-950"
                    : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                }`}
              >
                {grp === "ALL" ? `Tất cả nhóm (${activeBoq.rows.length})` : BOQ_GROUP_META[grp].shortLabel}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {allScenarioBoqs.length >= 2 && (
              <button
                type="button"
                onClick={() => setIsCompareModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border border-teal-300 dark:border-teal-800 bg-teal-50 dark:bg-teal-950/40 text-teal-800 dark:text-teal-200 hover:bg-teal-100 dark:hover:bg-teal-900/50 cursor-pointer"
              >
                <GitCompareArrows className="w-3.5 h-3.5" />
                <span>So sánh PA</span>
              </button>
            )}
            <button
              type="button"
              disabled={isScenarioLocked}
              onClick={() => {
                setExtraError(null);
                setIsAddExtraModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-teal-600 hover:bg-teal-700 disabled:opacity-45 text-white cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Thêm hạng mục BOQ</span>
            </button>
            <button
              type="button"
              onClick={() => {
                if (isFilteredBoq && filteredRows.length > 0) {
                  exportSelectedBoqRowsToCsv(activeScenario, filteredRows);
                  flashNotice(`Đã xuất CSV ${filteredRows.length} hạng mục đang lọc ✓`, 2600);
                } else {
                  exportBoqToCsv(activeScenario, activeBoq);
                  flashNotice("Đã xuất CSV toàn bộ bảng BOQ ✓", 2600);
                }
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{isFilteredBoq ? `Xuất CSV (${filteredRows.length})` : "Xuất CSV"}</span>
            </button>
            <button
              type="button"
              onClick={onRequestPrintSpecSheet}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
              <span>Xuất Hồ sơ PDF</span>
            </button>
          </div>
        </div>

        {/* Sub-Toolbar: Search + Density + Column Visibility + Mobile Multi-select */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[220px]">
            <div className="relative flex-1 min-w-[180px] sm:flex-none sm:w-72">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                ref={boqSearchInputRef}
                type="text"
                value={boqSearch}
                onChange={(e) => {
                  setBoqSearch(e.target.value);
                  setBoqPage(1);
                }}
                placeholder="Tìm hạng mục, NCC, quy cách... (/)"
                className="w-full h-9 sm:h-8 pl-8 pr-7 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-800 dark:text-slate-100 placeholder:text-slate-400 outline-none focus:border-teal-600"
              />
              {boqSearch && (
                <button
                  type="button"
                  onClick={() => {
                    setBoqSearch("");
                    setBoqPage(1);
                  }}
                  aria-label="Xóa tìm kiếm BOQ"
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 p-0.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap">
              {filteredRows.length}/{activeBoq.rows.length} hạng mục
            </span>
            <button
              type="button"
              onClick={() => {
                setIsMobileSelectMode((prev) => {
                  const next = !prev;
                  if (!next) clearBoqSelection();
                  return next;
                });
              }}
              aria-pressed={isMobileSelectMode}
              className={`md:hidden ml-auto min-h-[36px] px-2.5 py-1 rounded-lg border text-xs font-bold inline-flex items-center gap-1.5 shrink-0 whitespace-nowrap cursor-pointer transition-colors ${
                isMobileSelectMode
                  ? "bg-teal-600 border-teal-600 text-white"
                  : "bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200"
              }`}
            >
              {isMobileSelectMode ? (
                <CheckSquare className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <Square className="w-3.5 h-3.5 shrink-0" />
              )}
              <span>{isMobileSelectMode ? "Xong" : "Chọn nhiều"}</span>
            </button>
          </div>

          <div className="hidden md:flex items-center gap-2 shrink-0">
            <ColumnVisibilityMenu
              columns={boqColumnToggleItems}
              onToggleColumn={handleToggleBoqColumn}
              onResetColumns={handleResetBoqColumns}
            />
            <DensitySwitcher value={boqDensity} onChange={setBoqDensity} />
            <TableShortcutsHelp
              isOpen={isShortcutsOpen}
              onOpenChange={setIsShortcutsOpen}
            />
          </div>
        </div>

        <ActiveFilterChips
          chips={boqActiveFilterChips}
          onClearAll={handleResetAllBoqFilters}
          accentTone="teal"
        />

        {/* Mobile BOQ Dual-View Card List (< md) */}
        <div className="md:hidden space-y-2.5">
          {isMobileSelectMode && paginatedBoqRows.length > 0 && (
            <div className="rounded-xl bg-teal-50/90 dark:bg-teal-950/40 border border-teal-200 dark:border-teal-800 px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
              <span className="font-bold text-teal-900 dark:text-teal-200 tabular-nums">
                Đã chọn {validSelectedBoqRows.length}/{filteredRows.length} mục
              </span>
              <button
                type="button"
                onClick={toggleAllBoqVisible}
                className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-teal-300 dark:border-teal-700 font-bold text-teal-800 dark:text-teal-200 cursor-pointer"
              >
                {allBoqSelected ? "Bỏ chọn trang" : "Chọn trang này"}
              </button>
            </div>
          )}

          {filteredRows.length === 0 ? (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
              <TableEmptyState
                compact
                accentTone="teal"
                mode={isFilteredBoq ? "filtered" : "empty"}
                title={
                  isFilteredBoq
                    ? "Không có hạng mục BOQ nào khớp bộ lọc"
                    : "Phương án này chưa có hạng mục BOQ nào"
                }
                description={
                  isFilteredBoq
                    ? "Thử đổi nhóm hạng mục, giai đoạn thi công, trạng thái hoặc xóa từ khóa tìm kiếm."
                    : "Thêm hạng mục nội thất hoặc gói hoàn thiện để bắt đầu lập dự toán chi tiết."
                }
                onResetFilters={isFilteredBoq ? handleResetAllBoqFilters : undefined}
                primaryAction={
                  !isScenarioLocked
                    ? {
                        label: "Thêm hạng mục BOQ",
                        onClick: () => {
                          setExtraError(null);
                          setIsAddExtraModalOpen(true);
                        },
                      }
                    : undefined
                }
              />
            </div>
          ) : (
            <>
              {paginatedBoqRows.map((row) => {
                const rowKey = `${row.origin}_${row.id}`;
                const isRowSelected = selectedBoqKeys.has(rowKey);
                const isRowPeeking = activePeekRowKey === rowKey;
                const isRowFlashed = isBoqCellFlashed(createSavedFlashKey(rowKey, "peek"));
                const isPaymentsOpen = expandedPaymentsRowKey === rowKey;
                const paidPct =
                  row.totalPriceVnd > 0
                    ? Math.min(100, Math.round((row.paidAmountVnd / row.totalPriceVnd) * 100))
                    : 0;

                return (
                  <article
                    key={`mobile-boq-${rowKey}`}
                    className={`rounded-xl border p-3.5 space-y-2.5 transition-colors ${
                      isRowFlashed
                        ? "bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-700"
                        : isRowPeeking || isRowSelected
                          ? "bg-teal-50/70 dark:bg-teal-950/35 border-teal-400 dark:border-teal-600"
                          : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2.5">
                      <div className="flex items-start gap-2 min-w-0">
                        {isMobileSelectMode && (
                          <button
                            type="button"
                            onClick={(e) => toggleBoqRow(rowKey, e.shiftKey)}
                            aria-label={`Chọn hạng mục ${row.name}`}
                            aria-pressed={isRowSelected}
                            className="w-9 h-9 min-w-[36px] min-h-[36px] -ml-1 rounded-lg flex items-center justify-center text-teal-600 dark:text-teal-400 cursor-pointer shrink-0"
                          >
                            {isRowSelected ? (
                              <CheckSquare className="w-5 h-5" />
                            ) : (
                              <Square className="w-5 h-5 text-slate-400" />
                            )}
                          </button>
                        )}
                        <div className="min-w-0 space-y-0.5">
                          <h4 className="text-sm font-extrabold text-slate-900 dark:text-white leading-snug">
                            <HighlightText text={row.name} query={boqSearch} />
                          </h4>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                            <HighlightText
                              text={BOQ_GROUP_META[row.boqGroup].shortLabel}
                              query={boqSearch}
                            />
                            {row.specLabel ? (
                              <>
                                {" · "}
                                <HighlightText text={row.specLabel} query={boqSearch} />
                              </>
                            ) : null}
                            {row.source !== "DEVELOPER_INCLUDED"
                              ? ` · ${EXECUTION_PHASE_META[row.executionPhase].shortLabel}`
                              : ""}
                          </p>
                          {row.vendorName && (
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                              NCC: <HighlightText text={row.vendorName} query={boqSearch} />
                              {row.leadTimeDays ? ` · ${row.leadTimeDays} ngày` : ""}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="text-right shrink-0 tabular-nums space-y-0.5">
                        <p className="text-sm font-black text-slate-900 dark:text-white">
                          {row.totalPriceVnd === 0
                            ? "0 đ"
                            : formatShortVNDMasked(row.totalPriceVnd, isPrivacyMode)}
                        </p>
                        {row.source !== "DEVELOPER_INCLUDED" && (
                          <p className="text-[10.5px] text-slate-500 dark:text-slate-400">
                            Đơn giá {formatShortVNDMasked(row.unitPriceVnd, isPrivacyMode)}
                          </p>
                        )}
                      </div>
                    </div>

                    {row.totalPriceVnd > 0 && (
                      <div className="space-y-1 pt-1">
                        <div className="flex items-center justify-between text-[11px] tabular-nums">
                          <span className="font-bold text-emerald-700 dark:text-emerald-400">
                            Đã chi {formatShortVNDMasked(row.paidAmountVnd, isPrivacyMode)} ({paidPct}%)
                          </span>
                          <span className="text-slate-500 dark:text-slate-400">
                            Còn {formatShortVNDMasked(row.remainingAmountVnd, isPrivacyMode)}
                          </span>
                        </div>
                        <div className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-teal-600 transition-all"
                            style={{ width: `${paidPct}%` }}
                          />
                        </div>
                      </div>
                    )}

                    <div className="pt-2 border-t border-slate-100 dark:border-slate-800/80 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <select
                          value={row.procurementStatus}
                          disabled={row.source === "DEVELOPER_INCLUDED"}
                          onChange={(e) =>
                            handleRowStatusChange(
                              row,
                              e.target.value as InteriorProcurementStatus
                            )
                          }
                          aria-label={`Trạng thái mua sắm ${row.name}`}
                          className={`min-h-[34px] bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2 py-1 text-[11px] font-bold ${PROCUREMENT_STATUS_META[row.procurementStatus].colorClass}`}
                        >
                          <option value="PLANNED">Dự kiến</option>
                          <option value="QUOTED">Đã báo giá</option>
                          <option value="DEPOSITED">Đã đặt cọc</option>
                          <option value="INSTALLED">Đã nghiệm thu</option>
                        </select>
                        {row.payments.length > 0 && (
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedPaymentsRowKey(isPaymentsOpen ? null : rowKey)
                            }
                            className={`min-h-[34px] inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                              isPaymentsOpen
                                ? "bg-teal-600 text-white"
                                : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                            }`}
                          >
                            <History className="w-3 h-3" />
                            <span>{row.payments.length} đợt</span>
                          </button>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5 ml-auto">
                        <button
                          type="button"
                          onClick={() => setActivePeekRowKey(rowKey)}
                          className="min-h-[36px] px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer"
                        >
                          Chi tiết
                        </button>
                        {row.totalPriceVnd > 0 && (
                          <button
                            type="button"
                            onClick={() => handleOpenPayModal(row)}
                            className="min-h-[36px] px-2.5 py-1 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold cursor-pointer"
                          >
                            {row.payments.length > 0 ? "+ Đợt tiếp" : "Ghi chi"}
                          </button>
                        )}
                      </div>
                    </div>

                    {isPaymentsOpen && row.payments.length > 0 && (
                      <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-1.5">
                        {row.payments.map((pm) => (
                          <div
                            key={`mobile-pm-${pm.id}`}
                            className="px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800/70 flex items-center justify-between gap-2 text-[11px] tabular-nums"
                          >
                            <span className="text-slate-600 dark:text-slate-300 truncate">
                              {pm.date} · {BOQ_PAYMENT_STAGE_META[pm.stage].label}
                            </span>
                            <span className="font-black text-slate-900 dark:text-white shrink-0">
                              {formatShortVNDMasked(pm.amountVnd, isPrivacyMode)}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </article>
                );
              })}

              <div className="rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 p-3.5 flex items-center justify-between gap-3 text-xs tabular-nums">
                <div className="space-y-0.5">
                  <p className="font-extrabold text-slate-900 dark:text-white">
                    {isFilteredBoq
                      ? `Tổng đang lọc (${filteredRows.length} mục)`
                      : `Tổng BOQ (${activeBoq.rows.length} mục)`}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Gồm dự phòng {activeScenario.contingencyPercent}%:{" "}
                    {formatShortVNDMasked(activeBoq.grandTotalWithContingency, isPrivacyMode)}
                  </p>
                </div>
                <div className="text-right space-y-0.5">
                  <p className="font-black text-slate-900 dark:text-white">
                    {formatShortVNDMasked(filteredBoqSummary.totalPriceVnd, isPrivacyMode)}
                  </p>
                  <p className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400">
                    Đã chi {formatShortVNDMasked(filteredBoqSummary.paidAmountVnd, isPrivacyMode)} · Còn{" "}
                    {formatShortVNDMasked(filteredBoqSummary.remainingAmountVnd, isPrivacyMode)}
                  </p>
                </div>
              </div>
            </>
          )}
        </div>

        {/* BOQ Table: Desktop (>= md) */}
        <div className="hidden md:block overflow-auto max-h-[600px] rounded-xl border border-slate-100 dark:border-slate-800">
          <table className={`w-full text-left border-collapse ${boqDensityConfig.textSizeClass}`}>
            <thead className="sticky top-0 z-10 bg-slate-50 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              <tr>
                <SelectionHeaderCell
                  checked={allBoqSelected}
                  indeterminate={someBoqSelected}
                  onToggleAll={toggleAllBoqVisible}
                  paddingClassName={boqDensityConfig.headerPaddingClass}
                  accentClassName="accent-teal-600"
                />
                {boqColVisibility.name && (
                  <SortableHeaderCell
                    label="Hạng mục & NCC"
                    align="left"
                    active={boqSortField === "name"}
                    direction={boqSortDir}
                    onSort={() => handleBoqSort("name")}
                    paddingClassName={boqDensityConfig.headerPaddingClass}
                  />
                )}
                {boqColVisibility.spec && (
                  <th className={`${boqDensityConfig.headerPaddingClass} text-left whitespace-nowrap`}>
                    Quy cách
                  </th>
                )}
                {boqColVisibility.unitPrice && (
                  <SortableHeaderCell
                    label="Đơn giá"
                    unitLabel="(VNĐ)"
                    align="right"
                    active={boqSortField === "unitPrice"}
                    direction={boqSortDir}
                    onSort={() => handleBoqSort("unitPrice")}
                    paddingClassName={boqDensityConfig.headerPaddingClass}
                  />
                )}
                {boqColVisibility.totalPrice && (
                  <SortableHeaderCell
                    label="Thành tiền"
                    unitLabel="(VNĐ)"
                    align="right"
                    active={boqSortField === "totalPrice"}
                    direction={boqSortDir}
                    onSort={() => handleBoqSort("totalPrice")}
                    paddingClassName={boqDensityConfig.headerPaddingClass}
                  />
                )}
                {boqColVisibility.paidRemaining && (
                  <SortableHeaderCell
                    label="Đã chi / Còn"
                    align="right"
                    active={boqSortField === "paid"}
                    direction={boqSortDir}
                    onSort={() => handleBoqSort("paid")}
                    paddingClassName={boqDensityConfig.headerPaddingClass}
                  />
                )}
                {boqColVisibility.status && (
                  <SortableHeaderCell
                    label="Trạng thái"
                    align="left"
                    active={boqSortField === "status"}
                    direction={boqSortDir}
                    onSort={() => handleBoqSort("status")}
                    paddingClassName={boqDensityConfig.headerPaddingClass}
                  />
                )}
                <th className={`${boqDensityConfig.headerPaddingClass} text-right whitespace-nowrap`}>
                  Thao tác
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {paginatedBoqRows.map((row) => {
                const rowKey = `${row.origin}_${row.id}`;
                const isRowPeeking = activePeekRowKey === rowKey;
                const isRowFlashed = isBoqCellFlashed(createSavedFlashKey(rowKey, "peek"));
                const isPaymentsOpen = expandedPaymentsRowKey === rowKey;
                const isRowSelected = selectedBoqKeys.has(rowKey);
                const isKeyboardFocused = focusedBoqRowKey === rowKey;
                return (
                  <React.Fragment key={rowKey}>
                    <tr
                      onClick={(e) => {
                        if (
                          (e.target as HTMLElement)?.closest(
                            'button, input, select, textarea, a, label, [data-no-row-peek="true"]'
                          )
                        ) {
                          return;
                        }
                        setActivePeekRowKey(rowKey);
                      }}
                      className={`group align-top cursor-pointer transition-colors ${
                        isRowFlashed
                          ? "bg-emerald-50/70 dark:bg-emerald-950/30"
                          : isRowPeeking
                          ? "bg-teal-50/80 dark:bg-teal-950/35 ring-1 ring-inset ring-teal-500/35"
                          : isRowSelected
                          ? "bg-teal-50/60 dark:bg-teal-950/25 hover:bg-teal-50/80 dark:hover:bg-teal-950/35"
                          : isKeyboardFocused
                          ? "bg-teal-50/45 dark:bg-teal-950/20 ring-2 ring-inset ring-teal-500/60"
                          : "hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                      } ${boqDensityConfig.rowClassName}`}
                    >
                      <SelectionRowCell
                        checked={isRowSelected}
                        onToggle={(shiftKey) => toggleBoqRow(rowKey, shiftKey)}
                        ariaLabel={`Chọn hạng mục ${row.name}`}
                        paddingClassName={boqDensityConfig.cellPaddingClass}
                        accentClassName="accent-teal-600"
                        alignTop={true}
                      />
                      {boqColVisibility.name && (
                        <td className={`${boqDensityConfig.cellPaddingClass} align-top`}>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <p className="font-bold text-slate-900 dark:text-white">
                                <HighlightText text={row.name} query={boqSearch} />
                              </p>
                              {row.source !== "DEVELOPER_INCLUDED" && (
                                <button
                                  type="button"
                                  disabled={isScenarioLocked}
                                  onClick={() => handleToggleRowPhase(row)}
                                  title="Chuyển giữa Giai đoạn 1 (Nhận nhà) và Giai đoạn 2 (Hoãn nâng cấp)"
                                  className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-extrabold border whitespace-nowrap disabled:opacity-45 cursor-pointer transition-all ${
                                    isBoqCellFlashed(createSavedFlashKey(rowKey, "phase"))
                                      ? "ring-1 ring-emerald-500/70 bg-emerald-50 dark:bg-emerald-950/60 border-emerald-400 dark:border-emerald-700 text-emerald-800 dark:text-emerald-200"
                                      : row.executionPhase === "PHASE_2_UPGRADE"
                                      ? "bg-amber-50 dark:bg-amber-950/50 border-amber-300 dark:border-amber-800 text-amber-800 dark:text-amber-300"
                                      : "bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-teal-400"
                                  }`}
                                >
                                  {isBoqCellFlashed(createSavedFlashKey(rowKey, "phase")) && (
                                    <Check className="w-2.5 h-2.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                                  )}
                                  <span>{EXECUTION_PHASE_META[row.executionPhase].shortLabel}</span>
                                </button>
                              )}
                            </div>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                              {!boqColVisibility.spec && row.specLabel && (
                                <>
                                  <span className="font-semibold text-slate-600 dark:text-slate-300 tabular-nums">
                                    <HighlightText text={row.specLabel} query={boqSearch} />
                                  </span>
                                  {" · "}
                                </>
                              )}
                              <HighlightText
                                text={BOQ_GROUP_META[row.boqGroup].shortLabel}
                                query={boqSearch}
                              />
                              {row.vendorName && (
                                <>
                                  {" · NCC: "}
                                  <HighlightText text={row.vendorName} query={boqSearch} />
                                </>
                              )}
                              {row.leadTimeDays ? ` · ${row.leadTimeDays} ngày` : ""}
                              {row.warrantyMonths ? ` · BH ${row.warrantyMonths}T` : ""}
                              {!row.vendorName && row.note && (
                                <>
                                  {" · "}
                                  <HighlightText text={row.note} query={boqSearch} />
                                </>
                              )}
                            </p>
                          </div>
                        </td>
                      )}

                      {boqColVisibility.spec && (
                        <td
                          className={`${boqDensityConfig.cellPaddingClass} align-top text-slate-600 dark:text-slate-300 tabular-nums whitespace-nowrap`}
                        >
                          <HighlightText text={row.specLabel} query={boqSearch} />
                        </td>
                      )}

                      {boqColVisibility.unitPrice && (
                        <td
                          className={`${boqDensityConfig.cellPaddingClass} align-top text-right whitespace-nowrap`}
                        >
                          {row.source === "DEVELOPER_INCLUDED" ? (
                            <span className="text-slate-400 tabular-nums">0 đ</span>
                          ) : (
                            <InlineEditableCell
                              value={row.unitPriceVnd}
                              displayContent={
                                <span className="text-xs font-bold text-slate-800 dark:text-slate-100 tabular-nums">
                                  {row.unitPriceVnd === 0
                                    ? "0 đ"
                                    : formatVNDMasked(row.unitPriceVnd, isPrivacyMode)}
                                </span>
                              }
                              onCommit={(raw) => handleRowUnitPriceCommit(row, raw)}
                              inputType="number"
                              min={0}
                              step={100_000}
                              disabled={isScenarioLocked}
                              isSavedFlash={isBoqCellFlashed(
                                createSavedFlashKey(rowKey, "unitPrice")
                              )}
                              ariaLabel={`Đơn giá ${row.name}`}
                              inputWidthClassName="w-28"
                              testId={`boq-unit-price-${row.id}`}
                            />
                          )}
                        </td>
                      )}

                      {boqColVisibility.totalPrice && (
                        <td
                          className={`${boqDensityConfig.cellPaddingClass} align-top text-right font-extrabold text-slate-900 dark:text-white tabular-nums whitespace-nowrap`}
                        >
                          {row.totalPriceVnd === 0
                            ? "0 đ"
                            : formatVNDMasked(row.totalPriceVnd, isPrivacyMode)}
                        </td>
                      )}

                      {boqColVisibility.paidRemaining && (
                        <td
                          className={`${boqDensityConfig.cellPaddingClass} align-top text-right tabular-nums whitespace-nowrap`}
                        >
                          {row.totalPriceVnd === 0 ? (
                            <span className="text-slate-400">—</span>
                          ) : (
                            <div>
                              <div className="inline-flex items-center justify-end gap-1">
                                <span className="font-bold text-emerald-700 dark:text-emerald-400">
                                  {formatShortVNDMasked(row.paidAmountVnd, isPrivacyMode)}
                                </span>
                                {row.payments.length > 0 && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setExpandedPaymentsRowKey(isPaymentsOpen ? null : rowKey)
                                    }
                                    title="Xem / hủy các đợt thanh toán đã ghi"
                                    className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-bold cursor-pointer transition-colors ${
                                      isPaymentsOpen
                                        ? "bg-teal-600 text-white"
                                        : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-teal-50 hover:text-teal-700"
                                    }`}
                                  >
                                    <History className="w-2.5 h-2.5" />
                                    <span>{row.payments.length} đợt</span>
                                  </button>
                                )}
                              </div>
                              <p className="text-[10px] text-slate-500">
                                Còn: {formatShortVNDMasked(row.remainingAmountVnd, isPrivacyMode)}
                              </p>
                            </div>
                          )}
                        </td>
                      )}

                      {boqColVisibility.status && (
                        <td className={`${boqDensityConfig.cellPaddingClass} align-top whitespace-nowrap`}>
                          <div className="inline-flex items-center gap-1.5">
                            <select
                              value={row.procurementStatus}
                              disabled={row.source === "DEVELOPER_INCLUDED"}
                              onChange={(e) =>
                                handleRowStatusChange(
                                  row,
                                  e.target.value as InteriorProcurementStatus
                                )
                              }
                              aria-label={`Trạng thái mua sắm ${row.name}`}
                              className={`bg-slate-50 dark:bg-slate-800 border rounded-md px-2 py-1 text-xs font-bold transition-all ${
                                isBoqCellFlashed(createSavedFlashKey(rowKey, "status"))
                                  ? "border-emerald-500 ring-2 ring-emerald-500/20"
                                  : "border-slate-200 dark:border-slate-700"
                              } ${PROCUREMENT_STATUS_META[row.procurementStatus].colorClass}`}
                            >
                              <option value="PLANNED">Dự kiến</option>
                              <option value="QUOTED">Đã báo giá</option>
                              <option value="DEPOSITED">Đã đặt cọc</option>
                              <option value="INSTALLED">Đã nghiệm thu</option>
                            </select>
                            {isBoqCellFlashed(createSavedFlashKey(rowKey, "status")) && (
                              <Check
                                className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0"
                                aria-label="Đã lưu"
                              />
                            )}
                          </div>
                        </td>
                      )}

                      <td className={`${boqDensityConfig.cellPaddingClass} align-top text-right whitespace-nowrap`}>
                        <RowActionMenu
                          primaryAction={
                            row.totalPriceVnd > 0
                              ? {
                                  label: row.payments.length > 0 ? "Ghi đợt tiếp" : "Ghi chi",
                                  icon: Wallet,
                                  tone: "blue",
                                  onClick: () => handleOpenPayModal(row),
                                  title: `Ghi nhận thanh toán cho ${row.name}`,
                                }
                              : {
                                  label: "Chi tiết",
                                  icon: SlidersHorizontal,
                                  tone: "default",
                                  testId: `boq-open-peek-${row.id}`,
                                  onClick: () => setActivePeekRowKey(rowKey),
                                  title: `Mở chi tiết ${row.name}`,
                                }
                          }
                          menuAriaLabel={`Thao tác khác cho ${row.name}`}
                          menuItems={[
                            ...(row.totalPriceVnd > 0
                              ? [
                                  {
                                    id: "peek",
                                    label: "Xem & Sửa chi tiết",
                                    icon: Eye,
                                    testId: `boq-open-peek-${row.id}`,
                                    onClick: () => setActivePeekRowKey(rowKey),
                                  } satisfies RowActionMenuItem,
                                ]
                              : []),
                            {
                              id: "duplicate",
                              label: "Nhân bản hạng mục",
                              icon: Copy,
                              disabled: isScenarioLocked,
                              onClick: () => handleDuplicateBoqRow(row),
                            },
                            ...(row.payments.length > 0
                              ? [
                                  {
                                    id: "payments",
                                    label: isPaymentsOpen
                                      ? "Ẩn lịch sử đợt chi"
                                      : `Xem ${row.payments.length} đợt chi`,
                                    icon: History,
                                    separatorBefore: true,
                                    groupLabel: "Tiến độ & Chi",
                                    onClick: () =>
                                      setExpandedPaymentsRowKey(isPaymentsOpen ? null : rowKey),
                                  } satisfies RowActionMenuItem,
                                ]
                              : []),
                            ...(row.source !== "DEVELOPER_INCLUDED" && !isScenarioLocked
                              ? [
                                  {
                                    id: "toggle-phase",
                                    label:
                                      row.executionPhase === "PHASE_1_MOVE_IN"
                                        ? "Chuyển sang GĐ 2 (Hoãn)"
                                        : "Đưa về GĐ 1 (Ở ngay)",
                                    icon: ArrowRightLeft,
                                    separatorBefore: row.payments.length === 0,
                                    groupLabel:
                                      row.payments.length === 0 ? "Tiến độ & Chi" : undefined,
                                    onClick: () => handleToggleRowPhase(row),
                                  } satisfies RowActionMenuItem,
                                  ...(row.procurementStatus !== "INSTALLED"
                                    ? [
                                        {
                                          id: "advance-status",
                                          label:
                                            row.procurementStatus === "PLANNED"
                                              ? "Bước tiếp: Đã báo giá"
                                              : row.procurementStatus === "QUOTED"
                                              ? "Bước tiếp: Đã đặt cọc"
                                              : "Bước tiếp: Đã nghiệm thu",
                                          icon: ArrowRight,
                                          onClick: () => handleAdvanceBoqStatus(row),
                                        } satisfies RowActionMenuItem,
                                      ]
                                    : []),
                                ]
                              : []),
                            {
                              id: "copy-summary",
                              label: "Sao chép tóm tắt BOQ",
                              icon: ClipboardCopy,
                              separatorBefore: true,
                              groupLabel: "Tiện ích",
                              onClick: () => void handleCopyBoqSummary(row),
                            },
                            {
                              id: "export-csv",
                              label: "Xuất CSV dòng này",
                              icon: Download,
                              onClick: () => handleExportBoqRowCsv(row),
                            },
                            ...(row.origin === "EXTRA_LINE" && !isScenarioLocked
                              ? [
                                  {
                                    id: "delete",
                                    label: "Xóa dòng BOQ",
                                    icon: Trash2,
                                    tone: "danger" as const,
                                    separatorBefore: true,
                                    onClick: () => setPendingDeleteExtraRow(row),
                                  } satisfies RowActionMenuItem,
                                ]
                              : []),
                          ]}
                        />
                      </td>
                    </tr>

                    {isPaymentsOpen && row.payments.length > 0 && (
                      <tr className="bg-teal-50/40 dark:bg-teal-950/20">
                        <td colSpan={boqTotalCols} className="px-3.5 py-2.5">
                          <div className="space-y-1.5">
                            <p className="text-[11px] font-extrabold text-teal-800 dark:text-teal-300 flex items-center gap-1.5">
                              <History className="w-3.5 h-3.5" />
                              <span>Lịch sử {row.payments.length} đợt thanh toán cho &ldquo;{row.name}&rdquo;</span>
                            </p>
                            <div className="divide-y divide-slate-200/70 dark:divide-slate-800 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900">
                              {row.payments.map((pm) => (
                                <div
                                  key={pm.id}
                                  className="px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs"
                                >
                                  <div className="flex flex-wrap items-center gap-2 min-w-0">
                                    <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                                      {pm.date}
                                    </span>
                                    <span className="px-1.5 py-0.5 rounded bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 text-[10px] font-extrabold">
                                      {BOQ_PAYMENT_STAGE_META[pm.stage].label}
                                    </span>
                                    {pm.note && (
                                      <span className="text-[11px] text-slate-600 dark:text-slate-300 truncate max-w-xs">
                                        {pm.note}
                                      </span>
                                    )}
                                    {pm.linkedTransactionId && (
                                      <span className="text-[10px] font-semibold text-emerald-700 dark:text-emerald-400">
                                        · Đã nối Sổ Thu Chi
                                      </span>
                                    )}
                                  </div>
                                  <div className="flex items-center gap-3 shrink-0">
                                    <span className="font-black text-slate-900 dark:text-white tabular-nums">
                                      {formatVNDMasked(pm.amountVnd, isPrivacyMode)}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setDeleteLinkedWalletTx(Boolean(pm.linkedTransactionId));
                                        setPendingDeletePayment({
                                          origin: row.origin,
                                          itemId: row.id,
                                          itemName: row.name,
                                          paymentId: pm.id,
                                          amountVnd: pm.amountVnd,
                                          stageLabel: BOQ_PAYMENT_STAGE_META[pm.stage].label,
                                          hasLinkedTx: Boolean(pm.linkedTransactionId),
                                        });
                                      }}
                                      className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-rose-200 dark:border-rose-900 text-[11px] font-bold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                                    >
                                      <Trash2 className="w-3 h-3" />
                                      <span>Hủy đợt</span>
                                    </button>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}
              {filteredRows.length === 0 && (
                <tr>
                  <td colSpan={boqTotalCols} className="p-0">
                    <TableEmptyState
                      compact
                      accentTone="teal"
                      mode={isFilteredBoq ? "filtered" : "empty"}
                      title={
                        isFilteredBoq
                          ? "Không có hạng mục BOQ nào khớp bộ lọc"
                          : "Phương án này chưa có hạng mục BOQ nào"
                      }
                      description={
                        isFilteredBoq
                          ? "Thử đổi nhóm hạng mục, giai đoạn thi công, trạng thái hoặc xóa từ khóa tìm kiếm."
                          : "Thêm hạng mục nội thất hoặc gói hoàn thiện để bắt đầu lập dự toán chi tiết."
                      }
                      onResetFilters={isFilteredBoq ? handleResetAllBoqFilters : undefined}
                      primaryAction={
                        !isScenarioLocked
                          ? {
                              label: "Thêm hạng mục BOQ",
                              onClick: () => {
                                setExtraError(null);
                                setIsAddExtraModalOpen(true);
                              },
                            }
                          : undefined
                      }
                    />
                  </td>
                </tr>
              )}
            </tbody>

            <TableStickyFooter>
              {isFilteredBoq && filteredRows.length > 0 && (
                <tr className="border-b border-slate-200/80 dark:border-slate-700/80 text-[11px]">
                  <td
                    colSpan={
                      boqTotalPriceIdx > 0
                        ? 1 + boqTotalPriceIdx
                        : boqPaidIdx > 0
                        ? 1 + boqPaidIdx
                        : 2
                    }
                    className="py-2 px-4 text-left text-slate-600 dark:text-slate-300"
                  >
                    Tổng nhóm đang lọc ({filteredRows.length} hạng mục)
                  </td>
                  {boqTotalPriceIdx > 0 && (
                    <td className="py-2 px-4 text-right text-slate-900 dark:text-slate-100 whitespace-nowrap">
                      {formatVNDMasked(filteredBoqSummary.totalPriceVnd, isPrivacyMode)}
                    </td>
                  )}
                  {boqPaidIdx > 0 && (
                    <td className="py-2 px-4 text-right whitespace-nowrap">
                      <span className="text-emerald-700 dark:text-emerald-400">
                        {formatShortVNDMasked(filteredBoqSummary.paidAmountVnd, isPrivacyMode)}
                      </span>
                      <span className="text-slate-400 mx-1">/</span>
                      <span className="text-slate-500 dark:text-slate-400">
                        Còn {formatShortVNDMasked(filteredBoqSummary.remainingAmountVnd, isPrivacyMode)}
                      </span>
                    </td>
                  )}
                  <td
                    colSpan={
                      Math.max(
                        1,
                        boqTotalCols -
                          (1 +
                            Math.max(
                              1,
                              boqPaidIdx >= 0
                                ? boqPaidIdx + 1
                                : boqTotalPriceIdx >= 0
                                ? boqTotalPriceIdx + 1
                                : 1
                            ))
                      )
                    }
                  />
                </tr>
              )}

              <tr className="border-b border-slate-200/80 dark:border-slate-700/80 text-xs font-bold text-slate-600 dark:text-slate-300">
                <td
                  colSpan={boqTotalPriceIdx > 0 ? 1 + boqTotalPriceIdx : 2}
                  className="py-2 px-4 text-left"
                >
                  <div className="inline-flex items-center gap-2">
                    <span>Dự phòng phát sinh</span>
                    <InlineEditableCell
                      value={activeScenario.contingencyPercent}
                      displayContent={
                        <span className="font-extrabold text-slate-900 dark:text-white tabular-nums">
                          {activeScenario.contingencyPercent}%
                        </span>
                      }
                      onCommit={handleContingencyCommit}
                      inputType="number"
                      min={0}
                      max={30}
                      step={1}
                      disabled={isScenarioLocked}
                      isSavedFlash={isBoqCellFlashed(
                        createSavedFlashKey("scenario", "contingency")
                      )}
                      ariaLabel="Phần trăm dự phòng phát sinh"
                      inputWidthClassName="w-16"
                      unitSuffix="%"
                      testId="boq-contingency-percent"
                    />
                  </div>
                </td>
                {boqTotalPriceIdx > 0 ? (
                  <>
                    <td className="py-2 px-4 text-right tabular-nums whitespace-nowrap">
                      {formatVNDMasked(activeBoq.contingencyAmount, isPrivacyMode)}
                    </td>
                    <td colSpan={Math.max(1, boqTotalCols - (1 + boqTotalPriceIdx) - 1)} />
                  </>
                ) : (
                  <td colSpan={Math.max(1, boqTotalCols - 2)} className="py-2 px-4 text-right tabular-nums">
                    {formatVNDMasked(activeBoq.contingencyAmount, isPrivacyMode)}
                  </td>
                )}
              </tr>

              <tr className="text-xs sm:text-sm font-black text-slate-900 dark:text-white">
                <td
                  colSpan={
                    boqTotalPriceIdx > 0
                      ? 1 + boqTotalPriceIdx
                      : boqPaidIdx > 0
                      ? 1 + boqPaidIdx
                      : 2
                  }
                  className="py-2.5 px-4 text-left"
                >
                  TỔNG DỰ TOÁN TRỌN GÓI ({activeScenario.shortLabel})
                </td>
                {boqTotalPriceIdx > 0 && (
                  <td className="py-2.5 px-4 text-right text-teal-700 dark:text-teal-300 tabular-nums whitespace-nowrap">
                    {formatVNDMasked(activeBoq.grandTotalWithContingency, isPrivacyMode)}
                  </td>
                )}
                {boqPaidIdx > 0 && (
                  <td className="py-2.5 px-4 text-right text-xs font-bold tabular-nums whitespace-nowrap">
                    <span className="text-emerald-700 dark:text-emerald-400 block">
                      Đã chi: {formatShortVNDMasked(activeBoq.paidOrDepositedVnd, isPrivacyMode)}
                    </span>
                    <span className="text-slate-500 dark:text-slate-400 block">
                      Còn: {formatShortVNDMasked(activeBoq.remainingToPayVnd, isPrivacyMode)}
                    </span>
                  </td>
                )}
                <td
                  colSpan={
                    Math.max(
                      1,
                      boqTotalCols -
                        (1 +
                          Math.max(
                            1,
                            boqPaidIdx >= 0
                              ? boqPaidIdx + 1
                              : boqTotalPriceIdx >= 0
                              ? boqTotalPriceIdx + 1
                              : 1
                          ))
                    )
                  }
                />
              </tr>
            </TableStickyFooter>
          </table>
        </div>

        <TablePagination
          currentPage={boqPage}
          totalPages={boqTotalPages}
          totalItems={filteredRows.length}
          pageSize={boqPageSize}
          onPageChange={setBoqPage}
          onPageSizeChange={setBoqPageSize}
          accentTone="teal"
          itemLabel="hạng mục"
        />
      </div>

      {/* Modal: Scenario Diff (PA-A vs PA-B) */}
      <MotionDialog
        isOpen={Boolean(isCompareModalOpen && compareTargetScenario && diffSummary)}
        onClose={() => setIsCompareModalOpen(false)}
        zIndexClass="z-[55]"
        ariaLabelledBy="boq-compare-modal-title"
        panelClassName="w-full max-w-2xl max-h-[85dvh] flex flex-col bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden"
      >
        {compareTargetScenario && diffSummary && (
          <>
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
              <div>
                <h3 id="boq-compare-modal-title" className="text-sm font-black text-slate-900 dark:text-white">
                  Đối chiếu Chênh lệch Phương án Thiết kế
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Đang so <strong>{activeScenario.shortLabel}</strong> với{" "}
                  <select
                    value={compareTargetScenario.id}
                    onChange={(e) => setCompareTargetId(e.target.value)}
                    className="ml-1 px-2 py-0.5 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-bold text-slate-800 dark:text-slate-100"
                  >
                    {allScenarioBoqs
                      .filter((x) => x.scenario.id !== activeScenario.id)
                      .map((x) => (
                        <option key={x.scenario.id} value={x.scenario.id}>
                          {x.scenario.shortLabel}
                        </option>
                      ))}
                  </select>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsCompareModalOpen(false)}
                aria-label="Đóng đối chiếu phương án"
                className="min-w-[36px] min-h-[36px] p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs tabular-nums">
                <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/70">
                  <span className="text-slate-500 block">{activeScenario.shortLabel}</span>
                  <span className="text-sm font-black text-slate-900 dark:text-white block">
                    {formatShortVNDMasked(diffSummary.baseTotalVnd, isPrivacyMode)}
                  </span>
                  <span className="text-[10px] text-slate-500 block mt-0.5">
                    GĐ 1: {formatShortVNDMasked(diffSummary.basePhase1TotalVnd, isPrivacyMode)} · Công thái học {diffSummary.ergonomicPassCountA}/{diffSummary.ergonomicTotalChecks}
                  </span>
                </div>
                <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/70">
                  <span className="text-slate-500 block">{compareTargetScenario.shortLabel}</span>
                  <span className="text-sm font-black text-slate-900 dark:text-white block">
                    {formatShortVNDMasked(diffSummary.compareTotalVnd, isPrivacyMode)}
                  </span>
                  <span className="text-[10px] text-slate-500 block mt-0.5">
                    GĐ 1: {formatShortVNDMasked(diffSummary.comparePhase1TotalVnd, isPrivacyMode)} · Công thái học {diffSummary.ergonomicPassCountB}/{diffSummary.ergonomicTotalChecks}
                  </span>
                </div>
                <div className="p-3 rounded-lg bg-teal-50 dark:bg-teal-950/40 border border-teal-200 dark:border-teal-800">
                  <span className="text-teal-700 dark:text-teal-300 block">Chênh lệch ròng (Trọn gói)</span>
                  <span
                    className={`text-sm font-black block ${
                      diffSummary.netDeltaVnd > 0
                        ? "text-rose-600 dark:text-rose-400"
                        : "text-emerald-700 dark:text-emerald-300"
                    }`}
                  >
                    {diffSummary.netDeltaVnd > 0 ? "+" : ""}
                    {formatShortVNDMasked(diffSummary.netDeltaVnd, isPrivacyMode)}
                  </span>
                  <span className="text-[10px] text-teal-800 dark:text-teal-300 block mt-0.5">
                    ≈ {formatChiWeight(Math.abs(diffSummary.netDeltaVnd) / nhanBidPerChi, isPrivacyMode)} vàng · GĐ 1: {diffSummary.phase1DeltaVnd > 0 ? "+" : ""}{formatShortVNDMasked(diffSummary.phase1DeltaVnd, isPrivacyMode)}
                  </span>
                </div>
              </div>

              {diffSummary.entries.length === 0 ? (
                <p className="text-xs text-slate-500 text-center py-6">
                  Hai phương án hiện có cấu trúc hạng mục & đơn giá giống hệt nhau.
                </p>
              ) : (
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="sticky top-0 z-10 bg-white dark:bg-slate-900">
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] text-slate-500 uppercase">
                      <th className="py-2 pr-2 text-left">Hạng mục khác biệt</th>
                      <th className="py-2 px-2 text-right">{activeScenario.shortLabel}</th>
                      <th className="py-2 px-2 text-right">{compareTargetScenario.shortLabel}</th>
                      <th className="py-2 pl-2 text-right">Chênh lệch</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {diffSummary.entries.map((entry) => (
                      <tr key={entry.key} className="align-top">
                        <td className="py-2 pr-2">
                          <p className="font-bold text-slate-900 dark:text-white">{entry.name}</p>
                          <p className="text-[10px] text-slate-500">
                            {entry.kind === "ONLY_IN_BASE"
                              ? `Chỉ có ở ${activeScenario.shortLabel}`
                              : entry.kind === "ONLY_IN_COMPARE"
                                ? `Chỉ có ở ${compareTargetScenario.shortLabel}`
                                : "Thay đổi kích thước / đơn giá"}
                          </p>
                        </td>
                        <td className="py-2 px-2 text-right tabular-nums">
                          {entry.baseCostVnd > 0
                            ? formatShortVNDMasked(entry.baseCostVnd, isPrivacyMode)
                            : "—"}
                        </td>
                        <td className="py-2 px-2 text-right tabular-nums">
                          {entry.compareCostVnd > 0
                            ? formatShortVNDMasked(entry.compareCostVnd, isPrivacyMode)
                            : "—"}
                        </td>
                        <td
                          className={`py-2 pl-2 text-right font-extrabold tabular-nums ${
                            entry.deltaVnd > 0
                              ? "text-rose-600 dark:text-rose-400"
                              : "text-emerald-600 dark:text-emerald-400"
                          }`}
                        >
                          {entry.deltaVnd > 0 ? "+" : ""}
                          {formatShortVNDMasked(entry.deltaVnd, isPrivacyMode)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </>
        )}
      </MotionDialog>

      {/* Modal: Add Extra BOQ Line */}
      <MotionDialog
        isOpen={isAddExtraModalOpen}
        onClose={() => {
          setExtraError(null);
          setIsAddExtraModalOpen(false);
        }}
        zIndexClass="z-[55]"
        ariaLabelledBy="boq-add-extra-modal-title"
        panelClassName="w-full max-w-md max-h-[90dvh] overflow-y-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-2xl"
      >
          <form onSubmit={handleCreateExtraBoq} className="space-y-3.5">
            <div className="flex items-center justify-between">
              <h3 id="boq-add-extra-modal-title" className="text-sm font-black text-slate-900 dark:text-white">
                Thêm hạng mục BOQ ngoài 3D
              </h3>
              <button
                type="button"
                onClick={() => {
                  setExtraError(null);
                  setIsAddExtraModalOpen(false);
                }}
                aria-label="Đóng hộp thoại thêm hạng mục BOQ"
                className="min-w-[36px] min-h-[36px] p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {extraError && (
              <div
                role="alert"
                className="px-3 py-2 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs font-bold text-rose-700 dark:text-rose-300"
              >
                {extraError}
              </div>
            )}
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-600 dark:text-slate-300">
                Tên hạng mục
              </label>
              <input
                type="text"
                required
                value={extraName}
                onChange={(e) => setExtraName(e.target.value)}
                placeholder="VD: Robot hút bụi lau nhà / Lưới an toàn ban công"
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-600 dark:text-slate-300">
                  Nhóm chi phí
                </label>
                <select
                  value={extraGroup}
                  onChange={(e) => setExtraGroup(e.target.value as InteriorBoqGroup)}
                  className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                >
                  <option value="WOOD_FURNITURE">Nội thất gỗ</option>
                  <option value="APPLIANCES">Điện máy</option>
                  <option value="FINISHING_DECOR">Hoàn thiện & Decor</option>
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-600 dark:text-slate-300">
                  Đơn vị & SL
                </label>
                <div className="flex gap-1.5">
                  <input
                    type="number"
                    min={1}
                    value={extraQty}
                    onChange={(e) => setExtraQty(e.target.value)}
                    className="w-16 px-2 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs tabular-nums"
                  />
                  <input
                    type="text"
                    value={extraUnit}
                    onChange={(e) => setExtraUnit(e.target.value)}
                    className="flex-1 px-2 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                  />
                </div>
              </div>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-600 dark:text-slate-300">
                Đơn giá (VNĐ)
              </label>
              <input
                type="number"
                min={0}
                step={100000}
                value={extraPrice}
                onChange={(e) => setExtraPrice(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs tabular-nums"
              />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <input
                type="text"
                value={extraVendor}
                onChange={(e) => setExtraVendor(e.target.value)}
                placeholder="NCC / Xưởng"
                className="px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
              />
              <input
                type="number"
                min={0}
                value={extraLeadDays}
                onChange={(e) => setExtraLeadDays(e.target.value)}
                placeholder="Ngày giao"
                className="px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs tabular-nums"
              />
              <input
                type="number"
                min={0}
                value={extraWarranty}
                onChange={(e) => setExtraWarranty(e.target.value)}
                placeholder="BH (tháng)"
                className="px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs tabular-nums"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-600 dark:text-slate-300">
                Ghi chú (tùy chọn)
              </label>
              <input
                type="text"
                value={extraNote}
                onChange={(e) => setExtraNote(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
              />
            </div>
            <ModalFooter
              onCancel={() => {
                setExtraError(null);
                setIsAddExtraModalOpen(false);
              }}
              confirmLabel="Lưu hạng mục"
              tone="teal"
            />
          </form>
      </MotionDialog>

      {/* Modal: Multi-tranche BOQ Payment to Finance Ledger */}
      <MotionDialog
        isOpen={Boolean(payRow)}
        onClose={() => {
          setPayError(null);
          setPayRow(null);
        }}
        zIndexClass="z-[55]"
        ariaLabelledBy="boq-payment-modal-title"
        panelClassName="w-full max-w-md max-h-[90dvh] overflow-y-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-2xl"
      >
        {payRow && (
          <form onSubmit={handleConfirmBoqPayment} className="space-y-3.5">
            <div className="flex items-center justify-between">
              <h3 id="boq-payment-modal-title" className="text-sm font-black text-slate-900 dark:text-white">
                Ghi chi theo đợt (40 / 40 / 20) sang Sổ Thu Chi
              </h3>
              <button
                type="button"
                onClick={() => {
                  setPayError(null);
                  setPayRow(null);
                }}
                aria-label="Đóng hộp thoại thanh toán BOQ"
                className="min-w-[36px] min-h-[36px] p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {payError && (
              <div
                role="alert"
                className="px-3 py-2 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs font-bold text-rose-700 dark:text-rose-300"
              >
                {payError}
              </div>
            )}

            <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/70 text-xs space-y-1">
              <p className="font-extrabold text-slate-900 dark:text-white">{payRow.name}</p>
              <div className="flex justify-between text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                <span>Tổng: {formatVNDMasked(payRow.totalPriceVnd, isPrivacyMode)}</span>
                <span>Đã chi: {formatShortVNDMasked(payRow.paidAmountVnd, isPrivacyMode)}</span>
                <span className="font-bold text-teal-700 dark:text-teal-300">
                  Còn: {formatShortVNDMasked(payRow.remainingAmountVnd, isPrivacyMode)}
                </span>
              </div>
              {payRow.payments.length > 0 && (
                <div className="pt-1.5 mt-1.5 border-t border-slate-200 dark:border-slate-700 space-y-0.5 max-h-20 overflow-y-auto">
                  {payRow.payments.map((p) => (
                    <div
                      key={p.id}
                      className="flex justify-between text-[10px] text-slate-500 dark:text-slate-400 tabular-nums"
                    >
                      <span>
                        {p.date} · {BOQ_PAYMENT_STAGE_META[p.stage].shortLabel}
                      </span>
                      <span className="font-bold text-emerald-700 dark:text-emerald-400">
                        {formatShortVNDMasked(p.amountVnd, isPrivacyMode)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Stage Selector + Quick % presets */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-600 dark:text-slate-300">
                Đợt thanh toán
              </label>
              <div className="grid grid-cols-4 gap-1.5">
                {(["DEPOSIT", "DELIVERY", "ACCEPTANCE", "OTHER"] as InteriorBoqPaymentStage[]).map(
                  (st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setPayStage(st)}
                      className={`py-1.5 px-1 rounded-lg text-[11px] font-bold border cursor-pointer ${
                        payStage === st
                          ? "bg-blue-600 border-blue-600 text-white"
                          : "border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
                      }`}
                    >
                      {BOQ_PAYMENT_STAGE_META[st].shortLabel}
                    </button>
                  )
                )}
              </div>
              <div className="flex flex-wrap gap-1.5 pt-0.5">
                {[
                  { label: "40% cọc/giao", val: Math.round(payRow.totalPriceVnd * 0.4) },
                  { label: "20% nghiệm thu", val: Math.round(payRow.totalPriceVnd * 0.2) },
                  {
                    label: "Thanh toán đủ phần còn lại",
                    val: Math.max(10_000, payRow.remainingAmountVnd),
                  },
                ].map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => setPayAmount(String(preset.val))}
                    className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 hover:bg-teal-50 dark:hover:bg-teal-950/40 text-[10px] font-bold text-slate-600 dark:text-slate-300 cursor-pointer"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-600 dark:text-slate-300">
                  Số tiền đợt này (VNĐ)
                </label>
                <input
                  type="number"
                  min={10000}
                  step={50000}
                  required
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold tabular-nums"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-600 dark:text-slate-300">
                  Ngày chi
                </label>
                <input
                  type="date"
                  required
                  value={payDate}
                  onChange={(e) => setPayDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs tabular-nums"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-600 dark:text-slate-300">
                  Tài khoản chi
                </label>
                  {accounts.length === 0 ? (
                    <p className="text-[11px] font-semibold text-amber-600 dark:text-amber-400 py-1.5">
                      Chưa có tài khoản ví trong FINANCE.
                    </p>
                  ) : (
                    <select
                      value={payAccountId}
                      onChange={(e) => setPayAccountId(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                    >
                      {accounts.map((acc) => (
                        <option key={acc.id} value={acc.id}>
                          {acc.name}
                        </option>
                      ))}
                    </select>
                  )}
              </div>
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-600 dark:text-slate-300">
                  Người chi
                </label>
                <select
                  value={payMemberId}
                  onChange={(e) => setPayMemberId(e.target.value as FamilyMember)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                >
                  <option value="HUSBAND">{settings.husbandName}</option>
                  <option value="WIFE">{settings.wifeName}</option>
                  <option value="SHARED">Quỹ Chung</option>
                </select>
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-600 dark:text-slate-300">
                Ghi chú giao dịch (tùy chọn)
              </label>
              <input
                type="text"
                value={payNote}
                onChange={(e) => setPayNote(e.target.value)}
                placeholder="VD: Chuyển khoản cọc xưởng đợt 1"
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
              />
            </div>

            <ModalFooter
              onCancel={() => {
                setPayError(null);
                setPayRow(null);
              }}
              confirmLabel="Xác nhận ghi chi"
              tone="primary"
              disabled={accounts.length === 0}
            />
          </form>
        )}
      </MotionDialog>

      <ConfirmDialog
        isOpen={Boolean(pendingDeletePayment)}
        title="Hủy đợt thanh toán BOQ?"
        message={
          pendingDeletePayment
            ? `Bạn muốn hủy đợt "${pendingDeletePayment.stageLabel}" (${formatVNDMasked(
                pendingDeletePayment.amountVnd,
                isPrivacyMode
              )}) của hạng mục "${pendingDeletePayment.itemName}"? Tiến độ thanh toán BOQ sẽ được tính lại tự động.`
            : ""
        }
        confirmLabel="Xác nhận hủy đợt"
        cancelLabel="Giữ lại"
        isDanger
        onCancel={() => setPendingDeletePayment(null)}
        onConfirm={() => {
          if (!pendingDeletePayment) return;
          const target = pendingDeletePayment;
          const deleteWalletTx = target.hasLinkedTx && deleteLinkedWalletTx;
          const res = deleteBoqPaymentRecord(
            target.origin,
            target.itemId,
            target.paymentId,
            { deleteLinkedFinanceTx: deleteWalletTx }
          );
          setPendingDeletePayment(null);
          if (res.ok) {
            flashNotice(
              deleteWalletTx
                ? `Đã hủy đợt "${target.stageLabel}" của "${target.itemName}" và xóa kèm giao dịch ví FINANCE.`
                : `Đã hủy đợt "${target.stageLabel}" của "${target.itemName}" (giữ nguyên giao dịch trong Sổ Thu Chi).`,
              5000
            );
          }
        }}
      >
        {pendingDeletePayment?.hasLinkedTx && (
          <label className="mt-2 flex items-start gap-2.5 p-3 rounded-lg bg-slate-50 dark:bg-slate-800/80 border border-[#DCE4EE] dark:border-slate-700 cursor-pointer text-left">
            <input
              type="checkbox"
              checked={deleteLinkedWalletTx}
              onChange={(e) => setDeleteLinkedWalletTx(e.target.checked)}
              className="mt-0.5 rounded border-slate-300 text-rose-600 focus:ring-rose-500"
            />
            <span className="text-xs text-slate-700 dark:text-slate-200 leading-relaxed">
              <strong>Xóa kèm giao dịch chi tương ứng trong Sổ Thu Chi (FINANCE)</strong> để hoàn lại số dư ví. Bỏ chọn nếu bạn chỉ muốn chỉnh sửa lịch sử BOQ và giữ nguyên sao kê ví.
            </span>
          </label>
        )}
      </ConfirmDialog>

      <ConfirmDialog
        isOpen={isBulkDeleteBoqOpen}
        title={`Xóa ${selectedBoqSummary.extraLineIds.length} hạng mục ngoài 3D đã chọn?`}
        message={`Chỉ các hạng mục BOQ ngoài 3D mới có thể xóa từ bảng này (các hạng mục gắn trên mặt bằng 3D và gói CĐT bàn giao sẽ được giữ nguyên). Bạn có chắc muốn xóa ${selectedBoqSummary.extraLineIds.length} dòng đã chọn khỏi phương án "${activeScenario.shortLabel}"?`}
        confirmLabel={`Xóa ${selectedBoqSummary.extraLineIds.length} dòng`}
        cancelLabel="Giữ lại"
        isDanger={true}
        onCancel={() => setIsBulkDeleteBoqOpen(false)}
        onConfirm={() => {
          const deleted = bulkDeleteExtraBoqItems(selectedBoqSummary.extraLineIds);
          clearBoqSelection();
          setIsBulkDeleteBoqOpen(false);
          if (deleted > 0) {
            flashNotice(`Đã xóa ${deleted} hạng mục BOQ ngoài 3D khỏi "${activeScenario.shortLabel}" ✓`, 2600);
          }
        }}
      />

      {/* Contextual Bulk Action Bar cho BOQ */}
      <ContextualBulkBar
        selectedCount={validSelectedBoqRows.length}
        entityLabel="hạng mục"
        testId="boq-bulk-bar"
        accentColorClassName="bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300 border-teal-200 dark:border-teal-800"
        totalMatchingCount={filteredRows.length}
        onSelectAllMatching={() =>
          selectAllBoqIds(filteredRows.map((r) => `${r.origin}_${r.id}`))
        }
        onClearSelection={clearBoqSelection}
        summary={
          <>
            <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
              ·
            </span>
            <span>
              Tổng{" "}
              <strong className="text-slate-900 dark:text-slate-100">
                {formatShortVNDMasked(selectedBoqSummary.totalPriceVnd, isPrivacyMode)}
              </strong>
            </span>
            <span>
              · Còn{" "}
              <strong className="text-teal-700 dark:text-teal-300">
                {formatShortVNDMasked(selectedBoqSummary.remainingAmountVnd, isPrivacyMode)}
              </strong>
            </span>
          </>
        }
      >
        <select
          value=""
          disabled={selectedBoqSummary.editableItems.length === 0}
          aria-label="Đổi trạng thái mua sắm hàng loạt"
          title={
            selectedBoqSummary.editableItems.length > 0
              ? "Đổi trạng thái mua sắm cho các hạng mục đã chọn (trừ gói CĐT)"
              : "Không có hạng mục hợp lệ để đổi trạng thái"
          }
          onChange={(e) => {
            const procurementStatus = e.target.value as InteriorProcurementStatus;
            if (!procurementStatus) return;
            const updated = bulkUpdateBoqItems(selectedBoqSummary.editableItems, {
              procurementStatus,
            });
            if (updated > 0) {
              flashNotice(
                `Đã chuyển trạng thái "${PROCUREMENT_STATUS_META[procurementStatus].label}" cho ${updated} hạng mục ✓`,
                2600
              );
            }
          }}
          className="min-h-[34px] px-2.5 py-1 rounded-lg border border-[#DCE4EE] dark:border-slate-700 bg-slate-50 dark:bg-slate-800 disabled:opacity-45 text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer"
        >
          <option value="" disabled>
            Đổi trạng thái...
          </option>
          <option value="PLANNED">Dự kiến</option>
          <option value="QUOTED">Đã báo giá</option>
          <option value="DEPOSITED">Đã đặt cọc</option>
          <option value="INSTALLED">Đã nghiệm thu</option>
        </select>

        <select
          value=""
          disabled={isScenarioLocked || selectedBoqSummary.editableItems.length === 0}
          aria-label="Đổi giai đoạn thi công hàng loạt"
          title={
            isScenarioLocked
              ? "Phương án đã khóa baseline"
              : "Chuyển giai đoạn GĐ 1 / GĐ 2 hàng loạt"
          }
          onChange={(e) => {
            const executionPhase = e.target.value as InteriorExecutionPhase;
            if (!executionPhase) return;
            const updated = bulkUpdateBoqItems(selectedBoqSummary.editableItems, {
              executionPhase,
            });
            if (updated > 0) {
              flashNotice(
                `Đã chuyển ${updated} hạng mục sang ${EXECUTION_PHASE_META[executionPhase].shortLabel} ✓`,
                2600
              );
            }
          }}
          className="min-h-[34px] px-2.5 py-1 rounded-lg border border-[#DCE4EE] dark:border-slate-700 bg-slate-50 dark:bg-slate-800 disabled:opacity-45 text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer"
        >
          <option value="" disabled>
            Đổi giai đoạn...
          </option>
          <option value="PHASE_1_MOVE_IN">GĐ 1 (Nhận nhà)</option>
          <option value="PHASE_2_UPGRADE">GĐ 2 (Nâng cấp sau)</option>
        </select>

        <button
          type="button"
          onClick={() => {
            exportSelectedBoqRowsToCsv(activeScenario, validSelectedBoqRows, {
              maskSensitive: isPrivacyMode,
            });
            flashNotice(
              `Đã xuất CSV ${validSelectedBoqRows.length} hạng mục BOQ đã chọn ✓`,
              2600
            );
          }}
          className="min-h-[34px] px-3 py-1 rounded-lg border border-[#DCE4EE] dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
        >
          <Download className="w-3.5 h-3.5" />
          <span>{isPrivacyMode ? "CSV (Ẩn số)" : "Xuất CSV"}</span>
        </button>

        {!isScenarioLocked && selectedBoqSummary.extraLineIds.length > 0 && (
          <button
            type="button"
            data-testid="boq-bulk-delete-btn"
            onClick={() => setIsBulkDeleteBoqOpen(true)}
            className="min-h-[34px] px-3 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Xóa ngoài 3D ({selectedBoqSummary.extraLineIds.length})</span>
          </button>
        )}
      </ContextualBulkBar>

      <BoqItemSidePeek
        row={activePeekRow}
        scenarioLabel={activeScenario.shortLabel}
        peekMode={settings.detailPeekMode ?? "CENTER"}
        isScenarioLocked={isScenarioLocked}
        isPrivacyMode={isPrivacyMode}
        canGoPrev={activePeekIndex > 0}
        canGoNext={activePeekIndex >= 0 && activePeekIndex < filteredRows.length - 1}
        onGoPrev={() => {
          if (activePeekIndex > 0) {
            const prev = filteredRows[activePeekIndex - 1];
            setActivePeekRowKey(`${prev.origin}_${prev.id}`);
          }
        }}
        onGoNext={() => {
          if (activePeekIndex >= 0 && activePeekIndex < filteredRows.length - 1) {
            const next = filteredRows[activePeekIndex + 1];
            setActivePeekRowKey(`${next.origin}_${next.id}`);
          }
        }}
        onClose={() => setActivePeekRowKey(null)}
        onSaveChanges={handleSidePeekSave}
        onOpenPayModal={handleOpenPayModal}
        onRequestDeletePayment={(payload) => {
          setDeleteLinkedWalletTx(payload.hasLinkedTx);
          setPendingDeletePayment(payload);
        }}
        onRequestDeleteExtraRow={(row) => setPendingDeleteExtraRow(row)}
      />

      <ConfirmDialog
        isOpen={pendingDeleteExtraRow !== null}
        title="Xóa hạng mục BOQ ngoài 3D?"
        message={
          pendingDeleteExtraRow
            ? `Bạn có chắc muốn xóa "${pendingDeleteExtraRow.name}" khỏi phương án "${activeScenario.shortLabel}"?`
            : ""
        }
        confirmLabel="Xóa hạng mục"
        cancelLabel="Giữ lại"
        isDanger={true}
        onCancel={() => setPendingDeleteExtraRow(null)}
        onConfirm={() => {
          if (!pendingDeleteExtraRow) return;
          const target = pendingDeleteExtraRow;
          deleteInteriorExtraBoqItem(target.id);
          setPendingDeleteExtraRow(null);
          if (activePeekRowKey === `${target.origin}_${target.id}`) {
            setActivePeekRowKey(null);
          }
          flashNotice(`Đã xóa hạng mục "${target.name}" khỏi ${activeScenario.shortLabel}.`, 2600);
        }}
      />
    </div>
  );
}
