import {
  InteriorBoqGroup,
  InteriorBoqPaymentRecord,
  InteriorDesignScenario,
  InteriorExecutionPhase,
  InteriorFurnitureItem,
  InteriorPricingRule,
} from "@/types/finance";
import {
  DOOR_MODE_META,
  FLOOR_PATTERN_META,
  SKYONE_A2_OPENINGS,
  SKYONE_A2_ROOMS,
  SKYONE_A2_WALLS,
  WALL_ACCENT_META,
  WALL_MODE_META,
} from "../interiorFloorplan";

export const BOQ_GROUP_META: Record<
  InteriorBoqGroup,
  { label: string; shortLabel: string; color: string }
> = {
  WOOD_FURNITURE: {
    label: "Nội thất gỗ & Bàn ghế",
    shortLabel: "Nội thất gỗ",
    color: "#B45309",
  },
  APPLIANCES: {
    label: "Thiết bị điện máy",
    shortLabel: "Điện máy",
    color: "#2563EB",
  },
  FINISHING_DECOR: {
    label: "Hoàn thiện bổ sung & Decor",
    shortLabel: "Rèm / Đèn / Decor",
    color: "#10B981",
  },
  DEVELOPER_INCLUDED: {
    label: "CĐT Phú Đông bàn giao sẵn",
    shortLabel: "CĐT sẵn (0 đ)",
    color: "#64748B",
  },
};

export const BOQ_PAYMENT_STAGE_META: Record<
  InteriorBoqPaymentRecord["stage"],
  { label: string; shortLabel: string }
> = {
  DEPOSIT: { label: "Đặt cọc sản xuất", shortLabel: "Cọc" },
  DELIVERY: { label: "Thanh toán giao hàng", shortLabel: "Giao hàng" },
  ACCEPTANCE: { label: "Nghiệm thu hoàn công", shortLabel: "Nghiệm thu" },
  OTHER: { label: "Thanh toán khác", shortLabel: "Khác" },
};

export function calculateFurnitureItemCostVnd(item: InteriorFurnitureItem): number {
  if (item.source === "DEVELOPER_INCLUDED" || item.boqGroup === "DEVELOPER_INCLUDED") {
    return 0;
  }
  if (item.pricingRule === "PER_LINEAR_METER") {
    const linearMeters = Math.max(0.3, item.dimensionsCm.width / 100);
    return Math.round(linearMeters * item.unitPriceVnd);
  }
  if (item.pricingRule === "PER_SQUARE_METER") {
    const areaSqm = Math.max(
      0.2,
      (item.dimensionsCm.width / 100) * (item.dimensionsCm.height / 100)
    );
    return Math.round(areaSqm * item.unitPriceVnd);
  }
  return Math.round(item.unitPriceVnd);
}

function resolveRowPaidAmountVnd(
  totalPriceVnd: number,
  procurementStatus: InteriorFurnitureItem["procurementStatus"],
  payments?: InteriorBoqPaymentRecord[]
): number {
  if (totalPriceVnd <= 0) return 0;
  if (payments && payments.length > 0) {
    return payments.reduce((sum, p) => sum + Math.max(0, Math.round(p.amountVnd)), 0);
  }
  if (procurementStatus === "INSTALLED" || procurementStatus === "DEPOSITED") {
    return totalPriceVnd;
  }
  return 0;
}

export const EXECUTION_PHASE_META: Record<
  InteriorExecutionPhase,
  { label: string; shortLabel: string; description: string }
> = {
  PHASE_1_MOVE_IN: {
    label: "GĐ 1 · Nhận nhà bắt buộc",
    shortLabel: "GĐ 1 (Nhận nhà)",
    description: "Hạng mục thiết yếu để dọn vào ở ngay Q3/2027",
  },
  PHASE_2_UPGRADE: {
    label: "GĐ 2 · Nâng cấp sau 6–12 tháng",
    shortLabel: "GĐ 2 (Hoãn mua)",
    description: "Có thể trì hoãn để giữ lại tiền mặt & Kho Vàng lúc nhận nhà",
  },
};

