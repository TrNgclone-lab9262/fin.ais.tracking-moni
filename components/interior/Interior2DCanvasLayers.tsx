"use client";

import React from "react";
import {
  MATERIAL_FINISH_META,
  MEP_KIND_META,
  SKYONE_A2_BOUNDS,
  SKYONE_A2_OPENINGS,
  SKYONE_A2_ROOMS,
  SKYONE_A2_SHAFTS,
  SKYONE_A2_WALLS,
  WALL_ACCENT_META,
} from "@/lib/interiorFloorplan";
import { ClearanceZoneOverlay, SmartGuideLine } from "@/lib/interiorCadEngine";
import {
  InteriorArchTarget,
  InteriorInteractionMode,
} from "@/lib/three/interiorSceneController";
import {
  InteriorDesignScenario,
  InteriorFurnitureItem,
  InteriorMepPoint,
} from "@/types/finance";
import { CadToolMode, UnderlayMode } from "@/components/interior/Interior2DToolbar";

export const CAD_SCALE = 84; // 84px per meter
export const CAD_PAD = 42;
export const CAD_VIEW_W = SKYONE_A2_BOUNDS.totalWidth * CAD_SCALE + CAD_PAD * 2;
export const CAD_VIEW_H = SKYONE_A2_BOUNDS.totalDepth * CAD_SCALE + CAD_PAD * 2;

export function worldToSvgX(x: number): number {
  return (x - SKYONE_A2_BOUNDS.minX) * CAD_SCALE + CAD_PAD;
}

export function worldToSvgY(z: number): number {
  return (z - SKYONE_A2_BOUNDS.minZ) * CAD_SCALE + CAD_PAD;
}

export function svgToWorldX(px: number): number {
  return (px - CAD_PAD) / CAD_SCALE + SKYONE_A2_BOUNDS.minX;
}

export function svgToWorldZ(py: number): number {
  return (py - CAD_PAD) / CAD_SCALE + SKYONE_A2_BOUNDS.minZ;
}

export function findRoomIdForCoord(x: number, z: number): string {
  for (const room of SKYONE_A2_ROOMS) {
    if (
      x >= room.x - room.width / 2 &&
      x <= room.x + room.width / 2 &&
      z >= room.z - room.depth / 2 &&
      z <= room.z + room.depth / 2
    ) {
      return room.id;
    }
  }
  return "room_living_dining";
}

function buildDoorSwingPath(
  hingeX: number,
  hingeZ: number,
  radius: number,
  startAngleDeg: number,
  endAngleDeg: number
): string {
  const hx = worldToSvgX(hingeX);
  const hy = worldToSvgY(hingeZ);
  const rPx = radius * CAD_SCALE;
  const a1 = (startAngleDeg * Math.PI) / 180;
  const a2 = (endAngleDeg * Math.PI) / 180;
  const x1 = hx + Math.cos(a1) * rPx;
  const y1 = hy + Math.sin(a1) * rPx;
  const x2 = hx + Math.cos(a2) * rPx;
  const y2 = hy + Math.sin(a2) * rPx;
  return `M ${hx} ${hy} L ${x1} ${y1} A ${rPx} ${rPx} 0 0 1 ${x2} ${y2} Z`;
}

interface Interior2DCanvasLayersProps {
  scenario: InteriorDesignScenario;
  underlay: UnderlayMode;
  underlayBlobUrl: string | null;
  underlayOpacity: number;
  showClearances: boolean;
  clearanceZones: ClearanceZoneOverlay[];
  interactionMode: InteriorInteractionMode;
  selectedArchTarget: InteriorArchTarget | null;
  onSelectArchTarget?: (target: InteriorArchTarget | null) => void;
  toolMode: CadToolMode;
  selectedItemId: string | null;
  onSelectItem: (id: string | null) => void;
  warningSeverityByItem: Map<string, "WARNING" | "DANGER">;
  dragging: { id: string; curX: number; curZ: number } | null;
  onItemPointerDown: (e: React.PointerEvent<SVGGElement>, item: InteriorFurnitureItem) => void;
  smartGuides: SmartGuideLine[];
  showMepLayer: boolean;
  mepPoints: InteriorMepPoint[];
  selectedMepId: string | null;
  draggingMep: { id: string; curX: number; curZ: number } | null;
  onMepPointerDown: (e: React.PointerEvent<SVGGElement>, pt: InteriorMepPoint) => void;
  onSelectMepId: (id: string | null) => void;
  measurePts: {
    p1: { x: number; z: number } | null;
    p2: { x: number; z: number } | null;
  };
  measuredDistanceMm: number | null;
  measuredDistanceCm: number | null;
}

