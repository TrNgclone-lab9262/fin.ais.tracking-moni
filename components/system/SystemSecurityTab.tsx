"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Check,
  Eye,
  EyeOff,
  ImagePlus,
  KeyRound,
  Lock,
  ScanFace,
} from "lucide-react";
import { useFinance } from "@/context/FinanceContext";
import { AuthMemberId, QuickAuthViewId } from "@/types/finance";
import { MemberBadge } from "@/components/common/MemberBadge";
import {
  BiometricAvailability,
  checkBiometricAvailability,
  compressDeviceWallpaper,
  getMemberAuthConfig,
  hasMemberPasscode,
  loadMemberWallpapers,
  MemberWallpaperMap,
  registerMemberBiometric,
  removeMemberWallpaper,
  saveMemberWallpaper,
} from "@/lib/authSecurity";

export function SystemSecurityTab() {
  const {
    settings,
    updateSettings,
    isPrivacyMode,
    togglePrivacyMode,
    setMemberPasscode,
    clearMemberPasscode,
    updateMemberAuthConfig,
    lockApp,
    closeSystemHub,
    hasPasscodeProtection,
    hasAuthCredential,
    toggleQuickAuthView,
  } = useFinance();

  const [securityMember, setSecurityMember] = useState<AuthMemberId>(
    settings.authActiveProfile || "HUSBAND"
  );
  const [passcodeInput, setPasscodeInput] = useState("");
  const [passcodeConfirm, setPasscodeConfirm] = useState("");
  const [wallpapers, setWallpapers] = useState<MemberWallpaperMap>({});
  const [bioAvailability, setBioAvailability] = useState<BiometricAvailability>({
    supported: false,
    platformAuthenticatorAvailable: false,
  });
  const [isBioBusy, setIsBioBusy] = useState(false);
  const [isUploadingWallpaper, setIsUploadingWallpaper] = useState(false);
  const [savedToast, setSavedToast] = useState<string | null>(null);
  const wallpaperInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setWallpapers(loadMemberWallpapers());
    void checkBiometricAvailability().then(setBioAvailability);
  }, []);

  const flashSaved = (msg: string) => {
    setSavedToast(msg);
    setTimeout(() => setSavedToast(null), 2800);
  };

  const activeSecurityConfig = getMemberAuthConfig(settings, securityMember);
  const activeSecurityName =
    securityMember === "HUSBAND" ? settings.husbandName : settings.wifeName;
  const activeMemberHasCode = hasMemberPasscode(settings, securityMember);
  const activeMemberWallpaper = wallpapers[securityMember];

  const handleSaveMemberPasscode = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = passcodeInput.replace(/[^0-9]/g, "");
    if (!/^\d{4,6}$/.test(cleaned)) {
      flashSaved("Mã Code bảo mật phải gồm 4 đến 6 chữ số.");
      return;
    }
    if (passcodeConfirm && cleaned !== passcodeConfirm.replace(/[^0-9]/g, "")) {
      flashSaved("Mã Code xác nhận chưa khớp.");
      return;
    }
    await setMemberPasscode(securityMember, cleaned);
    setPasscodeInput("");
    setPasscodeConfirm("");
    flashSaved(`Đã cập nhật mã Code ${cleaned.length} số cho ${activeSecurityName}.`);
  };

  const handleClearMemberPasscode = () => {
    clearMemberPasscode(securityMember);
    setPasscodeInput("");
    setPasscodeConfirm("");
    flashSaved(`Đã gỡ mã Code cho ${activeSecurityName}.`);
  };

  const hasLegacyBiometricWithoutSpki = Boolean(
    activeSecurityConfig.webauthnCredentialId && !activeSecurityConfig.webauthnPublicKeySpki
  );

  const handleToggleBiometric = async () => {
    if (activeSecurityConfig.webauthnCredentialId && !hasLegacyBiometricWithoutSpki) {
      updateMemberAuthConfig(securityMember, {
        webauthnCredentialId: undefined,
        webauthnPublicKeySpki: undefined,
        webauthnAlgorithm: undefined,
        webauthnDeviceLabel: undefined,
      });
      flashSaved(`Đã tắt Face ID trên thiết bị này cho ${activeSecurityName}.`);
      return;
    }

    setIsBioBusy(true);
    try {
      const result = await registerMemberBiometric(securityMember, activeSecurityName);
      if (result.success && result.credentialId && result.publicKeySpki) {
        updateMemberAuthConfig(securityMember, {
          webauthnCredentialId: result.credentialId,
          webauthnPublicKeySpki: result.publicKeySpki,
          webauthnAlgorithm: result.algorithm ?? -7,
          webauthnDeviceLabel: result.deviceLabel || "Face ID / Sinh trắc học",
        });
        flashSaved(`Đã kích hoạt ${result.deviceLabel || "Face ID"} (P-256) cho ${activeSecurityName}.`);
      } else {
        flashSaved(result.error || "Chưa kích hoạt được Face ID.");
      }
    } finally {
      setIsBioBusy(false);
    }
  };

  const handleUploadWallpaper = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsUploadingWallpaper(true);
    try {
      const dataUrl = await compressDeviceWallpaper(file);
      const saved = saveMemberWallpaper(securityMember, dataUrl);
      if (saved) {
        setWallpapers(loadMemberWallpapers());
        flashSaved(`Đã cập nhật ảnh nền màn hình khóa riêng cho ${activeSecurityName}.`);
      } else {
        flashSaved("Bộ nhớ trình duyệt đã đầy, hãy thử ảnh nhẹ hơn.");
      }
    } catch (err) {
      flashSaved(err instanceof Error ? err.message : "Không thể xử lý ảnh này.");
    } finally {
      setIsUploadingWallpaper(false);
      if (wallpaperInputRef.current) {
        wallpaperInputRef.current.value = "";
      }
    }
  };

  const handleRemoveWallpaper = () => {
    removeMemberWallpaper(securityMember);
    setWallpapers(loadMemberWallpapers());
    flashSaved(`Đã khôi phục nền Calm Slate mặc định cho ${activeSecurityName}.`);
  };

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      {savedToast && (
        <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-xs font-bold flex items-center gap-2">
          <Check className="w-4 h-4 shrink-0" />
          <span>{savedToast}</span>
        </div>
      )}

      {/* 1. Màn Hình Khóa /login, Face ID & Ảnh Nền Riêng */}
      <section className="bg-white dark:bg-slate-900 rounded-xl p-5 sm:p-6 border border-[#DCE4EE] dark:border-slate-800 shadow-xs space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2.5 pb-3 border-b border-[#E9EEF5] dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
              <Lock className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-bold text-[#172B4D] dark:text-slate-100">
                Màn Hình Khóa /login, Face ID &amp; Ảnh Nền Riêng
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                Thiết lập mã Code 4–6 số, Face ID và hình nền màn hình khóa riêng cho từng người
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={togglePrivacyMode}
              className={`inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer whitespace-nowrap ${
                isPrivacyMode
                  ? "bg-amber-50 dark:bg-amber-950/60 border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300"
                  : "bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
              }`}
            >
              {isPrivacyMode ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              <span>{isPrivacyMode ? "Đang ẩn số tiền" : "Ẩn số tiền"}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                closeSystemHub();
                lockApp();
              }}
              className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-lg bg-[#1E3A8A] hover:bg-blue-800 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
            >
              <Lock className="w-3.5 h-3.5" />
              <span>Mở /login ngay</span>
            </button>
          </div>
        </div>

        {/* Bộ chọn hồ sơ cần tùy chỉnh */}
        <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 border border-[#E9EEF5] dark:border-slate-700">
          {(["HUSBAND", "WIFE"] as AuthMemberId[]).map((slotId) => {
            const isActive = securityMember === slotId;
            const configured = hasMemberPasscode(settings, slotId);
            return (
              <button
                key={slotId}
                type="button"
                onClick={() => {
                  setSecurityMember(slotId);
                  setPasscodeInput("");
                  setPasscodeConfirm("");
                }}
                className={`min-h-[40px] py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                  isActive
                    ? "bg-white dark:bg-slate-900 text-[#1E3A8A] dark:text-blue-300 shadow-xs"
                    : "text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
                }`}
              >
                <MemberBadge
                  member={slotId}
                  husbandName={settings.husbandName}
                  wifeName={settings.wifeName}
                  size="sm"
                  inheritColor={isActive}
                />
                <span
                  className={`w-2 h-2 rounded-full shrink-0 ${
                    configured ? "bg-emerald-500" : "bg-slate-300 dark:bg-slate-600"
                  }`}
                  title={configured ? "Đã đặt mã Code" : "Chưa đặt mã Code"}
                />
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Cột trái: Mã Code 4-6 số & Face ID */}
          <div className="p-4 rounded-xl bg-slate-50/80 dark:bg-slate-800/60 border border-[#E9EEF5] dark:border-slate-700 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#172B4D] dark:text-slate-100 flex items-center gap-1.5">
                <KeyRound className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                Mã Code ({activeSecurityName})
              </span>
              <span
                className={`text-[11px] font-bold ${
                  activeMemberHasCode
                    ? "text-emerald-600 dark:text-emerald-400"
                    : "text-amber-600 dark:text-amber-400"
                }`}
              >
                {activeMemberHasCode ? "Đã mã hóa PBKDF2" : "Chưa đặt mã"}
              </span>
            </div>

            <form onSubmit={handleSaveMemberPasscode} className="space-y-2">
              <input
                type="password"
                inputMode="numeric"
                maxLength={6}
                value={passcodeInput}
                onChange={(e) =>
                  setPasscodeInput(e.target.value.replace(/[^0-9]/g, "").slice(0, 6))
                }
                placeholder="Nhập mã Code mới (4–6 số)"
                className="w-full bg-white dark:bg-slate-900 border border-[#DCE4EE] dark:border-slate-700 rounded-lg px-3 py-2 text-xs font-bold text-slate-800 dark:text-slate-100 tracking-[0.25em] outline-none focus:border-blue-600 tabular-nums"
              />
              <input
                type="password"
                inputMode="numeric"
                maxLength={6}
                value={passcodeConfirm}
                onChange={(e) =>
                  setPasscodeConfirm(e.target.value.replace(/[^0-9]/g, "").slice(0, 6))
                }
                placeholder="Xác nhận lại mã Code"
                className="w-full bg-white dark:bg-slate-900 border border-[#DCE4EE] dark:border-slate-700 rounded-lg px-3 py-2 text-xs font-bold text-slate-800 dark:text-slate-100 tracking-[0.25em] outline-none focus:border-blue-600 tabular-nums"
              />
              <div className="flex gap-2">
                <button
                  type="submit"
                  className="flex-1 min-h-[40px] px-3 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer"
                >
                  {activeMemberHasCode ? "Đổi mã Code" : "Kích hoạt mã Code"}
                </button>
                {activeMemberHasCode && (
                  <button
                    type="button"
                    onClick={handleClearMemberPasscode}
                    className="min-h-[40px] px-3 py-2 rounded-lg bg-white dark:bg-slate-900 hover:bg-rose-50 dark:hover:bg-rose-950/50 text-rose-600 dark:text-rose-400 border border-[#DCE4EE] dark:border-slate-700 text-xs font-bold cursor-pointer"
                  >
                    Gỡ mã
                  </button>
                )}
              </div>
            </form>

            {/* Face ID / WebAuthn */}
            <div className="pt-3 border-t border-[#E9EEF5] dark:border-slate-700 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#172B4D] dark:text-slate-100 flex items-center gap-1.5">
                  <ScanFace className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  Face ID / Sinh trắc học
                </span>
                <span
                  className={`text-[11px] font-semibold ${
                    hasLegacyBiometricWithoutSpki
                      ? "text-amber-600 dark:text-amber-400"
                      : "text-slate-500 dark:text-slate-400"
                  }`}
                >
                  {hasLegacyBiometricWithoutSpki
                    ? "Cần đăng ký lại chuẩn P-256"
                    : activeSecurityConfig.webauthnCredentialId
                      ? activeSecurityConfig.webauthnDeviceLabel || "Đã liên kết (P-256)"
                      : "Chưa liên kết"}
                </span>
              </div>

              <button
                type="button"
                onClick={() => void handleToggleBiometric()}
                disabled={
                  isBioBusy ||
                  (!bioAvailability.supported && !activeSecurityConfig.webauthnCredentialId)
                }
                className={`w-full min-h-[40px] px-3 py-2 rounded-lg text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors disabled:opacity-60 ${
                  hasLegacyBiometricWithoutSpki
                    ? "bg-amber-50 dark:bg-amber-950/50 hover:bg-amber-100 text-amber-800 dark:text-amber-200 border border-amber-200 dark:border-amber-800"
                    : activeSecurityConfig.webauthnCredentialId
                      ? "bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800"
                      : "bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 border border-[#DCE4EE] dark:border-slate-700"
                }`}
              >
                <ScanFace className="w-4 h-4" />
                <span>
                  {isBioBusy
                    ? "Đang xác nhận cảm biến..."
                    : hasLegacyBiometricWithoutSpki
                      ? "Đăng ký lại Face ID (Chuẩn P-256)"
                      : activeSecurityConfig.webauthnCredentialId
                        ? "Đang bật Face ID (Chạm để tắt)"
                        : "Đăng ký Face ID trên thiết bị này"}
                </span>
              </button>

              {!bioAvailability.platformAuthenticatorAvailable && (
                <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                  {bioAvailability.reason ||
                    "Thiết bị này sẽ tự dùng mã Code dự phòng 4–6 số khi mở khóa."}
                </p>
              )}
            </div>
          </div>

          {/* Cột phải: Hình nền màn hình khóa cá nhân */}
          <div className="p-4 rounded-xl bg-slate-50/80 dark:bg-slate-800/60 border border-[#E9EEF5] dark:border-slate-700 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#172B4D] dark:text-slate-100 flex items-center gap-1.5">
                <ImagePlus className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                Hình Nền Khóa ({activeSecurityName})
              </span>
              <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                {activeMemberWallpaper ? "Ảnh cá nhân" : "Mặc định"}
              </span>
            </div>

            <div className="relative h-32 rounded-xl overflow-hidden border border-[#DCE4EE] dark:border-slate-700 bg-gradient-to-br from-[#0F172A] via-[#1E3A8A] to-[#1D4ED8]">
              {activeMemberWallpaper && (
                <img
                  src={activeMemberWallpaper}
                  alt={`Ảnh nền ${activeSecurityName}`}
                  className="absolute inset-0 w-full h-full object-cover"
                  style={{
                    filter: `blur(${activeSecurityConfig.wallpaperBlur ?? 6}px)`,
                    transform: "scale(1.06)",
                  }}
                />
              )}
              <div
                className="absolute inset-0 bg-slate-950"
                style={{ opacity: (activeSecurityConfig.wallpaperDim ?? 45) / 100 }}
              />
              <div className="relative z-10 h-full flex flex-col items-center justify-center text-white text-center px-3">
                <span className="text-xs font-extrabold">{activeSecurityName}</span>
                <span className="text-[10px] text-white/75 mt-0.5 tabular-nums">
                  Xem trước độ mờ {activeSecurityConfig.wallpaperBlur ?? 6}px · Tối{" "}
                  {activeSecurityConfig.wallpaperDim ?? 45}%
                </span>
              </div>
            </div>

            <input
              ref={wallpaperInputRef}
              type="file"
              accept="image/*"
              onChange={(e) => void handleUploadWallpaper(e)}
              className="hidden"
            />

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => wallpaperInputRef.current?.click()}
                disabled={isUploadingWallpaper}
                className="flex-1 min-h-[40px] px-3 py-2 rounded-lg bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 border border-[#DCE4EE] dark:border-slate-700 text-xs font-bold text-slate-800 dark:text-slate-200 inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <ImagePlus className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                <span>{isUploadingWallpaper ? "Đang tối ưu..." : "Chọn ảnh từ máy"}</span>
              </button>

              {activeMemberWallpaper && (
                <button
                  type="button"
                  onClick={handleRemoveWallpaper}
                  className="min-h-[40px] px-3 py-2 rounded-lg bg-white dark:bg-slate-900 hover:bg-rose-50 dark:hover:bg-rose-950/50 border border-[#DCE4EE] dark:border-slate-700 text-xs font-bold text-rose-600 dark:text-rose-400 cursor-pointer"
                >
                  Xóa ảnh
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3 pt-1">
              <div>
                <div className="flex justify-between text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1 tabular-nums">
                  <span>Độ mờ</span>
                  <span>{activeSecurityConfig.wallpaperBlur ?? 6}px</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={20}
                  value={activeSecurityConfig.wallpaperBlur ?? 6}
                  onChange={(e) =>
                    updateMemberAuthConfig(securityMember, {
                      wallpaperBlur: parseInt(e.target.value, 10),
                    })
                  }
                  className="w-full accent-blue-600 cursor-pointer"
                />
              </div>
              <div>
                <div className="flex justify-between text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1 tabular-nums">
                  <span>Độ tối phủ</span>
                  <span>{activeSecurityConfig.wallpaperDim ?? 45}%</span>
                </div>
                <input
                  type="range"
                  min={15}
                  max={75}
                  step={5}
                  value={activeSecurityConfig.wallpaperDim ?? 45}
                  onChange={(e) =>
                    updateMemberAuthConfig(securityMember, {
                      wallpaperDim: parseInt(e.target.value, 10),
                    })
                  }
                  className="w-full accent-blue-600 cursor-pointer"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Tùy chọn tự động khóa phiên & bảo vệ thao tác nhạy cảm */}
        <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-[#E9EEF5] dark:border-slate-700 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <label className="flex items-center justify-between sm:justify-start gap-2.5 cursor-pointer font-semibold text-slate-700 dark:text-slate-200">
            <input
              type="checkbox"
              checked={Boolean(settings.requireAuthOnOpen)}
              onChange={(e) => {
                const next = e.target.checked;
                if (next && !hasAuthCredential) {
                  flashSaved("Hãy đặt mã Code hoặc đăng ký Face ID trước khi bật khóa khi mở app.");
                  return;
                }
                updateSettings({ requireAuthOnOpen: next });
              }}
              className="w-4 h-4 accent-blue-600 rounded"
            />
            <span>Hỏi mã khi vừa mở app</span>
          </label>

          <label className="flex items-center justify-between sm:justify-start gap-2.5 cursor-pointer font-semibold text-slate-700 dark:text-slate-200">
            <input
              type="checkbox"
              checked={Boolean(settings.lockOnBackground)}
              onChange={(e) => updateSettings({ lockOnBackground: e.target.checked })}
              className="w-4 h-4 accent-blue-600 rounded"
            />
            <span>Khóa khi thu gọn nền</span>
          </label>

          <label className="flex items-center justify-between sm:justify-start gap-2.5 cursor-pointer font-semibold text-slate-700 dark:text-slate-200">
            <input
              type="checkbox"
              checked={Boolean(settings.requireAuthForDangerActions)}
              onChange={(e) =>
                updateSettings({ requireAuthForDangerActions: e.target.checked })
              }
              className="w-4 h-4 accent-blue-600 rounded"
            />
            <span>Hỏi mã Code / Face ID khi xóa hàng loạt, Reset hoặc ghi đè</span>
          </label>

          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold text-slate-700 dark:text-slate-200">
              Tự khóa khi rảnh:
            </span>
            <select
              value={settings.autoLockMinutes ?? 5}
              onChange={(e) =>
                updateSettings({ autoLockMinutes: parseInt(e.target.value, 10) })
              }
              className="bg-white dark:bg-slate-900 border border-[#DCE4EE] dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-bold text-slate-800 dark:text-slate-100"
            >
              <option value={0}>Không tự khóa</option>
              <option value={1}>1 phút</option>
              <option value={5}>5 phút</option>
              <option value={15}>15 phút</option>
            </select>
          </div>
        </div>

        {/* Xác thực nhanh (Quick Auth) độc lập cho từng mục nhạy cảm */}
        <div
          data-testid="quick-auth-settings-panel"
          className="p-4 rounded-xl bg-slate-50/80 dark:bg-slate-800/60 border border-[#E9EEF5] dark:border-slate-700 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 className="text-xs sm:text-sm font-bold text-[#172B4D] dark:text-slate-100 flex items-center gap-1.5">
                <ScanFace className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                <span>Xác Thực Nhanh Cho Mục Nhạy Cảm (Quick Auth)</span>
              </h4>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                Bật khóa Face ID / Vân tay / mã Code riêng cho từng mục mà không bắt buộc khóa khi
                vừa mở app.
              </p>
            </div>
            <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300 tabular-nums">
              {settings.quickAuth?.enabled && (settings.quickAuth?.protectedViews?.length ?? 0) > 0
                ? `Đang bảo vệ ${settings.quickAuth.protectedViews.length} mục`
                : "Đang tắt"}
            </span>
          </div>

          {!hasAuthCredential && (
            <p className="text-[11px] text-amber-700 dark:text-amber-300 font-semibold">
              Lưu ý: Hãy thiết lập mã Code 4–6 số hoặc đăng ký Face ID ở phía trên để kích hoạt
              Quick Auth.
            </p>
          )}

          <div className="divide-y divide-[#E9EEF5] dark:divide-slate-700/80">
            {(
              [
                {
                  id: "accounts" as QuickAuthViewId,
                  label: "Tài khoản & Thẻ tín dụng",
                  desc: "Yêu cầu Face ID / Code trước khi xem số dư ngân hàng và hạn mức thẻ",
                },
                {
                  id: "debts_invest" as QuickAuthViewId,
                  label: "Nợ & Đầu tư",
                  desc: "Bảo vệ danh sách khoản vay, cho vay và danh mục tài sản đầu tư",
                },
                {
                  id: "data_admin" as QuickAuthViewId,
                  label: "Quản trị Dữ liệu",
                  desc: "Bảo vệ khu vực chỉnh sửa sổ sách trực tiếp và sao lưu JSON",
                },
              ] as const
            ).map((item) => {
              const checked = Boolean(
                settings.quickAuth?.enabled &&
                  settings.quickAuth?.protectedViews?.includes(item.id)
              );
              return (
                <div
                  key={item.id}
                  className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#172B4D] dark:text-slate-100">
                      {item.label}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">{item.desc}</p>
                  </div>

                  <button
                    type="button"
                    role="switch"
                    aria-checked={checked}
                    aria-label={`Bật hoặc tắt Quick Auth cho ${item.label}`}
                    data-testid={`quick-auth-toggle-${item.id}`}
                    onClick={() => {
                      const next = !checked;
                      if (next && !hasAuthCredential && !hasPasscodeProtection) {
                        flashSaved(
                          "Hãy tạo mã Code hoặc đăng ký Face ID ở trên để sử dụng Quick Auth."
                        );
                        return;
                      }
                      toggleQuickAuthView(item.id, next);
                      flashSaved(
                        next
                          ? `Đã bật Quick Auth bảo vệ mục ${item.label}.`
                          : `Đã tắt Quick Auth cho mục ${item.label}.`
                      );
                    }}
                    className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                      checked ? "bg-blue-600 dark:bg-blue-500" : "bg-slate-300 dark:bg-slate-700"
                    }`}
                  >
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                        checked ? "translate-x-6" : "translate-x-1"
                      }`}
                    />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}
