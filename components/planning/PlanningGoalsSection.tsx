"use client";

import React, { useState } from "react";
import {
  Plus,
  CheckCircle2,
  X,
  Coins,
  ShieldAlert,
  Plane,
  Laptop,
  Trash2,
  Edit2,
  Home,
} from "lucide-react";
import { useFinance } from "@/context/FinanceContext";
import { formatVNDMasked } from "@/lib/formatters";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { MotionDialog } from "@/components/common/MotionPrimitives";
import { SavingsGoal } from "@/types/finance";
import { GoalDepositSheet } from "@/components/mobile/sheets/GoalDepositSheet";

export function PlanningGoalsSection() {
  const {
    goals,
    isPrivacyMode,
    addGoal,
    updateGoal,
    deleteGoal,
  } = useFinance();

  const [isGoalModalOpen, setIsGoalModalOpen] = useState(false);
  const [depositGoalId, setDepositGoalId] = useState<string | null>(null);
  const [deleteGoalId, setDeleteGoalId] = useState<string | null>(null);
  const [goalFormError, setGoalFormError] = useState<string | null>(null);

  const [editingGoal, setEditingGoal] = useState<SavingsGoal | null>(null);
  const [goalName, setGoalName] = useState("");
  const [goalTarget, setGoalTarget] = useState("");
  const [goalCurrent, setGoalCurrent] = useState("");
  const [goalDeadline, setGoalDeadline] = useState("");

  const handleOpenCreateGoal = () => {
    setEditingGoal(null);
    setGoalFormError(null);
    setGoalName("");
    setGoalTarget("");
    setGoalCurrent("");
    setGoalDeadline("");
    setIsGoalModalOpen(true);
  };

  const handleOpenEditGoal = (goal: SavingsGoal) => {
    setEditingGoal(goal);
    setGoalFormError(null);
    setGoalName(goal.name);
    setGoalTarget(new Intl.NumberFormat("vi-VN").format(goal.targetAmount));
    setGoalCurrent(new Intl.NumberFormat("vi-VN").format(goal.currentAmount));
    setGoalDeadline(goal.deadline || "");
    setIsGoalModalOpen(true);
  };

  const handleSaveGoal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!goalName.trim()) {
      setGoalFormError("Vui lòng nhập tên mục tiêu.");
      return;
    }

    const target = parseFloat(goalTarget.replace(/[^0-9]/g, "")) || 0;
    if (target <= 0) {
      setGoalFormError("Số tiền mục tiêu phải lớn hơn 0.");
      return;
    }
    const current = parseFloat(goalCurrent.replace(/[^0-9]/g, "")) || 0;
    setGoalFormError(null);

    if (editingGoal) {
      updateGoal(editingGoal.id, {
        name: goalName.trim(),
        targetAmount: target,
        currentAmount: current,
        deadline: goalDeadline || undefined,
      });
    } else {
      addGoal({
        name: goalName.trim(),
        targetAmount: target,
        currentAmount: current,
        deadline: goalDeadline || undefined,
      });
    }

    setEditingGoal(null);
    setGoalName("");
    setGoalTarget("");
    setGoalCurrent("");
    setGoalDeadline("");
    setIsGoalModalOpen(false);
  };

  const getGoalIcon = (name: string) => {
    const lower = name.toLowerCase();
    if (lower.includes("nhà")) return <Home className="w-5 h-5 text-indigo-600" />;
    if (lower.includes("khẩn cấp") || lower.includes("quỹ")) return <ShieldAlert className="w-5 h-5 text-rose-500" />;
    if (lower.includes("du lịch") || lower.includes("đà lạt") || lower.includes("vé") || lower.includes("nhật"))
      return <Plane className="w-5 h-5 text-blue-500" />;
    return <Laptop className="w-5 h-5 text-amber-500" />;
  };

  return (
    <div className="space-y-6">
      <div className="bg-white dark:bg-slate-900 rounded-xl p-6 border border-[#DCE4EE] dark:border-slate-800 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="text-base font-bold text-[#172B4D] dark:text-slate-100">Mục tiêu tài chính</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 font-medium mt-0.5">
            Đặt mục tiêu tiết kiệm và ghi nhận dòng tiền nạp hũ minh bạch
          </p>
        </div>
        <button
          onClick={handleOpenCreateGoal}
          className="flex items-center gap-1.5 px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-md text-xs sm:text-sm font-bold shadow-xs active:scale-95 transition-all self-start sm:self-auto cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Thêm mục tiêu</span>
        </button>
      </div>

      {goals.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 rounded-xl p-10 border border-dashed border-[#DCE4EE] dark:border-slate-700 text-center space-y-3">
          <p className="text-sm font-bold text-[#172B4D] dark:text-slate-100">
            Chưa có mục tiêu tiết kiệm nào
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            Tạo quỹ dự phòng khẩn cấp, quỹ nhận nhà hoặc mục tiêu du lịch để theo dõi tiến độ nạp hũ hàng tháng.
          </p>
          <button
            type="button"
            onClick={handleOpenCreateGoal}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Thêm mục tiêu đầu tiên</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {goals.map((g) => {
            const pct = g.targetAmount > 0 ? Math.min(100, Math.round((g.currentAmount / g.targetAmount) * 100)) : 0;
            const isDone = pct === 100;
            const remainingGoal = Math.max(0, g.targetAmount - g.currentAmount);
            let monthsLeft = 12;
            if (g.deadline) {
              const today = new Date();
              const dl = new Date(`${g.deadline}T00:00:00`);
              if (!Number.isNaN(dl.getTime())) {
                monthsLeft = Math.max(
                  1,
                  (dl.getFullYear() - today.getFullYear()) * 12 + (dl.getMonth() - today.getMonth())
                );
              }
            }

            return (
              <div
                key={g.id}
                className="bg-white dark:bg-slate-900 rounded-xl p-5 sm:p-6 border border-[#DCE4EE] dark:border-slate-800 shadow-xs flex flex-col justify-between space-y-4"
              >
                <div>
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-lg bg-slate-50 dark:bg-slate-800 flex items-center justify-center border border-[#E9EEF5] dark:border-slate-700">
                        {getGoalIcon(g.name)}
                      </div>
                      <div>
                        <h4 className="font-bold text-[#172B4D] dark:text-slate-100 text-sm">{g.name}</h4>
                        <p className="text-[11px] text-slate-400 font-medium">
                          {g.deadline ? `Hạn: ${g.deadline.split("-").reverse().join("/")}` : "Không đặt hạn"}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="mt-4">
                    <div className="flex justify-between items-baseline mb-1.5 text-xs">
                      <span className="font-black text-[#172B4D] dark:text-slate-100">
                        {formatVNDMasked(g.currentAmount, isPrivacyMode)}
                      </span>
                      <span className="text-slate-400 font-semibold">
                        / {formatVNDMasked(g.targetAmount, isPrivacyMode)}
                      </span>
                    </div>

                    <div className="w-full h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${
                          isDone ? "bg-emerald-500" : "bg-blue-600"
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>

                    <div className="flex justify-between items-center text-[11px] mt-2 font-medium">
                      <span className="text-slate-500 dark:text-slate-400">
                        {isDone ? (
                          <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-semibold">
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                            <span>Đã hoàn thành!</span>
                          </span>
                        ) : (
                          `Tiến độ: ${pct}%`
                        )}
                      </span>
                      {!isDone && (
                        <span className="text-blue-600 dark:text-blue-400 font-semibold">
                          Cần ~{formatVNDMasked(Math.round(remainingGoal / monthsLeft), isPrivacyMode)}/tháng
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="pt-3 border-t border-[#E9EEF5] dark:border-slate-800 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    {!isDone ? (
                      <button
                        onClick={() => setDepositGoalId(g.id)}
                        className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-50 dark:bg-blue-500/15 hover:bg-blue-100 dark:hover:bg-blue-500/25 text-blue-600 dark:text-blue-400 text-xs font-semibold rounded-md transition-colors cursor-pointer"
                      >
                        <Coins className="w-3.5 h-3.5" />
                        <span>Nạp thêm</span>
                      </button>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 text-xs font-bold">
                        <CheckCircle2 className="w-4 h-4" /> Đạt mục tiêu
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => handleOpenEditGoal(g)}
                      title="Chỉnh sửa mục tiêu"
                      className="p-1.5 text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-500/15 rounded-md transition-colors cursor-pointer"
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => setDeleteGoalId(g.id)}
                      title="Xóa mục tiêu"
                      className="p-1.5 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/15 rounded-md transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <GoalDepositSheet
        goal={goals.find((g) => g.id === depositGoalId) || null}
        isOpen={depositGoalId !== null}
        onClose={() => setDepositGoalId(null)}
      />

      <MotionDialog
        isOpen={isGoalModalOpen}
        onClose={() => {
          setIsGoalModalOpen(false);
          setEditingGoal(null);
        }}
        zIndexClass="z-[55]"
        backdropClassName="bg-black/60 backdrop-blur-xs"
        panelClassName="w-full max-w-md bg-white dark:bg-slate-900 rounded-xl shadow-2xl p-6 border border-[#DCE4EE] dark:border-slate-800 max-h-[90dvh] overflow-y-auto"
        ariaLabel={editingGoal ? "Chỉnh sửa mục tiêu tiết kiệm" : "Thêm mục tiêu tiết kiệm"}
      >
        <div className="flex items-center justify-between pb-3 border-b border-[#E9EEF5] dark:border-slate-800">
          <h3 className="text-base font-bold text-[#172B4D] dark:text-slate-100">
            {editingGoal ? "Chỉnh sửa mục tiêu tiết kiệm" : "Thêm mục tiêu tiết kiệm"}
          </h3>
          <button
            onClick={() => {
              setIsGoalModalOpen(false);
              setEditingGoal(null);
            }}
            className="text-slate-400 p-1 hover:text-slate-600 dark:hover:text-slate-200 rounded-md transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSaveGoal} className="space-y-3.5 pt-4">
          {goalFormError && (
            <p role="alert" className="text-xs font-semibold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 rounded-lg px-3 py-2">
              {goalFormError}
            </p>
          )}
          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Tên mục tiêu</label>
            <input
              type="text"
              required
              value={goalName}
              onChange={(e) => setGoalName(e.target.value)}
              placeholder="VD: Quỹ dự phòng, Mua xe máy..."
              className="w-full bg-slate-50 dark:bg-slate-800 border border-[#DCE4EE] dark:border-slate-700 rounded-lg px-3.5 py-2 text-sm text-slate-800 dark:text-slate-100 outline-none focus:border-blue-500 font-semibold"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Số tiền mục tiêu (VND)</label>
            <input
              type="text"
              required
              value={goalTarget}
              onChange={(e) => {
                const raw = e.target.value.replace(/[^0-9]/g, "");
                setGoalTarget(raw ? new Intl.NumberFormat("vi-VN").format(parseInt(raw, 10)) : "");
              }}
              placeholder="VD: 50.000.000"
              className="w-full bg-slate-50 dark:bg-slate-800 border border-[#DCE4EE] dark:border-slate-700 rounded-lg px-3.5 py-2 text-sm text-slate-800 dark:text-slate-100 outline-none focus:border-blue-500 font-bold"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Hiện đã có (VND)</label>
            <input
              type="text"
              value={goalCurrent}
              onChange={(e) => {
                const raw = e.target.value.replace(/[^0-9]/g, "");
                setGoalCurrent(raw ? new Intl.NumberFormat("vi-VN").format(parseInt(raw, 10)) : "");
              }}
              placeholder="0"
              className="w-full bg-slate-50 dark:bg-slate-800 border border-[#DCE4EE] dark:border-slate-700 rounded-lg px-3.5 py-2 text-sm text-slate-800 dark:text-slate-100 outline-none focus:border-blue-500 font-bold"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Hạn mục tiêu (Tùy chọn)</label>
            <input
              type="date"
              value={goalDeadline}
              onChange={(e) => setGoalDeadline(e.target.value)}
              className="w-full bg-slate-50 dark:bg-slate-800 border border-[#DCE4EE] dark:border-slate-700 rounded-lg px-3.5 py-2 text-sm text-slate-800 dark:text-slate-100 outline-none focus:border-blue-500 font-semibold"
            />
          </div>

          <div className="pt-2 flex gap-3">
            <button
              type="button"
              onClick={() => {
                setIsGoalModalOpen(false);
                setEditingGoal(null);
              }}
              className="flex-1 py-2.5 rounded-md text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="submit"
              className="flex-1 py-2.5 rounded-md text-xs font-bold bg-blue-600 text-white hover:bg-blue-700 shadow-xs transition-colors cursor-pointer"
            >
              {editingGoal ? "Cập nhật mục tiêu" : "Lưu mục tiêu"}
            </button>
          </div>
        </form>
      </MotionDialog>

      <ConfirmDialog
        isOpen={deleteGoalId !== null}
        title="Xóa mục tiêu này?"
        message="Mục tiêu tiết kiệm này sẽ bị xóa khỏi kế hoạch tài chính của bạn."
        confirmLabel="Xóa mục tiêu"
        cancelLabel="Hủy"
        isDanger={true}
        onConfirm={() => {
          if (deleteGoalId) {
            deleteGoal(deleteGoalId);
            setDeleteGoalId(null);
          }
        }}
        onCancel={() => setDeleteGoalId(null)}
      />
    </div>
  );
}
