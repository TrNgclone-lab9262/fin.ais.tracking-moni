"use client";

import React, { useState, useRef, useEffect } from "react";
import {
  X,
  Download,
  Upload,
  CheckCircle2,
  AlertCircle,
  FileJson,
  FileSpreadsheet,
  ShieldCheck,
  RotateCcw,
  Copy,
  GitMerge,
  ClipboardPaste,
  Check,
  FileText,
  Lock,
  Unlock,
  Eye,
  EyeOff,
} from "lucide-react";
import { useFinance } from "@/context/FinanceContext";
import { useActiveTasks } from "@/context/ActiveTaskContext";
import { MergeDiffPreview, StoredAppStateV3 } from "@/lib/storage";
import {
  EncryptedBackupEnvelope,
  MIN_BACKUP_PASSPHRASE_LENGTH,
  decryptBackupJson,
  encryptBackupJson,
  tryDetectEncryptedBackupText,
} from "@/lib/backupCrypto";
import { StepUpAuthModal } from "@/components/auth/StepUpAuthModal";
import { MotionDialog } from "@/components/common/MotionPrimitives";

interface ExportImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenResetDemo: () => void;
  onOpenPdfReport?: () => void;
}

export function ExportImportModal({
  isOpen,
  onClose,
  onOpenResetDemo,
  onOpenPdfReport,
}: ExportImportModalProps) {
  const {
    transactions,
    categories,
    selectedMonth,
    settings,
    hasPasscodeProtection,
    exportBackup,
    exportCsvReport,
    getSyncBundleJson,
    previewSyncBundle,
    importSyncBundle,
  } = useFinance();
  const { startTask, finishTask } = useActiveTasks();

  const [activeTab, setActiveTab] = useState<"EXPORT" | "IMPORT">("EXPORT");
  const [importStatus, setImportStatus] = useState<{
    type: "idle" | "loading" | "success" | "error";
    message?: string;
  }>({ type: "idle" });

  // Encrypted Export state
  const [encryptOnExport, setEncryptOnExport] = useState(false);
  const [exportPassphrase, setExportPassphrase] = useState("");
  const [exportPassphraseConfirm, setExportPassphraseConfirm] = useState("");
  const [showExportPassphrase, setShowExportPassphrase] = useState(false);
  const [exportStatus, setExportStatus] = useState<{
    type: "idle" | "success" | "error";
    message?: string;
  }>({ type: "idle" });
  const [isEncryptingExport, setIsEncryptingExport] = useState(false);

  // Couple Sync Export copy state
  const [copiedBundle, setCopiedBundle] = useState(false);
  const [manualBundlePreview, setManualBundlePreview] = useState<string | null>(null);

  // Couple Sync Import + Smart Merge + Decrypt state
  const [pastedText, setPastedText] = useState("");
  const [pendingEncryptedBundle, setPendingEncryptedBundle] = useState<{
    envelope: EncryptedBackupEnvelope;
    sourceLabel: string;
  } | null>(null);
  const [decryptPassphrase, setDecryptPassphrase] = useState("");
  const [showDecryptPassphrase, setShowDecryptPassphrase] = useState(false);
  const [isDecryptingImport, setIsDecryptingImport] = useState(false);

  const [parsedCandidate, setParsedCandidate] = useState<{
    preview: MergeDiffPreview;
    parsedState: StoredAppStateV3;
    sourceLabel: string;
  } | null>(null);
  const [importMode, setImportMode] = useState<"MERGE" | "REPLACE">("MERGE");
  const [keepLocalSecurity, setKeepLocalSecurity] = useState(true);
  const [isReplaceStepUpOpen, setIsReplaceStepUpOpen] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const resetImportState = () => {
    setImportStatus({ type: "idle" });
    setParsedCandidate(null);
    setPendingEncryptedBundle(null);
    setDecryptPassphrase("");
    setPastedText("");
  };

  const validateExportPassphrase = (): string | null => {
    if (!encryptOnExport) return null;
    if (exportPassphrase.length < MIN_BACKUP_PASSPHRASE_LENGTH) {
      return `Mật khẩu mã hóa cần ít nhất ${MIN_BACKUP_PASSPHRASE_LENGTH} ký tự.`;
    }
    if (exportPassphrase !== exportPassphraseConfirm) {
      return "Mật khẩu xác nhận không khớp.";
    }
    return null;
  };

  const buildExportJsonPayload = async (): Promise<{
    ok: boolean;
    jsonText?: string;
    isEncrypted: boolean;
  }> => {
    if (!encryptOnExport) {
      return { ok: true, jsonText: getSyncBundleJson(), isEncrypted: false };
    }
    const validationError = validateExportPassphrase();
    if (validationError) {
      setExportStatus({ type: "error", message: validationError });
      return { ok: false, isEncrypted: true };
    }

    setIsEncryptingExport(true);
    startTask("backup-encrypt", "Đang mã hóa tệp sao lưu AES-256-GCM…", "neutral");
    try {
      const encrypted = await encryptBackupJson(getSyncBundleJson(), exportPassphrase);
      if (!encrypted.ok) {
        setExportStatus({ type: "error", message: encrypted.error });
        return { ok: false, isEncrypted: true };
      }
      return { ok: true, jsonText: encrypted.jsonText, isEncrypted: true };
    } finally {
      setIsEncryptingExport(false);
      finishTask("backup-encrypt");
    }
  };

  const handleExport = async () => {
    setExportStatus({ type: "idle" });
    if (!encryptOnExport) {
      exportBackup();
      return;
    }

    const res = await buildExportJsonPayload();
    if (!res.ok || !res.jsonText) return;

    const blob = new Blob([res.jsonText], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const todayIso = new Date().toISOString().slice(0, 10);
    const link = document.createElement("a");
    link.href = url;
    link.download = `homemoni_backup_encrypted_${todayIso}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    setExportStatus({
      type: "success",
      message: `Đã tải xuống tệp sao lưu mã hóa AES-256-GCM (homemoni_backup_encrypted_${todayIso}.json).`,
    });
  };

  const handleCopySyncBundle = async () => {
    setExportStatus({ type: "idle" });
    const built = await buildExportJsonPayload();
    if (!built.ok || !built.jsonText) return;

    const bundleJson = built.jsonText;
    try {
      await navigator.clipboard.writeText(bundleJson);
      setCopiedBundle(true);
      setManualBundlePreview(null);
      if (built.isEncrypted) {
        setExportStatus({
          type: "success",
          message: "Đã sao chép gói đồng bộ đã mã hóa AES-256-GCM vào Clipboard.",
        });
      }
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => {
        setCopiedBundle(false);
        copyTimerRef.current = null;
      }, 3000);
    } catch {
      setManualBundlePreview(bundleJson);
    }
  };

  const applyPlainPreview = (plainText: string, sourceLabel: string) => {
    const res = previewSyncBundle(plainText);
    if (!res.success || !res.preview || !res.parsedState) {
      setParsedCandidate(null);
      setImportStatus({
        type: "error",
        message: res.error || "Nội dung gói đồng bộ không đúng định dạng HOME MONI.",
      });
      return;
    }

    setParsedCandidate({
      preview: res.preview,
      parsedState: res.parsedState,
      sourceLabel,
    });
    setPendingEncryptedBundle(null);
    setDecryptPassphrase("");
    setImportStatus({ type: "idle" });
  };

  const inspectIncomingText = (rawText: string, sourceLabel: string) => {
    if (!rawText.trim()) {
      setImportStatus({
        type: "error",
        message: "Vui lòng chọn file JSON hoặc dán nội dung gói đồng bộ.",
      });
      setParsedCandidate(null);
      setPendingEncryptedBundle(null);
      return;
    }

    const encryptedCheck = tryDetectEncryptedBackupText(rawText);
    if (encryptedCheck.isEncrypted) {
      setParsedCandidate(null);
      if (!encryptedCheck.envelope) {
        setPendingEncryptedBundle(null);
        setImportStatus({
          type: "error",
          message:
            encryptedCheck.parseError || "Cấu trúc gói sao lưu mã hóa không hợp lệ.",
        });
        return;
      }
      setPendingEncryptedBundle({
        envelope: encryptedCheck.envelope,
        sourceLabel,
      });
      setDecryptPassphrase("");
      setImportStatus({ type: "idle" });
      return;
    }

    applyPlainPreview(rawText, sourceLabel);
  };

  const handleDecryptPendingBundle = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!pendingEncryptedBundle) return;

    setIsDecryptingImport(true);
    setImportStatus({ type: "loading", message: "Đang giải mã gói sao lưu..." });
    startTask("backup-decrypt", "Đang giải mã gói sao lưu…", "neutral");
    try {
      const decrypted = await decryptBackupJson(
        pendingEncryptedBundle.envelope,
        decryptPassphrase
      );
      if (!decrypted.ok) {
        setImportStatus({ type: "error", message: decrypted.error });
        return;
      }
      applyPlainPreview(
        decrypted.plainJson,
        `${pendingEncryptedBundle.sourceLabel} (Đã giải mã)`
      );
    } finally {
      setIsDecryptingImport(false);
      finishTask("backup-decrypt");
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setImportStatus({ type: "loading", message: "Đang kiểm tra gói dữ liệu..." });
    startTask("backup-read", "Đang đọc tệp sao lưu JSON…", "neutral");

    try {
      const text = await file.text();
      inspectIncomingText(text, file.name);
    } catch {
      setImportStatus({
        type: "error",
        message: "Có lỗi xảy ra khi đọc file JSON.",
      });
    } finally {
      finishTask("backup-read");
    }

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const executeApplyImport = () => {
    if (!parsedCandidate) return;
    try {
      const res = importSyncBundle(parsedCandidate.parsedState, {
        mode: importMode,
        keepLocalSecurity,
      });
      if (res.success) {
        const d = res.diff;
        const mortgageDelta =
          d.newMortgagePaidRecords + d.newMortgagePrepayments + d.newMortgageRateAdjustments;
        const mortgageSuffix =
          mortgageDelta > 0 ? `, ${mortgageDelta} cập nhật vay SKYONE` : "";
        const summaryMsg =
          importMode === "MERGE"
            ? `Hợp nhất thành công! Đã thêm ${d.newTransactions} giao dịch, ${d.newAccounts} ví, ${d.newBudgets} ngân sách, ${d.newGoals} mục tiêu mới${mortgageSuffix} và tính lại số dư chuẩn.`
            : "Đã khôi phục toàn bộ dữ liệu thay thế bản hiện tại và tính lại số dư chuẩn.";
        setImportStatus({ type: "success", message: summaryMsg });
        setParsedCandidate(null);
        setPendingEncryptedBundle(null);
        setDecryptPassphrase("");
        setPastedText("");
      } else {
        setImportStatus({
          type: "error",
          message:
            "Không thể áp dụng gói đồng bộ vào dữ liệu hiện tại. Vui lòng kiểm tra lại tệp JSON.",
        });
      }
    } catch (err) {
      setImportStatus({
        type: "error",
        message:
          err instanceof Error
            ? err.message
            : "Đã xảy ra lỗi khi hợp nhất dữ liệu đồng bộ.",
      });
    }
  };

  const handleConfirmImport = () => {
    if (!parsedCandidate) return;
    if (
      importMode === "REPLACE" &&
      settings.requireAuthForDangerActions &&
      hasPasscodeProtection
    ) {
      setIsReplaceStepUpOpen(true);
      return;
    }
    executeApplyImport();
  };

  return (
    <>
      <MotionDialog
        isOpen={isOpen}
        onClose={onClose}
        ariaLabel="Sao lưu và Đồng bộ 2 máy"
        zIndexClass="z-[55]"
        backdropClassName="bg-black/60 backdrop-blur-xs"
        panelClassName="w-full max-w-lg max-h-[90dvh] bg-white dark:bg-slate-900 rounded-xl shadow-2xl overflow-hidden border border-[#DCE4EE] dark:border-slate-800 flex flex-col"
      >
        {/* Header */}
        <div className="px-5 sm:px-6 py-4 border-b border-[#E9EEF5] dark:border-slate-800 flex items-center justify-between bg-slate-50/50 dark:bg-slate-800/50 shrink-0">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-indigo-50 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
              <FileJson className="w-4 h-4" />
            </div>
            <h2 className="text-base sm:text-lg font-bold text-slate-800 dark:text-slate-100">
              Sao lưu &amp; Đồng bộ 2 máy
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="w-8 h-8 rounded-md bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-500 dark:text-slate-400 flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tab switch */}
        <div className="p-3 border-b border-[#E9EEF5] dark:border-slate-800 bg-slate-50/30 dark:bg-slate-800/30 flex gap-2 shrink-0">
          <button
            type="button"
            data-testid="backup-tab-export"
            onClick={() => {
              setActiveTab("EXPORT");
              setImportStatus({ type: "idle" });
              setExportStatus({ type: "idle" });
            }}
            className={`flex-1 py-2 text-xs sm:text-sm font-bold rounded-md transition-all flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap ${
              activeTab === "EXPORT"
                ? "bg-white dark:bg-slate-800 text-blue-600 dark:text-blue-400 shadow-xs border border-[#DCE4EE] dark:border-slate-700"
                : "text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
            }`}
          >
            <Download className="w-4 h-4" />
            Xuất / Chia sẻ gói
          </button>
          <button
            type="button"
            data-testid="backup-tab-import"
            onClick={() => {
              setActiveTab("IMPORT");
              setImportStatus({ type: "idle" });
              setExportStatus({ type: "idle" });
            }}
            className={`flex-1 py-2 text-xs sm:text-sm font-bold rounded-md transition-all flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap ${
              activeTab === "IMPORT"
                ? "bg-white dark:bg-slate-800 text-blue-600 dark:text-blue-400 shadow-xs border border-[#DCE4EE] dark:border-slate-700"
                : "text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
            }`}
          >
            <GitMerge className="w-4 h-4" />
            Nhập / Hợp nhất 2 máy
          </button>
        </div>

        {/* Body */}
        <div className="p-5 sm:p-6 overflow-y-auto flex-1">
          {activeTab === "EXPORT" ? (
            <div className="space-y-4">
              <div className="p-3.5 rounded-lg bg-blue-50/70 dark:bg-blue-500/15 border border-blue-100 dark:border-blue-500/30 flex items-start gap-3">
                <ShieldCheck className="w-5 h-5 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
                <div className="text-xs text-blue-900 dark:text-blue-200 leading-relaxed">
                  Xuất tệp JSON hoặc sao chép nhanh <strong>Gói đồng bộ 2 máy</strong> để gửi qua
                  Zalo/AirDrop cho vợ hoặc chồng hợp nhất giao dịch mà không ghi đè dữ liệu máy
                  kia.
                </div>
              </div>

              {/* Tóm tắt data */}
              <div className="grid grid-cols-2 gap-3 p-3.5 rounded-lg bg-slate-50 dark:bg-slate-800/80 border border-[#E9EEF5] dark:border-slate-700 text-xs">
                <div>
                  <span className="text-slate-400 dark:text-slate-400 font-medium">
                    Tổng giao dịch:
                  </span>
                  <p className="text-sm font-bold text-slate-800 dark:text-slate-100 mt-0.5 tabular-nums">
                    {transactions.length} bản ghi
                  </p>
                </div>
                <div>
                  <span className="text-slate-400 dark:text-slate-400 font-medium">
                    Danh mục cấu hình:
                  </span>
                  <p className="text-sm font-bold text-slate-800 dark:text-slate-100 mt-0.5 tabular-nums">
                    {categories.length} danh mục
                  </p>
                </div>
              </div>

              {/* Tùy chọn mã hóa mật khẩu AES-256-GCM */}
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-[#DCE4EE] dark:border-slate-700 space-y-3">
                <label className="flex items-start gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    data-testid="export-encrypt-toggle"
                    checked={encryptOnExport}
                    onChange={(e) => {
                      setEncryptOnExport(e.target.checked);
                      setExportStatus({ type: "idle" });
                      setManualBundlePreview(null);
                    }}
                    className="w-4 h-4 mt-0.5 accent-blue-600 rounded shrink-0 cursor-pointer"
                  />
                  <div className="min-w-0">
                    <span className="text-xs font-bold text-slate-800 dark:text-slate-100 inline-flex items-center gap-1.5">
                      <Lock className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
                      Mã hóa file sao lưu bằng mật khẩu (AES-256-GCM)
                    </span>
                    <span className="block text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                      Bảo vệ toàn bộ số dư, tài khoản &amp; danh mục trước khi gửi qua mạng. Mật khẩu
                      không được lưu lại trên máy.
                    </span>
                  </div>
                </label>

                {encryptOnExport && (
                  <div className="space-y-2.5 pt-2 border-t border-[#E9EEF5] dark:border-slate-700">
                    <div className="relative">
                      <label
                        htmlFor="export-encrypt-passphrase-input"
                        className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1"
                      >
                        Mật khẩu bảo vệ (tối thiểu {MIN_BACKUP_PASSPHRASE_LENGTH} ký tự)
                      </label>
                      <div className="relative">
                        <input
                          id="export-encrypt-passphrase-input"
                          data-testid="export-encrypt-passphrase"
                          type={showExportPassphrase ? "text" : "password"}
                          value={exportPassphrase}
                          onChange={(e) => {
                            setExportPassphrase(e.target.value);
                            setExportStatus({ type: "idle" });
                          }}
                          placeholder="Nhập mật khẩu mã hóa…"
                          autoComplete="new-password"
                          className="w-full pr-10 pl-3 py-2 rounded-lg bg-white dark:bg-slate-900 border border-[#DCE4EE] dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-100 outline-none focus:border-blue-600"
                        />
                        <button
                          type="button"
                          onClick={() => setShowExportPassphrase((prev) => !prev)}
                          aria-label={showExportPassphrase ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                          className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                        >
                          {showExportPassphrase ? (
                            <EyeOff className="w-4 h-4" />
                          ) : (
                            <Eye className="w-4 h-4" />
                          )}
                        </button>
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="export-encrypt-confirm-input"
                        className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1"
                      >
                        Nhập lại mật khẩu xác nhận
                      </label>
                      <input
                        id="export-encrypt-confirm-input"
                        data-testid="export-encrypt-confirm"
                        type={showExportPassphrase ? "text" : "password"}
                        value={exportPassphraseConfirm}
                        onChange={(e) => {
                          setExportPassphraseConfirm(e.target.value);
                          setExportStatus({ type: "idle" });
                        }}
                        placeholder="Nhập lại mật khẩu để tránh gõ nhầm…"
                        autoComplete="new-password"
                        className="w-full px-3 py-2 rounded-lg bg-white dark:bg-slate-900 border border-[#DCE4EE] dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-100 outline-none focus:border-blue-600"
                      />
                    </div>
                  </div>
                )}
              </div>

              {exportStatus.type === "error" && (
                <div
                  data-testid="export-encrypt-error"
                  className="p-3 bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/30 text-rose-800 dark:text-rose-300 text-xs font-semibold rounded-lg flex items-start gap-2"
                >
                  <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                  <span>{exportStatus.message}</span>
                </div>
              )}

              {exportStatus.type === "success" && (
                <div
                  data-testid="export-encrypt-success"
                  className="p-3 bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/30 text-emerald-800 dark:text-emerald-300 text-xs font-semibold rounded-lg flex items-start gap-2"
                >
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                  <span>{exportStatus.message}</span>
                </div>
              )}

              <div className="space-y-2.5">
                <button
                  type="button"
                  data-testid="export-copy-bundle-btn"
                  disabled={isEncryptingExport}
                  onClick={() => void handleCopySyncBundle()}
                  className="w-full py-3 px-4 bg-[#1E3A8A] hover:bg-blue-900 disabled:opacity-60 text-white font-bold text-sm rounded-lg transition-all shadow-xs flex items-center justify-center gap-2 active:scale-[0.99] cursor-pointer"
                >
                  {copiedBundle ? (
                    <>
                      <Check className="w-4 h-4 text-emerald-300" />
                      <span>Đã sao chép gói đồng bộ vào Clipboard!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4" />
                      <span>
                        {encryptOnExport
                          ? "Sao chép gói đồng bộ mã hóa (AES-256-GCM)"
                          : "Sao chép gói đồng bộ 2 máy (gửi Zalo/Tin nhắn)"}
                      </span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  data-testid="export-download-json-btn"
                  disabled={isEncryptingExport}
                  onClick={() => void handleExport()}
                  className="w-full py-2.5 px-4 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-bold text-xs sm:text-sm rounded-lg transition-all shadow-xs flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>
                    {encryptOnExport
                      ? "Tải file sao lưu mã hóa (.json)"
                      : "Tải file sao lưu JSON về máy (.json)"}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={exportCsvReport}
                  className="w-full py-2.5 px-4 bg-emerald-50 dark:bg-emerald-500/15 hover:bg-emerald-100 dark:hover:bg-emerald-500/25 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/30 font-bold text-xs sm:text-sm rounded-lg transition-all flex items-center justify-center gap-2 cursor-pointer"
                >
                  <FileSpreadsheet className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  <span>
                    Xuất báo cáo Excel / CSV ({selectedMonth === "ALL" ? "Tất cả" : selectedMonth})
                  </span>
                </button>

                {onOpenPdfReport && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenPdfReport();
                    }}
                    data-testid="export-modal-pdf-btn"
                    className="w-full py-2.5 px-4 bg-indigo-50 dark:bg-indigo-500/15 hover:bg-indigo-100 dark:hover:bg-indigo-500/25 text-indigo-800 dark:text-indigo-200 border border-indigo-200 dark:border-indigo-500/30 font-bold text-xs sm:text-sm rounded-lg transition-all flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <FileText className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                    <span>Xem trước &amp; Xuất báo cáo PDF tháng (A4)</span>
                  </button>
                )}
              </div>

              {manualBundlePreview && (
                <div className="space-y-1.5 pt-2">
                  <p className="text-[11px] font-bold text-amber-700 dark:text-amber-400">
                    Trình duyệt chặn tự động sao chép — chạm giữ để chọn toàn bộ mã bên dưới:
                  </p>
                  <textarea
                    readOnly
                    value={manualBundlePreview}
                    onFocus={(e) => e.target.select()}
                    rows={4}
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-[#DCE4EE] dark:border-slate-700 rounded-lg p-2.5 text-[11px] font-mono text-slate-700 dark:text-slate-200"
                  />
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              {pendingEncryptedBundle ? (
                <form
                  onSubmit={(e) => void handleDecryptPendingBundle(e)}
                  data-testid="import-decrypt-card"
                  className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-[#DCE4EE] dark:border-slate-700 space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2.5">
                      <div className="w-8 h-8 rounded-lg bg-blue-50 dark:bg-blue-500/15 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                        <Lock className="w-4 h-4" />
                      </div>
                      <div>
                        <p className="text-xs font-extrabold text-slate-800 dark:text-slate-100">
                          Tệp sao lưu đã được mã hóa
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                          {pendingEncryptedBundle.sourceLabel} ·{" "}
                          {pendingEncryptedBundle.envelope.cipher} ·{" "}
                          {pendingEncryptedBundle.envelope.iterations.toLocaleString("vi-VN")} vòng
                          PBKDF2
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={resetImportState}
                      className="text-[11px] font-bold text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 underline cursor-pointer shrink-0"
                    >
                      Chọn gói khác
                    </button>
                  </div>

                  <div>
                    <label
                      htmlFor="import-decrypt-passphrase-input"
                      className="block text-[11px] font-bold text-slate-700 dark:text-slate-200 mb-1"
                    >
                      Nhập mật khẩu giải mã để xem trước Diff:
                    </label>
                    <div className="relative">
                      <input
                        id="import-decrypt-passphrase-input"
                        data-testid="import-decrypt-passphrase"
                        type={showDecryptPassphrase ? "text" : "password"}
                        value={decryptPassphrase}
                        onChange={(e) => {
                          setDecryptPassphrase(e.target.value);
                          if (importStatus.type === "error") {
                            setImportStatus({ type: "idle" });
                          }
                        }}
                        placeholder="Nhập mật khẩu bảo vệ tệp sao lưu…"
                        autoComplete="current-password"
                        className="w-full pr-10 pl-3 py-2.5 rounded-lg bg-white dark:bg-slate-900 border border-[#DCE4EE] dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-100 outline-none focus:border-blue-600"
                      />
                      <button
                        type="button"
                        onClick={() => setShowDecryptPassphrase((prev) => !prev)}
                        aria-label={showDecryptPassphrase ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                        className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                      >
                        {showDecryptPassphrase ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={resetImportState}
                      className="px-4 py-2.5 rounded-lg bg-white dark:bg-slate-900 border border-[#DCE4EE] dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold cursor-pointer"
                    >
                      Hủy
                    </button>
                    <button
                      type="submit"
                      data-testid="import-decrypt-submit"
                      disabled={isDecryptingImport || !decryptPassphrase}
                      className="flex-1 min-h-[42px] py-2.5 px-4 rounded-lg bg-[#1E3A8A] hover:bg-blue-900 disabled:opacity-50 text-white text-xs font-extrabold flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Unlock className="w-4 h-4" />
                      <span>
                        {isDecryptingImport ? "Đang giải mã..." : "Giải mã & Xem trước Diff"}
                      </span>
                    </button>
                  </div>
                </form>
              ) : !parsedCandidate ? (
                <>
                  {/* 1. Upload file */}
                  <div className="border-2 border-dashed border-[#DCE4EE] dark:border-slate-700 hover:border-blue-400 dark:hover:border-blue-500 rounded-xl p-4 text-center transition-colors bg-slate-50/50 dark:bg-slate-800/50">
                    <Upload className="w-7 h-7 text-slate-400 mx-auto mb-1.5" />
                    <p className="text-xs sm:text-sm font-bold text-slate-700 dark:text-slate-200">
                      Chọn tệp JSON sao lưu từ máy khác (hỗ trợ cả bản thường &amp; bản mã hóa)
                    </p>
                    <input
                      type="file"
                      ref={fileInputRef}
                      accept=".json,application/json"
                      onChange={(e) => void handleFileChange(e)}
                      className="hidden"
                      id="json-file-input"
                    />
                    <label
                      htmlFor="json-file-input"
                      className="mt-2.5 inline-flex items-center gap-2 px-4 py-2 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-[#DCE4EE] dark:border-slate-600 text-slate-700 dark:text-slate-200 font-semibold text-xs rounded-lg shadow-xs cursor-pointer transition-colors"
                    >
                      Duyệt file .json...
                    </label>
                  </div>

                  {/* 2. Paste sync bundle text */}
                  <div className="space-y-2">
                    <label
                      htmlFor="sync-bundle-paste"
                      className="flex items-center gap-1.5 text-xs font-bold text-slate-700 dark:text-slate-200"
                    >
                      <ClipboardPaste className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                      <span>Hoặc dán chuỗi gói đồng bộ nhận từ máy vợ/chồng:</span>
                    </label>
                    <textarea
                      id="sync-bundle-paste"
                      data-testid="import-bundle-paste"
                      value={pastedText}
                      onChange={(e) => setPastedText(e.target.value)}
                      rows={4}
                      placeholder='Dán nội dung JSON đồng bộ {"version":"4.0",...} hoặc gói mã hóa AES-256-GCM vào đây'
                      className="w-full bg-slate-50 dark:bg-slate-800 border border-[#DCE4EE] dark:border-slate-700 rounded-lg p-3 text-xs font-mono text-slate-800 dark:text-slate-100 outline-none focus:border-blue-600"
                    />
                    <button
                      type="button"
                      data-testid="import-inspect-paste-btn"
                      onClick={() => inspectIncomingText(pastedText, "Nội dung dán trực tiếp")}
                      disabled={!pastedText.trim()}
                      className="w-full min-h-[42px] py-2 px-4 rounded-lg bg-[#1E3A8A] hover:bg-blue-900 disabled:opacity-50 text-white text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <GitMerge className="w-4 h-4" />
                      <span>Kiểm tra &amp; Xem trước thay đổi</span>
                    </button>
                  </div>
                </>
              ) : (
                <div className="space-y-4" data-testid="import-preview-card">
                  <div className="p-3.5 rounded-xl bg-blue-50 dark:bg-blue-500/15 border border-blue-200 dark:border-blue-500/30 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-extrabold text-[#1E3A8A] dark:text-blue-300">
                        Xem trước gói: {parsedCandidate.sourceLabel}
                      </span>
                      <button
                        type="button"
                        onClick={resetImportState}
                        className="text-[11px] font-bold text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 underline cursor-pointer"
                      >
                        Chọn gói khác
                      </button>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-[11px]">
                      <div className="bg-white dark:bg-slate-900 rounded-lg p-2 border border-blue-100 dark:border-slate-700">
                        <span className="text-slate-500 dark:text-slate-400 block">
                          Giao dịch mới
                        </span>
                        <span className="text-sm font-black text-emerald-700 dark:text-emerald-400 tabular-nums">
                          +{parsedCandidate.preview.newTransactions}
                        </span>
                        <span className="text-slate-400 dark:text-slate-500 text-[10px] block">
                          / {parsedCandidate.preview.totalIncomingTransactions} bản ghi
                        </span>
                      </div>
                      <div className="bg-white dark:bg-slate-900 rounded-lg p-2 border border-blue-100 dark:border-slate-700">
                        <span className="text-slate-500 dark:text-slate-400 block">
                          Ví / Tài khoản mới
                        </span>
                        <span className="text-sm font-black text-blue-700 dark:text-blue-400 tabular-nums">
                          +{parsedCandidate.preview.newAccounts}
                        </span>
                      </div>
                      <div className="bg-white dark:bg-slate-900 rounded-lg p-2 border border-blue-100 dark:border-slate-700">
                        <span className="text-slate-500 dark:text-slate-400 block">
                          Ngân sách / Mục tiêu
                        </span>
                        <span className="text-sm font-black text-indigo-700 dark:text-indigo-400 tabular-nums">
                          +{parsedCandidate.preview.newBudgets + parsedCandidate.preview.newGoals}
                        </span>
                      </div>
                      <div className="bg-white dark:bg-slate-900 rounded-lg p-2 border border-blue-100 dark:border-slate-700">
                        <span className="text-slate-500 dark:text-slate-400 block">
                          Khoản nợ / Đầu tư
                        </span>
                        <span className="text-sm font-black text-amber-700 dark:text-amber-400 tabular-nums">
                          +{parsedCandidate.preview.newDebts + parsedCandidate.preview.newInvestments}
                        </span>
                      </div>
                      <div className="bg-white dark:bg-slate-900 rounded-lg p-2 border border-blue-100 dark:border-slate-700 col-span-2 sm:col-span-2">
                        <span className="text-slate-500 dark:text-slate-400 block">
                          Danh mục &amp; Định kỳ mới
                        </span>
                        <span className="text-sm font-black text-slate-800 dark:text-slate-100 tabular-nums">
                          +{parsedCandidate.preview.newCategories} danh mục, +
                          {parsedCandidate.preview.newRecurringRules} định kỳ
                        </span>
                      </div>
                      {parsedCandidate.preview.newMortgagePaidRecords +
                        parsedCandidate.preview.newMortgagePrepayments +
                        parsedCandidate.preview.newMortgageRateAdjustments >
                        0 && (
                        <div className="bg-white dark:bg-slate-900 rounded-lg p-2 border border-blue-100 dark:border-slate-700 col-span-2 sm:col-span-3">
                          <span className="text-slate-500 dark:text-slate-400 block">
                            Hợp đồng vay Phú Đông SKYONE
                          </span>
                          <span className="text-sm font-black text-blue-700 dark:text-blue-400 tabular-nums">
                            +{parsedCandidate.preview.newMortgagePaidRecords} kỳ đã đóng, +
                            {parsedCandidate.preview.newMortgagePrepayments} trả trước hạn, +
                            {parsedCandidate.preview.newMortgageRateAdjustments} mốc lãi suất
                          </span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Mode selection */}
                  <div className="space-y-2">
                    <p className="text-xs font-bold text-slate-700 dark:text-slate-200">
                      Chế độ đồng bộ:
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setImportMode("MERGE")}
                        className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                          importMode === "MERGE"
                            ? "bg-emerald-50 dark:bg-emerald-500/15 border-emerald-500 ring-1 ring-emerald-500"
                            : "bg-slate-50 dark:bg-slate-800 border-[#DCE4EE] dark:border-slate-700 hover:bg-white dark:hover:bg-slate-700"
                        }`}
                      >
                        <p className="text-xs font-extrabold text-slate-900 dark:text-slate-100">
                          Hợp nhất thông minh (Khuyên dùng)
                        </p>
                        <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5 leading-snug">
                          Chỉ thêm giao dịch &amp; mục mới chưa có trên máy này, không bị trùng lặp.
                        </p>
                      </button>

                      <button
                        type="button"
                        onClick={() => setImportMode("REPLACE")}
                        className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                          importMode === "REPLACE"
                            ? "bg-rose-50 dark:bg-rose-500/15 border-rose-500 ring-1 ring-rose-500"
                            : "bg-slate-50 dark:bg-slate-800 border-[#DCE4EE] dark:border-slate-700 hover:bg-white dark:hover:bg-slate-700"
                        }`}
                      >
                        <p className="text-xs font-extrabold text-slate-900 dark:text-slate-100">
                          Thay thế toàn bộ (Replace)
                        </p>
                        <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5 leading-snug">
                          Ghi đè hoàn toàn dữ liệu hiện tại bằng dữ liệu từ gói nhập vào.
                        </p>
                      </button>
                    </div>
                  </div>

                  <label className="flex items-start gap-2.5 p-3 rounded-lg bg-slate-50 dark:bg-slate-800/80 border border-[#E9EEF5] dark:border-slate-700 text-xs cursor-pointer">
                    <input
                      type="checkbox"
                      checked={keepLocalSecurity}
                      onChange={(e) => setKeepLocalSecurity(e.target.checked)}
                      className="w-4 h-4 accent-blue-600 mt-0.5 shrink-0"
                    />
                    <span className="font-semibold text-slate-700 dark:text-slate-200">
                      Giữ nguyên mã Code, Face ID &amp; hình nền màn hình khóa riêng của máy này
                    </span>
                  </label>

                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={resetImportState}
                      className="px-4 py-2.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold cursor-pointer"
                    >
                      Hủy
                    </button>
                    <button
                      type="button"
                      data-testid="import-apply-confirm-btn"
                      onClick={handleConfirmImport}
                      className={`flex-1 py-2.5 px-4 rounded-lg text-white text-xs sm:text-sm font-extrabold flex items-center justify-center gap-2 cursor-pointer ${
                        importMode === "MERGE"
                          ? "bg-emerald-600 hover:bg-emerald-700"
                          : "bg-rose-600 hover:bg-rose-700"
                      }`}
                    >
                      <GitMerge className="w-4 h-4" />
                      <span>
                        {importMode === "MERGE"
                          ? "Áp dụng hợp nhất ngay"
                          : "Ghi đè toàn bộ dữ liệu"}
                      </span>
                    </button>
                  </div>
                </div>
              )}

              {/* Status feedback */}
              {importStatus.type === "success" && (
                <div
                  data-testid="import-status-success"
                  className="p-3 bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/30 text-emerald-800 dark:text-emerald-300 text-xs font-semibold rounded-lg flex items-start gap-2"
                >
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                  <span>{importStatus.message}</span>
                </div>
              )}

              {importStatus.type === "error" && (
                <div
                  data-testid="import-status-error"
                  className="p-3 bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/30 text-rose-800 dark:text-rose-300 text-xs font-semibold rounded-lg flex items-start gap-2"
                >
                  <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                  <span>{importStatus.message}</span>
                </div>
              )}
            </div>
          )}

          {/* Nút Đặt lại sổ trống phụ bên dưới */}
          <div className="mt-6 pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Muốn đặt lại sổ trống trên thiết bị này?</span>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenResetDemo();
              }}
              className="text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 font-bold inline-flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Đặt lại sổ trống
            </button>
          </div>
        </div>
      </MotionDialog>

      <StepUpAuthModal
        isOpen={isReplaceStepUpOpen}
        title="Xác thực ghi đè toàn bộ dữ liệu"
        description="Chế độ Thay thế toàn bộ sẽ xóa dữ liệu hiện tại trên máy này để thay bằng gói nhập. Xác nhận mã Code hoặc Face ID để tiếp tục."
        onVerified={() => {
          setIsReplaceStepUpOpen(false);
          executeApplyImport();
        }}
        onCancel={() => setIsReplaceStepUpOpen(false)}
      />
    </>
  );
}
