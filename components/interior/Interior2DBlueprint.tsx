"use client";

import React, { useMemo, useRef, useState } from "react";
import { Lock } from "lucide-react";
import {
  InteriorDesignScenario,
  InteriorFurnitureItem,
  InteriorMepPoint,
  InteriorMepPointKind,
} from "@/types/finance";
import {
  MEP_KIND_META,
  SKYONE_A2_BOUNDS,
  createDefaultSkyOneA2MepPoints,
} from "@/lib/interiorFloorplan";
import { ErgonomicWarning } from "@/lib/interiorBoqEngine";
import {
  computeClearanceZones,
  computeSmartGuides,
  snapPositionToWalls,
} from "@/lib/interiorCadEngine";
import {
  InteriorArchTarget,
  InteriorInteractionMode,
} from "@/lib/three/interiorSceneController";
import { useProtectedAssetUrl } from "@/lib/protectedAssets";
import {
  CadToolMode,
  Interior2DToolbar,
  UnderlayMode,
} from "@/components/interior/Interior2DToolbar";
import {
  CAD_VIEW_H,
  CAD_VIEW_W,
  Interior2DCanvasLayers,
  findRoomIdForCoord,
  svgToWorldX,
  svgToWorldZ,
} from "@/components/interior/Interior2DCanvasLayers";

interface Interior2DBlueprintProps {
  scenario: InteriorDesignScenario;
  selectedItemId: string | null;
  warnings: ErgonomicWarning[];
  showMepLayer: boolean;
  onToggleMepLayer: () => void;
  interactionMode?: InteriorInteractionMode;
  onChangeInteractionMode?: (mode: InteriorInteractionMode) => void;
  selectedArchTarget?: InteriorArchTarget | null;
  onSelectArchTarget?: (target: InteriorArchTarget | null) => void;
  onSelectItem: (id: string | null) => void;
  onItemMoved: (id: string, x: number, z: number) => void;
  onAddMepPoint?: (point: Omit<InteriorMepPoint, "id">) => InteriorMepPoint;
  onUpdateMepPoint?: (
    id: string,
    patch: Partial<InteriorMepPoint>,
    options?: { skipUndoHistory?: boolean }
  ) => void;
  onDeleteMepPoint?: (id: string) => void;
  isFullscreen?: boolean;
  onToggleFullscreen?: () => void;
  className?: string;
}

