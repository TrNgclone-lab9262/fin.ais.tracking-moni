"use client";

import React from "react";
import { X } from "lucide-react";
import {
  Account,
  AppSettings,
  DebtItem,
  DebtType,
  FamilyMember,
  InvestmentItem,
  InvestmentType,
} from "@/types/finance";
import { formatVNDMasked } from "@/lib/formatters";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { MotionDialog } from "@/components/common/MotionPrimitives";

interface DebtAndInvestModalsProps {
  accounts: Account[];
  settings: AppSettings;
  isPrivacyMode: boolean;

  payTargetDebt: DebtItem | null;
  payAmount: string;
  paySourceAccountId: string;
  payFormError: string | null;
  onChangePayAmount: (v: string) => void;
  onChangePaySourceAccountId: (v: string) => void;
  onClosePayModal: () => void;
  onSubmitPayDebt: (e: React.FormEvent) => void;

  isDebtModalOpen: boolean;
  editingDebt: DebtItem | null;
  debtFormError: string | null;
  debtType: DebtType;
  debtName: string;
  debtTotal: string;
  debtMemberId: FamilyMember;
  debtStartDate: string;
  debtDueDate: string;
  debtInterest: string;
  onChangeDebtType: (v: DebtType) => void;
  onChangeDebtName: (v: string) => void;
  onChangeDebtTotal: (v: string) => void;
  onChangeDebtMemberId: (v: FamilyMember) => void;
  onChangeDebtStartDate: (v: string) => void;
  onChangeDebtDueDate: (v: string) => void;
  onChangeDebtInterest: (v: string) => void;
  onCloseDebtModal: () => void;
  onSubmitDebt: (e: React.FormEvent) => void;

  isInvestModalOpen: boolean;
  editingInvest: InvestmentItem | null;
  investFormError: string | null;
  invName: string;
  invType: InvestmentType;
  invMemberId: FamilyMember;
  invAmount: string;
  invCurrentValue: string;
  invProfit: string;
  invStartDate: string;
  onChangeInvName: (v: string) => void;
  onChangeInvType: (v: InvestmentType) => void;
  onChangeInvMemberId: (v: FamilyMember) => void;
  onChangeInvAmount: (v: string) => void;
  onChangeInvCurrentValue: (v: string) => void;
  onChangeInvProfit: (v: string) => void;
  onChangeInvStartDate: (v: string) => void;
  onCloseInvestModal: () => void;
  onSubmitInvest: (e: React.FormEvent) => void;

  deleteDebtId: string | null;
  onConfirmDeleteDebt: () => void;
  onCancelDeleteDebt: () => void;

  deleteInvestId: string | null;
  onConfirmDeleteInvest: () => void;
  onCancelDeleteInvest: () => void;
}

