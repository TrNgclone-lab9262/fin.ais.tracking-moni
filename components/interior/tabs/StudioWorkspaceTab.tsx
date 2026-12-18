"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import {
  AlertTriangle,
  Armchair,
  Box,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Columns2,
  Copy,
  Eye,
  FileText,
  Hammer,
  Layers,
  Lock,
  Maximize2,
  Minimize2,
  Paintbrush,
  PanelRight,
  Pencil,
  Plus,
  Redo2,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  Undo2,
  Unlock,
  Upload,
  X,
  Zap,
} from "lucide-react";
import { useFinance } from "@/context/FinanceContext";
import {
  InteriorCameraSnapshot,
  InteriorDesignScenario,
  InteriorFurnitureItem,
  InteriorMountType,
  InteriorStylePreset,
} from "@/types/finance";
import {
  CatalogItemTemplate,
  INTERIOR_CATALOG,
  INTERIOR_STYLE_PRESETS,
  SKYONE_A2_BOUNDS,
  SKYONE_A2_ROOMS,
} from "@/lib/interiorFloorplan";
import {
  ErgonomicWarning,
  ScenarioBoqSummary,
  evaluateArchitecturalAudit,
} from "@/lib/interiorBoqEngine";
import { formatShortVNDMasked, formatVNDMasked } from "@/lib/formatters";
import { saveCustomGlbFile } from "@/lib/interiorGlbVault";
import {
  InteriorArchTarget,
  InteriorCameraPreset,
  InteriorInteractionMode,
} from "@/lib/three/interiorSceneController";
import { FullscreenToggle } from "@/components/common/FullscreenToggle";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { MotionDialog } from "@/components/common/MotionPrimitives";
import { ModalFooter } from "@/components/common/ModalFooter";
import { TextInput, TextareaInput } from "@/components/common/inputs";
import {
  Interior3DViewport,
  Interior3DViewportHandle,
} from "@/components/interior/Interior3DViewport";
import { Interior2DBlueprint } from "@/components/interior/Interior2DBlueprint";
import { FurnitureInspectorPanel } from "./FurnitureInspectorPanel";
import { ArchitectureEditorPanel } from "./ArchitectureEditorPanel";

export type StudioViewportMode = "3D" | "2D" | "SPLIT";

interface StudioWorkspaceTabProps {
  activeScenario: InteriorDesignScenario;
  allScenarioBoqs: { scenario: InteriorDesignScenario; boq: ScenarioBoqSummary }[];
  activeBoq: ScenarioBoqSummary;
  warnings: ErgonomicWarning[];
  viewportMode: StudioViewportMode;
  onChangeViewportMode: (mode: StudioViewportMode) => void;
  selectedItemId: string | null;
  onSelectItem: (id: string | null) => void;
  showMepLayer: boolean;
  onToggleMepLayer: () => void;
  interactionMode: InteriorInteractionMode;
  onChangeInteractionMode: (mode: InteriorInteractionMode) => void;
  selectedArchTarget: InteriorArchTarget | null;
  onSelectArchTarget: (target: InteriorArchTarget | null) => void;
  activeCameraState: InteriorCameraSnapshot | null;
  onSaveCameraState: (snapshot: InteriorCameraSnapshot) => void;
  hiddenItemsCount: number;
  onToggleItemVisibility: (id: string) => void;
  onShowAllHiddenItems: () => void;
  stageRef: React.RefObject<HTMLDivElement | null>;
  isStageFullscreen: boolean;
  onToggleStageFullscreen: () => void;
  onExitStageFullscreen: () => void;
  viewport3DRef: React.RefObject<Interior3DViewportHandle | null>;
  onRequestPrintSpecSheet: () => void;
}

