<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Project Rules: SnapSpend (Personal Expense & Locket Photo Log)

### 1. Design System & UI/UX (iOS Glassmorphism + Modern Blue)

- **Mobile-First & PWA Ready:** Tối ưu giao diện cho màn hình điện thoại (`max-w-120` / `480px` căn giữa trên desktop), thao tác một tay, hỗ trợ `pt-safe` / `pb-safe` và `touch-manipulation`. Cấu hình PWA đầy đủ với tên hiển thị **`Thu chi`** qua `app/manifest.ts`, `app/apple-icon.tsx` (`180x180`), `app/icon.tsx` (`512x512`), `app/splash/route.tsx` (`startupImage`), `public/sw.js` (Cache-First cho static assets, Network-Only cho Supabase) và `vercel.json` (`"regions": ["sin1"]`). Loại trừ `/manifest.webmanifest`, `/apple-icon`, `/icon`, `/splash`, `/sw.js` khỏi `proxy.ts` matcher.
- **Dual Theme tự động theo hệ thống + nút chuyển đổi nhanh (`ThemeToggle`):**
  - Kích hoạt đổi theme theo class `.dark` trên `<html>` với `@custom-variant dark (&:where(.dark, .dark *));` trong `app/globals.css`. Mặc định khi chưa có lựa chọn thủ công trong `localStorage` (`snapspend-theme`), tự động đồng bộ tức thì với `window.matchMedia('(prefers-color-scheme: dark)')` (cả qua inline script chống FOUC trong `app/layout.tsx` lẫn sự kiện `change`), kèm `themeColor` 2 chế độ sáng/tối trong `viewport`.
  - **Nền trang:** `bg-slate-50 dark:bg-zinc-950`
  - **Chất liệu Glassmorphism (Kính mờ iOS):** `bg-white/75 dark:bg-zinc-900/65 backdrop-blur-xl border border-slate-200/80 dark:border-white/10 shadow-sm` cho Header, Bottom Navigation Bar, thẻ nhập liệu, lịch, báo cáo và Bottom Sheet.
  - **Màu nhấn chính:** `bg-blue-600 hover:bg-blue-700 dark:bg-blue-500 dark:hover:bg-blue-600 text-white` (`#3B82F6` / `#2563EB`).
  - **Ice Blue Tint (Thanh Ngày & Khung Số tiền):** `bg-blue-500/10 dark:bg-blue-400/15 border border-blue-500/25 dark:border-blue-400/25 backdrop-blur-md` với chữ `text-slate-900 dark:text-white`, icon/ký hiệu `đ` màu `text-blue-600 dark:text-blue-400`.
  - **Quy ước màu số tiền:** Thu nhập / Doanh thu `text-sky-600 dark:text-sky-400 tabular-nums`, Chi tiêu `text-rose-600 dark:text-rose-400 tabular-nums`.
- **Ngôn ngữ giao diện:** Tiếng Việt tự nhiên, gọn gàng. Các ô `<input>` dùng tối thiểu `16px` (`text-base`) để tránh iOS Safari auto-zoom.

### 2. Kiến trúc 4 Tab & Tương tác cốt lõi

- **Header gọn nhẹ (không logo, không nút Đăng xuất):** Bên trái hiển thị tiêu đề tab hiện tại sắc nét (`text-xl font-bold`, gồm `Nhập mới`, `Lịch thu chi`, `Báo cáo`, `Nhật ký ảnh`); bên phải đặt nút icon tròn `ThemeToggle` (Mặt trăng / Mặt trời).
- **Bottom Navigation Bar cố định 4 tab:** `Nhập mới` | `Lịch` | `Báo cáo` | `Ảnh`.
- **Cấu trúc thư mục chuẩn:**
  - `components/layout/` (`SnapSpendApp.tsx`, `ThemeToggle.tsx`), `components/composer/` (`EntryForm.tsx`, `CalculatorKeypad.tsx`, `CategoryManagerModal.tsx`), `components/calendar/` (`CalendarLedgerView.tsx`, `SwipeableLogItem.tsx`, `EditLogSheet.tsx`), `components/reports/` (`ReportView.tsx`), `components/photos/` (`PhotoJournalView.tsx`, `LocketCameraModal.tsx`).
  - `constants/categories.ts` (28 icon, 10 màu iOS, seed 11 chi + 5 thu mặc định), `lib/format.ts`, `lib/calculator.ts`, `lib/supabase/` (`auth.ts`, `client.ts`, `server.ts`), `types/snapspend.ts`.
  - Chi tiết kiến trúc xem tại `ARCHITECTURE_REPORT.md`.
