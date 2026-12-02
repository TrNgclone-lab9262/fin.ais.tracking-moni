"use client";

import React, { useState } from "react";
import { Ban, Clock, LogOut, RefreshCw, ShieldAlert, ShieldCheck } from "lucide-react";
import { useFinance } from "@/context/FinanceContext";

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

  return (
    <div className="min-h-[100dvh] w-full bg-gradient-to-br from-[#0F172A] via-[#172554] to-[#0B1120] text-white flex items-center justify-center p-4 sm:p-8 pt-safe pb-safe">
      <div className="w-full max-w-lg rounded-3xl bg-white dark:bg-slate-900 text-[#172B4D] dark:text-slate-100 p-6 sm:p-8 shadow-2xl border border-white/30 dark:border-slate-800 space-y-5">
        <div className="flex items-start gap-3.5">
          <div
            className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${
              isRejected || isSuspended
                ? "bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400"
                : "bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400"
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
            <h1 className="text-lg font-extrabold leading-snug">
              {isRejected
                ? "Yêu cầu truy cập đã bị từ chối"
                : isSuspended
                ? "Tài khoản đang bị tạm khóa"
                : "Đang chờ Quản trị viên phê duyệt"}
            </h1>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              {isRejected
                ? "Quản trị viên chưa cấp quyền truy cập hệ thống HOME MONI cho tài khoản này."
                : isSuspended
                ? "Quyền truy cập của tài khoản này hiện đang tạm khóa. Hãy liên hệ Quản trị viên gia đình để mở lại."
                : "Bạn đã đăng nhập Cloud thành công. Để bảo vệ dữ liệu gia đình, Quản trị viên cần bấm Phê duyệt trước khi ứng dụng mở khóa dữ liệu."}
            </p>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-1.5 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-slate-500 dark:text-slate-400">Tài khoản đang đăng nhập</span>
            <span className="inline-flex items-center gap-1 font-bold text-slate-700 dark:text-slate-200">
              <ShieldCheck className="w-3.5 h-3.5 text-blue-600" />
              <span>{cloudProfile?.accessStatus || "PENDING"}</span>
            </span>
          </div>
          <p className="font-mono font-bold text-slate-800 dark:text-slate-100 break-all">
            {cloudUser?.email}
          </p>
          {cloudProfile?.displayName && (
            <p className="text-slate-600 dark:text-slate-300">
              Tên hiển thị: <strong>{cloudProfile.displayName}</strong>
            </p>
          )}
        </div>

        {cloudError && (
          <div
            role="alert"
            className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-semibold"
          >
            {cloudError}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={isChecking}
            onClick={() => void handleCheckNow()}
            className="min-h-[42px] flex-1 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-4 h-4 ${isChecking ? "animate-spin" : ""}`} />
            <span>{isChecking ? "Đang kiểm tra..." : "Kiểm tra trạng thái ngay"}</span>
          </button>

          <button
            type="button"
            onClick={() => void signOutCloud({ purgeLocalDeviceCache: true })}
            className="min-h-[42px] px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-rose-50 dark:hover:bg-rose-950/50 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:text-rose-600 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Đăng xuất / Đổi Email khác</span>
          </button>
        </div>

        <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
          Mẹo: Ngay khi Quản trị viên phê duyệt trong Tổ ấm của họ, màn hình này sẽ tự động mở khóa theo thời gian thực.
        </p>
      </div>
    </div>
  );
}
