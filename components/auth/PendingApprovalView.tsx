"use client";

import React, { useState } from "react";
import {
  AlertCircle,
  Ban,
  Clock,
  LogOut,
  RefreshCw,
  ShieldAlert,
} from "lucide-react";
import { useFinance } from "@/context/FinanceContext";
import {
  AuthCardSurface,
  AuthGateShell,
  AuthStepper,
} from "@/components/auth/AuthGateShell";

export function PendingApprovalView() {
  const {
    authGateStage,
    cloudUser,
    cloudProfile,
    cloudError,
    refreshAccessProfile,
    signOutCloud,
  } = useFinance();

  const [isChecking, setIsChecking] = useState(false);

  const isRejected = authGateStage === "REJECTED";
  const isSuspended = authGateStage === "SUSPENDED";

  const handleCheckNow = async () => {
    setIsChecking(true);
    try {
      await refreshAccessProfile();
    } finally {
      setIsChecking(false);
    }
  };

  const statusText = isRejected
    ? "Đã từ chối"
    : isSuspended
    ? "Đang tạm khóa"
    : "Đang chờ duyệt";

  return (
    <AuthGateShell maxWidthClass="max-w-lg" brandSubtitle="Tài chính & Tổ ấm Riêng tư">
      <div className="px-4 pt-3.5 pb-6 md:p-0">
        <AuthCardSurface
          bottomSheetOnMobile={false}
          showMobileHandle={false}
          className="px-5 py-6 sm:p-7 space-y-5"
        >
          <AuthStepper currentStep={2} />

        <div className="flex items-start gap-3.5">
          <div
            className={`w-12 h-12 rounded-2xl border flex items-center justify-center shrink-0 ${
              isRejected || isSuspended
                ? "bg-rose-50 dark:bg-rose-500/15 border-rose-200 dark:border-rose-400/30 text-rose-600 dark:text-rose-300"
                : "bg-amber-50 dark:bg-amber-500/15 border-amber-200 dark:border-amber-400/30 text-amber-600 dark:text-amber-300"
            }`}
          >
            {isRejected ? (
              <Ban className="w-6 h-6" />
            ) : isSuspended ? (
              <ShieldAlert className="w-6 h-6" />
            ) : (
              <Clock className="w-6 h-6" />
            )}
          </div>

          <div className="space-y-1">
            <h2 className="font-display text-lg font-bold text-[#172B4D] dark:text-white leading-snug">
              {isRejected
                ? "Yêu cầu truy cập chưa được chấp thuận"
                : isSuspended
                ? "Tài khoản đang tạm khóa truy cập"
                : "Đang chờ Quản trị viên phê duyệt"}
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-300/90 leading-relaxed">
              {isRejected
                ? "Quản trị viên chưa cấp quyền mở dữ liệu HOME MONI cho tài khoản này."
                : isSuspended
                ? "Quyền truy cập của tài khoản này hiện đang tạm dừng. Hãy liên hệ Quản trị viên gia đình để mở lại."
                : "Bạn đã đăng nhập thành công. Quản trị viên Tổ ấm cần bấm Phê duyệt trước khi dữ liệu gia đình được mở khóa."}
            </p>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-[#DCE4EE] dark:border-white/10 space-y-2 text-xs">
          <div className="flex items-center justify-between gap-2 text-slate-600 dark:text-slate-300">
            <span>Tài khoản đang đăng nhập</span>
            <span
              className={`font-semibold ${
                isRejected || isSuspended
                  ? "text-rose-600 dark:text-rose-300"
                  : "text-amber-700 dark:text-amber-300"
              }`}
            >
              {statusText}
            </span>
          </div>
          <p className="font-mono font-semibold text-[#172B4D] dark:text-white break-all">
            {cloudUser?.email}
          </p>
          {cloudProfile?.displayName && (
            <p className="text-slate-600 dark:text-slate-300">
              Tên hiển thị:{" "}
              <strong className="text-[#172B4D] dark:text-white">
                {cloudProfile.displayName}
              </strong>
            </p>
          )}
        </div>

        {cloudError && (
          <div
            role="alert"
            className="p-3 rounded-xl bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-400/35 text-rose-700 dark:text-rose-200 text-xs font-medium flex items-start gap-2"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{cloudError}</span>
          </div>
        )}

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          <button
            type="button"
            disabled={isChecking}
            onClick={() => void handleCheckNow()}
            className="min-h-[46px] flex-1 px-4 py-2.5 rounded-xl bg-[#2563EB] hover:bg-blue-600 text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer disabled:opacity-60 transition-colors shadow-sm"
          >
            <RefreshCw className={`w-4 h-4 shrink-0 ${isChecking ? "animate-spin" : ""}`} />
            <span>{isChecking ? "Đang kiểm tra..." : "Kiểm tra trạng thái ngay"}</span>
          </button>

          <button
            type="button"
            onClick={() => void signOutCloud({ purgeLocalDeviceCache: true })}
            className="min-h-[46px] px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-white/8 hover:bg-rose-50 dark:hover:bg-rose-500/15 border border-[#DCE4EE] dark:border-white/15 hover:border-rose-300 dark:hover:border-rose-400/30 text-slate-700 dark:text-slate-200 hover:text-rose-600 dark:hover:text-rose-200 text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            <span>Đổi Email khác</span>
          </button>
        </div>

        <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
          Ngay khi Quản trị viên bấm phê duyệt, màn hình này sẽ tự động mở khóa theo thời gian thực.
        </p>
        </AuthCardSurface>
      </div>
    </AuthGateShell>
  );
}