export interface BoqUnifiedRow {
  id: string;
  origin: "3D_ITEM" | "EXTRA_LINE";
  name: string;
  roomId: string;
  boqGroup: InteriorBoqGroup;
  executionPhase: InteriorExecutionPhase;
  source: InteriorFurnitureItem["source"];
  specLabel: string;
  pricingRule?: InteriorPricingRule;
  unitPriceVnd: number;
  quantity?: number;
  unit?: string;
  totalPriceVnd: number;
  paidAmountVnd: number;
  remainingAmountVnd: number;
  payments: InteriorBoqPaymentRecord[];
  procurementStatus: InteriorFurnitureItem["procurementStatus"];
  linkedTransactionId?: string;
  vendorName?: string;
  leadTimeDays?: number;
  warrantyMonths?: number;
  note?: string;
}

export interface ScenarioBoqSummary {
  scenarioId: string;
  rows: BoqUnifiedRow[];
  byGroup: Record<InteriorBoqGroup, number>;
  woodFurnitureTotal: number;
  appliancesTotal: number;
  finishingDecorTotal: number;
  developerIncludedCount: number;
  subtotalNewPurchase: number;
  contingencyAmount: number;
  grandTotalWithContingency: number;
  phase1Subtotal: number;
  phase1ContingencyAmount: number;
  phase1GrandTotalWithContingency: number;
  phase2DeferredTotal: number;
  phase2ItemCount: number;
  paidOrDepositedVnd: number;
  remainingToPayVnd: number;
  targetBudgetMinVnd: number;
  targetBudgetMaxVnd: number;
  budgetStatus: "UNDER_BUDGET" | "IN_TARGET_RANGE" | "OVER_BUDGET";
  varianceFromMaxVnd: number;
}

