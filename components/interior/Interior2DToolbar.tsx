"use client";

import React from "react";
import {
  Armchair,
  Eye,
  EyeOff,
  Hammer,
  Layers,
  Magnet,
  Plus,
  RotateCcw,
  Ruler,
  Scan,
  Trash2,
  X,
  Zap,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { FullscreenToggle } from "@/components/common/FullscreenToggle";
import { MEP_KIND_META } from "@/lib/interiorFloorplan";
import { InteriorInteractionMode } from "@/lib/three/interiorSceneController";
import { InteriorMepPoint, InteriorMepPointKind } from "@/types/finance";

export type UnderlayMode = "NONE" | "CAD_A2" | "TOP_RENDER";
export type CadToolMode = "SELECT" | "MEASURE" | "ADD_MEP";

interface Interior2DToolbarProps {
  interactionMode: InteriorInteractionMode;
  onChangeInteractionMode?: (mode: InteriorInteractionMode) => void;
  snapToWall: boolean;
  onToggleSnapToWall: () => void;
  toolMode: CadToolMode;
  onSetToolMode: (mode: CadToolMode) => void;
  onResetMeasure: () => void;
  measurePts: {
    p1: { x: number; z: number } | null;
    p2: { x: number; z: number } | null;
  };
  measuredDistanceMm: number | null;
  measuredDistanceCm: number | null;
  measuredErgonomicHint: string | null;
  showClearances: boolean;
  onToggleClearances: () => void;
  showMepLayer: boolean;
  mepCount: number;
  onToggleMepLayer: () => void;
  canAddMep: boolean;
  newMepKind: InteriorMepPointKind;
  onChangeNewMepKind: (kind: InteriorMepPointKind) => void;
  zoom: number;
  pan: { x: number; y: number };
  onZoomOut: () => void;
  onZoomIn: () => void;
  onResetView: () => void;
  underlay: UnderlayMode;
  onToggleUnderlay: (mode: Exclude<UnderlayMode, "NONE">) => void;
  underlayOpacity: number;
  onChangeUnderlayOpacity: (opacity: number) => void;
  isFullscreen: boolean;
  onToggleFullscreen?: () => void;
  selectedMep: InteriorMepPoint | null;
  onClearSelectedMep: () => void;
  onUpdateMepPoint?: (id: string, patch: Partial<InteriorMepPoint>) => void;
  onDeleteMepPoint?: (id: string) => void;
}

export function Interior2DToolbar({
  interactionMode,
  onChangeInteractionMode,
  snapToWall,
  onToggleSnapToWall,
  toolMode,
  onSetToolMode,
  onResetMeasure,
  measurePts,
  measuredDistanceMm,
  measuredDistanceCm,
  measuredErgonomicHint,
  showClearances,
  onToggleClearances,
  showMepLayer,
  mepCount,
  onToggleMepLayer,
  canAddMep,
  newMepKind,
  onChangeNewMepKind,
  zoom,
  pan,
  onZoomOut,
  onZoomIn,
  onResetView,
  underlay,
  onToggleUnderlay,
  underlayOpacity,
  onChangeUnderlayOpacity,
  isFullscreen,
  onToggleFullscreen,
  selectedMep,
  onClearSelectedMep,
  onUpdateMepPoint,
  onDeleteMepPoint,
}: Interior2DToolbarProps) {
  return (
    <>
      {/* Top 2D CAD Toolbar */}
      <div className="px-3.5 py-2.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 bg-slate-50/80 dark:bg-slate-900">
        <div className="flex flex-wrap items-center gap-1.5">
          <div className="inline-flex items-center gap-1.5 mr-1">
            <Layers className="w-4 h-4 text-teal-600 dark:text-teal-400" />
            <span className="text-xs font-extrabold text-slate-800 dark:text-slate-100">
              2D CAD
            </span>
          </div>

          {onChangeInteractionMode && (
            <div className="inline-flex rounded-lg bg-slate-200/70 dark:bg-slate-800 p-0.5">
              <button
                type="button"
                onClick={() => onChangeInteractionMode("FURNITURE")}
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-bold whitespace-nowrap cursor-pointer ${
                  interactionMode === "FURNITURE"
                    ? "bg-white dark:bg-slate-700 text-teal-700 dark:text-teal-300 shadow-xs"
                    : "text-slate-600 dark:text-slate-400"
                }`}
              >
                <Armchair className="w-3 h-3" />
                <span>Nội thất</span>
              </button>
              <button
                type="button"
                onClick={() => onChangeInteractionMode("ARCHITECTURE")}
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-bold whitespace-nowrap cursor-pointer ${
                  interactionMode === "ARCHITECTURE"
                    ? "bg-amber-500 text-stone-950 shadow-xs"
                    : "text-slate-600 dark:text-slate-400"
                }`}
              >
                <Hammer className="w-3 h-3" />
                <span>Tường &amp; Cửa</span>
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={onToggleSnapToWall}
            title="Tự động hít sát tường (<= 12 cm)"
            className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold border whitespace-nowrap transition-colors cursor-pointer ${
              snapToWall
                ? "bg-teal-600 border-teal-600 text-white"
                : "bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
            }`}
          >
            <Magnet className="w-3 h-3" />
            <span>Hít tường</span>
          </button>

          <button
            type="button"
            onClick={() => {
              const next = toolMode === "MEASURE" ? "SELECT" : "MEASURE";
              onSetToolMode(next);
              onResetMeasure();
            }}
            className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold border whitespace-nowrap transition-colors cursor-pointer ${
              toolMode === "MEASURE"
                ? "bg-amber-500 border-amber-500 text-stone-950"
                : "bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
            }`}
          >
            <Ruler className="w-3 h-3" />
            <span>Thước đo</span>
          </button>

          <button
            type="button"
            onClick={onToggleClearances}
            title="Hiển thị cung cửa 90°, vùng mở cánh tủ 60cm & lùi ghế 80cm"
            className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold border whitespace-nowrap transition-colors cursor-pointer ${
              showClearances
                ? "bg-slate-900 dark:bg-slate-200 border-slate-900 dark:border-slate-200 text-white dark:text-slate-950"
                : "bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
            }`}
          >
            <Scan className="w-3 h-3" />
            <span className="hidden sm:inline">Vùng thao tác</span>
          </button>

          <button
            type="button"
            onClick={onToggleMepLayer}
            className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold border whitespace-nowrap transition-colors cursor-pointer ${
              showMepLayer
                ? "bg-orange-500 border-orange-500 text-white"
                : "bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
            }`}
          >
            <Zap className="w-3 h-3" />
            <span>MEP ({mepCount})</span>
          </button>

          {canAddMep && (
            <button
              type="button"
              onClick={() => {
                if (toolMode === "ADD_MEP") {
                  onSetToolMode("SELECT");
                } else {
                  if (!showMepLayer) onToggleMepLayer();
                  onSetToolMode("ADD_MEP");
                }
              }}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold border whitespace-nowrap transition-colors cursor-pointer ${
                toolMode === "ADD_MEP"
                  ? "bg-blue-600 border-blue-600 text-white"
                  : "bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
              }`}
            >
              <Plus className="w-3 h-3" />
              <span>Thêm MEP</span>
            </button>
          )}
        </div>

        {/* Right: Zoom, Underlay & Fullscreen controls */}
        <div className="flex flex-wrap items-center gap-1.5">
          <div className="inline-flex items-center rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 overflow-hidden">
            <button
              type="button"
              onClick={onZoomOut}
              aria-label="Thu nhỏ bản vẽ 2D"
              className="p-1.5 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 cursor-pointer"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <span className="px-1.5 text-[10px] font-bold tabular-nums text-slate-600 dark:text-slate-300">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={onZoomIn}
              aria-label="Phóng to bản vẽ 2D"
              className="p-1.5 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 cursor-pointer"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
            {(zoom !== 1 || pan.x !== 0 || pan.y !== 0) && (
              <button
                type="button"
                onClick={onResetView}
                aria-label="Đặt lại khung nhìn 2D"
                className="p-1.5 border-l border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 text-teal-600 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => onToggleUnderlay("CAD_A2")}
            className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold border whitespace-nowrap transition-colors cursor-pointer ${
              underlay === "CAD_A2"
                ? "bg-teal-600 border-teal-600 text-white"
                : "bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
            }`}
          >
            {underlay === "CAD_A2" ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
            <span className="hidden sm:inline">Nền CAD</span>
          </button>
          <button
            type="button"
            onClick={() => onToggleUnderlay("TOP_RENDER")}
            className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold border whitespace-nowrap transition-colors cursor-pointer ${
              underlay === "TOP_RENDER"
                ? "bg-teal-600 border-teal-600 text-white"
                : "bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
            }`}
          >
            {underlay === "TOP_RENDER" ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
            <span className="hidden sm:inline">Nền CĐT</span>
          </button>
          {underlay !== "NONE" && (
            <input
              type="range"
              min={0.15}
              max={0.75}
              step={0.05}
              value={underlayOpacity}
              onChange={(e) => onChangeUnderlayOpacity(Number(e.target.value))}
              aria-label="Độ mờ ảnh nền mặt bằng"
              className="w-16 accent-teal-600"
            />
          )}

          {onToggleFullscreen && (
            <FullscreenToggle
              variant="compact"
              isFullscreen={isFullscreen}
              onToggle={onToggleFullscreen}
              titleEnter="Xem toàn màn hình bản vẽ 2D CAD"
              titleExit="Thu gọn toàn màn hình (Esc)"
              className="!py-1 !px-2 !text-[11px]"
            />
          )}
        </div>
      </div>

      {/* Contextual Sub-Bar: Architecture Mode Hint */}
      {interactionMode === "ARCHITECTURE" && toolMode === "SELECT" && (
        <div className="px-3.5 py-2 bg-amber-50 dark:bg-amber-950/40 border-b border-amber-200 dark:border-amber-900 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-bold text-amber-900 dark:text-amber-200">
            Chế độ Tường &amp; Cửa · Chạm vào bất kỳ mảng tường hoặc cửa đi nào trên bản vẽ 2D để tùy biến kết cấu, Accent Wall hoặc cửa lùa.
          </span>
          {onChangeInteractionMode && (
            <button
              type="button"
              onClick={() => onChangeInteractionMode("FURNITURE")}
              className="text-[11px] font-bold text-amber-800 dark:text-amber-300 underline cursor-pointer"
            >
              Về chế độ Nội thất
            </button>
          )}
        </div>
      )}

      {/* Contextual Sub-Bar: Tape Measure OR Add MEP Picker */}
      {toolMode === "MEASURE" && (
        <div className="px-3.5 py-2 bg-amber-50 dark:bg-amber-950/40 border-b border-amber-200 dark:border-amber-900 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-bold text-amber-900 dark:text-amber-200 tabular-nums">
            {measuredDistanceMm !== null && measuredDistanceCm !== null
              ? `Khoảng cách: ${measuredDistanceMm.toLocaleString("vi-VN")} mm (${measuredDistanceCm} cm) · ${measuredErgonomicHint}`
              : measurePts.p1
              ? "Chạm điểm thứ 2 trên mặt bằng để đo khoảng cách (mm)..."
              : "Chạm điểm bắt đầu bất kỳ trên mặt bằng để đo khoảng cách thực (mm / cm)"}
          </span>
          <button
            type="button"
            onClick={() => {
              onResetMeasure();
              onSetToolMode("SELECT");
            }}
            className="text-[11px] font-bold text-amber-800 dark:text-amber-300 underline cursor-pointer"
          >
            Thoát thước đo
          </button>
        </div>
      )}

      {toolMode === "ADD_MEP" && (
        <div className="px-3.5 py-2 bg-blue-50 dark:bg-blue-950/40 border-b border-blue-200 dark:border-blue-900 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-bold text-blue-900 dark:text-blue-200">
              Chọn loại điểm MEP rồi chạm vào mặt bằng để đặt:
            </span>
            {(Object.keys(MEP_KIND_META) as InteriorMepPointKind[]).map((kind) => {
              const meta = MEP_KIND_META[kind];
              const active = newMepKind === kind;
              return (
                <button
                  key={kind}
                  type="button"
                  onClick={() => onChangeNewMepKind(kind)}
                  className={`px-2 py-0.5 rounded text-[11px] font-bold border cursor-pointer ${
                    active
                      ? "bg-blue-600 border-blue-600 text-white"
                      : "bg-white dark:bg-slate-800 border-blue-200 dark:border-slate-700 text-slate-700 dark:text-slate-200"
                  }`}
                >
                  {meta.shortLabel}
                </button>
              );
            })}
          </div>
          <button
            type="button"
            onClick={() => onSetToolMode("SELECT")}
            className="text-[11px] font-bold text-blue-800 dark:text-blue-300 underline cursor-pointer"
          >
            Hủy
          </button>
        </div>
      )}

      {/* Selected MEP Quick Editor Bar */}
      {selectedMep && showMepLayer && (
        <div className="px-3.5 py-2 bg-orange-50/80 dark:bg-orange-950/30 border-b border-orange-200 dark:border-orange-900/70 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[200px]">
            <span
              className="px-1.5 py-0.5 rounded text-[10px] font-black text-white"
              style={{ backgroundColor: MEP_KIND_META[selectedMep.kind].colorHex }}
            >
              {MEP_KIND_META[selectedMep.kind].symbol}
            </span>
            <input
              type="text"
              value={selectedMep.label}
              onChange={(e) => onUpdateMepPoint?.(selectedMep.id, { label: e.target.value })}
              aria-label="Tên điểm MEP"
              className="px-2 py-1 rounded border border-orange-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold text-slate-800 dark:text-slate-100 w-44"
            />
            <label className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
              <span>Cao độ:</span>
              <input
                type="number"
                min={10}
                max={260}
                step={5}
                value={selectedMep.heightCm}
                onChange={(e) =>
                  onUpdateMepPoint?.(selectedMep.id, {
                    heightCm: Math.max(10, Math.min(260, Number(e.target.value) || 40)),
                  })
                }
                className="w-14 px-1.5 py-0.5 rounded border border-orange-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold tabular-nums"
              />
              <span>cm</span>
            </label>
          </div>
          <div className="flex items-center gap-1.5">
            {onDeleteMepPoint && (
              <button
                type="button"
                onClick={() => {
                  onDeleteMepPoint(selectedMep.id);
                  onClearSelectedMep();
                }}
                className="inline-flex items-center gap-1 px-2 py-1 rounded bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 text-[11px] font-bold cursor-pointer"
              >
                <Trash2 className="w-3 h-3" /> Xóa
              </button>
            )}
            <button
              type="button"
              onClick={onClearSelectedMep}
              aria-label="Đóng chỉnh sửa MEP"
              className="p-1 text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}
    </>
  );
}
