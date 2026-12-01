# Báo cáo Kiến trúc & Rà soát Codebase — Thu chi (SnapSpend)

## 1. Sơ đồ cấu trúc thư mục mới sau khi refactor

```text
snapspend/
├── app/
│   ├── api/
│   │   └── logs/
│   │       ├── route.ts              # POST /api/logs (tạo giao dịch/khoảnh khắc mới)
│   │       └── [id]/route.ts         # PATCH /api/logs/[id] (cập nhật giao dịch/caption)
│   ├── apple-icon.tsx                # Icon iOS 180x180 (ImageResponse PNG)
│   ├── icon.tsx                      # Icon PWA 512x512 (ImageResponse PNG)
│   ├── manifest.ts                   # Web App Manifest ("Thu chi")
│   ├── globals.css                   # Tailwind v4 + @custom-variant dark + iOS Glassmorphism
│   ├── layout.tsx                    # RootLayout, chống FOUC Dark Mode, Sonner <Toaster />
│   └── page.tsx                      # Server Component bọc <Suspense>, load initialLogs & initialCategories
├── components/
│   ├── layout/
│   │   ├── SnapSpendApp.tsx          # Shell 4 tab, Anonymous Auth Client, Quick-Add / Delete / Category modals
│   │   └── ThemeToggle.tsx           # Nút chuyển đổi Sáng / Tối đồng bộ localStorage
│   ├── composer/
│   │   ├── EntryForm.tsx             # Form Nhập mới & Chỉnh sửa (lưới 3x4 khóa chiều cao + thẻ Tùy chỉnh >)
│   │   ├── CalculatorKeypad.tsx      # Bàn phím máy tính 5x4 kính mờ
│   │   └── CategoryManagerModal.tsx  # Trình quản lý danh mục phong cách iOS Settings Grouped List
│   ├── calendar/
│   │   ├── CalendarLedgerView.tsx    # Tab Lịch 7 cột + lọc ngày + double-tap Quick Add
│   │   ├── SwipeableLogItem.tsx      # Hàng giao dịch vuốt trái để xóa
│   │   └── EditLogSheet.tsx          # Bottom Sheet chỉnh sửa giao dịch
│   ├── reports/
│   │   └── ReportView.tsx            # Tab Báo cáo Tháng/Năm + Donut CSS + drill-down
│   └── photos/
│       ├── PhotoJournalView.tsx      # Tab Nhật ký ảnh Locket + Infinite Scroll theo tháng
│       └── LocketCameraModal.tsx     # Camera toàn màn hình + nén WebP + fallback HTTP LAN
├── constants/
│   └── categories.ts                 # Danh sách 28 icon lucide-react, 10 màu iOS, seed mặc định & getCategoryMeta
├── lib/
│   ├── calculator.ts                 # Parser & bộ tính biểu thức an toàn (không dùng eval)
│   ├── format.ts                     # Định dạng tiền VND, ngày tháng thủ công (chống lệch SSR/Client), Storage path
│   └── supabase/
│       ├── auth.ts                   # ensureAnonymousUser (Singleton Lock), fetchWithSessionRetry (401), loadOrSeedUserCategories
│       ├── client.ts                 # createBrowserClient với cookieOptions chuẩn HTTP LAN & HTTPS
│       └── server.ts                 # createServerClient dùng cookies() & headers() Next.js 16
├── supabase/
│   ├── config.jsonc                  # Cấu hình Supabase CLI
│   └── migrations/
│       └── 20261201121536_create_user_categories.sql  # Migration bảng user_categories + index + grants + RLS
├── types/
│   └── snapspend.ts                  # Định nghĩa TypeScript types (DailyLog, UserCategoryRow, CategoryMeta...) & resolveLogType
├── proxy.ts                          # Refresh Supabase session qua cookies (không redirect /login)
├── AGENTS.md                         # Quy tắc dự án cho AI Agent
└── ARCHITECTURE_REPORT.md            # Báo cáo kiến trúc hệ thống
```

---

## 2. Bảng liệt kê chức năng chính của từng file