export function StudioWorkspaceTab({
  activeScenario,
  allScenarioBoqs,
  activeBoq,
  warnings,
  viewportMode,
  onChangeViewportMode,
  selectedItemId,
  onSelectItem,
  showMepLayer,
  onToggleMepLayer,
  interactionMode,
  onChangeInteractionMode,
  selectedArchTarget,
  onSelectArchTarget,
  activeCameraState,
  onSaveCameraState,
  hiddenItemsCount,
  onToggleItemVisibility,
  onShowAllHiddenItems,
  stageRef,
  isStageFullscreen,
  onToggleStageFullscreen,
  onExitStageFullscreen,
  viewport3DRef,
  onRequestPrintSpecSheet,
}: StudioWorkspaceTabProps) {
  const {
    interiorStudio,
    setActiveInteriorScenario,
    updateInteriorScenarioMeta,
    duplicateInteriorScenario,
    deleteInteriorScenario,
    toggleInteriorScenarioBaselineLock,
    addInteriorCameraBookmark,
    deleteInteriorCameraBookmark,
    relinkCustomGlbItem,
    addInteriorFurnitureItem,
    updateInteriorFurnitureItem,
    deleteInteriorFurnitureItem,
    applyInteriorStylePaletteToAllFurniture,
    addInteriorMepPoint,
    updateInteriorMepPoint,
    deleteInteriorMepPoint,
    updateInteriorWallOverride,
    updateInteriorDoorOverride,
    updateInteriorFloorPattern,
    updateInteriorLightingZones,
    updateInteriorCurtainOpenRatio,
    commitInteriorUndoSnapshot,
    undoInteriorChange,
    redoInteriorChange,
    canUndoInterior,
    canRedoInterior,
    isPrivacyMode,
  } = useFinance();

  const isFullscreen = isStageFullscreen;
  const toggleFullscreen = onToggleStageFullscreen;
  const exitFullscreen = onExitStageFullscreen;
  const isScenarioLocked = Boolean(activeScenario.isLockedBaseline);

  const prefersReducedMotion = useReducedMotion() ?? false;
  const [isCatalogOpen, setIsCatalogOpen] = useState<boolean>(false);
  const [catalogCategoryFilter, setCatalogCategoryFilter] = useState<string>("ALL");
  const [catalogSearch, setCatalogSearch] = useState<string>("");
  const [showGlbForm, setShowGlbForm] = useState<boolean>(false);
  const [paletteToast, setPaletteToast] = useState<string | null>(null);
  const [fsDrawerOpen, setFsDrawerOpen] = useState<boolean>(false);
  const [mobileSheetSnap, setMobileSheetSnap] = useState<"PEEK" | "HALF" | "EXPANDED">("PEEK");
  const [mobileSheetTab, setMobileSheetTab] = useState<"INSPECTOR" | "CATALOG" | "AUDIT">("INSPECTOR");
  const sheetDragStartYRef = useRef<number | null>(null);
  const [isRenameModalOpen, setIsRenameModalOpen] = useState<boolean>(false);
  const [renameTitle, setRenameTitle] = useState<string>("");
  const [renameShort, setRenameShort] = useState<string>("");
  const [renameDesc, setRenameDesc] = useState<string>("");
  const [confirmDeleteScenarioOpen, setConfirmDeleteScenarioOpen] = useState<boolean>(false);

  // Custom GLB Upload Form State
  const [glbFile, setGlbFile] = useState<File | null>(null);
  const [glbName, setGlbName] = useState<string>("");
  const [glbW, setGlbW] = useState<number>(100);
  const [glbD, setGlbD] = useState<number>(60);
  const [glbH, setGlbH] = useState<number>(80);
  const [glbPrice, setGlbPrice] = useState<number>(3_500_000);
  const [glbMount, setGlbMount] = useState<InteriorMountType>("FLOOR");
  const [glbBusy, setGlbBusy] = useState<boolean>(false);
  const [glbError, setGlbError] = useState<string | null>(null);
  const [glbCloudWarning, setGlbCloudWarning] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const flashPaletteToast = (msg: string, durationMs = 3500) => {
    setPaletteToast(msg);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setPaletteToast(null);
      toastTimerRef.current = null;
    }, durationMs);
  };

  const selectedItem = useMemo(
    () => activeScenario.items.find((i) => i.id === selectedItemId) || null,
    [activeScenario.items, selectedItemId]
  );

  const catalogCategories = useMemo(
    () => ["ALL", ...Array.from(new Set(INTERIOR_CATALOG.map((c) => c.categoryLabel)))],
    []
  );

  const filteredCatalog = useMemo(() => {
    const q = catalogSearch.trim().toLowerCase();
    return INTERIOR_CATALOG.filter((c) => {
      const catOk = catalogCategoryFilter === "ALL" || c.categoryLabel === catalogCategoryFilter;
      if (!catOk) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.categoryLabel.toLowerCase().includes(q) ||
        (c.note || "").toLowerCase().includes(q)
      );
    });
  }, [catalogCategoryFilter, catalogSearch]);

  const dangerCount = useMemo(
    () => warnings.filter((w) => w.severity === "DANGER").length,
    [warnings]
  );

  const architecturalAudit = useMemo(
    () => evaluateArchitecturalAudit(activeScenario),
    [activeScenario]
  );

  const handleChangeInteractionMode = (mode: InteriorInteractionMode) => {
    onChangeInteractionMode(mode);
    if (mode === "ARCHITECTURE") {
      onSelectItem(null);
      if (isFullscreen) setFsDrawerOpen(true);
      setMobileSheetTab("INSPECTOR");
      setMobileSheetSnap((prev) => (prev === "PEEK" ? "HALF" : prev));
    } else {
      onSelectArchTarget(null);
    }
  };

  // Auto-open fullscreen side drawer or mobile bottom sheet when user picks an item or architecture target
  useEffect(() => {
    if (selectedItemId || selectedArchTarget) {
      if (isFullscreen) {
        setFsDrawerOpen(true);
      } else {
        setMobileSheetTab("INSPECTOR");
        setMobileSheetSnap((prev) => (prev === "PEEK" ? "HALF" : prev));
      }
    }
  }, [isFullscreen, selectedItemId, selectedArchTarget]);

  const handleToggleMobileCatalogOrDesktop = () => {
    if (typeof window !== "undefined" && window.innerWidth < 1280 && !isFullscreen) {
      if (mobileSheetTab === "CATALOG" && mobileSheetSnap !== "PEEK") {
        setMobileSheetSnap("PEEK");
      } else {
        setMobileSheetTab("CATALOG");
        setMobileSheetSnap("HALF");
      }
      return;
    }
    setIsCatalogOpen((v) => !v);
  };

  const handleSheetDragStart = (e: React.PointerEvent<HTMLDivElement>) => {
    sheetDragStartYRef.current = e.clientY;
  };

  const handleSheetDragEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (sheetDragStartYRef.current === null) return;
    const deltaY = e.clientY - sheetDragStartYRef.current;
    sheetDragStartYRef.current = null;
    if (Math.abs(deltaY) < 28) return;
    if (deltaY < 0) {
      // Swiped up -> expand
      setMobileSheetSnap((prev) => (prev === "PEEK" ? "HALF" : "EXPANDED"));
    } else {
      // Swiped down -> collapse
      setMobileSheetSnap((prev) => (prev === "EXPANDED" ? "HALF" : "PEEK"));
    }
  };

  // Desktop CAD Keyboard Shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }

      const mod = e.metaKey || e.ctrlKey;
      const key = e.key.toLowerCase();

      if (mod && key === "z" && !e.shiftKey) {
        if (canUndoInterior) {
          e.preventDefault();
          undoInteriorChange();
        }
        return;
      }
      if ((mod && key === "z" && e.shiftKey) || (mod && key === "y")) {
        if (canRedoInterior) {
          e.preventDefault();
          redoInteriorChange();
        }
        return;
      }

      if (key === "escape") {
        if (isCatalogOpen) {
          setIsCatalogOpen(false);
        } else if (!isFullscreen && selectedItemId) {
          onSelectItem(null);
        }
        return;
      }

      if (!selectedItem || selectedItem.isLocked || isScenarioLocked) return;

      if (key === "r" && !mod) {
        e.preventDefault();
        updateInteriorFurnitureItem(selectedItem.id, {
          rotationDeg: (selectedItem.rotationDeg + 90) % 360,
        });
        return;
      }

      if ((e.key === "Delete" || e.key === "Backspace") && !mod) {
        if (selectedItem.source !== "DEVELOPER_INCLUDED") {
          e.preventDefault();
          deleteInteriorFurnitureItem(selectedItem.id);
          onSelectItem(null);
        }
        return;
      }

      const nudgeStep = 0.05; // 5 cm
      let dx = 0;
      let dz = 0;
      if (e.key === "ArrowLeft") dx = -nudgeStep;
      else if (e.key === "ArrowRight") dx = nudgeStep;
      else if (e.key === "ArrowUp") dz = -nudgeStep;
      else if (e.key === "ArrowDown") dz = nudgeStep;

      if (dx !== 0 || dz !== 0) {
        e.preventDefault();
        const nextX = Number(
          Math.max(
            SKYONE_A2_BOUNDS.minX + 0.2,
            Math.min(SKYONE_A2_BOUNDS.maxX - 0.2, selectedItem.position.x + dx)
          ).toFixed(2)
        );
        const nextZ = Number(
          Math.max(
            SKYONE_A2_BOUNDS.minZ + 0.2,
            Math.min(SKYONE_A2_BOUNDS.maxZ - 0.2, selectedItem.position.z + dz)
          ).toFixed(2)
        );
        updateInteriorFurnitureItem(selectedItem.id, { position: { x: nextX, z: nextZ } });
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    canUndoInterior,
    canRedoInterior,
    undoInteriorChange,
    redoInteriorChange,
    isCatalogOpen,
    isFullscreen,
    selectedItemId,
    selectedItem,
    isScenarioLocked,
    onSelectItem,
    updateInteriorFurnitureItem,
    deleteInteriorFurnitureItem,
  ]);

  const handleOpenRenameModal = () => {
    setRenameTitle(activeScenario.name);
    setRenameShort(activeScenario.shortLabel);
    setRenameDesc(activeScenario.description);
    setIsRenameModalOpen(true);
  };

  const handleSaveRenameScenario = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = renameTitle.trim();
    const cleanShort = renameShort.trim();
    if (!cleanName) return;
    updateInteriorScenarioMeta(activeScenario.id, {
      name: cleanName,
      shortLabel: cleanShort || cleanName.slice(0, 24),
      description: renameDesc.trim() || activeScenario.description,
    });
    setIsRenameModalOpen(false);
    flashPaletteToast(`Đã cập nhật tên phương án "${cleanShort || cleanName}".`, 3000);
  };

  const handleAddFromCatalog = (tpl: CatalogItemTemplate) => {
    const room = SKYONE_A2_ROOMS.find((r) => r.id === tpl.defaultRoomId) || SKYONE_A2_ROOMS[0];
    const created = addInteriorFurnitureItem({
      catalogKey: tpl.catalogKey,
      name: tpl.name,
      roomId: room.id,
      source: tpl.source,
      position: { x: Number(room.x.toFixed(2)), z: Number(room.z.toFixed(2)) },
      rotationDeg: 0,
      dimensionsCm: { ...tpl.defaultDimensionsCm },
      materialFinish: tpl.defaultFinish,
      pricingRule: tpl.pricingRule,
      unitPriceVnd: tpl.unitPriceVnd,
      boqGroup: tpl.boqGroup,
      procurementStatus: tpl.source === "DEVELOPER_INCLUDED" ? "INSTALLED" : "PLANNED",
      mountType: tpl.defaultMountType ?? "FLOOR",
      elevationCm: tpl.defaultElevationCm ?? 0,
      note: tpl.note,
    });
    onChangeInteractionMode("FURNITURE");
    onSelectItem(created.id);
    setIsCatalogOpen(false);
    setMobileSheetTab("INSPECTOR");
    setMobileSheetSnap((prev) => (prev === "EXPANDED" ? "HALF" : prev));
  };

  const handleGlbFilePicked = (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = e.target.files?.[0] || null;
    setGlbError(null);
    setGlbFile(picked);
    if (picked) {
      const cleanBase = picked.name.replace(/\.(glb|gltf)$/i, "").replace(/[_-]+/g, " ");
      setGlbName(cleanBase.slice(0, 60));
    }
  };

  const handleImportCustomGlb = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!glbFile) {
      setGlbError("Vui lòng chọn file .glb hoặc .gltf từ máy tính/điện thoại.");
      return;
    }
    setGlbBusy(true);
    setGlbError(null);
    setGlbCloudWarning(null);
    try {
      const saved = await saveCustomGlbFile(glbFile);
      if (!saved.ok || !saved.id) {
        setGlbError(saved.error || "Không thể lưu file 3D vào bộ nhớ cục bộ.");
        return;
      }
      const displayFileName = saved.fileName || glbFile.name;
      const safeW = Number.isFinite(glbW) ? Math.max(10, Math.min(300, Math.round(glbW))) : 100;
      const safeD = Number.isFinite(glbD) ? Math.max(4, Math.min(250, Math.round(glbD))) : 60;
      const safeH = Number.isFinite(glbH) ? Math.max(4, Math.min(280, Math.round(glbH))) : 80;
      const safePrice = Number.isFinite(glbPrice) ? Math.max(0, Math.round(glbPrice)) : 0;
      const created = addInteriorFurnitureItem({
        catalogKey: "custom_glb_model",
        name: glbName.trim() || displayFileName,
        roomId: "room_living_dining",
        source: "NEW_PURCHASE",
        position: { x: 1.9, z: -0.4 },
        rotationDeg: 0,
        dimensionsCm: {
          width: safeW,
          depth: safeD,
          height: safeH,
        },
        materialFinish: "WARM_OAK",
        pricingRule: "FIXED_UNIT",
        unitPriceVnd: safePrice,
        boqGroup: "WOOD_FURNITURE",
        procurementStatus: "PLANNED",
        mountType: glbMount,
        elevationCm: glbMount === "WALL" ? 130 : glbMount === "SURFACE" ? 75 : 0,
        customGlbId: saved.id,
        customGlbName: displayFileName,
        note: `Mô hình 3D cá nhân (${(glbFile.size / (1024 * 1024)).toFixed(2)} MB)`,
      });
      onChangeInteractionMode("FURNITURE");
      onSelectItem(created.id);
      setGlbFile(null);
      setGlbName("");
      setShowGlbForm(false);
      setIsCatalogOpen(false);
      setMobileSheetTab("INSPECTOR");
      setMobileSheetSnap("HALF");
      if (saved.cloudSynced === false && saved.cloudError) {
        setGlbCloudWarning(
          `File 3D "${created.name}" đã lưu cục bộ trên máy này nhưng chưa đồng bộ Cloud: ${saved.cloudError}`
        );
      }
      flashPaletteToast(`Đã nạp mẫu 3D "${created.name}" vào mặt bằng & bảng dự toán BOQ.`, 3500);
    } catch (err) {
      setGlbError(err instanceof Error ? err.message : "Không thể nạp file 3D.");
    } finally {
      setGlbBusy(false);
    }
  };

  const handleDuplicateSelected = (item: InteriorFurnitureItem) => {
    const created = addInteriorFurnitureItem({
      ...item,
      name: `${item.name} (bản sao)`,
      position: {
        x: Number(Math.min(3.3, item.position.x + 0.35).toFixed(2)),
        z: Number(Math.min(3.2, item.position.z + 0.25).toFixed(2)),
      },
      isLocked: false,
      linkedTransactionId: undefined,
      payments: undefined,
    });
    onSelectItem(created.id);
  };

  const handleApplyStyleToAllFurniture = () => {
    if (isScenarioLocked) return;
    const presetMeta = INTERIOR_STYLE_PRESETS[activeScenario.stylePreset];
    applyInteriorStylePaletteToAllFurniture(activeScenario.id, activeScenario.stylePreset);
    const targetFloorPattern =
      activeScenario.stylePreset === "WARM_SCANDINAVIAN" || activeScenario.stylePreset === "MODERN_WARM"
        ? "HERRINGBONE"
        : "STRAIGHT";
    updateInteriorFloorPattern("room_master", targetFloorPattern);
    updateInteriorFloorPattern("room_05", targetFloorPattern);
    flashPaletteToast(
      `Đã đồng bộ trọn bộ Style Kit ${presetMeta.name} (vật liệu nội thất + vân sàn phòng ngủ). Nhấn Ctrl+Z để hoàn tác.`,
      3600
    );
  };

  const handleFocusAuditCheck = (itemId: string | undefined, preset: InteriorCameraPreset) => {
    onChangeInteractionMode("FURNITURE");
    if (itemId) {
      onSelectItem(itemId);
    }
    viewport3DRef.current?.focusCameraPreset(preset);
  };

  const handleItemMoved = (id: string, x: number, z: number, elevationCm?: number) => {
    if (elevationCm !== undefined) {
      updateInteriorFurnitureItem(id, { position: { x, z }, elevationCm });
    } else {
      updateInteriorFurnitureItem(id, { position: { x, z } });
    }
  };

  const hasSideInspector =
    interactionMode === "ARCHITECTURE" || Boolean(selectedItem);

  const renderInspectorPanel = (panelClassName: string) => {
    if (interactionMode === "ARCHITECTURE") {
      return (
        <ArchitectureEditorPanel
          scenario={activeScenario}
          selectedTarget={selectedArchTarget}
          isPrivacyMode={isPrivacyMode}
          isScenarioLocked={isScenarioLocked}
          onSelectTarget={onSelectArchTarget}
          onUpdateWallOverride={updateInteriorWallOverride}
          onUpdateDoorOverride={updateInteriorDoorOverride}
          onUpdateFloorPattern={updateInteriorFloorPattern}
          onClose={() => {
            if (isFullscreen) {
              setFsDrawerOpen(false);
            } else {
              onChangeInteractionMode("FURNITURE");
            }
          }}
          className={panelClassName}
        />
      );
    }
    if (selectedItem) {
      return (
        <FurnitureInspectorPanel
          item={selectedItem}
          interiorStudio={interiorStudio}
          isPrivacyMode={isPrivacyMode}
          isScenarioLocked={isScenarioLocked}
          onUpdateItem={updateInteriorFurnitureItem}
          onCommitUndoSnapshot={commitInteriorUndoSnapshot}
          onRelinkCustomGlb={relinkCustomGlbItem}
          onToggleVisibility={onToggleItemVisibility}
          onDuplicate={handleDuplicateSelected}
          onDelete={(id) => {
            deleteInteriorFurnitureItem(id);
            onSelectItem(null);
          }}
          onClose={() => {
            if (isFullscreen) {
              setFsDrawerOpen(false);
            } else {
              onSelectItem(null);
            }
          }}
          className={panelClassName}
        />
      );
    }
    return null;
  };

  const renderCatalogBody = (gridClassName: string, listMaxHeightClass: string) => (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <h3 className="text-sm font-black text-slate-900 dark:text-white">
            Thư viện {INTERIOR_CATALOG.length} món Nội thất 3D &amp; .GLB
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Chọn món chuẩn căn A2 (51m²) hoặc nạp file 3D `.glb / .gltf` cá nhân
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowGlbForm((v) => !v)}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border whitespace-nowrap cursor-pointer min-h-[36px] ${
            showGlbForm
              ? "bg-indigo-600 border-indigo-600 text-white"
              : "bg-indigo-50 dark:bg-indigo-950/40 border-indigo-300 dark:border-indigo-800 text-indigo-800 dark:text-indigo-200 hover:bg-indigo-100"
          }`}
        >
          <Upload className="w-3.5 h-3.5" />
          <span>{showGlbForm ? "Xem thư viện có sẵn" : "Nạp mẫu 3D (.GLB)"}</span>
        </button>
      </div>

      {showGlbForm ? (
        <form
          onSubmit={handleImportCustomGlb}
          className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-extrabold text-slate-800 dark:text-slate-100">
              Nạp mô hình 3D cá nhân (.GLB / .GLTF · tối đa 15 MB)
            </p>
            <span className="text-[11px] font-semibold text-slate-500">
              Chuẩn hóa W×D×H cm
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                Chọn file mô hình (.glb / .gltf)
              </label>
              <input
                type="file"
                accept=".glb,.gltf"
                onChange={handleGlbFilePicked}
                className="w-full text-xs file:mr-2.5 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-bold file:bg-teal-600 file:text-white hover:file:bg-teal-700 cursor-pointer"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                Tên hiển thị trong BOQ
              </label>
              <input
                type="text"
                value={glbName}
                onChange={(e) => setGlbName(e.target.value)}
                placeholder="VD: Ghế thư giãn Lounge nhập khẩu"
                className="w-full min-h-[44px] sm:min-h-[38px] px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-base sm:text-xs font-bold"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            <label className="space-y-0.5 text-[11px] font-bold text-slate-600 dark:text-slate-300">
              <span>Rộng W (cm)</span>
              <input
                type="number"
                min={10}
                max={300}
                value={glbW}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  setGlbW(Number.isFinite(v) ? v : 100);
                }}
                className="w-full min-h-[44px] sm:min-h-[38px] px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-base sm:text-xs font-bold tabular-nums"
              />
            </label>
            <label className="space-y-0.5 text-[11px] font-bold text-slate-600 dark:text-slate-300">
              <span>Sâu D (cm)</span>
              <input
                type="number"
                min={4}
                max={250}
                value={glbD}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  setGlbD(Number.isFinite(v) ? v : 60);
                }}
                className="w-full min-h-[44px] sm:min-h-[38px] px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-base sm:text-xs font-bold tabular-nums"
              />
            </label>
            <label className="space-y-0.5 text-[11px] font-bold text-slate-600 dark:text-slate-300">
              <span>Cao H (cm)</span>
              <input
                type="number"
                min={4}
                max={280}
                value={glbH}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  setGlbH(Number.isFinite(v) ? v : 80);
                }}
                className="w-full min-h-[44px] sm:min-h-[38px] px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-base sm:text-xs font-bold tabular-nums"
              />
            </label>
            <label className="space-y-0.5 text-[11px] font-bold text-slate-600 dark:text-slate-300">
              <span>Kiểu neo</span>
              <select
                value={glbMount}
                onChange={(e) => setGlbMount(e.target.value as InteriorMountType)}
                className="w-full min-h-[44px] sm:min-h-[38px] px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-base sm:text-xs font-bold"
              >
                <option value="FLOOR">Đặt sàn</option>
                <option value="WALL">Gắn tường</option>
                <option value="SURFACE">Đặt mặt bàn</option>
              </select>
            </label>
            <label className="space-y-0.5 text-[11px] font-bold text-slate-600 dark:text-slate-300">
              <span>Đơn giá (VNĐ)</span>
              <input
                type="number"
                min={0}
                step={100_000}
                value={glbPrice}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  setGlbPrice(Number.isFinite(v) ? Math.max(0, v) : 0);
                }}
                className="w-full min-h-[44px] sm:min-h-[38px] px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-base sm:text-xs font-bold tabular-nums"
              />
            </label>
          </div>

          {glbError && (
            <p className="text-xs font-bold text-rose-600 dark:text-rose-400">{glbError}</p>
          )}

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowGlbForm(false)}
              className="min-h-[38px] px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300 cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={glbBusy || !glbFile}
              className="min-h-[38px] inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-extrabold cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>{glbBusy ? "Đang nạp 3D..." : "Đặt mô hình vào 3D & BOQ"}</span>
            </button>
          </div>
        </form>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {catalogCategories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCatalogCategoryFilter(cat)}
                  className={`min-h-[40px] sm:min-h-[34px] px-2.5 py-1 rounded-md text-xs font-bold whitespace-nowrap tap-spring cursor-pointer ${
                    catalogCategoryFilter === cat
                      ? "bg-teal-600 text-white"
                      : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                  }`}
                >
                  {cat === "ALL" ? `Tất cả (${INTERIOR_CATALOG.length})` : cat}
                </button>
              ))}
            </div>
            <div className="relative min-w-[200px] flex-1 sm:flex-initial">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={catalogSearch}
                onChange={(e) => setCatalogSearch(e.target.value)}
                placeholder="Tìm bàn nâng hạ, tủ kính, đèn..."
                className="w-full min-h-[44px] sm:min-h-[36px] pl-8 pr-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-base sm:text-xs text-slate-800 dark:text-slate-100"
              />
            </div>
          </div>

          <div className={`grid ${gridClassName} gap-2.5 ${listMaxHeightClass} overflow-y-auto pr-1`}>
            {filteredCatalog.map((tpl) => (
              <button
                key={tpl.catalogKey}
                type="button"
                onClick={() => handleAddFromCatalog(tpl)}
                className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 hover:border-teal-500 bg-slate-50/60 dark:bg-slate-800/50 text-left transition-colors cursor-pointer flex flex-col justify-between gap-1.5"
              >
                <div>
                  <p className="text-xs font-extrabold text-slate-900 dark:text-white">
                    {tpl.name}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                    {tpl.defaultDimensionsCm.width}×{tpl.defaultDimensionsCm.depth}×
                    {tpl.defaultDimensionsCm.height} cm · {tpl.categoryLabel}
                    {tpl.defaultMountType === "WALL"
                      ? " · Gắn tường"
                      : tpl.defaultMountType === "SURFACE"
                        ? " · Đặt mặt bàn"
                        : ""}
                  </p>
                </div>
                <div className="flex items-center justify-between text-[11px] pt-1 border-t border-slate-200/70 dark:border-slate-700/70">
                  <span className="font-bold text-teal-700 dark:text-teal-300 tabular-nums">
                    {tpl.unitPriceVnd === 0
                      ? "CĐT bàn giao (0 đ)"
                      : `${formatShortVNDMasked(tpl.unitPriceVnd, isPrivacyMode)}${tpl.pricingRule === "PER_LINEAR_METER" ? "/md" : ""}`}
                  </span>
                  <span className="text-teal-600 dark:text-teal-400 font-bold">
                    + Đặt vào 3D
                  </span>
                </div>
              </button>
            ))}
            {filteredCatalog.length === 0 && (
              <p className="col-span-full py-6 text-center text-xs text-slate-500">
                Không tìm thấy món nội thất phù hợp với từ khóa &ldquo;{catalogSearch}&rdquo;.
              </p>
            )}
          </div>
        </>
      )}
    </div>
  );

  const renderAuditAndWarningsBody = () => (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-200">
            Kiểm định Công thái học &amp; Kiến trúc (6 quy chuẩn)
          </h3>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
            Độ phủ nội thất {architecturalAudit.footprintCoveragePct}% / 51.0 m² · Chạm mục để xoay camera
          </p>
        </div>
        {architecturalAudit.dangerCount === 0 && architecturalAudit.warningCount === 0 ? (
          <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
            <CheckCircle2 className="w-3.5 h-3.5" /> Đạt {architecturalAudit.passCount}/{architecturalAudit.totalChecks} chuẩn
          </span>
        ) : architecturalAudit.dangerCount > 0 ? (
          <span className="inline-flex items-center gap-1 text-xs font-bold text-rose-600 dark:text-rose-400 tabular-nums">
            <AlertTriangle className="w-3.5 h-3.5" /> {architecturalAudit.passCount}/{architecturalAudit.totalChecks} đạt · {architecturalAudit.dangerCount} cần sửa
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-600 dark:text-amber-400 tabular-nums">
            <AlertTriangle className="w-3.5 h-3.5" /> {architecturalAudit.passCount}/{architecturalAudit.totalChecks} đạt · {architecturalAudit.warningCount} lưu ý
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
        {architecturalAudit.checks.map((chk) => {
          const statusTone =
            chk.status === "PASS"
              ? "border-emerald-200 dark:border-emerald-900/70 bg-emerald-50/50 dark:bg-emerald-950/20 text-emerald-800 dark:text-emerald-300"
              : chk.status === "WARNING"
                ? "border-amber-200 dark:border-amber-900/70 bg-amber-50/60 dark:bg-amber-950/30 text-amber-900 dark:text-amber-200"
                : "border-rose-300 dark:border-rose-800 bg-rose-50/70 dark:bg-rose-950/30 text-rose-900 dark:text-rose-200";
          return (
            <button
              key={chk.id}
              type="button"
              onClick={() => handleFocusAuditCheck(chk.itemId, chk.cameraPreset)}
              title={chk.detail}
              className={`text-left px-2.5 py-2 rounded-lg border transition-colors hover:brightness-95 cursor-pointer ${statusTone}`}
            >
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <span className="font-bold truncate">{chk.title}</span>
                <span className="font-black tabular-nums whitespace-nowrap">
                  {chk.measuredLabel}
                </span>
              </div>
              <p className="text-[10px] opacity-80 mt-0.5 truncate">
                Chuẩn: {chk.targetLabel} · {chk.status === "PASS" ? "Đạt" : chk.status === "WARNING" ? "Lưu ý" : "Cần sửa"}
              </p>
            </button>
          );
        })}
      </div>

      {warnings.length > 0 && (
        <div className="space-y-1.5 pt-2 border-t border-slate-100 dark:border-slate-800 max-h-28 overflow-y-auto">
          {warnings.map((w) => {
            const isDanger = w.severity === "DANGER";
            return (
              <button
                key={w.id}
                type="button"
                onClick={() => {
                  onChangeInteractionMode("FURNITURE");
                  onSelectItem(w.itemId);
                }}
                className={`w-full text-left text-[11px] px-2.5 py-1.5 rounded-lg border cursor-pointer transition-colors ${
                  isDanger
                    ? "bg-rose-50 dark:bg-rose-950/40 border-rose-300 dark:border-rose-800 text-rose-900 dark:text-rose-200 font-semibold"
                    : "bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-900 text-amber-900 dark:text-amber-200"
                }`}
              >
                {w.message}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );

  return (
    <div className="space-y-4 pb-20 xl:pb-0">
      {/* Studio Control Strip */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Scenario Selector + Lifecycle Actions */}
          <div className="flex flex-wrap items-center gap-2">
            {allScenarioBoqs.map(({ scenario: sc, boq }) => {
              const active = sc.id === activeScenario.id;
              return (
                <button
                  key={sc.id}
                  type="button"
                  onClick={() => {
                    setActiveInteriorScenario(sc.id);
                    onSelectItem(null);
                  }}
                  className={`max-sm:min-h-[44px] px-3 py-2 rounded-lg text-left border tap-spring transition-colors cursor-pointer ${
                    active
                      ? "bg-teal-600 border-teal-600 text-white"
                      : "bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-teal-400"
                  }`}
                >
                  <p className="text-xs font-black leading-tight inline-flex items-center gap-1">
                    {sc.isLockedBaseline && <Lock className="w-3 h-3 shrink-0" />}
                    <span>{sc.shortLabel}</span>
                  </p>
                  <p
                    className={`text-[10px] font-semibold tabular-nums mt-0.5 ${
                      active ? "text-teal-100" : "text-slate-500 dark:text-slate-400"
                    }`}
                  >
                    BOQ: {formatShortVNDMasked(boq.grandTotalWithContingency, isPrivacyMode)}
                  </p>
                </button>
              );
            })}

            <div className="inline-flex items-center gap-1">
              <button
                type="button"
                onClick={handleOpenRenameModal}
                title="Đổi tên & mô tả phương án đang chọn"
                aria-label="Đổi tên phương án"
                className="max-sm:min-w-[40px] max-sm:min-h-[40px] inline-flex items-center justify-center gap-1 px-2 py-2 rounded-lg text-xs font-bold border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-teal-500 hover:text-teal-600 whitespace-nowrap tap-spring cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5" />
                <span className="hidden lg:inline">Đổi tên</span>
              </button>

              <button
                type="button"
                onClick={() => toggleInteriorScenarioBaselineLock(activeScenario.id)}
                title={
                  isScenarioLocked
                    ? "Mở khóa phương án để tiếp tục chỉnh sửa"
                    : "Chốt làm Phương án Thi công chuẩn (khóa chống kéo nhầm)"
                }
                className={`max-sm:min-h-[40px] inline-flex items-center gap-1 px-2.5 py-2 rounded-lg text-xs font-bold border whitespace-nowrap tap-spring transition-colors cursor-pointer ${
                  isScenarioLocked
                    ? "bg-amber-500 border-amber-500 text-stone-950 hover:bg-amber-400"
                    : "border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-amber-500 hover:text-amber-700 dark:hover:text-amber-300"
                }`}
              >
                {isScenarioLocked ? <Unlock className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                <span>{isScenarioLocked ? "Đã chốt PA" : "Chốt PA"}</span>
              </button>

              <button
                type="button"
                onClick={() => duplicateInteriorScenario(activeScenario.id)}
                title="Nhân bản phương án hiện tại để thử nghiệm"
                className="max-sm:min-w-[40px] max-sm:min-h-[40px] inline-flex items-center justify-center gap-1 px-2.5 py-2 rounded-lg text-xs font-bold border border-dashed border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-teal-500 hover:text-teal-600 whitespace-nowrap tap-spring cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Nhân bản</span>
              </button>

              {allScenarioBoqs.length > 1 && (
                <button
                  type="button"
                  disabled={isScenarioLocked}
                  onClick={() => setConfirmDeleteScenarioOpen(true)}
                  title={
                    isScenarioLocked
                      ? "Hãy mở khóa trước khi xóa phương án đã chốt"
                      : "Xóa phương án đang chọn"
                  }
                  aria-label="Xóa phương án đang chọn"
                  className="max-sm:min-w-[40px] max-sm:min-h-[40px] inline-flex items-center justify-center p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-400 hover:text-rose-600 hover:border-rose-300 disabled:opacity-35 tap-spring cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Right Toolbar */}
          <div className="flex flex-wrap items-center gap-1.5">
            {/* Viewport Switcher: 3D / 2D / Split */}
            <div className="inline-flex rounded-lg bg-slate-100 dark:bg-slate-800 p-0.5 border border-slate-200 dark:border-slate-700">
              {(
                [
                  { id: "3D", label: "3D", icon: Box },
                  { id: "2D", label: "2D CAD", icon: Layers },
                  { id: "SPLIT", label: "Song song", icon: Columns2 },
                ] as {
                  id: StudioViewportMode;
                  label: string;
                  icon: React.ComponentType<{ className?: string }>;
                }[]
              ).map((m) => {
                const Icon = m.icon;
                const active = viewportMode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => onChangeViewportMode(m.id)}
                    className={`max-sm:min-h-[38px] inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-bold whitespace-nowrap tap-spring transition-colors cursor-pointer ${
                      active
                        ? "bg-white dark:bg-slate-700 text-teal-700 dark:text-teal-300 shadow-xs"
                        : "text-slate-600 dark:text-slate-400"
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{m.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Interaction Mode: Furniture vs Architecture */}
            <button
              type="button"
              onClick={() =>
                handleChangeInteractionMode(
                  interactionMode === "ARCHITECTURE" ? "FURNITURE" : "ARCHITECTURE"
                )
              }
              title="Tùy biến vách kính, mở thông, lam gỗ, Accent Wall & cửa lùa"
              className={`max-sm:min-h-[40px] inline-flex items-center gap-1 px-2.5 py-2 rounded-lg text-xs font-bold border whitespace-nowrap tap-spring transition-colors cursor-pointer ${
                interactionMode === "ARCHITECTURE"
                  ? "bg-amber-500 border-amber-500 text-stone-950"
                  : "border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              }`}
            >
              <Hammer className="w-3.5 h-3.5" />
              <span>Tường & Cửa</span>
            </button>

            <button
              type="button"
              onClick={onToggleMepLayer}
              title="Bật/tắt lớp kỹ thuật MEP (Ổ cắm PC, LAN, ống đồng AC, cấp thoát nước)"
              className={`max-sm:min-h-[40px] inline-flex items-center gap-1 px-2.5 py-2 rounded-lg text-xs font-bold border whitespace-nowrap tap-spring transition-colors cursor-pointer ${
                showMepLayer
                  ? "bg-orange-500 border-orange-500 text-white"
                  : "border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              }`}
            >
              <Zap className="w-3.5 h-3.5" />
              <span>MEP</span>
            </button>

            <button
              type="button"
              disabled={!canUndoInterior}
              onClick={undoInteriorChange}
              title="Hoàn tác (Ctrl+Z)"
              className="max-sm:min-w-[40px] max-sm:min-h-[40px] inline-flex items-center justify-center p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 disabled:opacity-40 hover:bg-slate-100 dark:hover:bg-slate-800 tap-spring cursor-pointer"
            >
              <Undo2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              disabled={!canRedoInterior}
              onClick={redoInteriorChange}
              title="Làm lại (Ctrl+Shift+Z)"
              className="max-sm:min-w-[40px] max-sm:min-h-[40px] inline-flex items-center justify-center p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 disabled:opacity-40 hover:bg-slate-100 dark:hover:bg-slate-800 tap-spring cursor-pointer"
            >
              <Redo2 className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={onRequestPrintSpecSheet}
              title="Xuất Hồ sơ Kỹ thuật PDF (Mặt bằng 2D + 3D + BOQ + MEP)"
              className="max-sm:min-w-[40px] max-sm:min-h-[40px] inline-flex items-center justify-center gap-1 px-2.5 py-2 rounded-lg text-xs font-bold border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap tap-spring cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
              <span className="hidden md:inline">Xuất PDF</span>
            </button>

            <button
              type="button"
              disabled={isScenarioLocked}
              onClick={handleToggleMobileCatalogOrDesktop}
              title={isScenarioLocked ? "Mở khóa hoặc Nhân bản PA để thêm đồ mới" : "Mở thư viện nội thất & nạp file .GLB"}
              className="max-sm:min-h-[40px] inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-extrabold bg-teal-600 hover:bg-teal-700 disabled:opacity-45 text-white whitespace-nowrap tap-spring transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Thêm nội thất</span>
            </button>
          </div>
        </div>

        {/* Locked Baseline Read-Only Banner */}
        {isScenarioLocked && (
          <div className="px-3 py-2 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 text-xs font-bold text-amber-900 dark:text-amber-200 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Lock className="w-3.5 h-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
              <span>
                Phương án đã chốt thi công (Baseline) — Đã khóa chống kéo nhầm đồ 3D/2D &amp; kết cấu. Mở khóa hoặc Nhân bản PA để chỉnh sửa.
              </span>
            </div>
            <button
              type="button"
              onClick={() => duplicateInteriorScenario(activeScenario.id)}
              className="px-2.5 py-1 rounded-md bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-extrabold whitespace-nowrap cursor-pointer"
            >
              Nhân bản để thử nghiệm
            </button>
          </div>
        )}

        {/* Second Strip: Style Presets + 1-click Apply All Colors + Live Budget */}
        <div className="pt-2.5 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 mr-1">
              Phong cách:
            </span>
            {(Object.keys(INTERIOR_STYLE_PRESETS) as InteriorStylePreset[]).map((presetKey) => {
              const p = INTERIOR_STYLE_PRESETS[presetKey];
              const active = activeScenario.stylePreset === presetKey;
              return (
                <button
                  key={presetKey}
                  type="button"
                  disabled={isScenarioLocked}
                  onClick={() =>
                    updateInteriorScenarioMeta(activeScenario.id, { stylePreset: presetKey })
                  }
                  className={`max-sm:min-h-[38px] inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-bold border whitespace-nowrap tap-spring transition-colors disabled:opacity-45 cursor-pointer ${
                    active
                      ? "bg-slate-900 dark:bg-teal-500 text-white dark:text-slate-950 border-slate-900 dark:border-teal-500"
                      : "bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-slate-400"
                  }`}
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full border border-black/20"
                    style={{ backgroundColor: p.primaryWoodHex }}
                  />
                  <span>{p.name}</span>
                </button>
              );
            })}

            <button
              type="button"
              disabled={isScenarioLocked}
              onClick={handleApplyStyleToAllFurniture}
              title="Đồng bộ trọn bộ vật liệu đồ nội thất + kiểu lát sàn phòng ngủ theo Style Kit đang chọn (Ctrl+Z để hoàn tác)"
              className="max-sm:min-h-[38px] inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-bold border border-teal-300 dark:border-teal-800 bg-teal-50 dark:bg-teal-950/40 text-teal-800 dark:text-teal-200 hover:bg-teal-100 dark:hover:bg-teal-900/60 disabled:opacity-45 whitespace-nowrap tap-spring transition-colors cursor-pointer"
            >
              <Paintbrush className="w-3 h-3" />
              <span>Đồng bộ Style Kit 1 chạm</span>
            </button>
          </div>

          <div className="flex items-center gap-3 text-xs tabular-nums">
            <span className="text-slate-500 dark:text-slate-400 font-semibold">
              Ngân sách 100–150tr:
            </span>
            <span
              className={`font-black ${
                activeBoq.budgetStatus === "OVER_BUDGET"
                  ? "text-rose-600 dark:text-rose-400"
                  : "text-teal-700 dark:text-teal-300"
              }`}
            >
              {formatVNDMasked(activeBoq.grandTotalWithContingency, isPrivacyMode)}
            </span>
          </div>
        </div>

        {paletteToast && (
          <div className="px-3 py-2 rounded-lg bg-teal-50 dark:bg-teal-950/40 border border-teal-200 dark:border-teal-800 text-xs font-bold text-teal-800 dark:text-teal-200 flex items-center gap-2">
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            <span>{paletteToast}</span>
          </div>
        )}

        {glbCloudWarning && (
          <div
            role="status"
            className="px-3 py-2 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 text-xs font-bold text-amber-800 dark:text-amber-200 flex items-center justify-between gap-2"
          >
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
              <span>{glbCloudWarning}</span>
            </div>
            <button
              type="button"
              onClick={() => setGlbCloudWarning(null)}
              aria-label="Đóng cảnh báo đồng bộ file 3D"
              className="p-0.5 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* Desktop Inline Collapsible 46-Item + Custom GLB Catalog Drawer (xl+) */}
      {isCatalogOpen && !isScenarioLocked && (
        <div className="hidden xl:block bg-white dark:bg-slate-900 border border-teal-300 dark:border-teal-800 rounded-xl p-4 shadow-sm relative">
          <button
            type="button"
            onClick={() => setIsCatalogOpen(false)}
            className="absolute top-3.5 right-3.5 p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            aria-label="Đóng thư viện nội thất"
          >
            <X className="w-4 h-4" />
          </button>
          <div className="pr-8">
            {renderCatalogBody("grid-cols-1 sm:grid-cols-2 lg:grid-cols-3", "max-h-80")}
          </div>
        </div>
      )}

      {/* Main Spatial Stage (Cross-Device Fullscreen Wrapper) + Side Inspector */}
      <div
        ref={stageRef}
        className={
          isFullscreen
            ? "fixed inset-0 z-50 h-[100dvh] w-[100vw] bg-slate-100 dark:bg-slate-950 flex flex-col overflow-hidden"
            : "grid grid-cols-1 xl:grid-cols-12 gap-4 items-start"
        }
      >
        {/* Compact Floating Top Bar inside Fullscreen Mode */}
        {isFullscreen && (
          <div className="shrink-0 h-12 px-3 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 overflow-x-auto">
            <div className="flex items-center gap-2 shrink-0">
              <span className="text-xs font-black text-slate-900 dark:text-white whitespace-nowrap">
                SKYONE STUDIO · {activeScenario.shortLabel}
              </span>
              <span className="hidden md:inline text-xs font-bold text-teal-700 dark:text-teal-300 tabular-nums">
                ({formatShortVNDMasked(activeBoq.grandTotalWithContingency, isPrivacyMode)})
              </span>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {/* Viewport switcher in Fullscreen */}
              <div className="inline-flex rounded-lg bg-slate-100 dark:bg-slate-800 p-0.5 border border-slate-200 dark:border-slate-700">
                {(
                  [
                    { id: "3D", label: "3D" },
                    { id: "2D", label: "2D CAD" },
                    { id: "SPLIT", label: "Song song" },
                  ] as { id: StudioViewportMode; label: string }[]
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => onChangeViewportMode(m.id)}
                    className={`px-2 py-1 rounded text-[11px] font-bold whitespace-nowrap cursor-pointer ${
                      viewportMode === m.id
                        ? "bg-white dark:bg-slate-700 text-teal-700 dark:text-teal-300 shadow-xs"
                        : "text-slate-600 dark:text-slate-400"
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() =>
                  handleChangeInteractionMode(
                    interactionMode === "ARCHITECTURE" ? "FURNITURE" : "ARCHITECTURE"
                  )
                }
                className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold border whitespace-nowrap cursor-pointer ${
                  interactionMode === "ARCHITECTURE"
                    ? "bg-amber-500 border-amber-500 text-stone-950"
                    : "border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200"
                }`}
              >
                {interactionMode === "ARCHITECTURE" ? (
                  <Hammer className="w-3.5 h-3.5" />
                ) : (
                  <Armchair className="w-3.5 h-3.5" />
                )}
                <span className="hidden sm:inline">
                  {interactionMode === "ARCHITECTURE" ? "Tường & Cửa" : "Nội thất"}
                </span>
              </button>

              <button
                type="button"
                disabled={!canUndoInterior}
                onClick={undoInteriorChange}
                title="Hoàn tác (Ctrl+Z)"
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 disabled:opacity-40 cursor-pointer"
              >
                <Undo2 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                disabled={!canRedoInterior}
                onClick={redoInteriorChange}
                title="Làm lại"
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 disabled:opacity-40 cursor-pointer"
              >
                <Redo2 className="w-3.5 h-3.5" />
              </button>

              {hiddenItemsCount > 0 && (
                <button
                  type="button"
                  onClick={onShowAllHiddenItems}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-200 whitespace-nowrap cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>Hiện {hiddenItemsCount} món ẩn</span>
                </button>
              )}

              {hasSideInspector && (
                <button
                  type="button"
                  onClick={() => setFsDrawerOpen((v) => !v)}
                  className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold border whitespace-nowrap cursor-pointer ${
                    fsDrawerOpen
                      ? "bg-teal-600 border-teal-600 text-white"
                      : "border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200"
                  }`}
                >
                  <PanelRight className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Thuộc tính</span>
                </button>
              )}

              <FullscreenToggle
                variant="compact"
                isFullscreen={isFullscreen}
                onToggle={exitFullscreen}
                labelExit="Thoát (Esc)"
                titleExit="Thu gọn khung Studio (Esc)"
                className="!py-1 !text-[11px]"
              />
            </div>
          </div>
        )}

        {/* Viewport Container */}
        <div
          className={
            isFullscreen
              ? "relative flex-1 min-h-0 flex overflow-hidden"
              : hasSideInspector
                ? "xl:col-span-8"
                : "xl:col-span-12"
          }
        >
          <div className={isFullscreen ? "flex-1 min-w-0 h-full" : "w-full"}>
            {viewportMode === "3D" && (
              <Interior3DViewport
                ref={viewport3DRef}
                scenario={activeScenario}
                selectedItemId={selectedItemId}
                interactionMode={interactionMode}
                onChangeInteractionMode={handleChangeInteractionMode}
                selectedArchTarget={selectedArchTarget}
                onSelectArchTarget={onSelectArchTarget}
                showMepLayer={showMepLayer}
                onToggleMepLayer={onToggleMepLayer}
                onSelectItem={onSelectItem}
                onItemMoved={handleItemMoved}
                onUpdateLightingZones={updateInteriorLightingZones}
                onUpdateCurtainOpenRatio={updateInteriorCurtainOpenRatio}
                initialCameraState={activeCameraState}
                onCameraStateChange={onSaveCameraState}
                bookmarks={activeScenario.cameraBookmarks ?? []}
                onAddBookmark={(label, position, target) =>
                  addInteriorCameraBookmark(activeScenario.id, { name: label, position, target })
                }
                onDeleteBookmark={(bookmarkId) =>
                  deleteInteriorCameraBookmark(activeScenario.id, bookmarkId)
                }
                isFullscreen={isFullscreen}
                onToggleFullscreen={toggleFullscreen}
                onFallbackTo2D={() => onChangeViewportMode("2D")}
                className={isFullscreen ? "h-full" : "h-[58dvh] min-h-[380px] sm:h-[580px]"}
              />
            )}

            {viewportMode === "2D" && (
              <Interior2DBlueprint
                scenario={activeScenario}
                selectedItemId={selectedItemId}
                warnings={warnings}
                showMepLayer={showMepLayer}
                onToggleMepLayer={onToggleMepLayer}
                interactionMode={interactionMode}
                onChangeInteractionMode={handleChangeInteractionMode}
                selectedArchTarget={selectedArchTarget}
                onSelectArchTarget={onSelectArchTarget}
                onSelectItem={onSelectItem}
                onItemMoved={(id, x, z) =>
                  updateInteriorFurnitureItem(id, { position: { x, z } })
                }
                onAddMepPoint={addInteriorMepPoint}
                onUpdateMepPoint={updateInteriorMepPoint}
                onDeleteMepPoint={deleteInteriorMepPoint}
                isFullscreen={isFullscreen}
                onToggleFullscreen={toggleFullscreen}
                className={isFullscreen ? "h-full" : ""}
              />
            )}

            {viewportMode === "SPLIT" && (
              <div
                className={
                  isFullscreen
                    ? "grid grid-cols-1 lg:grid-cols-2 h-full divide-y lg:divide-y-0 lg:divide-x divide-slate-200 dark:divide-slate-800"
                    : "grid grid-cols-1 lg:grid-cols-2 gap-4"
                }
              >
                <Interior3DViewport
                  ref={viewport3DRef}
                  scenario={activeScenario}
                  selectedItemId={selectedItemId}
                  interactionMode={interactionMode}
                  onChangeInteractionMode={handleChangeInteractionMode}
                  selectedArchTarget={selectedArchTarget}
                  onSelectArchTarget={onSelectArchTarget}
                  showMepLayer={showMepLayer}
                  onToggleMepLayer={onToggleMepLayer}
                  onSelectItem={onSelectItem}
                  onItemMoved={handleItemMoved}
                  onUpdateLightingZones={updateInteriorLightingZones}
                  onUpdateCurtainOpenRatio={updateInteriorCurtainOpenRatio}
                  initialCameraState={activeCameraState}
                  onCameraStateChange={onSaveCameraState}
                  bookmarks={activeScenario.cameraBookmarks ?? []}
                  onAddBookmark={(label, position, target) =>
                    addInteriorCameraBookmark(activeScenario.id, { name: label, position, target })
                  }
                  onDeleteBookmark={(bookmarkId) =>
                    deleteInteriorCameraBookmark(activeScenario.id, bookmarkId)
                  }
                  isFullscreen={isFullscreen}
                  onToggleFullscreen={toggleFullscreen}
                  onFallbackTo2D={() => onChangeViewportMode("2D")}
                  className={isFullscreen ? "h-full min-h-0" : "h-[460px] sm:h-[540px]"}
                />
                <Interior2DBlueprint
                  scenario={activeScenario}
                  selectedItemId={selectedItemId}
                  warnings={warnings}
                  showMepLayer={showMepLayer}
                  onToggleMepLayer={onToggleMepLayer}
                  interactionMode={interactionMode}
                  onChangeInteractionMode={handleChangeInteractionMode}
                  selectedArchTarget={selectedArchTarget}
                  onSelectArchTarget={onSelectArchTarget}
                  onSelectItem={onSelectItem}
                  onItemMoved={(id, x, z) =>
                    updateInteriorFurnitureItem(id, { position: { x, z } })
                  }
                  onAddMepPoint={addInteriorMepPoint}
                  onUpdateMepPoint={updateInteriorMepPoint}
                  onDeleteMepPoint={deleteInteriorMepPoint}
                  isFullscreen={isFullscreen}
                  onToggleFullscreen={toggleFullscreen}
                  className={isFullscreen ? "h-full min-h-0" : ""}
                />
              </div>
            )}
          </div>

          {/* Slide-over Inspector Drawer in Fullscreen Mode */}
          {isFullscreen && fsDrawerOpen && hasSideInspector && (
            <div className="w-80 sm:w-96 shrink-0 h-full overflow-y-auto border-l border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3">
              {renderInspectorPanel("w-full border-0 p-1")}
            </div>
          )}
        </div>

        {/* Desktop Side Inspector (xl+ Non-Fullscreen) */}
        {!isFullscreen && renderInspectorPanel("hidden xl:block xl:col-span-4")}
      </div>

      {/* Mobile & Tablet (<1280px) Collapsible 3-Snap Bottom Sheet */}
      {!isFullscreen && (
        <motion.section
          aria-label="Ngăn kéo điều khiển Studio di động"
          initial={false}
          animate={{
            height:
              mobileSheetSnap === "EXPANDED"
                ? "74dvh"
                : mobileSheetSnap === "HALF"
                  ? "44dvh"
                  : "auto",
          }}
          transition={{
            duration: prefersReducedMotion ? 0 : 0.22,
            ease: [0.16, 1, 0.3, 1],
          }}
          className="xl:hidden fixed inset-x-0 bottom-[calc(3.55rem+env(safe-area-inset-bottom,0px))] md:bottom-0 z-[39] bg-white/98 dark:bg-slate-900/98 backdrop-blur-md border-t border-slate-200 dark:border-slate-700 rounded-t-2xl shadow-[0_-10px_35px_rgba(15,23,42,0.18)] flex flex-col overflow-hidden"
        >
          {/* Sheet Grab Handle & Header */}
          <div
            onPointerDown={handleSheetDragStart}
            onPointerUp={handleSheetDragEnd}
            className="shrink-0 px-3.5 pt-2 pb-2 border-b border-slate-100 dark:border-slate-800 space-y-2 select-none touch-none"
          >
            <button
              type="button"
              onClick={() =>
                setMobileSheetSnap((prev) => (prev === "PEEK" ? "HALF" : "PEEK"))
              }
              aria-label={mobileSheetSnap === "PEEK" ? "Mở ngăn kéo Studio" : "Thu gọn ngăn kéo Studio"}
              className="w-full flex justify-center py-0.5 cursor-pointer"
            >
              <span className="w-10 h-1.5 rounded-full bg-slate-300 dark:bg-slate-600" />
            </button>

            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0 flex-1">
                <p className="text-xs font-extrabold text-slate-900 dark:text-white truncate">
                  {interactionMode === "ARCHITECTURE"
                    ? "Tùy biến Tường & Cửa A2"
                    : selectedItem
                      ? selectedItem.name
                      : `Studio ${activeScenario.shortLabel}`}
                </p>
                <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 tabular-nums truncate">
                  {selectedItem
                    ? `${selectedItem.dimensionsCm.width}×${selectedItem.dimensionsCm.depth}×${selectedItem.dimensionsCm.height} cm · Xoay ${selectedItem.rotationDeg}°`
                    : `${activeScenario.items.length} vật thể · BOQ ${formatShortVNDMasked(activeBoq.grandTotalWithContingency, isPrivacyMode)}`}
                </p>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    setMobileSheetSnap((prev) => (prev === "EXPANDED" ? "HALF" : "EXPANDED"))
                  }
                  aria-label={mobileSheetSnap === "EXPANDED" ? "Thu vừa ngăn kéo" : "Mở rộng ngăn kéo"}
                  className="min-w-[36px] min-h-[36px] rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center cursor-pointer"
                >
                  {mobileSheetSnap === "EXPANDED" ? (
                    <Minimize2 className="w-3.5 h-3.5" />
                  ) : (
                    <Maximize2 className="w-3.5 h-3.5" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setMobileSheetSnap((prev) => (prev === "PEEK" ? "HALF" : "PEEK"))
                  }
                  aria-label={mobileSheetSnap === "PEEK" ? "Mở bảng điều khiển" : "Thu gọn xuống đáy"}
                  className="min-w-[36px] min-h-[36px] rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 flex items-center justify-center cursor-pointer"
                >
                  {mobileSheetSnap === "PEEK" ? (
                    <ChevronUp className="w-4 h-4" />
                  ) : (
                    <ChevronDown className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            {/* Compact Sheet Mode Switcher */}
            <div className="grid grid-cols-3 gap-1 bg-slate-100 dark:bg-slate-800 p-0.5 rounded-lg border border-slate-200/80 dark:border-slate-700">
              {(
                [
                  { id: "INSPECTOR", label: "Thuộc tính", icon: SlidersHorizontal },
                  { id: "CATALOG", label: "Thư viện 3D", icon: Plus },
                  {
                    id: "AUDIT",
                    label: `Chuẩn (${architecturalAudit.passCount}/${architecturalAudit.totalChecks})`,
                    icon: ShieldCheck,
                  },
                ] as const
              ).map((tab) => {
                const Icon = tab.icon;
                const active = mobileSheetTab === tab.id && mobileSheetSnap !== "PEEK";
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      if (tab.id === mobileSheetTab && mobileSheetSnap !== "PEEK") {
                        setMobileSheetSnap("PEEK");
                      } else {
                        setMobileSheetTab(tab.id);
                        setMobileSheetSnap((prev) => (prev === "PEEK" ? "HALF" : prev));
                      }
                    }}
                    className={`min-h-[36px] px-2 py-1 rounded-md text-[11px] font-bold inline-flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer transition-colors ${
                      active
                        ? "bg-white dark:bg-slate-700 text-teal-700 dark:text-teal-300 shadow-xs"
                        : "text-slate-600 dark:text-slate-300"
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{tab.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Scrollable Body (Hidden when PEEK) */}
          {mobileSheetSnap !== "PEEK" && (
            <div className="flex-1 min-h-0 overflow-y-auto p-3.5 space-y-3">
              {mobileSheetTab === "INSPECTOR" &&
                (hasSideInspector ? (
                  renderInspectorPanel("w-full border-0 p-0")
                ) : (
                  <div className="py-6 text-center space-y-2.5">
                    <p className="text-xs font-bold text-slate-700 dark:text-slate-200">
                      Chạm vào món đồ trong 3D/2D để chỉnh sửa vị trí, xoay hoặc vật liệu
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Hoặc chuyển sang tab Thư viện 3D để đặt thêm nội thất vào mặt bằng.
                    </p>
                    <div className="flex items-center justify-center gap-2 pt-1">
                      <button
                        type="button"
                        disabled={isScenarioLocked}
                        onClick={() => setMobileSheetTab("CATALOG")}
                        className="min-h-[40px] px-3.5 py-2 rounded-lg bg-teal-600 text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-45 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Mở thư viện 3D</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleChangeInteractionMode("ARCHITECTURE")}
                        className="min-h-[40px] px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Hammer className="w-3.5 h-3.5" />
                        <span>Tường &amp; Cửa</span>
                      </button>
                    </div>
                  </div>
                ))}

              {mobileSheetTab === "CATALOG" &&
                (isScenarioLocked ? (
                  <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs text-amber-900 dark:text-amber-200 space-y-2">
                    <p className="font-bold">Phương án đã chốt thi công (Baseline).</p>
                    <p>Hãy mở khóa hoặc Nhân bản PA để thêm mới hoặc chỉnh sửa đồ nội thất.</p>
                  </div>
                ) : (
                  renderCatalogBody("grid-cols-1 sm:grid-cols-2", "max-h-none")
                ))}

              {mobileSheetTab === "AUDIT" && renderAuditAndWarningsBody()}
            </div>
          )}
        </motion.section>
      )}

      {/* Scenario Description & Ergonomic Clearances (Desktop xl+ displays inline; mobile keeps Scenario brief & accesses Audit in sheet) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-2">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-black uppercase tracking-wider text-teal-700 dark:text-teal-400">
              {activeScenario.name}
            </h3>
            <span className="text-xs font-bold text-slate-500 tabular-nums">
              {activeScenario.items.length} vật thể 3D
            </span>
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            {activeScenario.description}
          </p>
          <p className="hidden xl:block text-[11px] text-slate-400 dark:text-slate-500 pt-1 border-t border-slate-100 dark:border-slate-800">
            Phím tắt CAD: <strong className="text-slate-600 dark:text-slate-300">R</strong> xoay 90° ·{" "}
            <strong className="text-slate-600 dark:text-slate-300">Mũi tên</strong> dịch 5 cm ·{" "}
            <strong className="text-slate-600 dark:text-slate-300">Ctrl+Z / Ctrl+Y</strong> hoàn tác ·{" "}
            <strong className="text-slate-600 dark:text-slate-300">Esc</strong> thoát toàn màn hình
          </p>
        </div>

        <div className="hidden xl:block bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          {renderAuditAndWarningsBody()}
        </div>
      </div>
      {/* Modal: Rename Scenario */}
      <MotionDialog
        isOpen={isRenameModalOpen}
        onClose={() => setIsRenameModalOpen(false)}
        mobileVariant="sheet"
        zIndexClass="z-[55]"
        ariaLabelledBy="studio-rename-scenario-title"
        panelClassName="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))] shadow-2xl"
      >
        <form onSubmit={handleSaveRenameScenario} className="space-y-3.5">
          <div className="sm:hidden flex justify-center -mt-1 pb-1">
            <span aria-hidden="true" className="w-10 h-1 rounded-full bg-slate-300 dark:bg-slate-700" />
          </div>
          <div className="flex items-center justify-between">
            <h3 id="studio-rename-scenario-title" className="text-sm font-black text-slate-900 dark:text-white">
              Đổi tên &amp; mô tả Phương án thiết kế
            </h3>
            <button
              type="button"
              onClick={() => setIsRenameModalOpen(false)}
              className="min-w-[44px] min-h-[44px] sm:min-w-[36px] sm:min-h-[36px] p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center cursor-pointer"
              aria-label="Đóng hộp thoại đổi tên"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <TextInput
            label="Nhãn ngắn trên thanh công cụ"
            required
            maxLength={40}
            value={renameShort}
            onChange={setRenameShort}
            placeholder="VD: PA-C · Tối ưu 120tr"
          />
          <TextInput
            label="Tên đầy đủ (hiển thị trên Hồ sơ PDF)"
            required
            maxLength={120}
            value={renameTitle}
            onChange={setRenameTitle}
          />
          <TextareaInput
            label="Ghi chú định hướng phương án"
            rows={3}
            maxLength={400}
            value={renameDesc}
            onChange={setRenameDesc}
          />
          <ModalFooter
            onCancel={() => setIsRenameModalOpen(false)}
            confirmLabel="Lưu thay đổi"
            tone="teal"
          />
        </form>
      </MotionDialog>

      <ConfirmDialog
        isOpen={confirmDeleteScenarioOpen}
        isDanger
        title={`Xóa phương án "${activeScenario.shortLabel}"?`}
        message="Phương án thiết kế 3D, danh sách nội thất và các dòng BOQ riêng của phương án này sẽ bị xóa. Các giao dịch đã ghi vào Sổ Thu Chi vẫn được giữ nguyên."
        confirmLabel="Xóa phương án"
        cancelLabel="Giữ lại"
        onCancel={() => setConfirmDeleteScenarioOpen(false)}
        onConfirm={() => {
          deleteInteriorScenario(activeScenario.id);
          onSelectItem(null);
          setConfirmDeleteScenarioOpen(false);
        }}
      />
    </div>
  );
}