- **Tab 1 — `Nhập mới` (`components/composer/EntryForm.tsx`):**
  - Segmented pill căn giữa `[Tiền chi | Tiền thu]`.
  - Thanh chọn Ngày (`< DD/MM/YYYY (Thứ) >` + date-picker), ô Ghi chú kèm nút tròn Camera (`w-12 h-12`) mở `LocketCameraModal` toàn màn hình.
  - Khung Số tiền `readOnly` / `inputMode="none"` mở `CalculatorKeypad` lưới 5×4 (`7–9`, `÷`, `AC` | `4–6`, `×`, `Del` | `1–3`, `-`, `OK` `row-span-2` | `0`, `00` `col-span-2`, `+`), bấm `OK` tự tính kết quả và đóng bàn phím (không dùng `eval()`), dùng song song với dải cộng nhanh `+10k` → `+500k`.
  - Lưới danh mục 3×4 khóa cứng chiều cao (`h-[268px]`, cuộn dọc bên trong nếu > 12 mục, chèn ô giữ chỗ tàng hình nếu < 12 mục), không có tiêu đề phía trên; ô cuối cùng là thẻ **`Tùy chỉnh >`** mở `CategoryManagerModal` phong cách iOS Settings Grouped List (thêm/sửa/xóa/sắp xếp thứ tự, 28 icon `lucide-react`, 10 màu iOS); trạng thái đang chọn dùng viền `border-[1.5px] border-blue-600 dark:border-blue-500` (không tô nền).
  - Thông báo trạng thái dùng `sonner` (`<Toaster position="top-center" duration={2000} richColors />` dạng viên thuốc kính mờ dưới tai thỏ trong `app/layout.tsx`, Zero Layout Shift — không dùng banner inline).
  - Nút hành động chính `Nhập khoản chi` / `Nhập khoản thu` ghim cố định phía trên Bottom Bar.
- **Tab 2 — `Lịch` (`components/CalendarLedgerView.tsx`):**
  - Lưới lịch 7 cột (`T2`–`CN`), `T7` xanh dương, `CN` đỏ, `touch-manipulation`.
  - Chạm 1 lần: highlight nền `bg-blue-500/15 dark:bg-blue-500/25` (không dùng ring/border) và lọc danh sách bên dưới; chạm tiêu đề tháng để xem lại cả tháng.
  - Chạm 2 lần liên tiếp (`< 320ms`): giữ nguyên tab `Lịch` và mở Bottom Sheet `Nhập mới` với đúng ngày đó.
  - Danh sách giao dịch gom theo ngày bọc trong `SwipeableLogItem` (vuốt trái `-84px` lộ nút `Xóa` `rounded-2xl` cách thẻ `8px`; chạm thẻ để mở `EditLogSheet`).
- **Tab 3 — `Báo cáo` (`components/ReportView.tsx`):**
  - `[Hàng Tháng]` | `[Hàng Năm]`, sub-tab `[Chi tiêu]` | `[Thu nhập]`, biểu đồ Donut Pure CSS (`conic-gradient`), danh sách tỷ trọng danh mục và drill-down giao dịch.