| Đường dẫn file | Vai trò & Nhiệm vụ cụ thể |
| :--- | :--- |
| `app/layout.tsx` | Khai báo metadata PWA (`Thu chi`, `startupImage: ["/splash"]`), inline script chống FOUC Dark Mode, `suppressHydrationWarning` trên `<html>`/`<body>`, `<Toaster />` của `sonner` dạng viên thuốc kính mờ dưới tai thỏ. |
| `app/page.tsx` | Trả về `<SnapSpendApp />` tĩnh tức thì (không gọi Supabase ở Server để TTFB đạt mức tối ưu). |
| `app/splash/route.tsx` | Endpoint `GET /splash` dùng `ImageResponse` xuất màn hình chờ iOS PWA (`1170×2532`). |
| `public/sw.js` | Service Worker Cache-First cho `/_next/static/*`, `/icon`, `/apple-icon`, `/splash`; Network-Only cho `/api/*` và `*.supabase.co`. |
| `vercel.json` | Ghim region Vercel tại Singapore (`"regions": ["sin1"]`). |
| `app/apple-icon.tsx` | Sinh icon iOS `180x180` (`image/png`) nền gradient xanh dương tràn viền qua `ImageResponse`. |
| `app/icon.tsx` | Sinh icon PWA `512x512` (`image/png`) đồng bộ thiết kế. |
| `app/manifest.ts` | Xuất Web App Manifest với `name: "Thu chi"`, `display: "standalone"`. |
| `proxy.ts` | Refresh session cookie Supabase; loại trừ `_next/static`, `_next/image`, `manifest.webmanifest`, `apple-icon`, `icon`, `splash`, `sw.js`, ảnh tĩnh. |
| `components/layout/SnapSpendApp.tsx` | Render giao diện khung ngay khung hình đầu tiên, đăng ký `sw.js`, khởi tạo phiên ẩn danh & seed danh mục ở nền, điều phối 4 tab và Optimistic UI (`0ms`) cho Thêm/Sửa/Xóa. |
| `components/layout/ThemeToggle.tsx` | Nút tròn chuyển đổi Sáng / Tối và đồng bộ `localStorage` (`snapspend-theme`). |
| `components/composer/EntryForm.tsx` | Form nhập/sửa giao dịch: chọn Chi/Thu, thanh ngày định dạng thủ công chống hydration mismatch, ghi chú + camera, khung số tiền `readOnly` + bàn phím 5×4, lưới danh mục 3×4 khóa chiều cao `h-[268px]` với ô cuối `Tùy chỉnh >`. |
| `components/composer/CalculatorKeypad.tsx` | Bàn phím máy tính 5×4 (`7–9 ÷ AC`, `4–6 × Del`, `1–3 - OK`, `0 00 +`). |
| `components/composer/CategoryManagerModal.tsx` | Trình quản lý danh mục phong cách iOS Settings Grouped List: nút `<`, pill `[Chi tiêu | Thu nhập]`, nút `Chỉnh sửa`/`Xong` (hiện nút `-` xóa & mũi tên sắp xếp), thẻ `Thêm danh mục >`, form chọn tên/28 icon/10 màu. |
| `components/calendar/CalendarLedgerView.tsx` | Lưới lịch 7 cột (`T2–CN`), lọc theo ngày (1 chạm) hoặc mở Quick-Add (2 chạm), gom nhóm giao dịch theo ngày. |
| `components/calendar/SwipeableLogItem.tsx` | Thẻ giao dịch hỗ trợ vuốt trái `-84px` để mở nút Xóa. |
| `components/calendar/EditLogSheet.tsx` | Bottom Sheet bọc `EntryForm` ở chế độ chỉnh sửa giao dịch. |
| `components/reports/ReportView.tsx` | Thống kê Hàng Tháng / Hàng Năm, biểu đồ Donut CSS (`conic-gradient`) và drill-down chi tiết theo danh mục. |
| `components/photos/PhotoJournalView.tsx` | Nhật ký ảnh Locket theo tháng với `IntersectionObserver` tải thêm tháng cũ, sửa caption và xóa ảnh. |
| `components/photos/LocketCameraModal.tsx` | Modal camera chuẩn Locket (`bg-zinc-950/95`, khung ngắm squircle `rounded-[40px]`, ưu tiên ống kính sau `1x` tránh Ultra-Wide `0.5x`, lật gương camera trước, cắt vuông `1080×1080` WebP ≤ 150KB, Flash/screen-flash, Zoom `1x`/`2x`, xem lại & gõ ghi chú viên thuốc kính mờ trực tiếp trên ảnh, link camera gốc iPhone). |
| `constants/categories.ts` | Chứa 28 icon `lucide-react`, 10 chấm màu iOS, seed 11 danh mục chi + 5 danh mục thu mặc định và `getCategoryMeta`. |
| `lib/format.ts` | Các hàm thuần định dạng tiền VND (`formatVND`, `formatCompactVND`), ngày tháng (`formatDateWithWeekday`, `toLocalYmd`, `parseLocalYmd`) và `extractReceiptStoragePath`. |
| `lib/calculator.ts` | Bộ tính biểu thức số học an toàn không dùng `eval()`. |
| `lib/supabase/auth.ts` | `ensureAnonymousUser` (Singleton Lock), `getFastUserId` (đọc session cục bộ trong `0ms`), `loadOrSeedUserCategories` (khóa chống seed trùng). |
| `lib/supabase/client.ts` | Khởi tạo Supabase Browser Client với `cookieOptions` hỗ trợ cả HTTP LAN và HTTPS. |
| `lib/supabase/server.ts` | Khởi tạo Supabase Server Client với `cookies()` và `headers()` của Next.js 16. |
| `types/snapspend.ts` | Interface TypeScript dùng chung và hàm `resolveLogType`. |
| `supabase/migrations/20261201121536_create_user_categories.sql` | Migration SQL tạo bảng `user_categories`, index, quyền `authenticated` và policy RLS. |

