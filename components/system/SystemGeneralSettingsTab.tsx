"use client";

import React, { useEffect, useState } from "react";
import {
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  FileText,
  HardDrive,
  Maximize2,
  Moon,
  PanelRight,
  RefreshCw,
  RotateCcw,
  Shield,
  Smartphone,
  Sparkles,
  Sun,
  Users,
  WifiOff,
} from "lucide-react";
import { useFinance } from "@/context/FinanceContext";
import { usePWAUpdate } from "@/context/PWAUpdateContext";
import { formatCheckTimestamp } from "@/constants/appVersion";
import {
  downloadAiContextMarkdown,
  generateAiContextMarkdown,
} from "@/lib/contextExporter";
import {
  StorageQuotaDiagnostics,
  formatBytesHuman,
  inspectBrowserStorageQuota,
} from "@/lib/storageDiagnostics";
import {
  CompactionReport,
  inspectStorageCompaction,
  runSafeStorageCompaction,
} from "@/lib/storageCompaction";
import { getOutboxCapacityInfo } from "@/lib/offlineOutbox";

interface SystemGeneralSettingsTabProps {
  onOpenBackupModal: () => void;
  onOpenResetConfirm: () => void;
}

export function SystemGeneralSettingsTab({
  onOpenBackupModal,
  onOpenResetConfirm,
}: SystemGeneralSettingsTabProps) {
  const {
    accounts,
    categories,
    transactions,
    budgets,
    goals,
    savingsChallenges,
    debts,
    investments,
    recurringRules,
    skyoneLoan,
    interiorStudio,
    selectedMonth,
    settings,
    updateSettings,
    themeMode,
    setThemeMode,
    outboxEntries,
    openSystemHub,
  } = useFinance();

  const {
    status: pwaStatus,
    currentVersion,
    currentReleaseDate,
    latestRelease,
    lastCheckedAt,
    isChecking,
    hasUpdate,
    isStandalone,
    platform,
    isOnline,
    errorMessage,
    checkForUpdate,
    applyUpdateNow,
    openReleaseNotes,
  } = usePWAUpdate();

  const [husbandName, setHusbandName] = useState(settings.husbandName);
  const [wifeName, setWifeName] = useState(settings.wifeName);
  const [splitRatio, setSplitRatio] = useState(settings.sharedSplitRatioHusband ?? 50);
  const [savedToast, setSavedToast] = useState<string | null>(null);
  const [showMobileUpdateGuide, setShowMobileUpdateGuide] = useState(false);
  const [maskContextSensitive, setMaskContextSensitive] = useState(true);
  const [storageQuota, setStorageQuota] = useState<StorageQuotaDiagnostics>({
    supported: false,
    usageBytes: 0,
    quotaBytes: 0,
    usagePercent: 0,
    level: "OK",
  });
  const [compactionReport, setCompactionReport] = useState<CompactionReport | null>(null);
  const [isScanningCompaction, setIsScanningCompaction] = useState(false);
  const [isRunningCompaction, setIsRunningCompaction] = useState(false);

  useEffect(() => {
    setHusbandName(settings.husbandName);
    setWifeName(settings.wifeName);
    setSplitRatio(settings.sharedSplitRatioHusband ?? 50);
  }, [settings]);

  useEffect(() => {
    let mounted = true;
    void inspectBrowserStorageQuota().then((q) => {
      if (mounted) setStorageQuota(q);
    });
    return () => {
      mounted = false;
    };
  }, [outboxEntries.length]);

  const handleInspectCompaction = async () => {
    setIsScanningCompaction(true);
    try {
      const report = await inspectStorageCompaction(interiorStudio);
      setCompactionReport(report);
    } finally {
      setIsScanningCompaction(false);
    }
  };

  const handleRunCompaction = async () => {
    setIsRunningCompaction(true);
    try {
      const result = await runSafeStorageCompaction(interiorStudio);
      setCompactionReport(result.remainingReport);
      const updatedQuota = await inspectBrowserStorageQuota();
      setStorageQuota(updatedQuota);
      flashSaved(
        result.removedCount > 0
          ? `Đã dọn sạch ${result.removedCount} mục rác (${formatBytesHuman(
              result.reclaimedBytes
            )}) mà vẫn giữ nguyên toàn bộ sổ thu chi.`
          : "Bộ nhớ cục bộ đã sạch, không có tệp rác hay dữ liệu mồ côi."
      );
    } finally {
      setIsRunningCompaction(false);
    }
  };

  const outboxStats = getOutboxCapacityInfo(outboxEntries);

  const flashSaved = (msg: string) => {
    setSavedToast(msg);
    setTimeout(() => setSavedToast(null), 2800);
  };

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    updateSettings({
      husbandName: husbandName.trim() || "Thành viên 1",
      wifeName: wifeName.trim() || "Thành viên 2",
      sharedSplitRatioHusband: Math.min(100, Math.max(0, splitRatio)),
    });
    flashSaved("Đã lưu cấu hình thành viên & tỷ lệ quỹ chung.");
  };

  const buildCurrentContextMarkdown = () =>
    generateAiContextMarkdown(
      {
        accounts,
        categories,
        transactions,
        budgets,
        goals,
        savingsChallenges,
        debts,
        investments,
        recurringRules,
        skyoneLoan,
        settings,
        selectedMonth,
      },
      { maskSensitiveInfo: maskContextSensitive }
    );

  const handleCopyAiContext = async () => {
    const md = buildCurrentContextMarkdown();
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(md);
      } else {
        const ta = document.createElement("textarea");
        ta.value = md;
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        document.body.removeChild(ta);
      }
      flashSaved(
        maskContextSensitive
          ? "Đã sao chép Context AI (đã ẩn họ tên & che số TK)."
          : "Đã sao chép Context AI đầy đủ."
      );
    } catch {
      downloadAiContextMarkdown(md);
      flashSaved("Trình duyệt hạn chế Clipboard · Đã tải xuống file context.md.");
    }
  };

  const handleDownloadAiContext = () => {
    const md = buildCurrentContextMarkdown();
    downloadAiContextMarkdown(md);
    flashSaved("Đã tải xuống file context.md chuẩn hóa cho phiên AI tiếp theo.");
  };

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      {savedToast && (
        <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-xs font-bold flex items-center gap-2">
          <Check className="w-4 h-4 shrink-0" />
          <span>{savedToast}</span>
        </div>
      )}

      {/* 1. Giao diện Sáng / Tối */}
      <section className="bg-white dark:bg-slate-900 rounded-xl p-5 sm:p-6 border border-[#DCE4EE] dark:border-slate-800 shadow-xs space-y-4 transition-colors">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E9EEF5] dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-300 flex items-center justify-center shrink-0">
              {themeMode === "dark" ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-bold text-[#172B4D] dark:text-slate-100">
                Giao Diện Hiển Thị (Light / Dark Mode)
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                Đồng bộ màu sắc toàn hệ sinh thái 4 phân hệ và biểu đồ theo lựa chọn của bạn
              </p>
            </div>
          </div>
          <span className="text-xs font-bold text-blue-600 dark:text-blue-400">
            {themeMode === "dark" ? "Đang bật Dark Mode" : "Đang bật Light Mode"}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <button
            type="button"
            data-testid="settings-theme-light"
            onClick={(e) => {
              if (themeMode === "light") return;
              setThemeMode("light", e);
              flashSaved("Đã chuyển sang Light Mode (Nền sáng mặc định).");
            }}
            className={`min-h-[48px] p-3 rounded-xl border text-left transition-all cursor-pointer flex items-center justify-between gap-3 ${
              themeMode === "light"
                ? "bg-blue-50 dark:bg-blue-950/60 border-blue-500 text-[#1E3A8A] dark:text-blue-200 shadow-xs"
                : "bg-slate-50 dark:bg-slate-800/70 border-[#DCE4EE] dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            }`}
          >
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-amber-500 shrink-0">
                <Sun className="w-4 h-4" />
              </div>
              <div>
                <p className="text-xs font-extrabold">Light Mode (Sáng)</p>
                <p className="text-[11px] opacity-80">Mặc định · Tương phản cao ban ngày</p>
              </div>
            </div>
            {themeMode === "light" && <Check className="w-4 h-4 text-blue-600 shrink-0" />}
          </button>

          <button
            type="button"
            data-testid="settings-theme-dark"
            onClick={(e) => {
              if (themeMode === "dark") return;
              setThemeMode("dark", e);
              flashSaved("Đã chuyển sang Dark Mode (Dịu mắt ban đêm).");
            }}
            className={`min-h-[48px] p-3 rounded-xl border text-left transition-all cursor-pointer flex items-center justify-between gap-3 ${
              themeMode === "dark"
                ? "bg-blue-50 dark:bg-blue-950/60 border-blue-500 text-[#1E3A8A] dark:text-blue-200 shadow-xs"
                : "bg-slate-50 dark:bg-slate-800/70 border-[#DCE4EE] dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            }`}
          >
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-slate-900 border border-slate-700 flex items-center justify-center text-amber-300 shrink-0">
                <Moon className="w-4 h-4" />
              </div>
              <div>
                <p className="text-xs font-extrabold">Dark Mode (Tối)</p>
                <p className="text-[11px] opacity-80">Nền Slate dịu mắt buổi tối</p>
              </div>
            </div>
            {themeMode === "dark" && <Check className="w-4 h-4 text-blue-400 shrink-0" />}
          </button>
        </div>
      </section>

      {/* 1b. Chế độ Xem Chi Tiết Bản Ghi (Center Peek vs Side Peek) */}
      <section
        data-testid="settings-detail-peek-mode-card"
        className="bg-white dark:bg-slate-900 rounded-xl p-5 sm:p-6 border border-[#DCE4EE] dark:border-slate-800 shadow-xs space-y-4 transition-colors"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E9EEF5] dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-300 flex items-center justify-center shrink-0">
              {(settings.detailPeekMode ?? "CENTER") === "CENTER" ? (
                <Maximize2 className="w-4 h-4" />
              ) : (
                <PanelRight className="w-4 h-4" />
              )}
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-bold text-[#172B4D] dark:text-slate-100">
                Chế Độ Xem Chi Tiết Bảng (Center / Side Peek)
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                Áp dụng khi mở chi tiết dòng trên Sổ Thu Chi, BOQ Nội Thất và Kho Vàng
              </p>
            </div>
          </div>
          <span className="text-xs font-bold text-blue-600 dark:text-blue-400">
            {(settings.detailPeekMode ?? "CENTER") === "CENTER"
              ? "Center Peek (Mặc định)"
              : "Side Peek"}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <button
            type="button"
            data-testid="settings-peek-center"
            onClick={() => {
              if ((settings.detailPeekMode ?? "CENTER") === "CENTER") return;
              updateSettings({ detailPeekMode: "CENTER" });
              flashSaved("Đã bật Center Peek (hộp thoại giữa màn hình rộng rãi).");
            }}
            className={`min-h-[48px] p-3 rounded-xl border text-left transition-all cursor-pointer flex items-center justify-between gap-3 ${
              (settings.detailPeekMode ?? "CENTER") === "CENTER"
                ? "bg-blue-50 dark:bg-blue-950/60 border-blue-500 text-[#1E3A8A] dark:text-blue-200 shadow-xs"
                : "bg-slate-50 dark:bg-slate-800/70 border-[#DCE4EE] dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            }`}
          >
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-blue-600 dark:text-blue-400 shrink-0">
                <Maximize2 className="w-4 h-4" />
              </div>
              <div>
                <p className="text-xs font-extrabold">Center Peek (Giữa màn hình)</p>
                <p className="text-[11px] opacity-80">Mặc định · Không gian rộng, dễ đọc &amp; sửa</p>
              </div>
            </div>
            {(settings.detailPeekMode ?? "CENTER") === "CENTER" && (
              <Check className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
            )}
          </button>

          <button
            type="button"
            data-testid="settings-peek-side"
            onClick={() => {
              if (settings.detailPeekMode === "SIDE") return;
              updateSettings({ detailPeekMode: "SIDE" });
              flashSaved("Đã bật Side Peek (ngăn kéo trượt bên phải).");
            }}
            className={`min-h-[48px] p-3 rounded-xl border text-left transition-all cursor-pointer flex items-center justify-between gap-3 ${
              settings.detailPeekMode === "SIDE"
                ? "bg-blue-50 dark:bg-blue-950/60 border-blue-500 text-[#1E3A8A] dark:text-blue-200 shadow-xs"
                : "bg-slate-50 dark:bg-slate-800/70 border-[#DCE4EE] dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            }`}
          >
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 shrink-0">
                <PanelRight className="w-4 h-4" />
              </div>
              <div>
                <p className="text-xs font-extrabold">Side Peek (Ngăn kéo phải)</p>
                <p className="text-[11px] opacity-80">Giữ tầm nhìn bảng bên trái để duyệt nhanh</p>
              </div>
            </div>
            {settings.detailPeekMode === "SIDE" && (
              <Check className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
            )}
          </button>
        </div>
      </section>

      {/* 2. Hồ sơ Gia đình & Tỷ lệ Quỹ Chung */}
      <form
        onSubmit={handleSaveProfile}
        className="bg-white dark:bg-slate-900 rounded-xl p-5 sm:p-6 border border-[#DCE4EE] dark:border-slate-800 shadow-xs space-y-4"
      >
        <div className="flex items-center gap-2.5 pb-3 border-b border-[#E9EEF5] dark:border-slate-800">
          <div className="w-8 h-8 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
            <Users className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm sm:text-base font-bold text-[#172B4D] dark:text-slate-100">
              Thành Viên Tổ Ấm &amp; Tỷ Lệ Quỹ Chung
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
              Tùy biến tên gọi hiển thị và tỷ lệ chia khoản chi chung hàng tháng
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
              Tên thành viên 1 (Chồng)
            </label>
            <input
              type="text"
              value={husbandName}
              onChange={(e) => setHusbandName(e.target.value)}
              className="w-full bg-slate-50 dark:bg-slate-800 border border-[#DCE4EE] dark:border-slate-700 rounded-lg px-3 py-2 text-sm font-semibold text-slate-800 dark:text-slate-100"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
              Tên thành viên 2 (Vợ)
            </label>
            <input
              type="text"
              value={wifeName}
              onChange={(e) => setWifeName(e.target.value)}
              className="w-full bg-slate-50 dark:bg-slate-800 border border-[#DCE4EE] dark:border-slate-700 rounded-lg px-3 py-2 text-sm font-semibold text-slate-800 dark:text-slate-100"
            />
          </div>
        </div>

        <div className="p-3.5 bg-slate-50 dark:bg-slate-800/70 border border-[#E9EEF5] dark:border-slate-700 rounded-xl space-y-2">
          <div className="flex items-center justify-between text-xs font-bold text-slate-700 dark:text-slate-200 tabular-nums">
            <span>Tỷ lệ chia chi tiêu chung (My Home)</span>
            <span className="text-blue-600 dark:text-blue-400">
              {husbandName}: {splitRatio}% · {wifeName}: {100 - splitRatio}%
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            step={5}
            value={splitRatio}
            onChange={(e) => setSplitRatio(parseInt(e.target.value, 10))}
            className="w-full accent-blue-600 cursor-pointer"
          />
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            className="min-h-[40px] px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer whitespace-nowrap shrink-0"
          >
            Lưu hồ sơ gia đình
          </button>
        </div>
      </form>

      {/* 3. Phiên bản & Cập nhật PWA Di động */}
      <section className="bg-white dark:bg-slate-900 rounded-xl p-5 sm:p-6 border border-[#DCE4EE] dark:border-slate-800 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E9EEF5] dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
              <Smartphone className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-bold text-[#172B4D] dark:text-slate-100">
                Phiên Bản &amp; Cập Nhật Ứng Dụng
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium tabular-nums">
                v{currentVersion} · Phát hành {currentReleaseDate} ·{" "}
                {isStandalone ? "Chế độ PWA đã cài đặt" : "Trình duyệt Web"}
              </p>
            </div>
          </div>

          <span
            className={`text-xs font-bold ${
              hasUpdate
                ? "text-blue-600 dark:text-blue-400"
                : !isOnline || pwaStatus === "OFFLINE"
                ? "text-amber-600 dark:text-amber-400"
                : pwaStatus === "ERROR"
                ? "text-rose-600 dark:text-rose-400"
                : "text-emerald-600 dark:text-emerald-400"
            }`}
          >
            {hasUpdate
              ? `Có bản mới v${latestRelease?.version}`
              : !isOnline || pwaStatus === "OFFLINE"
              ? "Đang ngoại tuyến"
              : pwaStatus === "CHECKING"
              ? "Đang kiểm tra..."
              : "Đang ở bản mới nhất"}
          </span>
        </div>

        {hasUpdate && latestRelease ? (
          <div className="p-3.5 rounded-xl bg-blue-50/90 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-800 space-y-2.5">
            <div className="flex items-start gap-2.5">
              <Sparkles className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
              <div className="space-y-1 min-w-0">
                <div className="text-xs font-extrabold text-[#1E3A8A] dark:text-blue-200">
                  Phiên bản v{latestRelease.version} đã sẵn sàng cài đặt
                </div>
                <p className="text-xs text-slate-700 dark:text-slate-300 font-medium">
                  {latestRelease.title}
                </p>
                <ul className="space-y-1 pt-0.5">
                  {latestRelease.highlights.slice(0, 3).map((item, idx) => (
                    <li
                      key={idx}
                      className="text-[11px] text-slate-600 dark:text-slate-300 flex items-start gap-1.5"
                    >
                      <span className="text-blue-600 dark:text-blue-400 font-bold">•</span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        ) : (
          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-[#E9EEF5] dark:border-slate-700 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300 font-medium">
              {!isOnline || pwaStatus === "OFFLINE" ? (
                <WifiOff className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
              ) : (
                <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
              )}
              <span>
                {errorMessage ||
                  "Ứng dụng tự kiểm tra bản mới mỗi khi bạn mở lại từ màn hình chính."}
              </span>
            </div>
            <span className="text-[11px] text-slate-500 dark:text-slate-400 font-semibold tabular-nums">
              Kiểm tra: {formatCheckTimestamp(lastCheckedAt)}
            </span>
          </div>
        )}

        <div className="flex flex-col sm:flex-row gap-2.5">
          {hasUpdate && (
            <button
              type="button"
              onClick={() => void applyUpdateNow()}
              disabled={pwaStatus === "UPDATING"}
              className="min-h-[44px] flex-1 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 active:scale-[0.99] text-white text-xs font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-75 whitespace-nowrap"
            >
              <RefreshCw
                className={`w-4 h-4 ${pwaStatus === "UPDATING" ? "animate-spin" : ""}`}
              />
              <span>
                {pwaStatus === "UPDATING" ? "Đang cài bản mới..." : "Cập nhật ngay (1 chạm)"}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={() => void checkForUpdate({ silent: false })}
            disabled={isChecking || pwaStatus === "UPDATING"}
            className="min-h-[44px] flex-1 px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 border border-[#DCE4EE] dark:border-slate-700 text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 whitespace-nowrap"
          >
            <RefreshCw
              className={`w-4 h-4 text-blue-600 dark:text-blue-400 ${
                isChecking ? "animate-spin" : ""
              }`}
            />
            <span>{isChecking ? "Đang dò bản mới..." : "Kiểm tra cập nhật"}</span>
          </button>

          <button
            type="button"
            onClick={openReleaseNotes}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-[#DCE4EE] dark:border-slate-700 text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
          >
            <FileText className="w-4 h-4 text-slate-500 dark:text-slate-400" />
            <span>Xem thay đổi</span>
          </button>
        </div>

        <div className="border-t border-[#E9EEF5] dark:border-slate-800 pt-3">
          <button
            type="button"
            onClick={() => setShowMobileUpdateGuide((prev) => !prev)}
            className="w-full flex items-center justify-between text-xs font-bold text-slate-700 dark:text-slate-300 hover:text-blue-600 dark:hover:text-blue-400 cursor-pointer py-1"
          >
            <span>
              Hướng dẫn nhận thông báo &amp; cài bản mới trên{" "}
              {platform === "ios"
                ? "iPhone / iPad"
                : platform === "android"
                ? "Android"
                : "điện thoại"}
            </span>
            {showMobileUpdateGuide ? (
              <ChevronUp className="w-4 h-4 text-slate-400" />
            ) : (
              <ChevronDown className="w-4 h-4 text-slate-400" />
            )}
          </button>

          {showMobileUpdateGuide && (
            <div className="mt-2.5 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-[#E9EEF5] dark:border-slate-700 space-y-2 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              <p>
                <strong>1. Tự động khi mở app:</strong> Mỗi lần bạn mở HOME MONI từ biểu tượng màn
                hình chính (hoặc quay lại từ đa nhiệm), ứng dụng âm thầm đối chiếu phiên bản mới
                nhất trên máy chủ.
              </p>
              <p>
                <strong>2. Cài đặt 1 chạm không mất dữ liệu:</strong> Khi có bản mới, thanh thông báo
                xanh xuất hiện ngay phía trên. Chạm <strong>Cập nhật ngay</strong> để nạp giao diện
                mới trong 1 giây — toàn bộ giao dịch &amp; mã PIN trong máy được giữ nguyên.
              </p>
              <p>
                <strong>3. Mẹo riêng trên iPhone (iOS Safari PWA):</strong> Nếu để app chạy ngầm
                nhiều ngày mà chưa thấy nhắc, bạn chỉ cần vào <strong>Cài đặt → Kiểm tra cập
                nhật</strong> hoặc vuốt đóng hẳn cửa sổ app rồi mở lại là nhận ngay.
              </p>
            </div>
          )}
        </div>
      </section>

      {/* 4. Xuất Ngữ Cảnh AI (context.md) */}
      <section
        data-testid="settings-ai-context-card"
        className="bg-white dark:bg-slate-900 rounded-xl p-5 sm:p-6 border border-[#DCE4EE] dark:border-slate-800 shadow-xs space-y-4"
      >
        <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-[#E9EEF5] dark:border-slate-800">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-300 flex items-center justify-center shrink-0">
              <FileText className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-bold text-[#172B4D] dark:text-slate-100">
                Xuất Ngữ Cảnh AI (context.md)
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                Đóng gói toàn bộ ví, danh mục, dòng tiền tháng và hồ sơ khoản vay SKYONE để nạp cho
                AI ở phiên sau
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-semibold text-slate-600 dark:text-slate-300 tabular-nums">
          <span>{accounts.length} ví &amp; thẻ</span>
          <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
            ·
          </span>
          <span>{categories.filter((c) => !c.isHidden).length} danh mục đang dùng</span>
          <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
            ·
          </span>
          <span>{transactions.length} giao dịch</span>
          <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
            ·
          </span>
          <span>{recurringRules.length} khoản định kỳ</span>
          <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
            ·
          </span>
          <span className="text-indigo-600 dark:text-indigo-400">
            {skyoneLoan.unitCode ? `SKYONE ${skyoneLoan.unitCode}` : "SKYONE LOAN"} (
            {skyoneLoan.paidRecords.filter((r) => r.isVerified).length} kỳ xác thực)
          </span>
        </div>

        <label className="flex items-start gap-2.5 p-3 rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-[#E9EEF5] dark:border-slate-700 cursor-pointer">
          <input
            type="checkbox"
            data-testid="settings-context-mask-toggle"
            checked={maskContextSensitive}
            onChange={(e) => setMaskContextSensitive(e.target.checked)}
            className="mt-0.5 w-4 h-4 rounded accent-blue-600 shrink-0 cursor-pointer"
          />
          <div className="min-w-0">
            <span className="block text-xs font-bold text-slate-800 dark:text-slate-100">
              Ẩn danh thông tin nhạy cảm khi xuất
            </span>
            <span className="block text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              Giữ nguyên các thông số tài chính và mốc ngày; ẩn họ tên cá nhân và che số tài khoản
              dạng ****XXXX.
            </span>
          </div>
        </label>

        <div className="flex flex-col sm:flex-row gap-2.5">
          <button
            type="button"
            data-testid="settings-copy-ai-context-btn"
            onClick={() => void handleCopyAiContext()}
            className="flex-1 min-h-[40px] py-2.5 px-4 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold transition-colors flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
          >
            <Copy className="w-4 h-4 shrink-0" />
            <span>Sao chép Context AI</span>
          </button>

          <button
            type="button"
            data-testid="settings-download-ai-context-btn"
            onClick={handleDownloadAiContext}
            className="flex-1 min-h-[40px] py-2.5 px-4 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 border border-[#DCE4EE] dark:border-slate-700 rounded-lg text-xs font-bold transition-colors flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
          >
            <Download className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
            <span>Tải file context.md</span>
          </button>
        </div>

        <p className="text-[11px] text-slate-500 dark:text-slate-400">
          Mẹo: Dán nội dung vừa sao chép vào đầu cuộc hội thoại mới hoặc đính kèm file{" "}
          <code className="font-mono text-slate-700 dark:text-slate-300">context.md</code> (kết
          hợp tra cứu schema tại{" "}
          <code className="font-mono text-slate-700 dark:text-slate-300">system_context.ts</code>)
          để AI nắm chính xác số dư và chiến lược SKYONE.
        </p>
      </section>

      {/* 5. Sao lưu / Phục hồi JSON & Đặt lại sổ trống */}
      <section className="bg-white dark:bg-slate-900 rounded-xl p-5 sm:p-6 border border-[#DCE4EE] dark:border-slate-800 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row gap-3">
          <button
            type="button"
            onClick={onOpenBackupModal}
            className="flex-1 min-h-[44px] py-2.5 px-4 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-lg text-xs font-bold transition-colors flex items-center justify-center gap-2 cursor-pointer"
          >
            <Download className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
            <span>Sao lưu / Phục hồi &amp; Gộp JSON</span>
          </button>

          <button
            type="button"
            onClick={onOpenResetConfirm}
            className="flex-1 min-h-[44px] py-2.5 px-4 bg-rose-50 dark:bg-rose-950/60 hover:bg-rose-100 dark:hover:bg-rose-900/60 text-rose-700 dark:text-rose-300 rounded-lg text-xs font-bold transition-colors flex items-center justify-center gap-2 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
            <span>Đặt lại sổ trống cục bộ</span>
          </button>
        </div>

        <div className="pt-3 border-t border-[#E9EEF5] dark:border-slate-800 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold text-slate-600 dark:text-slate-300 tabular-nums">
            <span className="inline-flex items-center gap-1.5">
              <HardDrive className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <span>
                Dung lượng trình duyệt:{" "}
                {storageQuota.supported
                  ? `${formatBytesHuman(storageQuota.usageBytes)} / ${formatBytesHuman(
                      storageQuota.quotaBytes
                    )} (${storageQuota.usagePercent}%)`
                  : "Đang hoạt động bình thường"}
              </span>
            </span>

            <div className="flex items-center gap-2">
              <span
                className={
                  outboxStats.failed > 0 || outboxStats.pausedSchemaMismatch > 0
                    ? "text-rose-600 dark:text-rose-400 font-bold"
                    : outboxStats.pending > 0
                    ? "text-amber-600 dark:text-amber-400 font-bold"
                    : "text-emerald-600 dark:text-emerald-400"
                }
              >
                Hàng đợi Outbox: {outboxStats.pending} chờ · {outboxStats.failed} lỗi
              </span>
              {(outboxStats.pending > 0 || outboxStats.failed > 0) && (
                <button
                  type="button"
                  onClick={() => openSystemHub("data_admin")}
                  className="text-blue-600 dark:text-blue-400 hover:underline font-bold cursor-pointer"
                >
                  Kiểm tra
                </button>
              )}
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-[#E9EEF5] dark:border-slate-700 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs font-bold text-slate-800 dark:text-slate-100">
                  Kiểm tra &amp; Dọn bộ nhớ rác an toàn
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Chỉ dọn ảnh nghiệm thu mồ côi, file 3D GLB không còn dùng, khóa V1–V3 cũ và nhật
                  ký tạm ẩn quá hạn. Không chạm vào sổ thu chi hoặc Outbox.
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  data-testid="settings-compaction-scan-btn"
                  disabled={isScanningCompaction || isRunningCompaction}
                  onClick={() => void handleInspectCompaction()}
                  className="min-h-[38px] px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-[#DCE4EE] dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer disabled:opacity-60 whitespace-nowrap"
                >
                  {isScanningCompaction ? "Đang quét..." : "Quét bộ nhớ"}
                </button>
                {compactionReport && compactionReport.totalCandidates > 0 && (
                  <button
                    type="button"
                    data-testid="settings-compaction-run-btn"
                    disabled={isRunningCompaction}
                    onClick={() => void handleRunCompaction()}
                    className="min-h-[38px] px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer disabled:opacity-60 whitespace-nowrap"
                  >
                    {isRunningCompaction
                      ? "Đang dọn..."
                      : `Dọn ${compactionReport.totalCandidates} mục (${formatBytesHuman(
                          compactionReport.totalReclaimableBytes
                        )})`}
                  </button>
                )}
              </div>
            </div>

            {compactionReport && (
              <div
                data-testid="settings-compaction-report"
                className="text-[11px] text-slate-600 dark:text-slate-300 flex flex-wrap items-center gap-x-2.5 gap-y-1 tabular-nums pt-1 border-t border-[#E9EEF5] dark:border-slate-700"
              >
                <span>
                  Ảnh mồ côi: <strong>{compactionReport.orphanPhotoCount}</strong> (giữ{" "}
                  {compactionReport.activePhotoCount})
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  GLB thừa: <strong>{compactionReport.orphanGlbCount}</strong> (giữ{" "}
                  {compactionReport.activeGlbCount})
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  Khóa cũ / hết hạn:{" "}
                  <strong>
                    {compactionReport.legacyKeyCount + compactionReport.expiredSnoozeCount}
                  </strong>
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-bold text-blue-600 dark:text-blue-400">
                  Có thể giải phóng: {formatBytesHuman(compactionReport.totalReclaimableBytes)}
                </span>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
            <Shield className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
            <span>
              Mọi dữ liệu giao dịch và số dư được kiểm toán Event Sourcing trên thiết bị của{" "}
              {settings.husbandName} &amp; {settings.wifeName}.
            </span>
          </div>
        </div>
      </section>
    </div>
  );
}