export function Interior2DCanvasLayers({
  scenario,
  underlay,
  underlayBlobUrl,
  underlayOpacity,
  showClearances,
  clearanceZones,
  interactionMode,
  selectedArchTarget,
  onSelectArchTarget,
  toolMode,
  selectedItemId,
  onSelectItem,
  warningSeverityByItem,
  dragging,
  onItemPointerDown,
  smartGuides,
  showMepLayer,
  mepPoints,
  selectedMepId,
  draggingMep,
  onMepPointerDown,
  onSelectMepId,
  measurePts,
  measuredDistanceMm,
  measuredDistanceCm,
}: Interior2DCanvasLayersProps) {
  const roomFill = (mat: string, roomId: string) => {
    const isHerringbone = scenario.roomFloorOverrides?.[roomId] === "HERRINGBONE";
    switch (mat) {
      case "WOOD_TILE":
        return isHerringbone ? "url(#herringboneWood)" : "#F3E4D2";
      case "BATH_MARBLE":
        return "#EEF2F6";
      case "LOGGIA_GREY":
        return "#E2E6EC";
      default:
        return "#F7F4EE";
    }
  };

  return (
    <>
      <defs>
        <pattern
          id="grid50cm"
          width={CAD_SCALE / 2}
          height={CAD_SCALE / 2}
          patternUnits="userSpaceOnUse"
        >
          <path
            d={`M ${CAD_SCALE / 2} 0 L 0 0 0 ${CAD_SCALE / 2}`}
            fill="none"
            stroke="#CBD5E1"
            strokeWidth="0.6"
            strokeOpacity="0.45"
          />
        </pattern>
        <pattern
          id="shaftHatch"
          width="8"
          height="8"
          patternTransform="rotate(45 0 0)"
          patternUnits="userSpaceOnUse"
        >
          <rect width="8" height="8" fill="#CBD5E1" />
          <line x1="0" y1="0" x2="0" y2="8" stroke="#475569" strokeWidth="2.2" />
        </pattern>
        <pattern id="herringboneWood" width="14" height="14" patternUnits="userSpaceOnUse">
          <rect width="14" height="14" fill="#EBD3B9" />
          <path
            d="M 0 7 L 7 0 L 14 7 M 0 14 L 7 7 L 14 14"
            fill="none"
            stroke="#C99E72"
            strokeWidth="0.9"
            strokeOpacity="0.65"
          />
        </pattern>
      </defs>
      <rect x="0" y="0" width={CAD_VIEW_W} height={CAD_VIEW_H} fill="url(#grid50cm)" />

      {/* Room Zones (01..08) */}
      {SKYONE_A2_ROOMS.map((room) => {
        const rx = worldToSvgX(room.x - room.width / 2);
        const ry = worldToSvgY(room.z - room.depth / 2);
        const rw = room.width * CAD_SCALE;
        const rh = room.depth * CAD_SCALE;
        return (
          <g key={room.id}>
            <rect
              x={rx}
              y={ry}
              width={rw}
              height={rh}
              fill={roomFill(room.floorMaterial, room.id)}
              stroke="#CBD5E1"
              strokeWidth="1"
            />
            <text
              x={rx + rw / 2}
              y={ry + rh / 2 - 4}
              textAnchor="middle"
              fill="#64748B"
              fontSize="10"
              fontWeight="800"
              pointerEvents="none"
            >
              {room.code} · {room.shortName}
            </text>
          </g>
        );
      })}

      {/* Optional Underlay Reference Image */}
      {underlay !== "NONE" && underlayBlobUrl && (
        <image
          href={underlayBlobUrl}
          x={CAD_PAD - 16}
          y={CAD_PAD - 14}
          width={SKYONE_A2_BOUNDS.totalWidth * CAD_SCALE + 32}
          height={SKYONE_A2_BOUNDS.totalDepth * CAD_SCALE + 28}
          preserveAspectRatio="xMidYMid meet"
          opacity={underlayOpacity}
          pointerEvents="none"
        />
      )}

      {/* Structural MEP Technical Shafts */}
      {SKYONE_A2_SHAFTS.map((shaft) => {
        const sx = worldToSvgX(shaft.x - shaft.width / 2);
        const sy = worldToSvgY(shaft.z - shaft.depth / 2);
        const sw = shaft.width * CAD_SCALE;
        const sh = shaft.depth * CAD_SCALE;
        return (
          <g key={shaft.id} pointerEvents="none">
            <rect
              x={sx}
              y={sy}
              width={sw}
              height={sh}
              fill="url(#shaftHatch)"
              stroke="#334155"
              strokeWidth="1.4"
            />
            <title>{shaft.label}</title>
          </g>
        );
      })}

      {/* Ergonomic Clearance Zones */}
      {showClearances &&
        clearanceZones.map((cz) => {
          const cx = worldToSvgX(cz.cx);
          const cy = worldToSvgY(cz.cz);
          const rw = cz.widthM * CAD_SCALE;
          const rh = cz.depthM * CAD_SCALE;
          const isWardrobe = cz.kind === "WARDROBE_SWING";
          return (
            <g
              key={cz.id}
              transform={`translate(${cx}, ${cy}) rotate(${-cz.rotationDeg})`}
              pointerEvents="none"
            >
              <rect
                x={-rw / 2}
                y={-rh / 2}
                width={rw}
                height={rh}
                rx={3}
                fill={isWardrobe ? "#0EA5E9" : "#10B981"}
                fillOpacity={0.11}
                stroke={isWardrobe ? "#0284C7" : "#059669"}
                strokeWidth={1}
                strokeDasharray="4 3"
              />
              <text
                x="0"
                y="3"
                textAnchor="middle"
                fill={isWardrobe ? "#0369A1" : "#047857"}
                fontSize="7.5"
                fontWeight="700"
              >
                {cz.label}
              </text>
            </g>
          );
        })}

      {/* Door 90° Swing Arcs */}
      {showClearances &&
        SKYONE_A2_OPENINGS.filter((op) => {
          if (!op.swingArc) return false;
          const mode = scenario.doorOverrides?.[op.id] ?? "SWING_90";
          return mode === "SWING_90";
        }).map((op) => {
          const sa = op.swingArc!;
          return (
            <path
              key={`arc_${op.id}`}
              d={buildDoorSwingPath(
                sa.hingeX,
                sa.hingeZ,
                sa.radius,
                sa.startAngleDeg,
                sa.endAngleDeg
              )}
              fill={op.kind === "MAIN_DOOR" ? "#F59E0B" : "#0D9488"}
              fillOpacity={0.12}
              stroke={op.kind === "MAIN_DOOR" ? "#D97706" : "#0F766E"}
              strokeWidth={1.1}
              strokeDasharray="4 3"
              pointerEvents="none"
            />
          );
        })}

      {/* Walls */}
      {SKYONE_A2_WALLS.map((w) => {
        const x1 = worldToSvgX(w.x1);
        const y1 = worldToSvgY(w.z1);
        const x2 = worldToSvgX(w.x2);
        const y2 = worldToSvgY(w.z2);
        const ov = scenario.wallOverrides?.[w.id];
        const effectiveMode = !w.structural && ov?.mode ? ov.mode : "SOLID";
        const accentMeta =
          ov?.accentFinish && ov.accentFinish !== "DEFAULT"
            ? WALL_ACCENT_META[ov.accentFinish]
            : null;
        const isSelectedWall =
          interactionMode === "ARCHITECTURE" &&
          selectedArchTarget?.kind === "WALL" &&
          selectedArchTarget.id === w.id;

        let strokeColor =
          w.id === "w_north_balcony_rail"
            ? "#0F766E"
            : w.isLouverWall
            ? "#475569"
            : "#334155";
        let strokeWidth = Math.max(3, w.thickness * CAD_SCALE);
        let strokeDasharray: string | undefined =
          w.id === "w_north_balcony_rail" ? "6 4" : w.isLouverWall ? "3 3" : undefined;
        let strokeOpacity = 1;

        if (effectiveMode === "OPEN") {
          strokeColor = "#94A3B8";
          strokeWidth = 2;
          strokeDasharray = "4 4";
          strokeOpacity = 0.55;
        } else if (effectiveMode === "GLASS_PARTITION") {
          strokeColor = "#0891B2";
          strokeWidth = 4.5;
          strokeDasharray = undefined;
        } else if (effectiveMode === "WOOD_SLAT") {
          strokeColor = "#B45309";
          strokeWidth = 5;
          strokeDasharray = "5 4";
        }

        if (isSelectedWall) {
          strokeColor = "#0D9488";
          strokeWidth = Math.max(strokeWidth + 3, 9);
        }

        return (
          <g key={w.id}>
            <line
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              stroke={strokeColor}
              strokeWidth={strokeWidth}
              strokeLinecap="round"
              strokeDasharray={strokeDasharray}
              strokeOpacity={strokeOpacity}
              pointerEvents="none"
            />
            {accentMeta && effectiveMode === "SOLID" && (
              <line
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke={accentMeta.hex}
                strokeWidth={3.2}
                strokeLinecap="round"
                pointerEvents="none"
              />
            )}
            {interactionMode === "ARCHITECTURE" && (
              <line
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke="transparent"
                strokeWidth={18}
                strokeLinecap="round"
                style={{ cursor: "pointer" }}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onSelectItem(null);
                  onSelectArchTarget?.({ kind: "WALL", id: w.id });
                }}
              >
                <title>{w.label}</title>
              </line>
            )}
          </g>
        );
      })}

      {/* Openings */}
      {SKYONE_A2_OPENINGS.map((op) => {
        const cx = worldToSvgX(op.x);
        const cy = worldToSvgY(op.z);
        const len = op.width * CAD_SCALE;
        const isVertical = Math.abs(op.rotationY) > 0.5;
        const doorMode = op.customizableDoor
          ? scenario.doorOverrides?.[op.id] ?? "SWING_90"
          : "SWING_90";
        const isSelectedDoor =
          interactionMode === "ARCHITECTURE" &&
          selectedArchTarget?.kind === "DOOR" &&
          selectedArchTarget.id === op.id;

        const x1 = isVertical ? cx : cx - len / 2;
        const y1 = isVertical ? cy - len / 2 : cy;
        const x2 = isVertical ? cx : cx + len / 2;
        const y2 = isVertical ? cy + len / 2 : cy;

        const baseColor = isSelectedDoor
          ? "#0D9488"
          : op.kind === "MAIN_DOOR"
          ? "#B45309"
          : op.kind === "INTERIOR_DOOR"
          ? doorMode === "SLIDING_POCKET"
            ? "#0284C7"
            : doorMode === "OPEN_ARCH"
            ? "#94A3B8"
            : "#92400E"
          : "#0284C7";

        return (
          <g key={op.id}>
            <line
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              stroke={baseColor}
              strokeWidth={isSelectedDoor ? 8 : op.kind === "INTERIOR_DOOR" ? 4.5 : 6}
              strokeLinecap="round"
              strokeDasharray={doorMode === "OPEN_ARCH" ? "4 4" : undefined}
              pointerEvents="none"
            />
            {doorMode === "SLIDING_POCKET" && (
              <line
                x1={isVertical ? cx + 5 : cx - len * 0.4}
                y1={isVertical ? cy - len * 0.4 : cy + 5}
                x2={isVertical ? cx + 5 : cx + len * 0.4}
                y2={isVertical ? cy + len * 0.4 : cy + 5}
                stroke="#0369A1"
                strokeWidth={2.5}
                strokeLinecap="round"
                pointerEvents="none"
              />
            )}
            {interactionMode === "ARCHITECTURE" && op.customizableDoor && (
              <line
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke="transparent"
                strokeWidth={20}
                strokeLinecap="round"
                style={{ cursor: "pointer" }}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onSelectItem(null);
                  onSelectArchTarget?.({ kind: "DOOR", id: op.id });
                }}
              >
                <title>{op.label}</title>
              </line>
            )}
          </g>
        );
      })}

      {/* Furniture Items */}
      {scenario.items
        .filter((item) => !item.isHidden)
        .map((item) => {
          const isDraggingThis = dragging?.id === item.id;
          const cx = worldToSvgX(isDraggingThis ? dragging.curX : item.position.x);
          const cy = worldToSvgY(isDraggingThis ? dragging.curZ : item.position.z);
          const rw = (item.dimensionsCm.width / 100) * CAD_SCALE;
          const rh = (item.dimensionsCm.depth / 100) * CAD_SCALE;
          const isSelected = selectedItemId === item.id;
          const warnSeverity = warningSeverityByItem.get(item.id);
          const finishHex = MATERIAL_FINISH_META[item.materialFinish]?.hex || "#BA8756";
          const isElevated = item.mountType === "WALL" || item.mountType === "SURFACE";

          return (
            <g
              key={item.id}
              transform={`translate(${cx}, ${cy}) rotate(${-item.rotationDeg})`}
              onPointerDown={(e) => onItemPointerDown(e, item)}
              onClick={(e) => {
                if (toolMode !== "SELECT" || interactionMode === "ARCHITECTURE") return;
                e.stopPropagation();
                onSelectMepId(null);
                onSelectItem(item.id);
              }}
              style={{
                cursor:
                  interactionMode === "ARCHITECTURE"
                    ? "default"
                    : toolMode !== "SELECT"
                    ? "crosshair"
                    : item.isLocked
                    ? "pointer"
                    : "grab",
                opacity: interactionMode === "ARCHITECTURE" ? 0.55 : 1,
              }}
            >
              <rect
                x={-rw / 2}
                y={-rh / 2}
                width={rw}
                height={rh}
                rx={4}
                fill={warnSeverity === "DANGER" ? "#FDA4AF" : finishHex}
                fillOpacity={
                  item.catalogKey === "area_rug" ? 0.32 : isElevated ? 0.72 : 0.88
                }
                stroke={
                  warnSeverity === "DANGER"
                    ? "#E11D48"
                    : warnSeverity === "WARNING"
                    ? "#D97706"
                    : isSelected
                    ? "#0D9488"
                    : "#1E293B"
                }
                strokeWidth={isSelected || warnSeverity ? 3 : 1.2}
                strokeDasharray={isElevated ? "4 2" : undefined}
              />
              <line
                x1={-Math.min(10, rw * 0.25)}
                y1={rh / 2 - 3}
                x2={Math.min(10, rw * 0.25)}
                y2={rh / 2 - 3}
                stroke="#FFFFFF"
                strokeWidth="2"
                strokeLinecap="round"
              />
              {rw >= 34 && rh >= 20 && (
                <text
                  x="0"
                  y="3"
                  textAnchor="middle"
                  fill="#0F172A"
                  fontSize="8.5"
                  fontWeight="800"
                  pointerEvents="none"
                >
                  {item.name.length > 14 ? `${item.name.slice(0, 13)}…` : item.name}
                </text>
              )}
            </g>
          );
        })}

      {/* Live Smart Guides */}
      {smartGuides.map((g) => {
        const x1 = worldToSvgX(g.x1);
        const y1 = worldToSvgY(g.z1);
        const x2 = worldToSvgX(g.x2);
        const y2 = worldToSvgY(g.z2);
        const mx = (x1 + x2) / 2;
        const my = (y1 + y2) / 2;
        return (
          <g key={g.id} pointerEvents="none">
            <line
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              stroke="#0D9488"
              strokeWidth="1.6"
              strokeDasharray="4 3"
            />
            <rect x={mx - 20} y={my - 9} width={40} height={16} rx={3} fill="#0F766E" />
            <text
              x={mx}
              y={my + 2.5}
              textAnchor="middle"
              fill="#FFFFFF"
              fontSize="8.5"
              fontWeight="800"
            >
              {g.distanceCm} cm
            </text>
          </g>
        );
      })}

      {/* Interactive MEP Points Layer */}
      {showMepLayer &&
        mepPoints.map((pt) => {
          const isDraggingThis = draggingMep?.id === pt.id;
          const cx = worldToSvgX(isDraggingThis ? draggingMep.curX : pt.x);
          const cy = worldToSvgY(isDraggingThis ? draggingMep.curZ : pt.z);
          const meta = MEP_KIND_META[pt.kind];
          const isSel = selectedMepId === pt.id;

          return (
            <g
              key={pt.id}
              transform={`translate(${cx}, ${cy})`}
              onPointerDown={(e) => onMepPointerDown(e, pt)}
              onClick={(e) => {
                e.stopPropagation();
                onSelectItem(null);
                onSelectMepId(pt.id);
              }}
              style={{ cursor: "grab" }}
            >
              <circle
                r={isSel ? 11 : 9}
                fill={meta.colorHex}
                stroke="#FFFFFF"
                strokeWidth={isSel ? 2.6 : 1.8}
              />
              <text
                x="0"
                y="3"
                textAnchor="middle"
                fill="#FFFFFF"
                fontSize="6.8"
                fontWeight="900"
                pointerEvents="none"
              >
                {meta.symbol}
              </text>
              <title>
                {pt.label} · Cao độ {pt.heightCm}cm{pt.note ? ` · ${pt.note}` : ""}
              </title>
            </g>
          );
        })}

      {/* 2-Point Tape Measure Line */}
      {measurePts.p1 && (
        <g pointerEvents="none">
          <circle
            cx={worldToSvgX(measurePts.p1.x)}
            cy={worldToSvgY(measurePts.p1.z)}
            r={4.5}
            fill="#D97706"
            stroke="#FFFFFF"
            strokeWidth="1.5"
          />
          {measurePts.p2 && (
            <>
              <line
                x1={worldToSvgX(measurePts.p1.x)}
                y1={worldToSvgY(measurePts.p1.z)}
                x2={worldToSvgX(measurePts.p2.x)}
                y2={worldToSvgY(measurePts.p2.z)}
                stroke="#D97706"
                strokeWidth="2.4"
                strokeDasharray="6 3"
              />
              <circle
                cx={worldToSvgX(measurePts.p2.x)}
                cy={worldToSvgY(measurePts.p2.z)}
                r={4.5}
                fill="#D97706"
                stroke="#FFFFFF"
                strokeWidth="1.5"
              />
              {measuredDistanceMm !== null && (
                <>
                  <rect
                    x={(worldToSvgX(measurePts.p1.x) + worldToSvgX(measurePts.p2.x)) / 2 - 44}
                    y={(worldToSvgY(measurePts.p1.z) + worldToSvgY(measurePts.p2.z)) / 2 - 11}
                    width={88}
                    height={18}
                    rx={4}
                    fill="#B45309"
                  />
                  <text
                    x={(worldToSvgX(measurePts.p1.x) + worldToSvgX(measurePts.p2.x)) / 2}
                    y={(worldToSvgY(measurePts.p1.z) + worldToSvgY(measurePts.p2.z)) / 2 + 1.5}
                    textAnchor="middle"
                    fill="#FFFFFF"
                    fontSize="8.5"
                    fontWeight="900"
                  >
                    {measuredDistanceMm.toLocaleString("vi-VN")} mm · {measuredDistanceCm}cm
                  </text>
                </>
              )}
            </>
          )}
        </g>
      )}

      {/* Compass & Entrance Legend */}
      <text
        x={worldToSvgX(2.25)}
        y={18}
        textAnchor="middle"
        fill="#0F766E"
        fontSize="10.5"
        fontWeight="800"
        pointerEvents="none"
      >
        ↑ BAN CÔNG ĐÔNG NAM (NẮNG SÁNG DỊU)
      </text>
      <text
        x={worldToSvgX(0.55)}
        y={CAD_VIEW_H - 12}
        textAnchor="middle"
        fill="#B45309"
        fontSize="10.5"
        fontWeight="800"
        pointerEvents="none"
      >
        ▲ CỬA CHÍNH LECMAX 1.2M (BẢN LỀ TRÁI)
      </text>
    </>
  );
}
