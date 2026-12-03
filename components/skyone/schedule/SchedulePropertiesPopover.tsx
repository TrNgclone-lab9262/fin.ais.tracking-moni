"use client";

import React, { useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Eye,
  EyeOff,
  GripVertical,
  Pin,
  PinOff,
  RotateCcw,
  X,
} from "lucide-react";
import {
  ColumnPreference,
  SCHEDULE_COLUMN_METAS,
  ScheduleColumnId,
} from "./scheduleTableConfig";

interface SchedulePropertiesPopoverProps {
  columns: ColumnPreference[];
  onToggleVisibility: (id: ScheduleColumnId) => void;
  onMoveColumn: (id: ScheduleColumnId, direction: "up" | "down") => void;
  onReorderColumns: (sourceId: ScheduleColumnId, targetId: ScheduleColumnId) => void;
  onTogglePin: (id: ScheduleColumnId) => void;
  onResetDefaults: () => void;
  onClose: () => void;
}

export function SchedulePropertiesPopover({
  columns,
  onToggleVisibility,
  onMoveColumn,
  onReorderColumns,
  onTogglePin,
  onResetDefaults,
  onClose,
}: SchedulePropertiesPopoverProps) {
  const [draggingId, setDraggingId] = useState<ScheduleColumnId | null>(null);
  const [dragOverId, setDragOverId] = useState<ScheduleColumnId | null>(null);

  const visibleCount = columns.filter((c) => c.visible).length;

  return (
    <div
      role="dialog"
      aria-label="Tùy biến cột bảng lịch trả nợ"
      data-testid="schedule-properties-popover"
      className="w-80 rounded-xl border border-[#DCE4EE] dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xl overflow-hidden text-xs"
    >
      <div className="flex items-center justify-between px-3.5 py-2.5 border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/60">
        <div>
          <span className="font-bold text-slate-900 dark:text-slate-100">
            Tùy biến cột
          </span>
          <span className="ml-2 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
            {visibleCount}/{columns.length} hiển thị
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng bảng tùy biến cột"
          className="p-1 rounded-md text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-200/60 dark:hover:bg-slate-700/60 cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="max-h-80 overflow-y-auto p-1.5 space-y-0.5">
        {columns.map((col, idx) => {
          const meta = SCHEDULE_COLUMN_METAS[col.id];
          const canPin = meta.allowedPins.length > 1;
          const isPinned = col.pin !== "none";
          const isDragOver = dragOverId === col.id && draggingId !== col.id;

          return (
            <div
              key={col.id}
              draggable
              onDragStart={(e) => {
                setDraggingId(col.id);
                e.dataTransfer.effectAllowed = "move";
                e.dataTransfer.setData("text/plain", col.id);
              }}
              onDragOver={(e) => {
                e.preventDefault();
                if (draggingId && draggingId !== col.id) {
                  setDragOverId(col.id);
                }
              }}
              onDragLeave={() => {
                if (dragOverId === col.id) setDragOverId(null);
              }}
              onDrop={(e) => {
                e.preventDefault();
                const source = (draggingId ||
                  e.dataTransfer.getData("text/plain")) as ScheduleColumnId;
                if (source && source !== col.id && SCHEDULE_COLUMN_METAS[source]) {
                  onReorderColumns(source, col.id);
                }
                setDraggingId(null);
                setDragOverId(null);
              }}
              onDragEnd={() => {
                setDraggingId(null);
                setDragOverId(null);
              }}
              className={`flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg transition-colors ${
                isDragOver
                  ? "bg-blue-50 dark:bg-blue-950/60 ring-1 ring-blue-400"
                  : draggingId === col.id
                  ? "opacity-50 bg-slate-100 dark:bg-slate-800"
                  : "hover:bg-slate-50 dark:hover:bg-slate-800/60"
              }`}
            >
              <div className="flex items-center gap-1.5 min-w-0">
                <GripVertical className="w-3.5 h-3.5 text-slate-400 shrink-0 cursor-grab" />
                <span
                  className={`font-semibold truncate ${
                    col.visible
                      ? "text-slate-800 dark:text-slate-100"
                      : "text-slate-400 dark:text-slate-500 line-through"
                  }`}
                >
                  {meta.label}
                </span>
                {isPinned && (
                  <span className="text-[10px] font-medium text-blue-700 dark:text-blue-300 shrink-0">
                    · {col.pin === "left" ? "Ghim trái" : "Ghim phải"}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-0.5 shrink-0">
                <button
                  type="button"
                  disabled={idx === 0}
                  onClick={() => onMoveColumn(col.id, "up")}
                  title="Đẩy cột lên trước"
                  aria-label={`Đẩy cột ${meta.label} lên trước`}
                  className="p-1 rounded text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-200/60 dark:hover:bg-slate-700/60 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                >
                  <ArrowUp className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={idx === columns.length - 1}
                  onClick={() => onMoveColumn(col.id, "down")}
                  title="Đẩy cột xuống sau"
                  aria-label={`Đẩy cột ${meta.label} xuống sau`}
                  className="p-1 rounded text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-200/60 dark:hover:bg-slate-700/60 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                >
                  <ArrowDown className="w-3.5 h-3.5" />
                </button>

                {canPin && (
                  <button
                    type="button"
                    onClick={() => onTogglePin(col.id)}
                    title={isPinned ? "Bỏ ghim cột" : "Ghim cố định khi cuộn ngang"}
                    aria-label={isPinned ? `Bỏ ghim ${meta.label}` : `Ghim ${meta.label}`}
                    className={`p-1 rounded cursor-pointer transition-colors ${
                      isPinned
                        ? "text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/60"
                        : "text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-700/60"
                    }`}
                  >
                    {isPinned ? (
                      <PinOff className="w-3.5 h-3.5" />
                    ) : (
                      <Pin className="w-3.5 h-3.5" />
                    )}
                  </button>
                )}

                <button
                  type="button"
                  disabled={!meta.hideable}
                  onClick={() => onToggleVisibility(col.id)}
                  title={
                    !meta.hideable
                      ? "Cột cốt lõi luôn hiển thị"
                      : col.visible
                      ? "Ẩn cột này"
                      : "Hiện cột này"
                  }
                  aria-label={
                    col.visible ? `Ẩn cột ${meta.label}` : `Hiện cột ${meta.label}`
                  }
                  className={`p-1 rounded transition-colors ${
                    !meta.hideable
                      ? "text-slate-300 dark:text-slate-600 cursor-not-allowed"
                      : col.visible
                      ? "text-slate-700 dark:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-700/60 cursor-pointer"
                      : "text-slate-400 dark:text-slate-500 hover:bg-slate-200/60 dark:hover:bg-slate-700/60 cursor-pointer"
                  }`}
                >
                  {col.visible ? (
                    <Eye className="w-3.5 h-3.5" />
                  ) : (
                    <EyeOff className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <div className="flex items-center justify-between px-3 py-2 border-t border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40">
        <span className="text-[11px] text-slate-500 dark:text-slate-400">
          Kéo cạnh cột để chỉnh độ rộng
        </span>
        <button
          type="button"
          onClick={onResetDefaults}
          data-testid="schedule-properties-reset-btn"
          className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-bold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-700/70 cursor-pointer whitespace-nowrap"
        >
          <RotateCcw className="w-3 h-3" />
          <span>Mặc định</span>
        </button>
      </div>
    </div>
  );
}