export function Interior2DBlueprint({
  scenario,
  selectedItemId,
  warnings,
  showMepLayer,
  onToggleMepLayer,
  interactionMode = "FURNITURE",
  onChangeInteractionMode,
  selectedArchTarget = null,
  onSelectArchTarget,
  onSelectItem,
  onItemMoved,
  onAddMepPoint,
  onUpdateMepPoint,
  onDeleteMepPoint,
  isFullscreen = false,
  onToggleFullscreen,
  className = "",
}: Interior2DBlueprintProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [underlay, setUnderlay] = useState<UnderlayMode>("NONE");
  const [underlayOpacity, setUnderlayOpacity] = useState<number>(0.35);
  const [snapToWall, setSnapToWall] = useState<boolean>(true);
  const [showClearances, setShowClearances] = useState<boolean>(true);
  const [toolMode, setToolMode] = useState<CadToolMode>("SELECT");
  const [newMepKind, setNewMepKind] = useState<InteriorMepPointKind>("OUTLET_DOUBLE");
  const [selectedMepId, setSelectedMepId] = useState<string | null>(null);

  const cadAsset = useProtectedAssetUrl("image_25391d5d.png", underlay === "CAD_A2");
  const topRenderAsset = useProtectedAssetUrl(
    "mat-bang-noi-that-2D_6b5776c8.jpg",
    underlay === "TOP_RENDER"
  );
  const underlayBlobUrl =
    underlay === "CAD_A2" ? cadAsset.url : underlay === "TOP_RENDER" ? topRenderAsset.url : null;

  const [zoom, setZoom] = useState<number>(1);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [panning, setPanning] = useState<{
    pointerId: number;
    startClientX: number;
    startClientY: number;
    startPanX: number;
    startPanY: number;
  } | null>(null);

  const [measurePts, setMeasurePts] = useState<{
    p1: { x: number; z: number } | null;
    p2: { x: number; z: number } | null;
  }>({ p1: null, p2: null });

  const [dragging, setDragging] = useState<{
    pointerId: number;
    id: string;
    item: InteriorFurnitureItem;
    offsetX: number;
    offsetZ: number;
    curX: number;
    curZ: number;
    snappedX: boolean;
    snappedZ: boolean;
  } | null>(null);

  const [draggingMep, setDraggingMep] = useState<{
    pointerId: number;
    id: string;
    curX: number;
    curZ: number;
  } | null>(null);

  const mepPoints = useMemo(
    () => scenario.mepPoints ?? createDefaultSkyOneA2MepPoints(),
    [scenario.mepPoints]
  );

  const selectedMep = useMemo(
    () => mepPoints.find((m) => m.id === selectedMepId) || null,
    [mepPoints, selectedMepId]
  );

  const warningSeverityByItem = useMemo(() => {
    const map = new Map<string, "WARNING" | "DANGER">();
    for (const w of warnings) {
      const prev = map.get(w.itemId);
      if (!prev || w.severity === "DANGER") {
        map.set(w.itemId, w.severity);
      }
    }
    return map;
  }, [warnings]);

  const clearanceZones = useMemo(() => computeClearanceZones(scenario), [scenario]);

  const vbW = CAD_VIEW_W / zoom;
  const vbH = CAD_VIEW_H / zoom;
  const vbX = (CAD_VIEW_W - vbW) / 2 + pan.x;
  const vbY = (CAD_VIEW_H - vbH) / 2 + pan.y;

  const clientToSvgCoords = (clientX: number, clientY: number): { x: number; y: number } => {
    const svg = svgRef.current;
    if (!svg) return { x: 0, y: 0 };
    const rect = svg.getBoundingClientRect();
    const normX = (clientX - rect.left) / Math.max(1, rect.width);
    const normY = (clientY - rect.top) / Math.max(1, rect.height);
    return {
      x: vbX + normX * vbW,
      y: vbY + normY * vbH,
    };
  };

  const smartGuides = useMemo(() => {
    if (!dragging) return [];
    return computeSmartGuides(
      dragging.item,
      { x: dragging.curX, z: dragging.curZ },
      scenario.wallOverrides
    );
  }, [dragging, scenario.wallOverrides]);

  const handleItemPointerDown = (
    e: React.PointerEvent<SVGGElement>,
    item: InteriorFurnitureItem
  ) => {
    if (toolMode !== "SELECT" || interactionMode === "ARCHITECTURE") return;
    e.stopPropagation();
    setSelectedMepId(null);
    onSelectItem(item.id);
    if (item.isLocked || scenario.isLockedBaseline) return;

    const { x, y } = clientToSvgCoords(e.clientX, e.clientY);
    const wx = svgToWorldX(x);
    const wz = svgToWorldZ(y);

    svgRef.current?.setPointerCapture?.(e.pointerId);
    setDragging({
      pointerId: e.pointerId,
      id: item.id,
      item,
      offsetX: item.position.x - wx,
      offsetZ: item.position.z - wz,
      curX: item.position.x,
      curZ: item.position.z,
      snappedX: false,
      snappedZ: false,
    });
  };

  const handleMepPointerDown = (
    e: React.PointerEvent<SVGGElement>,
    pt: InteriorMepPoint
  ) => {
    if (toolMode === "MEASURE") return;
    e.stopPropagation();
    onSelectItem(null);
    setSelectedMepId(pt.id);
    if (scenario.isLockedBaseline) return;
    svgRef.current?.setPointerCapture?.(e.pointerId);
    setDraggingMep({
      pointerId: e.pointerId,
      id: pt.id,
      curX: pt.x,
      curZ: pt.z,
    });
  };

  const handleSvgPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    const { x, y } = clientToSvgCoords(e.clientX, e.clientY);
    const wx = Number(
      Math.max(SKYONE_A2_BOUNDS.minX, Math.min(SKYONE_A2_BOUNDS.maxX, svgToWorldX(x))).toFixed(2)
    );
    const wz = Number(
      Math.max(SKYONE_A2_BOUNDS.minZ, Math.min(SKYONE_A2_BOUNDS.maxZ, svgToWorldZ(y))).toFixed(2)
    );

    if (toolMode === "MEASURE") {
      setMeasurePts((prev) => {
        if (!prev.p1 || prev.p2) {
          return { p1: { x: wx, z: wz }, p2: null };
        }
        return { p1: prev.p1, p2: { x: wx, z: wz } };
      });
      return;
    }

    if (toolMode === "ADD_MEP" && onAddMepPoint && !scenario.isLockedBaseline) {
      const meta = MEP_KIND_META[newMepKind];
      const created = onAddMepPoint({
        kind: newMepKind,
        label: meta.shortLabel,
        roomId: findRoomIdForCoord(wx, wz),
        x: Math.round(wx * 20) / 20,
        z: Math.round(wz * 20) / 20,
        heightCm: meta.defaultHeightCm,
      });
      if (!showMepLayer) onToggleMepLayer();
      setSelectedMepId(created.id);
      setToolMode("SELECT");
      return;
    }

    if (zoom > 1.02) {
      svgRef.current?.setPointerCapture?.(e.pointerId);
      setPanning({
        pointerId: e.pointerId,
        startClientX: e.clientX,
        startClientY: e.clientY,
        startPanX: pan.x,
        startPanY: pan.y,
      });
    } else {
      onSelectItem(null);
      setSelectedMepId(null);
      if (interactionMode === "ARCHITECTURE") {
        onSelectArchTarget?.(null);
      }
    }
  };

  const handleSvgPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (dragging) {
      const { x, y } = clientToSvgCoords(e.clientX, e.clientY);
      const rawX = svgToWorldX(x) + dragging.offsetX;
      const rawZ = svgToWorldZ(y) + dragging.offsetZ;
      const snapped = snapPositionToWalls(dragging.item, rawX, rawZ, {
        snapToWall,
        wallOverrides: scenario.wallOverrides,
      });
      setDragging((prev) =>
        prev
          ? {
              ...prev,
              curX: snapped.x,
              curZ: snapped.z,
              snappedX: snapped.snappedX,
              snappedZ: snapped.snappedZ,
            }
          : null
      );
      return;
    }

    if (draggingMep) {
      const { x, y } = clientToSvgCoords(e.clientX, e.clientY);
      const wx = Math.max(
        SKYONE_A2_BOUNDS.minX + 0.1,
        Math.min(SKYONE_A2_BOUNDS.maxX - 0.1, Math.round(svgToWorldX(x) * 20) / 20)
      );
      const wz = Math.max(
        SKYONE_A2_BOUNDS.minZ + 0.1,
        Math.min(SKYONE_A2_BOUNDS.maxZ - 0.1, Math.round(svgToWorldZ(y) * 20) / 20)
      );
      setDraggingMep((prev) => (prev ? { ...prev, curX: wx, curZ: wz } : null));
      return;
    }

    if (panning) {
      const svg = svgRef.current;
      if (!svg) return;
      const rect = svg.getBoundingClientRect();
      const dxSvg = ((e.clientX - panning.startClientX) / Math.max(1, rect.width)) * vbW;
      const dySvg = ((e.clientY - panning.startClientY) / Math.max(1, rect.height)) * vbH;
      const maxPanX = (CAD_VIEW_W - vbW) / 2 + 40;
      const maxPanY = (CAD_VIEW_H - vbH) / 2 + 40;
      setPan({
        x: Math.max(-maxPanX, Math.min(maxPanX, panning.startPanX - dxSvg)),
        y: Math.max(-maxPanY, Math.min(maxPanY, panning.startPanY - dySvg)),
      });
    }
  };

  const handleSvgPointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    try {
      svgRef.current?.releasePointerCapture?.(e.pointerId);
    } catch {
      // ignore
    }

    if (dragging) {
      onItemMoved(
        dragging.id,
        Number(dragging.curX.toFixed(2)),
        Number(dragging.curZ.toFixed(2))
      );
      setDragging(null);
      return;
    }

    if (draggingMep) {
      onUpdateMepPoint?.(draggingMep.id, {
        x: Number(draggingMep.curX.toFixed(2)),
        z: Number(draggingMep.curZ.toFixed(2)),
        roomId: findRoomIdForCoord(draggingMep.curX, draggingMep.curZ),
      });
      setDraggingMep(null);
      return;
    }

    if (panning) {
      setPanning(null);
    }
  };

  const measuredDistanceMm =
    measurePts.p1 && measurePts.p2
      ? Math.round(
          Math.hypot(measurePts.p2.x - measurePts.p1.x, measurePts.p2.z - measurePts.p1.z) * 1000
        )
      : null;
  const measuredDistanceCm =
    measuredDistanceMm !== null ? Math.round(measuredDistanceMm / 10) : null;
  const measuredErgonomicHint =
    measuredDistanceMm === null
      ? null
      : measuredDistanceMm >= 800
      ? "Đạt lối đi chính (≥ 800 mm)"
      : measuredDistanceMm >= 600
      ? "Lối đi phụ (600–799 mm)"
      : "Khoảng hẹp (< 600 mm)";

  return (
    <div
      className={`bg-white dark:bg-slate-900 overflow-hidden flex flex-col ${
        isFullscreen
          ? "w-full h-full rounded-none border-0"
          : "rounded-xl border border-slate-200 dark:border-slate-800"
      } ${className}`}
    >
      <Interior2DToolbar
        interactionMode={interactionMode}
        onChangeInteractionMode={onChangeInteractionMode}
        snapToWall={snapToWall}
        onToggleSnapToWall={() => setSnapToWall((v) => !v)}
        toolMode={toolMode}
        onSetToolMode={setToolMode}
        onResetMeasure={() => setMeasurePts({ p1: null, p2: null })}
        measurePts={measurePts}
        measuredDistanceMm={measuredDistanceMm}
        measuredDistanceCm={measuredDistanceCm}
        measuredErgonomicHint={measuredErgonomicHint}
        showClearances={showClearances}
        onToggleClearances={() => setShowClearances((v) => !v)}
        showMepLayer={showMepLayer}
        mepCount={mepPoints.length}
        onToggleMepLayer={onToggleMepLayer}
        canAddMep={Boolean(onAddMepPoint)}
        newMepKind={newMepKind}
        onChangeNewMepKind={setNewMepKind}
        zoom={zoom}
        pan={pan}
        onZoomOut={() => setZoom((z) => Math.max(0.75, Number((z - 0.25).toFixed(2))))}
        onZoomIn={() => setZoom((z) => Math.min(2.4, Number((z + 0.25).toFixed(2))))}
        onResetView={() => {
          setZoom(1);
          setPan({ x: 0, y: 0 });
        }}
        underlay={underlay}
        onToggleUnderlay={(mode) => setUnderlay(underlay === mode ? "NONE" : mode)}
        underlayOpacity={underlayOpacity}
        onChangeUnderlayOpacity={setUnderlayOpacity}
        isFullscreen={isFullscreen}
        onToggleFullscreen={onToggleFullscreen}
        selectedMep={selectedMep}
        onClearSelectedMep={() => setSelectedMepId(null)}
        onUpdateMepPoint={onUpdateMepPoint}
        onDeleteMepPoint={onDeleteMepPoint}
      />

      {/* Interactive SVG Canvas */}
      <div className="relative flex-1 min-h-0 bg-slate-100/80 dark:bg-slate-950 p-2 flex items-center justify-center overflow-hidden">
        <svg
          ref={svgRef}
          viewBox={`${vbX} ${vbY} ${vbW} ${vbH}`}
          className={`w-full select-none touch-none ${
            isFullscreen ? "h-full max-h-full" : "h-auto max-h-[540px]"
          } ${
            toolMode === "MEASURE" || toolMode === "ADD_MEP"
              ? "cursor-crosshair"
              : zoom > 1.02
              ? "cursor-move"
              : "cursor-default"
          }`}
          onPointerDown={handleSvgPointerDown}
          onPointerMove={handleSvgPointerMove}
          onPointerUp={handleSvgPointerUp}
          onPointerCancel={handleSvgPointerUp}
        >
          <Interior2DCanvasLayers
            scenario={scenario}
            underlay={underlay}
            underlayBlobUrl={underlayBlobUrl}
            underlayOpacity={underlayOpacity}
            showClearances={showClearances}
            clearanceZones={clearanceZones}
            interactionMode={interactionMode}
            selectedArchTarget={selectedArchTarget}
            onSelectArchTarget={onSelectArchTarget}
            toolMode={toolMode}
            selectedItemId={selectedItemId}
            onSelectItem={onSelectItem}
            warningSeverityByItem={warningSeverityByItem}
            dragging={dragging}
            onItemPointerDown={handleItemPointerDown}
            smartGuides={smartGuides}
            showMepLayer={showMepLayer}
            mepPoints={mepPoints}
            selectedMepId={selectedMepId}
            draggingMep={draggingMep}
            onMepPointerDown={handleMepPointerDown}
            onSelectMepId={setSelectedMepId}
            measurePts={measurePts}
            measuredDistanceMm={measuredDistanceMm}
            measuredDistanceCm={measuredDistanceCm}
          />
        </svg>
      </div>

      {/* Bottom Hint */}
      <div className="px-3.5 py-2 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
        <span>
          {interactionMode === "ARCHITECTURE"
            ? "Đang ở chế độ Tường & Cửa · Chạm tường/cửa để đổi kết cấu & vật liệu"
            : snapToWall
            ? "Đang bật Hít tường (<=12cm) & Smart Guides · Kéo đồ hoặc điểm MEP để dời vị trí"
            : "Lưới tự do 5cm · Phím R xoay 90°, Mũi tên nhích 5cm"}
        </span>
        <span className="inline-flex items-center gap-1 font-semibold">
          <Lock className="w-3 h-3" /> Hộp gen kỹ thuật, Bếp &amp; WC CĐT khóa cố định
        </span>
      </div>
    </div>
  );
}