export function DebtAndInvestModals({
  accounts,
  settings,
  isPrivacyMode,
  payTargetDebt,
  payAmount,
  paySourceAccountId,
  payFormError,
  onChangePayAmount,
  onChangePaySourceAccountId,
  onClosePayModal,
  onSubmitPayDebt,
  isDebtModalOpen,
  editingDebt,
  debtFormError,
  debtType,
  debtName,
  debtTotal,
  debtMemberId,
  debtStartDate,
  debtDueDate,
  debtInterest,
  onChangeDebtType,
  onChangeDebtName,
  onChangeDebtTotal,
  onChangeDebtMemberId,
  onChangeDebtStartDate,
  onChangeDebtDueDate,
  onChangeDebtInterest,
  onCloseDebtModal,
  onSubmitDebt,
  isInvestModalOpen,
  editingInvest,
  investFormError,
  invName,
  invType,
  invMemberId,
  invAmount,
  invCurrentValue,
  invProfit,
  invStartDate,
  onChangeInvName,
  onChangeInvType,
  onChangeInvMemberId,
  onChangeInvAmount,
  onChangeInvCurrentValue,
  onChangeInvProfit,
  onChangeInvStartDate,
  onCloseInvestModal,
  onSubmitInvest,
  deleteDebtId,
  onConfirmDeleteDebt,
  onCancelDeleteDebt,
  deleteInvestId,
  onConfirmDeleteInvest,
  onCancelDeleteInvest,
}: DebtAndInvestModalsProps) {
  return (
    <>
      {/* Modal Trả / Thu Nợ (có kết nối ví Event Sourcing) */}
      <MotionDialog
        isOpen={payTargetDebt !== null}
        onClose={onClosePayModal}
        zIndexClass="z-[55]"
        backdropClassName="bg-black/60 backdrop-blur-xs"
        panelClassName="w-full max-w-sm bg-white dark:bg-slate-900 rounded-xl shadow-2xl p-6 border border-[#DCE4EE] dark:border-slate-800 max-h-[90dvh] overflow-y-auto"
        ariaLabel={
          payTargetDebt
            ? `${payTargetDebt.type === "LEND" ? "Ghi nhận thu nợ" : "Ghi nhận trả nợ"} - ${payTargetDebt.name}`
            : "Thanh toán nợ"
        }
      >
        {payTargetDebt && (
          <>
            <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100 mb-1">
              {payTargetDebt.type === "LEND" ? "Ghi nhận thu nợ" : "Ghi nhận trả nợ"} -{" "}
              {payTargetDebt.name}
            </h3>
            <p className="text-xs text-slate-400 dark:text-slate-400 mb-4 tabular-nums">
              Còn lại:{" "}
              {formatVNDMasked(payTargetDebt.totalAmount - payTargetDebt.paidAmount, isPrivacyMode)}
            </p>

            <form onSubmit={onSubmitPayDebt} className="space-y-3.5">
              {payFormError && (
                <p
                  role="alert"
                  className="text-xs font-semibold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 rounded-lg px-3 py-2"
                >
                  {payFormError}
                </p>
              )}
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Số tiền đợt này (VND)
                </label>
                <input
                  type="text"
                  autoFocus
                  required
                  value={payAmount}
                  onChange={(e) => {
                    const raw = e.target.value.replace(/[^0-9]/g, "");
                    onChangePayAmount(
                      raw ? new Intl.NumberFormat("vi-VN").format(parseInt(raw, 10)) : ""
                    );
                  }}
                  placeholder="0"
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3.5 py-2 text-sm font-bold text-slate-800 dark:text-slate-100 outline-none focus:border-blue-500 tabular-nums"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Ghi nhận dòng tiền từ ví / ngân hàng
                </label>
                <select
                  value={paySourceAccountId}
                  onChange={(e) => onChangePaySourceAccountId(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100"
                >
                  <option value="">Chỉ cập nhật sổ nợ (Không trừ/cộng ví)</option>
                  {accounts
                    .filter((a) => a.type !== "CREDIT_CARD")
                    .map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name} ({formatVNDMasked(a.currentBalance, isPrivacyMode)})
                      </option>
                    ))}
                </select>
              </div>

              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={onClosePayModal}
                  className="flex-1 py-2.5 text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 rounded-md hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 text-xs font-bold bg-emerald-600 text-white rounded-md shadow-md hover:bg-emerald-700 transition-colors cursor-pointer"
                >
                  Xác nhận
                </button>
              </div>
            </form>
          </>
        )}
      </MotionDialog>

      {/* Modal Thêm / Sửa Khoản Nợ */}
      <MotionDialog
        isOpen={isDebtModalOpen}
        onClose={onCloseDebtModal}
        zIndexClass="z-[55]"
        backdropClassName="bg-black/60 backdrop-blur-xs"
        panelClassName="w-full max-w-md bg-white dark:bg-slate-900 rounded-xl shadow-2xl p-6 border border-[#DCE4EE] dark:border-slate-800 max-h-[90dvh] overflow-y-auto"
        ariaLabel={editingDebt ? "Chỉnh sửa khoản nợ" : "Thêm khoản nợ mới"}
      >
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
          <h3 className="text-base font-bold text-slate-800 dark:text-slate-100">
            {editingDebt ? "Chỉnh sửa khoản nợ" : "Thêm khoản nợ mới"}
          </h3>
          <button
            type="button"
            onClick={onCloseDebtModal}
            aria-label="Đóng hộp thoại khoản nợ"
            className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={onSubmitDebt} className="space-y-3.5 pt-4">
          {debtFormError && (
            <p
              role="alert"
              className="text-xs font-semibold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 rounded-lg px-3 py-2"
            >
              {debtFormError}
            </p>
          )}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => onChangeDebtType("BORROW")}
              className={`py-2 rounded-lg text-xs font-bold border cursor-pointer ${
                debtType === "BORROW"
                  ? "bg-rose-600 text-white border-rose-600"
                  : "bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700"
              }`}
            >
              Đi vay (Phải trả)
            </button>
            <button
              type="button"
              onClick={() => onChangeDebtType("LEND")}
              className={`py-2 rounded-lg text-xs font-bold border cursor-pointer ${
                debtType === "LEND"
                  ? "bg-blue-600 text-white border-blue-600"
                  : "bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700"
              }`}
            >
              Cho vay (Chờ thu)
            </button>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
              Tên khoản nợ
            </label>
            <input
              type="text"
              required
              value={debtName}
              onChange={(e) => onChangeDebtName(e.target.value)}
              placeholder="VD: Vay mua xe, Cho bạn mượn..."
              className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3.5 py-2 text-sm text-slate-800 dark:text-slate-100 outline-none focus:border-blue-500 font-semibold"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                Số tiền gốc (VND)
              </label>
              <input
                type="text"
                required
                value={debtTotal}
                onChange={(e) => {
                  const raw = e.target.value.replace(/[^0-9]/g, "");
                  onChangeDebtTotal(
                    raw ? new Intl.NumberFormat("vi-VN").format(parseInt(raw, 10)) : ""
                  );
                }}
                placeholder="0"
                className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3.5 py-2 text-sm text-slate-800 dark:text-slate-100 outline-none focus:border-blue-500 font-bold tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                Thành viên
              </label>
              <select
                value={debtMemberId}
                onChange={(e) => onChangeDebtMemberId(e.target.value as FamilyMember)}
                className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100"
              >
                <option value="SHARED">Tổ ấm chung</option>
                <option value="HUSBAND">{settings.husbandName}</option>
                <option value="WIFE">{settings.wifeName}</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                Ngày phát sinh
              </label>
              <input
                type="date"
                required
                value={debtStartDate}
                onChange={(e) => onChangeDebtStartDate(e.target.value)}
                className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-800 dark:text-slate-100 outline-none focus:border-blue-500 font-semibold"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                Ngày đáo hạn
              </label>
              <input
                type="date"
                required
                value={debtDueDate}
                onChange={(e) => onChangeDebtDueDate(e.target.value)}
                className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-800 dark:text-slate-100 outline-none focus:border-blue-500 font-semibold"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
              Lãi suất (%/năm)
            </label>
            <input
              type="number"
              step="0.1"
              value={debtInterest}
              onChange={(e) => onChangeDebtInterest(e.target.value)}
              placeholder="0"
              className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3.5 py-2 text-sm text-slate-800 dark:text-slate-100 outline-none focus:border-blue-500 font-semibold tabular-nums"
            />
          </div>

          <div className="pt-2 flex gap-3">
            <button
              type="button"
              onClick={onCloseDebtModal}
              className="flex-1 py-2.5 rounded-md text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="submit"
              className="flex-1 py-2.5 rounded-md text-xs font-bold bg-blue-600 text-white hover:bg-blue-700 shadow-md shadow-blue-600/25 transition-colors cursor-pointer"
            >
              {editingDebt ? "Lưu thay đổi" : "Lưu khoản nợ"}
            </button>
          </div>
        </form>
      </MotionDialog>

      {/* Modal Thêm / Sửa Đầu Tư */}
      <MotionDialog
        isOpen={isInvestModalOpen}
        onClose={onCloseInvestModal}
        zIndexClass="z-[55]"
        backdropClassName="bg-black/60 backdrop-blur-xs"
        panelClassName="w-full max-w-md bg-white dark:bg-slate-900 rounded-xl shadow-2xl p-6 border border-[#DCE4EE] dark:border-slate-800 max-h-[90dvh] overflow-y-auto"
        ariaLabel={editingInvest ? "Chỉnh sửa khoản đầu tư" : "Thêm khoản đầu tư"}
      >
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
          <h3 className="text-base font-bold text-slate-800 dark:text-slate-100">
            {editingInvest ? "Chỉnh sửa khoản đầu tư" : "Thêm khoản đầu tư"}
          </h3>
          <button
            type="button"
            onClick={onCloseInvestModal}
            aria-label="Đóng hộp thoại đầu tư"
            className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={onSubmitInvest} className="space-y-3.5 pt-4">
          {investFormError && (
            <p
              role="alert"
              className="text-xs font-semibold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 rounded-lg px-3 py-2"
            >
              {investFormError}
            </p>
          )}
          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
              Tên khoản đầu tư
            </label>
            <input
              type="text"
              required
              value={invName}
              onChange={(e) => onChangeInvName(e.target.value)}
              placeholder="VD: Vàng SJC, Cổ phiếu FPT..."
              className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3.5 py-2 text-sm text-slate-800 dark:text-slate-100 outline-none focus:border-blue-500 font-semibold"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                Loại đầu tư
              </label>
              <select
                value={invType}
                onChange={(e) => onChangeInvType(e.target.value as InvestmentType)}
                className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-800 dark:text-slate-100 outline-none focus:border-blue-500 font-semibold cursor-pointer"
              >
                <option value="GOLD">Vàng</option>
                <option value="SAVINGS">Tiết kiệm ngân hàng</option>
                <option value="STOCK">Cổ phiếu / Chứng khoán</option>
                <option value="OTHER">Khác</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                Thành viên
              </label>
              <select
                value={invMemberId}
                onChange={(e) => onChangeInvMemberId(e.target.value as FamilyMember)}
                className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100"
              >
                <option value="SHARED">Tổ ấm chung</option>
                <option value="HUSBAND">{settings.husbandName}</option>
                <option value="WIFE">{settings.wifeName}</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                Số tiền vốn gốc (VND)
              </label>
              <input
                type="text"
                required
                value={invAmount}
                onChange={(e) => {
                  const raw = e.target.value.replace(/[^0-9]/g, "");
                  onChangeInvAmount(
                    raw ? new Intl.NumberFormat("vi-VN").format(parseInt(raw, 10)) : ""
                  );
                }}
                placeholder="0"
                className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-800 dark:text-slate-100 outline-none focus:border-blue-500 font-bold tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                Giá trị hiện tại (VND)
              </label>
              <input
                type="text"
                value={invCurrentValue}
                onChange={(e) => {
                  const raw = e.target.value.replace(/[^0-9]/g, "");
                  onChangeInvCurrentValue(
                    raw ? new Intl.NumberFormat("vi-VN").format(parseInt(raw, 10)) : ""
                  );
                }}
                placeholder="Tự tính nếu trống"
                className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-sm text-blue-700 dark:text-blue-400 outline-none focus:border-blue-500 font-bold tabular-nums"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                Lợi nhuận kỳ vọng (%)
              </label>
              <input
                type="number"
                step="0.1"
                value={invProfit}
                onChange={(e) => onChangeInvProfit(e.target.value)}
                placeholder="6.5"
                className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3.5 py-2 text-sm text-slate-800 dark:text-slate-100 outline-none focus:border-blue-500 font-semibold tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                Ngày bắt đầu
              </label>
              <input
                type="date"
                required
                value={invStartDate}
                onChange={(e) => onChangeInvStartDate(e.target.value)}
                className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-800 dark:text-slate-100 outline-none focus:border-blue-500 font-semibold"
              />
            </div>
          </div>

          <div className="pt-2 flex gap-3">
            <button
              type="button"
              onClick={onCloseInvestModal}
              className="flex-1 py-2.5 rounded-md text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="submit"
              className="flex-1 py-2.5 rounded-md text-xs font-bold bg-blue-600 text-white hover:bg-blue-700 shadow-md shadow-blue-600/25 transition-colors cursor-pointer"
            >
              {editingInvest ? "Lưu thay đổi" : "Lưu đầu tư"}
            </button>
          </div>
        </form>
      </MotionDialog>

      <ConfirmDialog
        isOpen={deleteDebtId !== null}
        title="Xóa khoản nợ này?"
        message="Khoản nợ này sẽ bị xóa khỏi danh sách theo dõi."
        confirmLabel="Xóa"
        cancelLabel="Hủy"
        isDanger={true}
        onConfirm={onConfirmDeleteDebt}
        onCancel={onCancelDeleteDebt}
      />

      <ConfirmDialog
        isOpen={deleteInvestId !== null}
        title="Xóa khoản đầu tư này?"
        message="Khoản đầu tư này sẽ bị xóa khỏi danh mục của bạn."
        confirmLabel="Xóa"
        cancelLabel="Hủy"
        isDanger={true}
        onConfirm={onConfirmDeleteInvest}
        onCancel={onCancelDeleteInvest}
      />
    </>
  );
}
