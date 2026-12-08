"use client";

import React, { useState } from "react";
import { motion } from "motion/react";
import {
  AlertCircle,
  Ban,
  Clock,
  LogOut,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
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

  const statusText = isRejected
    ? "Đã từ chối"
    : isSuspended
    ? "Đang tạm khóa"
    : "Đang chờ duyệt";

  return (
    <div className="relative min-h-[100dvh] w-full overflow-x-hidden bg-gradient-to-br from-[#0B1120] via-[#0F172A] to-[#172554] text-white flex flex-col justify-between md:justify-center pt-safe">
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 bg-[radial-gradient(ellipse_at_top_left,_rgba(37,99,235,0.18),_transparent_55%),radial-gradient(ellipse_at_bottom_right,_rgba(15,118,110,0.12),_transparent_55%)]"
      />

      <div className="relative z-10 w-full max-w-lg mx-auto flex-1 md:flex-none flex flex-col justify-between md:justify-center md:px-6 md:py-8">
        <header className="px-5 md:px-0 pt-3 pb-4 md:pb-5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/10 border border-white/15 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5 text-sky-300" />
            </div>
            <div>
              <h1 className="font-display text-base sm:text-lg font-extrabold tracking-tight text-white leading-tight">
                HOME MONI
              </h1>
              <p className="text-[11px] sm:text-xs text-slate-300/85">
                Tài chính &amp; Tổ ấm Riêng tư
              </p>
            </div>
          </div>
        </header>

        <motion.section
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
          className="mt-auto md:mt-0 rounded-t-3xl md:rounded-3xl bg-[#111C33]/94 md:bg-[#111C33]/88 backdrop-blur-xl text-slate-100 px-5 pt-3 pb-7 sm:p-7 shadow-2xl border-t md:border border-white/15 space-y-5 pb-safe"
        >
          <div
            aria-hidden="true"
            className="w-10 h-1 rounded-full bg-white/20 mx-auto md:hidden"
          />

          {/* Stepper Indicator */}
          <div className="flex items-center gap-2 text-xs font-medium text-slate-400">
            <span className="text-emerald-300 font-semibold whitespace-nowrap">
              <span className="font-mono text-[11px] mr-1">✓</span>Tài khoản
            </span>
            <span aria-hidden="true" className="text-slate-600">
              ·
            </span>
            <span className="text-white font-bold whitespace-nowrap">
              <span className="font-mono text-[11px] mr-1">02.</span>Phê duyệt
            </span>
            <span aria-hidden="true" className="text-slate-600">
              ·
            </span>
            <span className="text-slate-500 whitespace-nowrap">
              <span className="font-mono text-[11px] mr-1">03.</span>Tổ ấm
            </span>
          </div>

          <div className="flex items-start gap-3.5">
            <div
              className={`w-12 h-12 rounded-2xl border flex items-center justify-center shrink-0 ${
                isRejected || isSuspended
                  ? "bg-rose-500/15 border-rose-400/30 text-rose-300"
                  : "bg-amber-500/15 border-amber-400/30 text-amber-300"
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
              <h2 className="font-display text-lg font-bold text-white leading-snug">
                {isRejected
                  ? "Yêu cầu truy cập chưa được chấp thuận"
                  : isSuspended
                  ? "Tài khoản đang tạm khóa truy cập"
                  : "Đang chờ Quản trị viên phê duyệt"}
              </h2>
              <p className="text-xs text-slate-300/90 leading-relaxed">
                {isRejected
                  ? "Quản trị viên chưa cấp quyền mở dữ liệu HOME MONI cho tài khoản này."
                  : isSuspended
                  ? "Quyền truy cập của tài khoản này hiện đang tạm dừng. Hãy liên hệ Quản trị viên gia đình để mở lại."
                  : "Bạn đã đăng nhập thành công. Quản trị viên Tổ ấm cần bấm Phê duyệt trước khi dữ liệu gia đình được mở khóa."}
              </p>
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-slate-950/60 border border-white/10 space-y-2 text-xs">
            <div className="flex items-center justify-between gap-2 text-slate-300">
              <span>Tài khoản đang đăng nhập</span>
              <span
                className={`font-semibold ${
                  isRejected || isSuspended ? "text-rose-300" : "text-amber-300"
                }`}
              >
                {statusText}
              </span>
            </div>
            <p className="font-mono font-semibold text-white break-all">{cloudUser?.email}</p>
            {cloudProfile?.displayName && (
              <p className="text-slate-300">
                Tên hiển thị: <strong className="text-white">{cloudProfile.displayName}</strong>
              </p>
            )}
          </div>

          {cloudError && (
            <div
              role="alert"
              className="p-3 rounded-xl bg-rose-500/15 border border-rose-400/35 text-rose-200 text-xs font-medium flex items-start gap-2"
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
              className="min-h-[46px] flex-1 px-4 py-2.5 rounded-xl bg-[#2563EB] hover:bg-blue-500 text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer disabled:opacity-60 transition-colors"
            >
              <RefreshCw className={`w-4 h-4 shrink-0 ${isChecking ? "animate-spin" : ""}`} />
              <span>{isChecking ? "Đang kiểm tra..." : "Kiểm tra trạng thái ngay"}</span>
            </button>

            <button
              type="button"
              onClick={() => void signOutCloud({ purgeLocalDeviceCache: true })}
              className="min-h-[46px] px-4 py-2.5 rounded-xl bg-white/8 hover:bg-rose-500/15 border border-white/15 hover:border-rose-400/30 text-slate-200 hover:text-rose-200 text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
            >
              <LogOut className="w-4 h-4 shrink-0" />
              <span>Đổi Email khác</span>
            </button>
          </div>

          <p className="text-[11px] text-slate-400 leading-relaxed">
            Ngay khi Quản trị viên bấm phê duyệt, màn hình này sẽ tự động mở khóa theo thời gian thực.
          </p>
        </motion.section>
      </div>
    </div>
  );
}