export function calculateScenarioBoq(scenario: InteriorDesignScenario): ScenarioBoqSummary {
  const byGroup: Record<InteriorBoqGroup, number> = {
    WOOD_FURNITURE: 0,
    APPLIANCES: 0,
    FINISHING_DECOR: 0,
    DEVELOPER_INCLUDED: 0,
  };

  let developerIncludedCount = 0;
  let paidOrDepositedVnd = 0;

  const itemRows: BoqUnifiedRow[] = scenario.items.map((item) => {
    const totalPriceVnd = calculateFurnitureItemCostVnd(item);
    byGroup[item.boqGroup] += totalPriceVnd;
    if (item.source === "DEVELOPER_INCLUDED") {
      developerIncludedCount += 1;
    }

    const payments = item.payments ?? [];
    const paidAmountVnd = resolveRowPaidAmountVnd(
      totalPriceVnd,
      item.procurementStatus,
      payments
    );
    const remainingAmountVnd = Math.max(0, totalPriceVnd - paidAmountVnd);
    paidOrDepositedVnd += paidAmountVnd;

    const dimText = `${item.dimensionsCm.width}×${item.dimensionsCm.depth}×${item.dimensionsCm.height} cm`;
    const ruleTag =
      item.pricingRule === "PER_LINEAR_METER"
        ? ` · ${(item.dimensionsCm.width / 100).toFixed(2)} md`
        : item.pricingRule === "PER_SQUARE_METER"
          ? ` · ${((item.dimensionsCm.width * item.dimensionsCm.height) / 10000).toFixed(2)} m²`
          : "";

    return {
      id: item.id,
      origin: "3D_ITEM",
      name: item.name,
      roomId: item.roomId,
      boqGroup: item.boqGroup,
      executionPhase: item.executionPhase ?? "PHASE_1_MOVE_IN",
      source: item.source,
      specLabel: `${dimText}${ruleTag}`,
      pricingRule: item.pricingRule,
      unitPriceVnd: item.unitPriceVnd,
      totalPriceVnd,
      paidAmountVnd,
      remainingAmountVnd,
      payments,
      procurementStatus: item.procurementStatus,
      linkedTransactionId: item.linkedTransactionId,
      vendorName: item.vendorName,
      leadTimeDays: item.leadTimeDays,
      warrantyMonths: item.warrantyMonths,
      note: item.note,
    };
  });

  const extraRows: BoqUnifiedRow[] = scenario.extraBoqItems.map((ex) => {
    const totalPriceVnd =
      ex.source === "DEVELOPER_INCLUDED" ? 0 : Math.round(ex.quantity * ex.unitPriceVnd);
    byGroup[ex.boqGroup] += totalPriceVnd;

    const payments = ex.payments ?? [];
    const paidAmountVnd = resolveRowPaidAmountVnd(
      totalPriceVnd,
      ex.procurementStatus,
      payments
    );
    const remainingAmountVnd = Math.max(0, totalPriceVnd - paidAmountVnd);
    paidOrDepositedVnd += paidAmountVnd;

    return {
      id: ex.id,
      origin: "EXTRA_LINE",
      name: ex.name,
      roomId: ex.roomId,
      boqGroup: ex.boqGroup,
      executionPhase: ex.executionPhase ?? "PHASE_1_MOVE_IN",
      source: ex.source,
      specLabel: `${ex.quantity} ${ex.unit}`,
      unitPriceVnd: ex.unitPriceVnd,
      quantity: ex.quantity,
      unit: ex.unit,
      totalPriceVnd,
      paidAmountVnd,
      remainingAmountVnd,
      payments,
      procurementStatus: ex.procurementStatus,
      linkedTransactionId: ex.linkedTransactionId,
      vendorName: ex.vendorName,
      leadTimeDays: ex.leadTimeDays,
      warrantyMonths: ex.warrantyMonths,
      note: ex.note,
    };
  });

  const archRenovationRows: BoqUnifiedRow[] = [];

  if (scenario.wallOverrides) {
    for (const wall of SKYONE_A2_WALLS) {
      const ov = scenario.wallOverrides[wall.id];
      if (!ov) continue;

      if (!wall.structural && ov.mode && ov.mode !== "SOLID") {
        const meta = WALL_MODE_META[ov.mode];
        if (meta && meta.estimatedCostVnd > 0) {
          byGroup.FINISHING_DECOR += meta.estimatedCostVnd;
          archRenovationRows.push({
            id: `arch_wall_mode_${wall.id}`,
            origin: "EXTRA_LINE",
            name: `Cải tạo ${wall.label}: ${meta.label}`,
            roomId: wall.id === "w_kitchen_shield" ? "room_kitchen" : "room_05",
            boqGroup: "FINISHING_DECOR",
            executionPhase: "PHASE_1_MOVE_IN",
            source: "NEW_PURCHASE",
            specLabel: "1 hệ vách (tự động từ 3D)",
            unitPriceVnd: meta.estimatedCostVnd,
            quantity: 1,
            unit: "hệ",
            totalPriceVnd: meta.estimatedCostVnd,
            paidAmountVnd: 0,
            remainingAmountVnd: meta.estimatedCostVnd,
            payments: [],
            procurementStatus: "PLANNED",
            note: meta.description,
          });
        }
      }

      if (ov.accentFinish && ov.accentFinish !== "DEFAULT" && ov.mode !== "OPEN") {
        const acc = WALL_ACCENT_META[ov.accentFinish];
        if (acc && acc.estimatedCostVnd > 0) {
          byGroup.FINISHING_DECOR += acc.estimatedCostVnd;
          archRenovationRows.push({
            id: `arch_wall_accent_${wall.id}`,
            origin: "EXTRA_LINE",
            name: `Ốp điểm nhấn ${wall.label}: ${acc.label}`,
            roomId: "room_living_dining",
            boqGroup: "FINISHING_DECOR",
            executionPhase: "PHASE_1_MOVE_IN",
            source: "NEW_PURCHASE",
            specLabel: "1 mảng tường (tự động từ 3D)",
            unitPriceVnd: acc.estimatedCostVnd,
            quantity: 1,
            unit: "mảng",
            totalPriceVnd: acc.estimatedCostVnd,
            paidAmountVnd: 0,
            remainingAmountVnd: acc.estimatedCostVnd,
            payments: [],
            procurementStatus: "PLANNED",
            note: "Tự động đồng bộ từ tùy biến Accent Wall trong Studio",
          });
        }
      }
    }
  }

  if (scenario.doorOverrides) {
    for (const op of SKYONE_A2_OPENINGS) {
      const mode = scenario.doorOverrides[op.id];
      if (!mode || mode === "SWING_90") continue;
      const meta = DOOR_MODE_META[mode];
      if (meta && meta.estimatedCostVnd > 0) {
        byGroup.FINISHING_DECOR += meta.estimatedCostVnd;
        archRenovationRows.push({
          id: `arch_door_${op.id}`,
          origin: "EXTRA_LINE",
          name: `Đổi ${op.label} → ${meta.shortLabel}`,
          roomId:
            op.id === "op_master_door"
              ? "room_master"
              : op.id === "op_wc_door"
                ? "room_wc"
                : "room_05",
          boqGroup: "FINISHING_DECOR",
          executionPhase: "PHASE_1_MOVE_IN",
          source: "NEW_PURCHASE",
          specLabel: "1 bộ cửa (tự động từ 3D)",
          unitPriceVnd: meta.estimatedCostVnd,
          quantity: 1,
          unit: "bộ",
          totalPriceVnd: meta.estimatedCostVnd,
          paidAmountVnd: 0,
          remainingAmountVnd: meta.estimatedCostVnd,
          payments: [],
          procurementStatus: "PLANNED",
          note: meta.description,
        });
      }
    }
  }

  if (scenario.roomFloorOverrides) {
    for (const [roomId, pattern] of Object.entries(scenario.roomFloorOverrides)) {
      if (pattern !== "HERRINGBONE") continue;
      const meta = FLOOR_PATTERN_META[pattern];
      const room = SKYONE_A2_ROOMS.find((r) => r.id === roomId);
      if (meta && meta.estimatedCostVnd > 0) {
        byGroup.FINISHING_DECOR += meta.estimatedCostVnd;
        archRenovationRows.push({
          id: `arch_floor_${roomId}`,
          origin: "EXTRA_LINE",
          name: `Nâng cấp sàn ${room?.shortName ?? roomId}: ${meta.label}`,
          roomId,
          boqGroup: "FINISHING_DECOR",
          executionPhase: "PHASE_1_MOVE_IN",
          source: "NEW_PURCHASE",
          specLabel: "1 phòng (tự động từ 3D)",
          unitPriceVnd: meta.estimatedCostVnd,
          quantity: 1,
          unit: "phòng",
          totalPriceVnd: meta.estimatedCostVnd,
          paidAmountVnd: 0,
          remainingAmountVnd: meta.estimatedCostVnd,
          payments: [],
          procurementStatus: "PLANNED",
          note: "Lót sàn gỗ xương cá nâng chiều sâu thẩm mỹ căn hộ",
        });
      }
    }
  }

  const allRows = [...itemRows, ...extraRows, ...archRenovationRows];
  const subtotalNewPurchase =
    byGroup.WOOD_FURNITURE + byGroup.APPLIANCES + byGroup.FINISHING_DECOR;
  const contingencyRate = (scenario.contingencyPercent || 0) / 100;
  const contingencyAmount = Math.round(subtotalNewPurchase * contingencyRate);
  const grandTotalWithContingency = subtotalNewPurchase + contingencyAmount;

  let phase1Subtotal = 0;
  let phase2DeferredTotal = 0;
  let phase2ItemCount = 0;
  for (const row of allRows) {
    if (row.source === "DEVELOPER_INCLUDED" || row.totalPriceVnd <= 0) continue;
    if (row.executionPhase === "PHASE_2_UPGRADE") {
      phase2DeferredTotal += row.totalPriceVnd;
      phase2ItemCount += 1;
    } else {
      phase1Subtotal += row.totalPriceVnd;
    }
  }
  const phase1ContingencyAmount = Math.round(phase1Subtotal * contingencyRate);
  const phase1GrandTotalWithContingency = phase1Subtotal + phase1ContingencyAmount;

  let budgetStatus: ScenarioBoqSummary["budgetStatus"] = "IN_TARGET_RANGE";
  if (grandTotalWithContingency < scenario.targetBudgetMinVnd) {
    budgetStatus = "UNDER_BUDGET";
  } else if (grandTotalWithContingency > scenario.targetBudgetMaxVnd) {
    budgetStatus = "OVER_BUDGET";
  }

  return {
    scenarioId: scenario.id,
    rows: allRows,
    byGroup,
    woodFurnitureTotal: byGroup.WOOD_FURNITURE,
    appliancesTotal: byGroup.APPLIANCES,
    finishingDecorTotal: byGroup.FINISHING_DECOR,
    developerIncludedCount,
    subtotalNewPurchase,
    contingencyAmount,
    grandTotalWithContingency,
    phase1Subtotal,
    phase1ContingencyAmount,
    phase1GrandTotalWithContingency,
    phase2DeferredTotal,
    phase2ItemCount,
    paidOrDepositedVnd,
    remainingToPayVnd: Math.max(0, grandTotalWithContingency - paidOrDepositedVnd),
    targetBudgetMinVnd: scenario.targetBudgetMinVnd,
    targetBudgetMaxVnd: scenario.targetBudgetMaxVnd,
    budgetStatus,
    varianceFromMaxVnd: scenario.targetBudgetMaxVnd - grandTotalWithContingency,
  };
}

