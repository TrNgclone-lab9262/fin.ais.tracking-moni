# HOME MONI — Tài Liệu Bối Cảnh Tài Chính (`context.md`)

> **Mục đích**: Đây là tài liệu ngữ cảnh chuẩn (Living Context Template) giúp chuẩn hóa cấu trúc dữ liệu dòng tiền HOME MONI, các bất biến kiểm toán và mẫu ghi chép cho các phiên làm việc tiếp theo mà không lưu trữ thông tin định danh cá nhân (PII) hoặc số tài khoản thật trong kho mã nguồn.
>
> - **Lược đồ kỹ thuật & luật nghiệp vụ (Schema & Invariants)**: Tra cứu tại `system_context.ts`.
> - **Cập nhật nhanh số liệu sống mới nhất**: Vào **Cài đặt → Xuất Context AI (`context.md`)** trong ứng dụng để sao chép hoặc tải bản snapshot tự động theo số dư/giao dịch thực tế hiện tại của tổ ấm.

---

## 1. Quy Ước Bảo Mật & Ẩn Danh

- **Thành viên**: `Thành viên 1` (`HUSBAND`) & `Thành viên 2` (`WIFE`) — tên hiển thị được người dùng tùy chỉnh trong `settings` của từng Tổ ấm (`HOME_MONI_DATA_V4`, đơn vị `VND`).
- **Quy ước bảo vệ dữ liệu cá nhân (Bắt buộc duy trì)**:
  - **Không lưu PII vào repo**: Không ghi họ tên cá nhân pháp lý, số tài khoản ngân hàng thật, mã căn hộ thực tế hoặc chứng từ hợp đồng cá nhân vào mã nguồn hay tài liệu Git.
  - **Che số tài khoản khi xuất snapshot**: Giữ bật công tắc **Ẩn họ tên & che số tài khoản** khi xuất `context.md` từ ứng dụng (mặc định chỉ giữ `****XXXX`).
- **Tỷ lệ chia quỹ chung**: Cấu hình động trong `settings.sharedSplitRatioHusband` (mặc định `50% / 50%`), áp dụng cho mọi giao dịch `EXPENSE` có `scope = "FAMILY"`.

---

## 2. Cấu Trúc Dữ Liệu Tài Chính HOME MONI (Tham Chiếu Nhanh)

Chi tiết từng field, kiểu TypeScript và bất biến kiểm toán nằm trong `system_context.ts`. Tóm tắt 6 mảng chính:

1. **Ví & Thẻ (`accounts`)**: Tính số dư hoàn toàn theo Event Sourcing (`initialBalance` + `transactions`). Riêng `CREDIT_CARD` tính theo **dư nợ** (chi tiêu làm tăng dư nợ, chuyển khoản vào thẻ làm giảm dư nợ) và cung cấp mốc `statementDay` / `dueDay` cho **Lịch tài chính**.
2. **Danh mục (`categories`)**: Hỗ trợ thêm/sửa/ẩn danh mục tùy chỉnh. Danh mục `isHidden = true` bị ẩn khi ghi sổ mới nhưng **giữ nguyên trong lịch sử báo cáo & biểu đồ so sánh cùng kỳ**.
3. **Giao dịch (`transactions`)**: Phân biệt rõ `INCOME`, `EXPENSE`, `TRANSFER` (không tính vào tổng thu/chi), gắn `memberId` (`HUSBAND`/`WIFE`/`SHARED`) và `scope` (`FAMILY`/`PERSONAL`).
4. **Ngân sách & So sánh cùng kỳ (`budgets`)**: Ngưỡng cảnh báo `80%` (vàng) và `100%` (đỏ); biểu đồ Overview hỗ trợ so sánh **Tháng trước (MoM)** và **Cùng kỳ năm ngoái (YoY)**.
5. **Định kỳ, Tự động ghi sổ & Lịch tài chính (`recurringRules`)**: Nhắc trước 3 ngày & quá hạn; khoản bật `autoPost` tự ghi khi đến ngày và **tự bỏ qua nếu tháng đó đã nhập tay trùng khớp**; tự quét lịch sử để gợi ý khoản cố định mới; hiển thị đồng bộ trên **Lịch tài chính** cùng kỳ vay BĐS và hạn thẻ tín dụng.
6. **Nợ ngoài, Đầu tư, Kho Vàng, Nội thất & Vay BĐS (`debts`, `investments`, `goals`, `savingsChallenges`, `skyoneLoan`, `goldPortfolio`, `interiorStudio`)**: Hợp nhất vào `Net Worth` và theo dõi năng lực tích lũy của Tổ ấm.

