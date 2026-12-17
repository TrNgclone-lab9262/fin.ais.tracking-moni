"use client";

import React from "react";
import { Coins, X } from "lucide-react";
import { ModalFooter } from "@/components/common/ModalFooter";
import { MotionDialog } from "@/components/common/MotionPrimitives";
import {
  Account,
  AppSettings,
  Category,
  CategoryBudget,
  DebtItem,
  FamilyMember,
  InvestmentItem,
  RecurringRule,
  SavingsGoal,
} from "@/types/finance";

export type DataAdminModalMode =
  | { kind: "budget"; item?: CategoryBudget }
  | { kind: "goal"; item?: SavingsGoal }
  | { kind: "debt"; item?: DebtItem }
  | { kind: "investment"; item?: InvestmentItem }
  | { kind: "account"; item?: Account }
  | { kind: "category"; item?: Category }
  | { kind: "recurring"; item?: RecurringRule }
  | null;

interface DataAdminModalsProps {
  modal: DataAdminModalMode;
  onCloseModal: () => void;
  modalError: string | null;
  onSubmitModal: (e: React.FormEvent) => void;
  categories: Category[];
  accounts: Account[];
  settings: AppSettings;

  // Shared record editor field values & setters
  fName: string;
  onChangeFName: (v: string) => void;
  fAmount: string;
  onChangeFAmount: (v: string) => void;
  fAmount2: string;
  onChangeFAmount2: (v: string) => void;
  fMonth: string;
  onChangeFMonth: (v: string) => void;
  fCategoryId: string;
  onChangeFCategoryId: (v: string) => void;
  fAccountId: string;
  onChangeFAccountId: (v: string) => void;
  fMemberId: FamilyMember;
  onChangeFMemberId: (v: FamilyMember) => void;
  fType: string;
  onChangeFType: (v: string) => void;
  fDate1: string;
  onChangeFDate1: (v: string) => void;
  fDate2: string;
  onChangeFDate2: (v: string) => void;
  fNumber1: string;
  onChangeFNumber1: (v: string) => void;
  fNumber2: string;
  onChangeFNumber2: (v: string) => void;
  fColor: string;
  onChangeFColor: (v: string) => void;
  fAutoPost: boolean;
  onChangeFAutoPost: (v: boolean) => void;
  formatMoneyInput: (raw: string) => string;
  formatSignedMoneyInput: (raw: string) => string;

  // Pay / Collect Debt modal
  payDebtTarget: DebtItem | null;
  onClosePayDebtModal: () => void;
  payDebtAmt: string;
  onChangePayDebtAmt: (v: string) => void;
  payDebtAccId: string;
  onChangePayDebtAccId: (v: string) => void;
  payDebtError: string | null;
  onSubmitPayDebt: (e: React.FormEvent) => void;
}

