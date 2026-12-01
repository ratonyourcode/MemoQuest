# MemoQuest — Biến tài liệu học tập thành trò chơi 3D ghi nhớ (GDPT 2018)

Ứng dụng web giáo dục cho học sinh THPT Việt Nam: tải văn bản, ảnh trang sách hoặc tệp PDF để tạo ngay **4 minigame 3D khoa học nhận thức**, **Kiểm tra 15 phút (thang điểm 10)**, **Sơ đồ tư duy Mermaid**, **công thức KaTeX**, **trợ lý đọc bài**, **tra cứu nhanh Wikipedia**, cùng **Thư viện chung & Bảng xếp hạng thi đua lớp học**.

---

## 1. Chạy trên máy cá nhân (Local)

```bash
npm install
cp .env.example .env.local
```

Mở `.env.local` và điền khóa API cần dùng:
- `GEMINI_API_KEY`: Lấy miễn phí tại [Google AI Studio](https://aistudio.google.com/apikey).
- `GEMINI_MODEL=gemini-2.5-flash`
- Các biến Supabase & Turnstile là **tùy chọn** — nếu để trống, ứng dụng tự động chạy mượt ở chế độ **Local-First (`localStorage`)** & **Offline Demo (`public/sample.json`)**.

Khởi chạy server phát triển:

```bash
npm run dev
```

Mở `http://localhost:3000`.

---

## 2. Cấu hình Supabase Hybrid (Tùy chọn cho Cloud)

Tạo project tại [Supabase](https://supabase.com), lấy `NEXT_PUBLIC_SUPABASE_URL` và `NEXT_PUBLIC_SUPABASE_ANON_KEY`, sau đó chạy đoạn SQL sau trong **SQL Editor**:

```sql
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null,
  class_name text not null default 'THPT',
  avatar text not null default 'student',
  xp integer not null default 0,
  streak integer not null default 0,
  updated_at timestamptz not null default now()
);

create table if not exists public.public_decks (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  subject text not null default 'Khác',
  author_id uuid references auth.users(id) on delete set null,
  author_name text not null,
  class_name text not null default 'THPT',
  plays_count integer not null default 1,
  data jsonb not null,
  created_at timestamptz not null default now()
);

create table if not exists public.play_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  username text not null,
  class_name text not null default 'THPT',
  mode text not null,
  lesson_title text not null,
  result text not null,
  detail text,
  xp_earned integer not null default 0,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
alter table public.public_decks enable row level security;
alter table public.play_logs enable row level security;

create policy "Profiles readable by everyone" on public.profiles for select using (true);
create policy "Users upsert own profile" on public.profiles for insert with check (auth.uid() = id);
create policy "Users update own profile" on public.profiles for update using (auth.uid() = id);

create policy "Public decks readable by everyone" on public.public_decks for select using (true);
create policy "Authenticated users publish decks" on public.public_decks for insert with check (auth.role() = 'authenticated');
create policy "Anyone can increment plays_count" on public.public_decks for update using (true);

create policy "Anyone can insert play_logs" on public.play_logs for insert with check (true);
create policy "Users read own play_logs" on public.play_logs for select using (auth.uid() = user_id);
```

---

## 3. Cấu hình Cloudflare Turnstile chống bot (Tùy chọn)

1. Vào [Cloudflare Dashboard → Turnstile](https://dash.cloudflare.com/) tạo widget cho domain Vercel của bạn (và thêm `localhost` khi test).
2. Copy **Site Key** vào `NEXT_PUBLIC_TURNSTILE_SITE_KEY` và **Secret Key** vào `TURNSTILE_SECRET_KEY`.
3. Turnstile tự động bảo vệ `/upload` (`POST /api/generate`) và form Đăng ký trên `/auth` (`POST /api/verify-turnstile`), không chặn Welcome Page hay chế độ Demo Offline.

---

## 4. Deploy lên Vercel

### Cách 1: Dùng Vercel CLI
```bash
npx vercel login
npx vercel --prod
```

### Cách 2: Kết nối GitHub
1. Đẩy mã nguồn lên GitHub repository.
2. Vào [Vercel](https://vercel.com/new) → Import repo → Thêm các biến môi trường từ `.env.example` trong mục **Environment Variables**.
3. Bấm **Deploy**. Đặt ảnh thương hiệu của bạn tại `public/brand-avatar.png` và `src/app/icon.png` để hiển thị favicon và ảnh preview đẹp khi chia sẻ qua Zalo/Messenger.
