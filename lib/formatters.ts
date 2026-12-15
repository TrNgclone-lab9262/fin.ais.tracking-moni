/**
 * Định dạng số tiền sang định dạng tiền tệ Việt Nam Đồng (VND)
 * Ví dụ: 57650000 -> "57.650.000 ₫" hoặc "57.650.000 VND"
 */
export function formatVND(amount: number, showCurrency: boolean = true): string {
  if (isNaN(amount) || amount === null || amount === undefined) {
    return showCurrency ? "0 ₫" : "0";
  }
  const formatted = new Intl.NumberFormat("vi-VN").format(Math.round(amount));
  return showCurrency ? `${formatted} ₫` : formatted;
}

export function formatVNDMasked(
  amount: number,
  isPrivacyMode: boolean,
  showCurrency: boolean = true
): string {
  if (isPrivacyMode) {
    return showCurrency ? "•••••••• ₫" : "••••••••";
  }
  return formatVND(amount, showCurrency);
}

/**
 * Định dạng số nguyên VND dạng tách dấu chấm dùng cho ô nhập liệu (không kèm ký hiệu ₫).
 */
export function formatVNDInput(amount: number): string {
  if (!Number.isFinite(amount) || amount <= 0) return "0";
  return new Intl.NumberFormat("vi-VN").format(Math.round(amount));
}

/**
 * Tách chuỗi tiền tệ có dấu chấm/ký tự phụ về số nguyên không âm an toàn.
 */
export function parseVNDInput(raw: string): number {
  const digits = raw.replace(/[^\d]/g, "");
  if (!digits) return 0;
  const parsed = Number.parseInt(digits, 10);
  if (!Number.isFinite(parsed) || parsed < 0) return 0;
  return Math.min(parsed, 1_000_000_000_000);
}

/**
 * Nhãn quy đổi nhanh sang tỷ/triệu đồng giúp kiểm tra độ lớn khi đọc/nhập số tiền lớn.
 */
export function formatApproxVND(amount: number): string {
  if (!Number.isFinite(amount) || amount <= 0) return "";
  if (amount >= 1_000_000_000) {
    const billions = (amount / 1_000_000_000).toLocaleString("vi-VN", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
    return `≈ ${billions} tỷ`;
  }
  if (amount >= 1_000_000) {
    const millions = (amount / 1_000_000).toLocaleString("vi-VN", {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    });
    return `≈ ${millions} triệu`;
  }
  return `≈ ${formatVND(amount)}`;
}

/**
 * Định dạng rút gọn cho biểu đồ tâm tròn hoặc nhãn nhỏ
 * Ví dụ: 7469000 -> "7.5tr", 21619000 -> "21.6tr"
 */
export function formatShortVND(amount: number): string {
  if (Math.abs(amount) >= 1_000_000_000) {
    return `${(amount / 1_000_000_000).toFixed(1)}tỷ`;
  }
  if (Math.abs(amount) >= 1_000_000) {
    return `${(amount / 1_000_000).toFixed(1)}tr`;
  }
  if (Math.abs(amount) >= 1_000) {
    return `${(amount / 1_000).toFixed(0)}k`;
  }
  return `${amount}`;
}

export function formatShortVNDMasked(amount: number, isPrivacyMode: boolean): string {
  if (isPrivacyMode) {
    return "••••";
  }
  return formatShortVND(amount);
}

/**
 * Định dạng ngày ISO (YYYY-MM-DD) sang hiển thị người dùng (DD/MM/YYYY)
 */
export function formatDateVN(dateStr: string): string {
  if (!dateStr) return "";
  try {
    const [year, month, day] = dateStr.split("-");
    if (year && month && day) {
      return `${day.padStart(2, "0")}/${month.padStart(2, "0")}/${year}`;
    }
    const d = new Date(dateStr);
    return `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()}`;
  } catch {
    return dateStr;
  }
}

/**
 * Lấy chuỗi tháng hiện tại theo chuẩn YYYY-MM
 */
export function getCurrentMonthKey(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  return `${year}-${month}`;
}

/**
 * Danh sách tên các tháng tiếng Việt để hiển thị bộ chọn tháng
 */
export function getMonthDisplayLabel(monthKey: string): string {
  const [year, month] = monthKey.split("-");
  return `Tháng ${parseInt(month, 10)}/${year}`;
}