---

## 3. Kết quả kiểm tra luồng Supabase

1. **Anonymous Auth (Định danh thiết bị):**
   - **Đạt chuẩn:** `signInAnonymously()` chỉ được gọi ở phía Client trong `lib/supabase/auth.ts` (`ensureAnonymousUser`), sử dụng khóa Singleton `authInitPromise` ở cấp module để chống tạo trùng user khi React Strict Mode mount 2 lần. Server Component (`app/page.tsx`) và `proxy.ts` tuyệt đối không gọi `signInAnonymously()`.
2. **Cấu hình Cookie (`http://` LAN & `https://`):**
   - **Đạt chuẩn:** Cả `lib/supabase/client.ts`, `lib/supabase/server.ts` và `proxy.ts` đều thiết lập `path: "/"`, `maxAge: 60 * 60 * 24 * 365`, `sameSite: "lax"`, và `secure` tự nhận diện giao thức thực tế (`window.location.protocol === "https:"` ở client; `request.nextUrl.protocol === "https:"` hoặc `x-forwarded-proto === "https"` ở server/proxy).
3. **Database, RLS & Seeding (`daily_logs`, `user_categories`):**
   - **Đạt chuẩn & Đã bổ sung:** Bảng `daily_logs` và `user_categories` đều bật RLS kiểm tra `auth.uid() = user_id`. Hàm `loadOrSeedUserCategories(userId)` dùng `categorySeedLocks` (`Map<string, Promise>`) chống seed trùng. File migration `20261201121536_create_user_categories.sql` đã được bổ sung `create index` và `grant select, insert, update, delete ... to authenticated`.
4. **Direct Client-to-Supabase + Optimistic UI (`0ms`) & Storage `receipts`:**
   - **Loại bỏ trạm trung chuyển `/api/logs`:** `EntryForm`, `PhotoJournalView` và `SnapSpendApp` ghi/sửa/xóa trực tiếp từ Client lên Supabase (`supabase.from('daily_logs').insert/update/delete`), đọc `user.id` từ `getSession()` (`0ms`) và áp dụng Optimistic UI hoàn tác tự động nếu lỗi mạng.
   - Ảnh upload trực tiếp từ Client lên bucket `receipts` sau khi nén WebP (`maxSizeMB: 0.15`, `maxWidthOrHeight: 1080`) và tự dọn dẹp file rác nếu lưu DB thất bại.

---

## 4. Danh sách các file/đoạn code thừa đã được dọn dẹp hoặc gộp lại

- **Xóa thư mục `app/api/logs/`:** Đã xóa `app/api/logs/route.ts` và `app/api/logs/[id]/route.ts` sau khi chuyển toàn bộ luồng Thêm/Sửa/Xóa sang Direct Client-to-Supabase + Optimistic UI.
- **Xóa thư mục `utils/` cũ:** Toàn bộ `utils/calculator.ts`, `utils/supabase/client.ts`, `utils/supabase/server.ts` và `utils/supabase/schema.sql` (đã có `supabase/migrations/`) đã được chuyển gọn vào `lib/` hoặc thay thế bởi `supabase/migrations/`.
- **Gỡ bỏ logic Auth & Seeding trùng lặp khỏi `SnapSpendApp.tsx`:** Tách `ensureAnonymousUser` và `loadOrSeedUserCategories` ra `lib/supabase/auth.ts` (giảm ~110 dòng trong `SnapSpendApp.tsx`).
- **Tách dữ liệu & helper ra khỏi `types/snapspend.ts`:** Chuyển toàn bộ danh sách 28 icon, 10 màu, seed danh mục và `getCategoryMeta` sang `constants/categories.ts`; chuyển toàn bộ hàm format tiền/ngày sang `lib/format.ts`, giữ `types/snapspend.ts` thuần túy cho kiểu dữ liệu.
- **Loại bỏ mục `"Khác"` mặc định & dòng tiêu đề `"Danh mục / Tùy chỉnh"` thừa trong `EntryForm.tsx`:** Giải phóng không gian dọc, thay ô cuối lưới 3×4 bằng thẻ hành động `Tùy chỉnh >` trực quan hơn.