export function DataAdminModals({
  modal,
  onCloseModal,
  modalError,
  onSubmitModal,
  categories,
  accounts,
  settings,
  fName,
  onChangeFName,
  fAmount,
  onChangeFAmount,
  fAmount2,
  onChangeFAmount2,
  fMonth,
  onChangeFMonth,
  fCategoryId,
  onChangeFCategoryId,
  fAccountId,
  onChangeFAccountId,
  fMemberId,
  onChangeFMemberId,
  fType,
  onChangeFType,
  fDate1,
  onChangeFDate1,
  fDate2,
  onChangeFDate2,
  fNumber1,
  onChangeFNumber1,
  fNumber2,
  onChangeFNumber2,
  fColor,
  onChangeFColor,
  fAutoPost,
  onChangeFAutoPost,
  formatMoneyInput,
  formatSignedMoneyInput,
  payDebtTarget,
  onClosePayDebtModal,
  payDebtAmt,
  onChangePayDebtAmt,
  payDebtAccId,
  onChangePayDebtAccId,
  payDebtError,
  onSubmitPayDebt,
}: DataAdminModalsProps) {
  return (
    <>
      {/* Generic Record Editor Modal */}
      <MotionDialog
        isOpen={Boolean(modal)}
        onClose={onCloseModal}
        zIndexClass="z-[60]"
        ariaLabelledBy="data-admin-record-modal-title"
        panelClassName="w-full max-w-md max-h-[90dvh] overflow-y-auto bg-white dark:bg-slate-900 rounded-2xl shadow-2xl p-5 sm:p-6 border border-[#DCE4EE] dark:border-slate-800 space-y-4"
      >
        {modal && (
          <>
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <h3 id="data-admin-record-modal-title" className="text-base font-bold text-[#172B4D] dark:text-slate-100">
                {modal.item ? "Chỉnh sửa bản ghi" : "Thêm bản ghi mới"}
              </h3>
              <button
                type="button"
                onClick={onCloseModal}
                aria-label="Đóng hộp thoại bản ghi"
                className="min-w-[36px] min-h-[36px] text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg p-1 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={onSubmitModal} className="space-y-3">
              {modalError && (
                <div
                  role="alert"
                  className="px-3 py-2 rounded-lg bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/30 text-rose-700 dark:text-rose-300 text-xs font-bold"
                >
                  {modalError}
                </div>
              )}

              {modal.kind === "budget" && (
                <>
                  <div>
                    <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Danh mục chi</label>
                    <select
                      disabled={Boolean(modal.item)}
                      value={fCategoryId}
                      onChange={(e) => onChangeFCategoryId(e.target.value)}
                      className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100"
                    >
                      {categories
                        .filter((c) => c.type === "EXPENSE")
                        .map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Tháng áp dụng</label>
                    <input
                      type="month"
                      disabled={Boolean(modal.item)}
                      value={fMonth}
                      onChange={(e) => onChangeFMonth(e.target.value)}
                      className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-xs font-bold text-slate-800 dark:text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Hạn mức (VND)</label>
                    <input
                      type="text"
                      required
                      value={fAmount}
                      onChange={(e) => onChangeFAmount(formatMoneyInput(e.target.value))}
                      className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-sm font-black text-slate-800 dark:text-slate-100"
                    />
                  </div>
                </>
              )}

              {modal.kind === "goal" && (
                <>
                  <div>
                    <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Tên mục tiêu</label>
                    <input
                      type="text"
                      required
                      value={fName}
                      onChange={(e) => onChangeFName(e.target.value)}
                      className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-sm font-semibold text-slate-800 dark:text-slate-100"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Số tiền mục tiêu</label>
                      <input
                        type="text"
                        required
                        value={fAmount}
                        onChange={(e) => onChangeFAmount(formatMoneyInput(e.target.value))}
                        className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-sm font-bold text-slate-800 dark:text-slate-100"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Đã tích lũy</label>
                      <input
                        type="text"
                        value={fAmount2}
                        onChange={(e) => onChangeFAmount2(formatMoneyInput(e.target.value))}
                        className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-sm font-bold text-slate-800 dark:text-slate-100"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Hạn mục tiêu</label>
                    <input
                      type="date"
                      value={fDate1}
                      onChange={(e) => onChangeFDate1(e.target.value)}
                      className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100"
                    />
                  </div>
                </>
              )}

              {modal.kind === "debt" && (
                <>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => onChangeFType("BORROW")}
                      className={`py-2 rounded-lg text-xs font-bold border cursor-pointer ${
                        fType === "BORROW"
                          ? "bg-rose-600 text-white border-rose-600"
                          : "bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700"
                      }`}
                    >
                      Đi vay
                    </button>
                    <button
                      type="button"
                      onClick={() => onChangeFType("LEND")}
                      className={`py-2 rounded-lg text-xs font-bold border cursor-pointer ${
                        fType === "LEND"
                          ? "bg-blue-600 text-white border-blue-600"
                          : "bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700"
                      }`}
                    >
                      Cho vay
                    </button>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Tên khoản nợ</label>
                    <input
                      type="text"
                      required
                      value={fName}
                      onChange={(e) => onChangeFName(e.target.value)}
                      className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-sm font-semibold text-slate-800 dark:text-slate-100"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Tổng gốc (VND)</label>
                      <input
                        type="text"
                        required
                        value={fAmount}
                        onChange={(e) => onChangeFAmount(formatMoneyInput(e.target.value))}
                        className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-sm font-bold text-slate-800 dark:text-slate-100"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Đã trả/thu</label>
                      <input
                        type="text"
                        value={fAmount2}
                        onChange={(e) => onChangeFAmount2(formatMoneyInput(e.target.value))}
                        className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-sm font-bold text-slate-800 dark:text-slate-100"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Lãi %</label>
                      <input
                        type="number"
                        step="0.1"
                        value={fNumber1}
                        onChange={(e) => onChangeFNumber1(e.target.value)}
                        className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2 py-2 text-xs font-bold text-slate-800 dark:text-slate-100"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Ngày vay</label>
                      <input
                        type="date"
                        value={fDate1}
                        onChange={(e) => onChangeFDate1(e.target.value)}
                        className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Đáo hạn</label>
                      <input
                        type="date"
                        value={fDate2}
                        onChange={(e) => onChangeFDate2(e.target.value)}
                        className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100"
                      />
                    </div>
                  </div>
                </>
              )}

              {modal.kind === "investment" && (
                <>
                  <div>
                    <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Tên tài sản đầu tư</label>
                    <input
                      type="text"
                      required
                      value={fName}
                      onChange={(e) => onChangeFName(e.target.value)}
                      className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-sm font-semibold text-slate-800 dark:text-slate-100"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Loại</label>
                      <select
                        value={fType}
                        onChange={(e) => onChangeFType(e.target.value)}
                        className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100"
                      >
                        <option value="GOLD">Vàng</option>
                        <option value="SAVINGS">Tiết kiệm</option>
                        <option value="STOCK">Chứng khoán</option>
                        <option value="OTHER">Khác</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Ngày bắt đầu</label>
                      <input
                        type="date"
                        value={fDate1}
                        onChange={(e) => onChangeFDate1(e.target.value)}
                        className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Vốn gốc (VND)</label>
                      <input
                        type="text"
                        required
                        value={fAmount}
                        onChange={(e) => onChangeFAmount(formatMoneyInput(e.target.value))}
                        className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-sm font-bold text-slate-800 dark:text-slate-100"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Giá trị hiện tại</label>
                      <input
                        type="text"
                        value={fAmount2}
                        onChange={(e) => onChangeFAmount2(formatMoneyInput(e.target.value))}
                        className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-sm font-bold text-blue-700 dark:text-blue-400"
                      />
                    </div>
                  </div>
                </>
              )}

              {modal.kind === "account" && (
                <>
                  <div>
                    <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Tên tài khoản / Ví</label>
                    <input
                      type="text"
                      required
                      value={fName}
                      onChange={(e) => onChangeFName(e.target.value)}
                      className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-sm font-semibold text-slate-800 dark:text-slate-100"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Loại</label>
                      <select
                        disabled={Boolean(modal.item)}
                        value={fType}
                        onChange={(e) => onChangeFType(e.target.value)}
                        className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100"
                      >
                        <option value="BANK">BANK</option>
                        <option value="CREDIT_CARD">CREDIT_CARD</option>
                        <option value="CASH">CASH</option>
                        <option value="E_WALLET">E_WALLET</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Chủ sở hữu</label>
                      <select
                        value={fMemberId}
                        onChange={(e) => onChangeFMemberId(e.target.value as FamilyMember)}
                        className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100"
                      >
                        <option value="HUSBAND">{settings.husbandName}</option>
                        <option value="WIFE">{settings.wifeName}</option>
                        <option value="SHARED">Quỹ chung</option>
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                      Số dư đầu kỳ (VND, có thể nhập số âm với nợ đầu kỳ)
                    </label>
                    <input
                      type="text"
                      value={fAmount}
                      onChange={(e) => onChangeFAmount(formatSignedMoneyInput(e.target.value))}
                      className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-sm font-bold text-slate-800 dark:text-slate-100"
                    />
                  </div>
                  {fType === "CREDIT_CARD" && (
                    <div className="grid grid-cols-3 gap-2">
                      <div>
                        <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Hạn mức</label>
                        <input
                          type="text"
                          value={fAmount2}
                          onChange={(e) => onChangeFAmount2(formatMoneyInput(e.target.value))}
                          className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2 py-2 text-xs font-bold text-slate-800 dark:text-slate-100"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Sao kê</label>
                        <input
                          type="number"
                          min={1}
                          max={28}
                          value={fNumber1}
                          onChange={(e) => onChangeFNumber1(e.target.value)}
                          className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2 py-2 text-xs font-bold text-slate-800 dark:text-slate-100"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Đáo hạn</label>
                        <input
                          type="number"
                          min={1}
                          max={28}
                          value={fNumber2}
                          onChange={(e) => onChangeFNumber2(e.target.value)}
                          className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2 py-2 text-xs font-bold text-slate-800 dark:text-slate-100"
                        />
                      </div>
                    </div>
                  )}
                </>
              )}

              {modal.kind === "category" && (
                <>
                  <div>
                    <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Tên danh mục</label>
                    <input
                      type="text"
                      required
                      value={fName}
                      onChange={(e) => onChangeFName(e.target.value)}
                      className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-sm font-semibold text-slate-800 dark:text-slate-100"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Loại</label>
                      <select
                        value={fType}
                        onChange={(e) => onChangeFType(e.target.value)}
                        className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100"
                      >
                        <option value="EXPENSE">EXPENSE</option>
                        <option value="INCOME">INCOME</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Màu hiển thị</label>
                      <input
                        type="color"
                        value={fColor}
                        onChange={(e) => onChangeFColor(e.target.value)}
                        className="w-full h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent cursor-pointer"
                      />
                    </div>
                  </div>
                </>
              )}

              {modal.kind === "recurring" && (
                <>
                  <div>
                    <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Tên quy tắc</label>
                    <input
                      type="text"
                      required
                      value={fName}
                      onChange={(e) => onChangeFName(e.target.value)}
                      className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-sm font-semibold text-slate-800 dark:text-slate-100"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Số tiền</label>
                      <input
                        type="text"
                        required
                        value={fAmount}
                        onChange={(e) => onChangeFAmount(formatMoneyInput(e.target.value))}
                        className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-sm font-bold text-slate-800 dark:text-slate-100"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Ngày trong tháng</label>
                      <input
                        type="number"
                        min={1}
                        max={28}
                        value={fNumber1}
                        onChange={(e) => onChangeFNumber1(e.target.value)}
                        className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-sm font-bold text-slate-800 dark:text-slate-100"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Loại</label>
                      <select
                        value={fType}
                        onChange={(e) => onChangeFType(e.target.value)}
                        className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100"
                      >
                        <option value="EXPENSE">EXPENSE</option>
                        <option value="INCOME">INCOME</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Tài khoản</label>
                      <select
                        value={fAccountId}
                        onChange={(e) => onChangeFAccountId(e.target.value)}
                        className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100"
                      >
                        {accounts.map((a) => (
                          <option key={a.id} value={a.id}>
                            {a.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <label className="flex items-center gap-2.5 p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={fAutoPost}
                      onChange={(e) => onChangeFAutoPost(e.target.checked)}
                      className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                    />
                    <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                      Tự động ghi sổ khi đến ngày định kỳ hàng tháng
                    </span>
                  </label>
                </>
              )}

              <ModalFooter
                onCancel={onCloseModal}
                confirmLabel="Lưu bản ghi"
                tone="primary"
                fullWidthOnMobile
              />
            </form>
          </>
        )}
      </MotionDialog>

      {/* Pay/Collect Debt Modal */}
      <MotionDialog
        isOpen={Boolean(payDebtTarget)}
        onClose={onClosePayDebtModal}
        zIndexClass="z-[60]"
        ariaLabelledBy="data-admin-pay-debt-title"
        panelClassName="w-full max-w-sm bg-white dark:bg-slate-900 rounded-2xl p-5 sm:p-6 border border-[#DCE4EE] dark:border-slate-800 shadow-2xl space-y-3"
      >
        {payDebtTarget && (
          <>
            <h3 id="data-admin-pay-debt-title" className="text-sm font-bold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
              <Coins className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <span>{payDebtTarget.type === "LEND" ? "Thu nợ" : "Trả nợ"}: {payDebtTarget.name}</span>
            </h3>
            <form onSubmit={onSubmitPayDebt} className="space-y-3">
              {payDebtError && (
                <div
                  role="alert"
                  className="px-3 py-2 rounded-lg bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/30 text-rose-700 dark:text-rose-300 text-xs font-bold"
                >
                  {payDebtError}
                </div>
              )}
              <input
                type="text"
                autoFocus
                required
                value={payDebtAmt}
                onChange={(e) => onChangePayDebtAmt(formatMoneyInput(e.target.value))}
                placeholder="Số tiền VND"
                className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-sm font-bold tabular-nums text-slate-800 dark:text-slate-100"
              />
              <select
                value={payDebtAccId}
                onChange={(e) => onChangePayDebtAccId(e.target.value)}
                className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100"
              >
                <option value="">Chỉ cập nhật sổ nợ</option>
                {accounts
                  .filter((a) => a.type !== "CREDIT_CARD")
                  .map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
              </select>
              <ModalFooter
                onCancel={onClosePayDebtModal}
                confirmLabel="Xác nhận"
                tone="emerald"
                fullWidthOnMobile
              />
            </form>
          </>
        )}
      </MotionDialog>
    </>
  );
}
