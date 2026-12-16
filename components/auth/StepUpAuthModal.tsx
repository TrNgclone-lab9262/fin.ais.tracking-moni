"use client";

import React, { useEffect, useState } from "react";
import { X, ShieldAlert, ScanFace, KeyRound, AlertCircle } from "lucide-react";
import { useFinance } from "@/context/FinanceContext";
import { AuthMemberId } from "@/types/finance";
import {
  MAX_AUTH_FAILED_ATTEMPTS,
  clearAuthLockout,
  getAuthLockoutState,
  getMemberAuthConfig,
  hasAnyAppPasscode,
  recordFailedAuthAttempt,
  verifyMemberBiometric,
} from "@/lib/authSecurity";
import { useHaptic } from "@/src/hooks/useHaptic";
import { MotionDialog } from "@/components/common/MotionPrimitives";
import { MemberBadge } from "@/components/common/MemberBadge";
import { useIsFinePointer } from "@/src/hooks/useDialogA11y";

const STEP_UP_LOCKOUT_SCOPE = "step_up";

interface StepUpAuthModalProps {
  isOpen: boolean;
  title: string;
  description: string;
  onVerified: () => void;
  onCancel: () => void;
}

export function StepUpAuthModal({
  isOpen,
  title,
  description,
  onVerified,
  onCancel,
}: StepUpAuthModalProps) {
  const { settings, verifyMemberPasscode, hasPasscodeProtection } = useFinance();
  const haptic = useHaptic();
  const isFinePointer = useIsFinePointer();
  const [selectedMember, setSelectedMember] = useState<AuthMemberId>(
    settings.authActiveProfile || "HUSBAND"
  );
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const [lockoutRemaining, setLockoutRemaining] = useState(() =>
    typeof window !== "undefined" ? getAuthLockoutState(STEP_UP_LOCKOUT_SCOPE).remainingSeconds : 0
  );

  useEffect(() => {
    if (!isOpen) return;
    const state = getAuthLockoutState(STEP_UP_LOCKOUT_SCOPE);
    setLockoutRemaining(state.remainingSeconds);
    if (state.remainingSeconds > 0) {
      setError(`Nhập sai nhiều lần. Vui lòng chờ ${state.remainingSeconds} giây.`);
    } else {
      setError(null);
    }
  }, [isOpen]);

  useEffect(() => {
    if (lockoutRemaining <= 0) return;
    const timer = window.setInterval(() => {
      const next = getAuthLockoutState(STEP_UP_LOCKOUT_SCOPE);
      setLockoutRemaining(next.remainingSeconds);
      if (next.remainingSeconds <= 0) {
        setError(null);
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [lockoutRemaining]);

  const memberConfig = getMemberAuthConfig(settings, selectedMember);
  const memberName =
    selectedMember === "HUSBAND" ? settings.husbandName : settings.wifeName;
  const hasFaceId = Boolean(memberConfig.webauthnCredentialId);
  const hasAnyCode = hasPasscodeProtection || hasAnyAppPasscode(settings);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isBusy || lockoutRemaining > 0) return;
    const cleaned = code.replace(/[^0-9]/g, "");
    if (cleaned.length < 4) {
      haptic.error();
      setError("Vui lòng nhập đủ 4–6 chữ số mã Code.");
      return;
    }

    setIsBusy(true);
    setError(null);
    try {
      const ok = await verifyMemberPasscode(selectedMember, cleaned);
      if (ok) {
        haptic.success();
        clearAuthLockout(STEP_UP_LOCKOUT_SCOPE);
        setLockoutRemaining(0);
        setCode("");
        onVerified();
      } else {
        haptic.error();
        const lockState = recordFailedAuthAttempt(STEP_UP_LOCKOUT_SCOPE);
        setLockoutRemaining(lockState.remainingSeconds);
        setCode("");
        if (lockState.isLocked) {
          setError(
            `Nhập sai ${lockState.failedCount} lần. Vui lòng chờ ${lockState.remainingSeconds} giây.`
          );
        } else {
          const remainingInBatch =
            MAX_AUTH_FAILED_ATTEMPTS - (lockState.failedCount % MAX_AUTH_FAILED_ATTEMPTS);
          setError(`Mã Code chưa đúng (còn ${remainingInBatch} lần thử trước khi tạm khóa).`);
        }
      }
    } finally {
      setIsBusy(false);
    }
  };

  const handleFaceId = async () => {
    if (!memberConfig.webauthnCredentialId || isBusy || lockoutRemaining > 0) return;
    setIsBusy(true);
    setError(null);
    try {
      const res = await verifyMemberBiometric(
        memberConfig.webauthnCredentialId,
        memberConfig.webauthnPublicKeySpki
      );
      if (res.success) {
        haptic.success();
        clearAuthLockout(STEP_UP_LOCKOUT_SCOPE);
        setLockoutRemaining(0);
        setCode("");
        onVerified();
      } else {
        haptic.error();
        setError(res.error || "Không xác thực được Face ID. Hãy nhập mã Code.");
      }
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <MotionDialog
      isOpen={isOpen}
      onClose={onCancel}
      zIndexClass="z-[70]"
      backdropClassName="bg-slate-950/65 backdrop-blur-xs"
      panelClassName="w-full max-w-sm bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-[#DCE4EE] dark:border-slate-800 p-5 space-y-4"
      ariaLabelledBy="stepup-auth-title"
    >
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-start gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-50 dark:bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div>
              <h3 id="stepup-auth-title" className="text-sm font-extrabold text-[#172B4D] dark:text-slate-100">
                {title}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">{description}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Đóng xác thực"
            className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-500 dark:text-slate-400 flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Profile Selector */}
        <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700">
          {(["HUSBAND", "WIFE"] as AuthMemberId[]).map((slotId) => (
            <button
              key={slotId}
              type="button"
              onClick={() => {
                setSelectedMember(slotId);
                if (lockoutRemaining <= 0) setError(null);
              }}
              className={`min-h-[38px] rounded-lg px-2.5 py-1.5 text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                selectedMember === slotId
                  ? "bg-[#1E3A8A] text-white shadow-xs"
                  : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              <MemberBadge
                member={slotId}
                husbandName={settings.husbandName}
                wifeName={settings.wifeName}
                size="sm"
                inheritColor={selectedMember === slotId}
              />
            </button>
          ))}
        </div>

        {error && (
          <div
            role="alert"
            className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/30 text-rose-700 dark:text-rose-300 text-xs font-semibold flex items-center gap-2"
          >
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {hasAnyCode ? (
          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3">
            <div>
              <label
                htmlFor="stepup-code-input"
                className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1"
              >
                Nhập mã Code của {memberName} (4–6 số)
              </label>
              <input
                id="stepup-code-input"
                type="password"
                inputMode="numeric"
                disabled={lockoutRemaining > 0}
                autoFocus={isFinePointer}
                maxLength={6}
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/[^0-9]/g, "").slice(0, 6))}
                placeholder="••••"
                className="w-full bg-slate-50 dark:bg-slate-800 border border-[#DCE4EE] dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-center text-base font-black tracking-[0.4em] text-[#172B4D] dark:text-slate-100 outline-none focus:border-blue-600 disabled:opacity-60"
              />
            </div>

            <div className="flex gap-2">
              {hasFaceId && (
                <button
                  type="button"
                  disabled={isBusy || lockoutRemaining > 0}
                  onClick={() => void handleFaceId()}
                  className="min-h-[44px] px-3.5 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 hover:bg-emerald-100 dark:hover:bg-emerald-500/25 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/30 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  <ScanFace className="w-4 h-4" />
                  <span>Face ID</span>
                </button>
              )}

              <button
                type="submit"
                disabled={isBusy || code.length < 4 || lockoutRemaining > 0}
                className="flex-1 min-h-[44px] px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <KeyRound className="w-4 h-4" />
                <span>
                  {isBusy
                    ? "Đang xác thực..."
                    : lockoutRemaining > 0
                    ? `Chờ (${lockoutRemaining}s)`
                    : "Xác nhận & Thực hiện"}
                </span>
              </button>
            </div>
          </form>
        ) : (
          <div className="space-y-3">
            {hasFaceId ? (
              <button
                type="button"
                disabled={isBusy || lockoutRemaining > 0}
                onClick={() => void handleFaceId()}
                className="w-full min-h-[44px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                <ScanFace className="w-4 h-4" />
                <span>
                  {isBusy ? "Đang xác nhận Face ID..." : `Xác nhận bằng Face ID (${memberName})`}
                </span>
              </button>
            ) : (
              <p className="text-xs text-amber-700 dark:text-amber-300 font-medium leading-relaxed">
                Hồ sơ {memberName} chưa bật Face ID và gia đình chưa thiết lập mã Code. Hãy chọn hồ sơ đã đăng ký Face ID để xác nhận.
              </p>
            )}
          </div>
        )}
    </MotionDialog>
  );
}
