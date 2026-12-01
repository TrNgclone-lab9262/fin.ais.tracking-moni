"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  HelpCircle,
  ChevronDown,
  ChevronUp,
  Lightbulb,
  CreditCard,
  Target,
  Settings,
  Users,
  Smartphone,
  Mail,
  Building2,
  Coins,
  Box,
  Compass,
  Scale,
  ClipboardCheck,
  ShieldCheck,
} from "lucide-react";
import { useFinance } from "@/context/FinanceContext";
import { EcosystemAppId } from "@/lib/appRegistry";

type GuideFilter = "ALL" | EcosystemAppId | "SYSTEM";

interface GuideSection {
  id: string;
  scope: EcosystemAppId | "SYSTEM";
  scopeLabel: string;
  badgeClass: string;
  title: string;
  icon: React.ComponentType<{ className?: string }>;
  content: React.ReactNode;
}

interface GuideViewProps {
  initialSubApp?: EcosystemAppId | "SYSTEM" | "ALL";
  embeddedMode?: boolean;
}

const SCOPE_TABS: { id: GuideFilter; label: string }[] = [
  { id: "ALL", label: "Tất cả (4 phân hệ)" },
  { id: "FINANCE", label: "HOME MONI" },
  { id: "SKYONE", label: "SKYONE LOAN" },
  { id: "GOLD", label: "GOLD VAULT" },
  { id: "INTERIOR", label: "SKYONE STUDIO" },
  { id: "SYSTEM", label: "Hệ thống & Cloud" },
];

