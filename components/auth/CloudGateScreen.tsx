"use client";

import React, { useState } from "react";
import { Home, KeyRound, LogOut, ShieldCheck, Users } from "lucide-react";
import { useFinance } from "@/context/FinanceContext";
import { CloudAuthForm } from "@/components/auth/CloudAuthForm";
import { AuthMemberId } from "@/types/finance";

export function CloudGateScreen() {
  const {
    authGateStage,
    cloudUser,
    cloudProfile,
    cloudError,
    clearCloudError,
    createCloudHousehold,
    joinCloudHousehold,
    signOutCloud,
  } = useFinance();

  const [householdMode, setHouseholdMode] = useState<"JOIN" | "CREATE">("JOIN");
  const [inviteCode, setInviteCode] = useState("");
  const [householdName, setHouseholdName] = useState("");
  const [memberSlot, setMemberSlot] = useState<AuthMemberId>(
    cloudProfile?.memberSlot || "HUSBAND"
  );
  const [isBusy, setIsBusy] = useState(false);

  const handleCreateOrJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    clearCloudError();
    setIsBusy(true);
    try {
      if (householdMode === "JOIN") {
        await joinCloudHousehold(inviteCode.trim().toUpperCase(), memberSlot);
      } else {
        await createCloudHousehold(
          householdName.trim() || "Tổ ấm HOME MONI",
          memberSlot
        );
      }
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <div className="min-h-[100dvh] w-full bg-gradient-to-br from-[#0F172A] via-[#172554] to-[#0B1120] text-white flex flex-col justify-between p-4 sm:p-8 pt-safe pb-safe">
      <header className="max-w-5xl w-full mx-auto flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-white/10 border border-white/20 flex items-center justify-center shadow-sm">
            <ShieldCheck className="w-5 h-5 text-emerald-300" />
          </div>
          <div>
            <h1 className="text-base sm:text-lg font-black tracking-wide text-white leading-tight">
              HOME MONI
            </h1>
            <p className="text-[11px] text-slate-300 font-medium">
              Hệ sinh thái Tài chính & Tổ ấm Riêng tư
            </p>
          </div>
        </div>

        {cloudUser && (
          <button
            type="button"
            onClick={() => void signOutCloud({ purgeLocalDeviceCache: false })}
            className="min-h-[38px] px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Đổi Email khác</span>
          </button>
        )}
      </header>

      <main className="flex-1 flex items-center justify-center py-6">
        <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <section className="lg:col-span-5 rounded-3xl bg-white/8 backdrop-blur-md border border-white/15 p-6 sm:p-8 flex flex-col justify-between gap-6">
            <div className="space-y-4">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-lg bg-emerald-500/15 border border-emerald-400/30 text-emerald-200 text-xs font-bold">
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <span>Zero-Exposure Cloud Gate</span>
              </div>
              <h2 className="text-xl sm:text-2xl font-extrabold leading-snug text-white">
                {authGateStage === "NEEDS_HOUSEHOLD"
                  ? "Kết nối vào Tổ ấm gia đình"
                  : "Đăng nhập Cloud để mở không gian làm việc"}
              </h2>
              <p className="text-xs sm:text-sm text-slate-200/90 leading-relaxed">
                {authGateStage === "NEEDS_HOUSEHOLD"
                  ? "Tài khoản của bạn đã được Quản trị viên phê duyệt. Hãy tạo Tổ ấm mới hoặc nhập Mã mời từ vợ/chồng để đồng bộ dữ liệu thật theo thời gian thực."
                  : "Mọi số liệu tài chính, hồ sơ khoản vay và bản vẽ nội thất chỉ được tải về sau khi bạn đăng nhập đúng tài khoản Cloud và được Quản trị viên phê duyệt."}
              </p>
            </div>

            <div className="space-y-2.5 pt-4 border-t border-white/15 text-xs text-slate-200">
              <div className="flex items-start gap-2.5">
                <KeyRound className="w-4 h-4 text-sky-300 shrink-0 mt-0.5" />
                <span>Bảo vệ đa lớp bằng Supabase JWT, Row-Level Security & phê duyệt Admin.</span>
              </div>
              <div className="flex items-start gap-2.5">
                <Users className="w-4 h-4 text-sky-300 shrink-0 mt-0.5" />
                <span>Hỗ trợ chuyển đổi qua lại nhiều Email dự án độc lập trên cùng thiết bị.</span>
              </div>
            </div>
          </section>

          <section className="lg:col-span-7 rounded-3xl bg-white dark:bg-slate-900 text-[#172B4D] dark:text-slate-100 p-5 sm:p-7 shadow-2xl border border-white/40 dark:border-slate-800 flex flex-col justify-center">
            {authGateStage === "NEEDS_HOUSEHOLD" ? (
              <div className="space-y-5">
                <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-200 dark:border-slate-800">
                  <div>
                    <p className="text-xs font-bold text-emerald-600 dark:text-emerald-400">
                      Đã phê duyệt truy cập
                    </p>
                    <p className="text-sm font-extrabold">
                      {cloudProfile?.displayName || cloudUser?.email}
                    </p>
                    <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                      {cloudUser?.email}
                    </p>
                  </div>
                  <div className="inline-flex p-1 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                    <button
                      type="button"
                      onClick={() => setHouseholdMode("JOIN")}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                        householdMode === "JOIN"
                          ? "bg-white dark:bg-slate-900 text-blue-600 shadow-xs"
                          : "text-slate-600 dark:text-slate-300"
                      }`}
                    >
                      Nhập Mã mời
                    </button>
                    <button
                      type="button"
                      onClick={() => setHouseholdMode("CREATE")}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                        householdMode === "CREATE"
                          ? "bg-white dark:bg-slate-900 text-blue-600 shadow-xs"
                          : "text-slate-600 dark:text-slate-300"
                      }`}
                    >
                      Tạo Tổ ấm mới
                    </button>
                  </div>
                </div>

                {cloudError && (
                  <div
                    role="alert"
                    className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-semibold"
                  >
                    {cloudError}
                  </div>
                )}

                <form onSubmit={(e) => void handleCreateOrJoin(e)} className="space-y-4">
                  {householdMode === "JOIN" ? (
                    <div>
                      <label
                        htmlFor="gate-invite-code"
                        className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1"
                      >
                        Mã mời Tổ ấm (8 ký tự)
                      </label>
                      <input
                        id="gate-invite-code"
                        type="text"
                        required
                        value={inviteCode}
                        onChange={(e) => setInviteCode(e.target.value)}
                        placeholder="Ví dụ: HM7K9P2A"
                        className="w-full min-h-[42px] bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl px-3.5 py-2 text-sm font-mono font-bold uppercase tracking-widest outline-none focus:border-blue-600"
                      />
                    </div>
                  ) : (
                    <div>
                      <label
                        htmlFor="gate-household-name"
                        className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1"
                      >
                        Tên Tổ ấm / Dự án
                      </label>
                      <input
                        id="gate-household-name"
                        type="text"
                        required
                        value={householdName}
                        onChange={(e) => setHouseholdName(e.target.value)}
                        placeholder="Ví dụ: Gia đình nhỏ của chúng mình"
                        className="w-full min-h-[42px] bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl px-3.5 py-2 text-sm font-semibold outline-none focus:border-blue-600"
                      />
                    </div>
                  )}

                  <div>
                    <span className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1.5">
                      Vị trí thành viên trong Tổ ấm
                    </span>
                    <div className="grid grid-cols-2 gap-2">
                      {(
                        [
                          { id: "HUSBAND" as AuthMemberId, label: "Thành viên 1 (Chồng)" },
                          { id: "WIFE" as AuthMemberId, label: "Thành viên 2 (Vợ)" },
                        ] as const
                      ).map((slot) => (
                        <button
                          key={slot.id}
                          type="button"
                          onClick={() => setMemberSlot(slot.id)}
                          className={`min-h-[40px] px-3 py-2 rounded-xl border text-xs font-bold cursor-pointer ${
                            memberSlot === slot.id
                              ? "bg-blue-50 dark:bg-blue-950/60 border-blue-500 text-blue-700 dark:text-blue-200"
                              : "bg-white dark:bg-slate-950 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
                          }`}
                        >
                          {slot.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={isBusy}
                    className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                  >
                    <Home className="w-4 h-4" />
                    <span>
                      {isBusy
                        ? "Đang kết nối Tổ ấm..."
                        : householdMode === "JOIN"
                        ? "Tham gia Tổ ấm & Đồng bộ dữ liệu"
                        : "Khởi tạo Tổ ấm Cloud"}
                    </span>
                  </button>
                </form>
              </div>
            ) : (
              <CloudAuthForm defaultMode="SIGNIN" />
            )}
          </section>
        </div>
      </main>

      <footer className="max-w-5xl w-full mx-auto text-center text-[11px] text-slate-400">
        HOME MONI · Chỉ hiển thị dữ liệu gia đình thật sau khi xác thực và phê duyệt.
      </footer>
    </div>
  );
}