- **Tab 4 — `Ảnh` (`components/photos/PhotoJournalView.tsx`):**
  - Mặc định hiển thị 1 tháng hiện tại (`monthsCount = 1`), kéo xuống chạm `sentinel` (`IntersectionObserver`) hoặc bấm `"Tải tháng trước"` để nạp thêm các tháng cũ.
  - Nút mở camera ở góc phải trên chỉ dùng nút tròn icon `Camera` gọn nhẹ; hiển thị toàn bộ bản ghi có `image_url` trên lưới lịch tháng Locket, kèm `LocketCameraModal` (nền tối `bg-zinc-950/95 backdrop-blur-2xl`, khung ngắm squircle `rounded-[40px]` `1:1` cắt chính giữa `1080×1080` WebP `< 150KB`, ưu tiên camera sau chính `1x` tránh `0.5x` Ultra-Wide, lật gương chuẩn cho camera trước, Flash/screen-flash, Zoom `1x`/`2x`, double-tap đổi camera, màn hình xem lại nhập ghi chú viên thuốc kính mờ đồng bộ với ô Ghi chú, link `"Mở camera gốc iPhone"` fallback `<input capture="environment">`) và modal xem/sửa caption/xóa ảnh.

### 3. Tech Stack, Next.js 16 & Supabase

- Tuân thủ tài liệu Next.js 16 trong `node_modules/next/dist/docs/` (`cookies()`, `headers()`, `params` là Promise; dùng `proxy.ts`; bọc `<Suspense>` cho `cacheComponents: true`).
- **Instant First Paint & Direct Client-to-Supabase + Optimistic UI:** `app/page.tsx` trả về giao diện tĩnh tức thì (không query Supabase ở Server); `SnapSpendApp` render Header/Form/Bottom Bar ngay khung hình đầu tiên và đồng bộ phiên/dữ liệu ở nền. Mọi thao tác Thêm / Sửa / Xóa `daily_logs` ghi trực tiếp từ Client lên Supabase (bảo vệ bằng RLS) kết hợp Optimistic UI (`0ms` phản hồi, hoàn tác tự động nếu lỗi), đọc `user.id` từ `getSession()` (`getFastUserId()`). Không dùng route trung chuyển `/api/logs`.
- **Biến môi trường:** `NEXT_PUBLIC_SUPABASE_URL` và `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.
- **Xác thực ẩn danh theo thiết bị (Client-side Singleton Anonymous Auth):** Chỉ khởi tạo phiên ẩn danh phía Client trong `SnapSpendApp` thông qua biến promise khóa cấp module (`let authInitPromise: Promise<User | null> | null = null`) để tránh tạo trùng user khi React Strict Mode mount 2 lần (kiểm tra `getSession()` trước, chỉ gọi `signInAnonymously()` đúng 1 lần khi chưa có phiên; tuyệt đối không gọi ở Server Component/Proxy). Cấu hình cookie `path: '/'`, `maxAge: 60 * 60 * 24 * 365`, `sameSite: 'lax'`, và `secure` theo giao thức thực tế (`window.location.protocol === 'https:'` ở client, `request.nextUrl.protocol === 'https:'` / `x-forwarded-proto === 'https'` ở server/proxy) để hoạt động mượt trên cả HTTP LAN lẫn HTTPS.
- **Database Migrations (Supabase CLI):** Quản lý schema qua `supabase/migrations/` (`npx supabase migration new <name>`, `npx supabase db push`).
- **Bảng `daily_logs`:** `id` (uuid), `user_id` (uuid), `type` (`'expense' | 'income' | 'moment'`), `amount` (numeric, nullable), `category` (text, default `'Khoảnh khắc'`), `note` (text, nullable), `image_url` (text, nullable), `created_at` (timestamptz).
- **Bảng `user_categories`:** `id` (uuid), `user_id` (uuid), `type` (`'expense' | 'income'`), `name` (text), `icon` (text), `color` (text), `sort_order` (int), `created_at` (timestamptz); tự động khởi tạo 12 danh mục chi + 6 danh mục thu mặc định (có khóa chống chạy trùng khi Strict Mode mount 2 lần) nếu user chưa có dữ liệu.
- **Storage Bucket `receipts`:** Public bucket, đường dẫn `{user_id}/{timestamp}-{random}.webp`, bắt buộc nén bằng `browser-image-compression` (`maxSizeMB: 0.15`, `maxWidthOrHeight: 1200`, `fileType: 'image/webp'`).
