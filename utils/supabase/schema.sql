-- ==========================================
-- SCHEMA CHUẨN CHO ỨNG DỤNG SNAPSPEND
-- ==========================================

-- 1. Tạo bảng lưu nhật ký ảnh & thu/chi
create table if not exists public.daily_logs (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users(id) on delete cascade not null default auth.uid(),
  type text not null default 'expense' check (type in ('expense', 'income', 'moment')),
  amount numeric,
  category text not null default 'Khoảnh khắc',
  note text,
  image_url text,
  created_at timestamptz not null default now()
);

-- 2. Tạo index tối ưu tốc độ tải dòng thời gian và lọc lịch theo tháng
create index if not exists idx_daily_logs_user_created 
on public.daily_logs (user_id, created_at desc);

-- 3. Cấp quyền truy cập cấp độ Schema & Table cho user đã đăng nhập
grant usage on schema public to authenticated;
grant select, insert, update, delete on table public.daily_logs to authenticated;

-- 4. Bật Row Level Security (RLS) & phân quyền từng dòng dữ liệu
alter table public.daily_logs enable row level security;

create policy "Quan ly nhat ky ca nhan"
on public.daily_logs
for all
to authenticated
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

-- 5. Phân quyền Storage cho bucket 'receipts'
create policy "Cho phep upload anh"
on storage.objects
for insert
to authenticated
with check (bucket_id = 'receipts');

create policy "Cho phep xoa anh cua minh"
on storage.objects
for delete
to authenticated
using (bucket_id = 'receipts' and owner = auth.uid());