function escapeCsvCell(value: string): string {
  return `"${value.replace(/"/g, '""')}"`;
}

export function exportBoqToCsv(scenario: InteriorDesignScenario, summary: ScenarioBoqSummary): void {
  const headers = [
    "STT",
    "Hạng mục",
    "Nhóm BOQ",
    "Giai đoạn (Value Engineering)",
    "Nguồn",
    "Quy cách / Kích thước",
    "Đơn giá (VND)",
    "Thành tiền (VND)",
    "Đã thanh toán (VND)",
    "Còn lại (VND)",
    "Nhà cung cấp",
    "Lead time (ngày)",
    "Bảo hành (tháng)",
    "Trạng thái",
    "Ghi chú",
  ];

  const statusLabels: Record<InteriorFurnitureItem["procurementStatus"], string> = {
    PLANNED: "Dự kiến",
    QUOTED: "Đã báo giá",
    DEPOSITED: "Đã đặt cọc",
    INSTALLED: "Đã nghiệm thu",
  };

  const rows = summary.rows.map((row, idx) =>
    [
      String(idx + 1),
      escapeCsvCell(row.name),
      escapeCsvCell(BOQ_GROUP_META[row.boqGroup].label),
      escapeCsvCell(EXECUTION_PHASE_META[row.executionPhase].shortLabel),
      escapeCsvCell(row.source === "DEVELOPER_INCLUDED" ? "CĐT Bàn Giao" : "Mua / Đóng mới"),
      escapeCsvCell(row.specLabel),
      String(row.unitPriceVnd),
      String(row.totalPriceVnd),
      String(row.paidAmountVnd),
      String(row.remainingAmountVnd),
      escapeCsvCell(row.vendorName || ""),
      row.leadTimeDays ? String(row.leadTimeDays) : "",
      row.warrantyMonths ? String(row.warrantyMonths) : "",
      escapeCsvCell(statusLabels[row.procurementStatus]),
      escapeCsvCell(row.note || ""),
    ].join(",")
  );

  rows.push(
    [
      "",
      escapeCsvCell(`Dự phòng phát sinh (${scenario.contingencyPercent}%)`),
      "",
      "",
      "",
      "",
      "",
      String(summary.contingencyAmount),
      "",
      "",
      "",
      "",
      "",
      "",
      "",
    ].join(",")
  );
  rows.push(
    [
      "",
      escapeCsvCell("TỔNG DỰ TOÁN GIAI ĐOẠN 1 (NHẬN NHÀ BẮT BUỘC + DỰ PHÒNG)"),
      "",
      escapeCsvCell("GĐ 1"),
      "",
      "",
      "",
      String(summary.phase1GrandTotalWithContingency),
      "",
      "",
      "",
      "",
      "",
      "",
      "",
    ].join(",")
  );
  rows.push(
    [
      "",
      escapeCsvCell("TỔNG DỰ TOÁN TRỌN GÓI (VNĐ)"),
      "",
      "",
      "",
      "",
      "",
      String(summary.grandTotalWithContingency),
      String(summary.paidOrDepositedVnd),
      String(summary.remainingToPayVnd),
      "",
      "",
      "",
      "",
      "",
    ].join(",")
  );

  const csvContent = "\uFEFF" + [headers.map(escapeCsvCell).join(","), ...rows].join("\r\n");
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `skyone_a12a07_boq_phuong_an_${scenario.code.toLowerCase()}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportSelectedBoqRowsToCsv(
  scenario: InteriorDesignScenario,
  selectedRows: readonly BoqUnifiedRow[],
  options?: { maskSensitive?: boolean }
): void {
  if (typeof window === "undefined" || typeof document === "undefined") return;
  if (selectedRows.length === 0) return;

  const maskSensitive = Boolean(options?.maskSensitive);
  const maskMoney = (v: number) => (maskSensitive ? escapeCsvCell("******") : String(v));

  const headers = [
    "STT",
    "Hạng mục",
    "Nhóm BOQ",
    "Giai đoạn (Value Engineering)",
    "Nguồn",
    "Quy cách / Kích thước",
    "Đơn giá (VND)",
    "Thành tiền (VND)",
    "Đã thanh toán (VND)",
    "Còn lại (VND)",
    "Nhà cung cấp",
    "Lead time (ngày)",
    "Bảo hành (tháng)",
    "Trạng thái",
    "Ghi chú",
  ];

  const statusLabels: Record<InteriorFurnitureItem["procurementStatus"], string> = {
    PLANNED: "Dự kiến",
    QUOTED: "Đã báo giá",
    DEPOSITED: "Đã đặt cọc",
    INSTALLED: "Đã nghiệm thu",
  };

  let totalVal = 0;
  let totalPaid = 0;
  let totalRemaining = 0;

  const rows = selectedRows.map((row, idx) => {
    totalVal += row.totalPriceVnd;
    totalPaid += row.paidAmountVnd;
    totalRemaining += row.remainingAmountVnd;
    return [
      String(idx + 1),
      escapeCsvCell(row.name),
      escapeCsvCell(BOQ_GROUP_META[row.boqGroup].label),
      escapeCsvCell(EXECUTION_PHASE_META[row.executionPhase].shortLabel),
      escapeCsvCell(row.source === "DEVELOPER_INCLUDED" ? "CĐT Bàn Giao" : "Mua / Đóng mới"),
      escapeCsvCell(row.specLabel),
      maskMoney(row.unitPriceVnd),
      maskMoney(row.totalPriceVnd),
      maskMoney(row.paidAmountVnd),
      maskMoney(row.remainingAmountVnd),
      escapeCsvCell(maskSensitive ? "" : row.vendorName || ""),
      row.leadTimeDays ? String(row.leadTimeDays) : "",
      row.warrantyMonths ? String(row.warrantyMonths) : "",
      escapeCsvCell(statusLabels[row.procurementStatus]),
      escapeCsvCell(maskSensitive ? "" : row.note || ""),
    ].join(",");
  });

  rows.push(
    [
      "",
      escapeCsvCell(`TỔNG ${selectedRows.length} HẠNG MỤC ĐÃ CHỌN (${scenario.shortLabel})`),
      "",
      "",
      "",
      "",
      "",
      maskMoney(totalVal),
      maskMoney(totalPaid),
      maskMoney(totalRemaining),
      "",
      "",
      "",
      "",
      "",
    ].join(",")
  );

  const csvContent = "\uFEFF" + [headers.map(escapeCsvCell).join(","), ...rows].join("\r\n");
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `skyone_a12a07_boq_chon_${selectedRows.length}_muc_${scenario.code.toLowerCase()}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