---

## 3. Hướng Dẫn Xuất & Cập Nhật Snapshot Trong Quá Trình Sử Dụng

### Bước 1: Xuất Snapshot Tự Động từ Ứng Dụng
1. Mở HOME MONI → vào **Cài đặt** → tìm mục **Xuất Context AI (`context.md`)**.
2. Giữ bật công tắc **Ẩn họ tên & che số tài khoản** (mặc định đang bật).
3. Bấm **Sao chép Context AI** hoặc **Tải file `context.md`** (chỉ lưu cục bộ cho phiên trao đổi riêng tư, không commit dữ liệu thật lên Git).

### Bước 2: Phân Tách Rõ 3 Lớp Thông Tin Khi Nạp Dữ Liệu Riêng Tư
- **`[FACTS — Số cứng]`**: Số trên sao kê ngân hàng, HĐMB, phiếu thu, ngày chốt thẻ.
- **`[ASSUMPTIONS — Giả định]`**: Lãi thả nổi dự kiến, giá nhà thị trường, giá cho thuê kỳ vọng, ngày bàn giao dự kiến.
- **`[GOAL — Yêu cầu phiên này]`**: Nêu rõ mục tiêu *(a) Nạp/đối soát dữ liệu*, *(b) Phân tích chiến lược tài chính*, hay *(c) Xây dựng/sửa tính năng mới*.

### Bước 3: Mẫu Ghi Chép Chuẩn (Ẩn Danh)

#### A. Mẫu cập nhật Giao dịch / Dòng tiền tháng mới
```markdown
[FACTS - Dòng tiền tháng YYYY-MM]
- Thu nhập Thành viên 1: ... đ | Thu nhập Thành viên 2: ... đ
- Chi cố định (nhà, điện nước, internet, trả góp): ... đ
- Chi biến đổi nổi bật (ăn uống, mua sắm, phát sinh lớn): ... đ
- Thặng dư chuyển vào Quỹ tích lũy tháng này: ... đ
```

#### B. Mẫu cập nhật Hạng mục (Danh mục & Ngân sách)
```markdown
[FACTS - Danh mục & Hạn mức]
- Danh mục mới cần thêm: [Tên] ([Thu/Chi]) · Hạn mức tháng: ... đ
- Danh mục muốn ẩn (giữ lịch sử): [Tên danh mục]
- Quy tắc phân bổ quỹ chung: Thành viên 1 ...% / Thành viên 2 ...%
```

#### C. Mẫu cập nhật Ví & Thẻ tín dụng
```markdown
[FACTS - Ví & Thẻ tín dụng tại ngày DD/MM/YYYY]
- [Tên ví/ngân hàng] (Chủ sở hữu, ****XXXX): Số dư ... đ
- [Tên thẻ tín dụng] (Hạn mức ... đ, chốt ngày ..., hạn ngày ...): Dư nợ hiện tại ... đ
```

#### D. Mẫu cập nhật Nợ ngoài, Đầu tư & Kỳ mới Khoản vay BĐS
```markdown
[FACTS - Cập nhật Khoản vay & Nợ/Đầu tư]
- Kỳ vay #XX (ngày DD/MM/YYYY): Gốc ... đ | Lãi ... đ | Lãi suất ...% | Dư nợ còn lại: ... đ (Sao kê ****XXXX)
- Trả trước gốc / Giải ngân mới (nếu có): Ngày ... | Số tiền ... đ | Phí phạt ... đ
- Quỹ Đệm / Sổ tiết kiệm hiện có: ... đ (lãi suất .../năm, đáo hạn ...)
- Nợ ngoài (nếu phát sinh): Tên ... | Còn lại ... đ | Lãi suất ...% | Hạn ...
```