export function GuideView({ initialSubApp, embeddedMode = false }: GuideViewProps = {}) {
  const { activeApp } = useFinance();

  const defaultFilter: GuideFilter = useMemo(() => {
    if (initialSubApp) return initialSubApp;
    if (
      activeApp === "FINANCE" ||
      activeApp === "SKYONE" ||
      activeApp === "GOLD" ||
      activeApp === "INTERIOR"
    ) {
      return activeApp;
    }
    return "ALL";
  }, [activeApp, initialSubApp]);

  const [scopeFilter, setScopeFilter] = useState<GuideFilter>(defaultFilter);

  const sections: GuideSection[] = useMemo(
    () => [
      // 1. HOME MONI (FINANCE)
      {
        id: "finance_family",
        scope: "FINANCE",
        scopeLabel: "HOME MONI",
        badgeClass: "bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300",
        title: "Cơ chế quản lý tài chính Tổ Ấm (Anh Chuột & Bé Mèo)",
        icon: Users,
        content: (
          <div className="space-y-3 text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            <div className="p-3.5 rounded-lg bg-blue-50/80 dark:bg-blue-500/10 border border-blue-200/60 dark:border-blue-500/30 flex items-start gap-3 text-blue-900 dark:text-blue-200">
              <Lightbulb className="w-5 h-5 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
              <div>
                <strong>Nguyên tắc đồng thuận:</strong> HOME MONI giúp hai vợ chồng nắm rõ thu nhập,
                chi tiêu và nợ thẻ tín dụng của nhau nhưng vẫn tôn trọng các khoản chi tiêu cá nhân
                hợp lý.
              </div>
            </div>
            <ul className="list-disc pl-5 space-y-1.5">
              <li>
                <strong>Bộ lọc góc nhìn (TopBar / Mobile Drawer):</strong> Chọn{" "}
                <strong>Chung</strong> để xem bức tranh tổ ấm, hoặc chọn{" "}
                <strong>Anh Chuột</strong> / <strong>Bé Mèo</strong> để lọc riêng ví và chi tiêu.
              </li>
              <li>
                <strong>Phân loại mục đích:</strong> Chọn <strong>Chung gia đình</strong> (tiền nhà,
                tiền chợ, điện nước) hoặc <strong>Cá nhân riêng</strong> khi ghi sổ để công thức đối
                soát cuối tháng tự động chia đúng tỷ lệ.
              </li>
            </ul>
          </div>
        ),
      },
      {
        id: "finance_credit",
        scope: "FINANCE",
        scopeLabel: "HOME MONI",
        badgeClass: "bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300",
        title: "Kỷ luật 2 thẻ tín dụng BIDV Credit (50tr & 20tr) & 6 ví gia đình",
        icon: CreditCard,
        content: (
          <div className="space-y-3 text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            <ul className="list-disc pl-5 space-y-1.5">
              <li>
                <strong>Ngưỡng an toàn tín dụng:</strong> Giữ tỷ lệ sử dụng dưới{" "}
                <strong className="tabular-nums">30%</strong> (tối đa{" "}
                <strong className="tabular-nums">15tr</strong> thẻ Chuột và{" "}
                <strong className="tabular-nums">6tr</strong> thẻ Mèo), tránh vượt ngưỡng{" "}
                <strong className="tabular-nums">70%</strong> gây áp lực cuối kỳ.
              </li>
              <li>
                <strong>Chu kỳ 45 ngày miễn lãi:</strong> Chốt sao kê ngày <strong>20</strong> hàng
                tháng, hạn thanh toán ngày <strong>06</strong> tháng kế tiếp.
              </li>
              <li>
                <strong>Kế toán Event Sourcing:</strong> Số dư mọi ví (Vietinbank, BIDV, VCB, ACB)
                luôn được tính lại từ số dư đầu kỳ + chuỗi giao dịch, không chỉnh cứng gây lệch sổ.
              </li>
            </ul>
          </div>
        ),
      },
      {
        id: "finance_planning",
        scope: "FINANCE",
        scopeLabel: "HOME MONI",
        badgeClass: "bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300",
        title: "Ngân sách tháng & Chỉ số hạn mức tiêu mỗi ngày",
        icon: Target,
        content: (
          <div className="space-y-2 text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            <p>
              Chỉ số <strong>&ldquo;Mỗi ngày còn được tiêu&rdquo;</strong> lấy ngân sách còn lại của
              tháng chia đều cho số ngày thực tế còn lại trong tháng, tự động co giãn theo nhịp chi
              tiêu hàng ngày của cả hai vợ chồng.
            </p>
          </div>
        ),
      },

      // 2. SKYONE LOAN
      {
        id: "skyone_schedule",
        scope: "SKYONE",
        scopeLabel: "SKYONE LOAN",
        badgeClass: "bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300",
        title: "Quản trị khoản vay căn hộ Phú Đông SKYONE A.12A.07 (BIDV)",
        icon: Building2,
        content: (
          <div className="space-y-3 text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            <ul className="list-disc pl-5 space-y-1.5">
              <li>
                <strong>Cơ chế dư nợ giảm dần (không ân hạn gốc):</strong> Toàn bộ lịch trả nợ 2 giai
                đoạn (cố định &amp; thả nổi) tách bạch Gốc và Lãi từng kỳ, bảo toàn nguyên trạng
                snapshot các kỳ đã đóng khi lãi suất ngân hàng điều chỉnh.
              </li>
              <li>
                <strong>Stress-Test lãi suất:</strong> Thử ngay kịch bản lãi thả nổi tăng{" "}
                <strong className="tabular-nums">+1% / +2% / +3%</strong> để theo dõi áp lực DTI% so
                với thu nhập gia đình.
              </li>
              <li>
                <strong>Quét thông báo thu nợ BIDV (OCR):</strong> Dùng trợ lý AI trong tab Cố vấn
                để đọc ảnh thông báo lãi suất/kỳ trả và đối khớp trực tiếp với lịch sử thanh toán.
              </li>
            </ul>
          </div>
        ),
      },
      {
        id: "skyone_strategy",
        scope: "SKYONE",
        scopeLabel: "SKYONE LOAN",
        badgeClass: "bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300",
        title: "Mô phỏng trả gốc trước hạn & Mốc tất toán 08/2028",
        icon: Compass,
        content: (
          <div className="space-y-2 text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            <p>
              Tab <strong>Trả gốc trước hạn</strong> tính chính xác phí phạt theo năm hợp đồng và số
              tiền lãi tiết kiệm được khi rút ngắn kỳ hạn hoặc giảm tiền đóng hàng tháng, đồng thời
              liên thông với mục tiêu bán vàng chốt lời ở phân hệ GOLD VAULT.
            </p>
          </div>
        ),
      },

      // 3. GOLD VAULT
      {
        id: "gold_ledger",
        scope: "GOLD",
        scopeLabel: "GOLD VAULT",
        badgeClass: "bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300",
        title: "Sổ lô Nhẫn 9999 chuẩn Bank-Grade & Quy đổi 6 đơn vị không sai số",
        icon: Coins,
        content: (
          <div className="space-y-3 text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            <ul className="list-disc pl-5 space-y-1.5">
              <li>
                <strong>Số học nguyên micro-chỉ:</strong> Hỗ trợ Lượng, Chỉ, Phân, Ly, Gram và Troy Oz
                với độ chính xác tuyệt đối, kiểm toán 7 bất biến sổ cái để đối soát khớp két vật lý.
              </li>
              <li>
                <strong>Định giá theo giá Mua vào (Bid):</strong> Tài sản vàng luôn định giá bảo thủ
                theo giá thu mua thực tế của thị trường để phản ánh đúng số tiền cầm về nếu bán ngay.
              </li>
              <li>
                <strong>Chốt lời FIFO / Specific-Lot:</strong> Cho phép chọn bán theo lô cũ nhất hoặc
                chọn đích danh từng lô hóa đơn để tính lãi/lỗ ròng chính xác.
              </li>
            </ul>
          </div>
        ),
      },
      {
        id: "gold_simulator",
        scope: "GOLD",
        scopeLabel: "GOLD VAULT",
        badgeClass: "bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300",
        title: "Chênh lệch XAU/USD nội–ngoại, Kế hoạch DCA & Giả lập bán Q3/2027",
        icon: Scale,
        content: (
          <div className="space-y-2 text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            <p>
              Theo dõi biến động giá thế giới quy đổi tỷ giá tự do/ngân hàng, thiết lập nhịp tích
              lũy DCA định kỳ và chạy <strong>Mô phỏng Bán 2027</strong> để biết lượng vàng cần bán
              khi nhận nhà Q3/2027 hoặc tất toán khoản vay SKYONE 08/2028.
            </p>
          </div>
        ),
      },

      // 4. SKYONE STUDIO (INTERIOR)
      {
        id: "interior_3d_boq",
        scope: "INTERIOR",
        scopeLabel: "SKYONE STUDIO",
        badgeClass: "bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300",
        title: "So sánh Phương án 3D/2D (PA-A & PA-B) & Dự toán BOQ 100–150 triệu",
        icon: Box,
        content: (
          <div className="space-y-3 text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            <ul className="list-disc pl-5 space-y-1.5">
              <li>
                <strong>2 phương án căn A.12A.07:</strong> Chuyển nhanh giữa{" "}
                <strong>PA-A (Phòng Ngủ 2 Linh Hoạt)</strong> và{" "}
                <strong>PA-B (Dual Growth Studio 2 bàn PC/Laptop)</strong> ngay trên mặt bằng 1:1.
              </li>
              <li>
                <strong>Thao tác 2D/3D trực quan:</strong> Kéo thả đồ đạc snap theo bước 5cm, bật
                nắng Đông Nam 4 mốc giờ, chế độ đi bộ 1.6m và cảnh báo va chạm công thái học.
              </li>
              <li>
                <strong>BOQ &amp; Thanh toán sang HOME MONI:</strong> Quét báo giá nhà thầu bằng AI
                và ghi nhận từng đợt cọc/tất toán thẳng về sổ giao dịch tài chính chỉ với 1 chạm.
              </li>
            </ul>
          </div>
        ),
      },
      {
        id: "interior_handover",
        scope: "INTERIOR",
        scopeLabel: "SKYONE STUDIO",
        badgeClass: "bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300",
        title: "Cầu nối Sẵn sàng Nhận nhà Q3/2027 & Checklist Nghiệm thu 8 phân khu",
        icon: ClipboardCheck,
        content: (
          <div className="space-y-2 text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            <p>
              Hợp nhất nguồn vốn từ tiền mặt HOME MONI + thanh khoản Kho Vàng + kế hoạch vay SKYONE
              để đo độ sẵn sàng nhận nhà Q3/2027, kèm danh mục kiểm tra kỹ thuật 8 phân khu căn hộ
              (từ điện, nước, cửa kính, ban công) và lưu ảnh lỗi Snag List đồng bộ đa thiết bị.
            </p>
          </div>
        ),
      },

      // 5. SYSTEM & CLOUD
      {
        id: "system_security_backup",
        scope: "SYSTEM",
        scopeLabel: "Hệ thống",
        badgeClass: "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300",
        title: "Bảo mật đôi (/login), Quick Auth & Sao lưu LocalStorage an toàn",
        icon: ShieldCheck,
        content: (
          <div className="space-y-2 text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            <p>
              Trong tab <strong>Bảo mật &amp; Khóa</strong>, mỗi thành viên có mã Code 4–6 số (băm
              SHA-256), Face ID / WebAuthn riêng và ảnh nền khóa cá nhân. Bạn có thể bật{" "}
              <strong>Quick Auth</strong> để khóa riêng các mục nhạy cảm (Tài khoản, Nợ &amp; Đầu
              tư, Quản trị Dữ liệu) mà vẫn mở app nhanh.
            </p>
          </div>
        ),
      },
      {
        id: "pwa_update",
        scope: "SYSTEM",
        scopeLabel: "Hệ thống",
        badgeClass: "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300",
        title: "Cài đặt & Cập nhật bản mới 1 chạm trên iPhone / Android (PWA)",
        icon: Smartphone,
        content: (
          <div className="space-y-3 text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            <p>
              Khi HOME MONI đã được cài ra màn hình chính điện thoại, thiết bị tự nhận phiên bản mới
              mà không cần xóa app cài lại:
            </p>
            <ul className="list-disc pl-5 space-y-1.5">
              <li>
                <strong>Nhận thông báo ngay khi mở app:</strong> Mỗi lần mở từ màn hình chính hoặc
                quay lại từ đa nhiệm, app tự kiểm tra phiên bản trên máy chủ.
              </li>
              <li>
                <strong>Cập nhật 1 chạm:</strong> Chạm <strong>Cập nhật ngay</strong> trên thanh
                thông báo hoặc trong tab <strong>Cài đặt chung</strong> — toàn bộ giao dịch &amp; mã
                Code được giữ nguyên.
              </li>
            </ul>
          </div>
        ),
      },
      {
        id: "cloud_smtp",
        scope: "SYSTEM",
        scopeLabel: "Hệ thống",
        badgeClass: "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300",
        title: "Đồng bộ Cloud FamilyHub & Cấu hình Email xác nhận (Resend SMTP)",
        icon: Mail,
        content: (
          <div className="space-y-3 text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            <p>
              Mặc định Supabase giới hạn khoảng <strong>2 email/giờ</strong> qua máy chủ thử nghiệm.
              Để gửi email xác nhận ổn định cho 2 vợ chồng:
            </p>
            <ul className="list-disc pl-5 space-y-1.5">
              <li>
                <strong>Resend Custom SMTP:</strong> Tạo API Key (<code className="font-mono">re_...</code>)
                và cấu hình trong <strong>Supabase Dashboard → Auth → SMTP Settings</strong> với Host{" "}
                <code className="font-mono">smtp.resend.com</code>, Port{" "}
                <code className="font-mono tabular-nums">465</code> (hoặc{" "}
                <code className="font-mono tabular-nums">587</code>), Username{" "}
                <code className="font-mono">resend</code>.
              </li>
              <li>
                <strong>Outbox &amp; Smart Merge:</strong> Khi mất mạng, mọi thay đổi xếp hàng trong
                Outbox (tab <strong>FamilyHub</strong> hoặc <strong>Quản trị Dữ liệu</strong>) và tự
                đẩy lại khi có mạng.
              </li>
            </ul>
          </div>
        ),
      },
    ],
    []
  );

  const visibleSections = useMemo(
    () =>
      scopeFilter === "ALL"
        ? sections
        : sections.filter((sec) => sec.scope === scopeFilter),
    [scopeFilter, sections]
  );

  const [openSectionId, setOpenSectionId] = useState<string>(() => {
    const firstMatch = sections.find(
      (s) => defaultFilter === "ALL" || s.scope === defaultFilter
    );
    return firstMatch?.id || "finance_family";
  });

  useEffect(() => {
    setScopeFilter(defaultFilter);
    const firstMatch = sections.find(
      (s) => defaultFilter === "ALL" || s.scope === defaultFilter
    );
    if (firstMatch) {
      setOpenSectionId(firstMatch.id);
    }
  }, [defaultFilter, sections]);

  const handleSelectScope = (nextScope: GuideFilter) => {
    setScopeFilter(nextScope);
    const firstMatch = sections.find(
      (s) => nextScope === "ALL" || s.scope === nextScope
    );
    if (firstMatch) {
      setOpenSectionId(firstMatch.id);
    }
  };

  const toggleSection = (id: string) => {
    setOpenSectionId((prev) => (prev === id ? "" : id));
  };

  return (
    <div className="max-w-4xl mx-auto space-y-4">
      {!embeddedMode && (
        <div className="bg-white dark:bg-slate-900 rounded-xl p-5 sm:p-6 border border-[#DCE4EE] dark:border-slate-800 shadow-xs">
          <h2 className="text-lg font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
            <HelpCircle className="w-5 h-5 text-blue-600 dark:text-blue-400" />
            <span>Cẩm nang Hệ sinh thái HOME MONI (4 Phân hệ)</span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 font-medium mt-1">
            Hướng dẫn vận hành Thu chi · Khoản vay SKYONE · Kho Vàng 9999 · Nội thất 3D &amp; Cloud
          </p>
        </div>
      )}

      {/* Sub-App Filter Bar */}
      <div
        role="tablist"
        aria-label="Lọc cẩm nang theo phân hệ"
        className="flex items-center gap-1.5 overflow-x-auto pb-1"
      >
        {SCOPE_TABS.map((tab) => {
          const isSelected = scopeFilter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => handleSelectScope(tab.id)}
              className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isSelected
                  ? "bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-slate-900 dark:border-white"
                  : "bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-[#DCE4EE] dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Accordion Guide List */}
      <div className="space-y-2.5">
        {visibleSections.map((sec) => {
          const isOpen = openSectionId === sec.id;
          const Icon = sec.icon;

          return (
            <div
              key={sec.id}
              className="bg-white dark:bg-slate-900 rounded-xl border border-[#DCE4EE] dark:border-slate-800 shadow-xs overflow-hidden transition-all"
            >
              <button
                type="button"
                onClick={() => toggleSection(sec.id)}
                className="w-full p-4 sm:p-4.5 flex items-center justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 flex items-center justify-center shrink-0">
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span
                        className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${sec.badgeClass}`}
                      >
                        {sec.scopeLabel}
                      </span>
                    </div>
                    <span className="block font-bold text-xs sm:text-sm text-slate-800 dark:text-slate-100">
                      {sec.title}
                    </span>
                  </div>
                </div>
                {isOpen ? (
                  <ChevronUp className="w-4 h-4 text-slate-400 shrink-0" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
                )}
              </button>

              {isOpen && (
                <div className="px-4 sm:px-5 pb-4 pt-3 border-t border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900">
                  {sec.content}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
