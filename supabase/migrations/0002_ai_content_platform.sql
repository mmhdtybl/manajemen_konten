-- ────────────────────────────────────────────────────────────────────────────
-- Migration 0002: AI Content Management & Auto-Upload Platform (Supabase)
-- Jalankan di Supabase Studio → SQL Editor → New query → Run
-- ────────────────────────────────────────────────────────────────────────────

-- 1. Tabel users (sinkron dengan auth.users / standalone creator)
create table if not exists public.users (
  id         text primary key default gen_random_uuid()::text,
  email      text unique not null,
  name       text,
  created_at timestamptz not null default now()
);

insert into public.users (id, email, name)
values ('user_default', 'creator@aiplatform.local', 'AI Content Creator')
on conflict (id) do nothing;

-- 2. Tabel brief_templates
create table if not exists public.brief_templates (
  id               text primary key default gen_random_uuid()::text,
  user_id          text not null default 'user_default' references public.users (id) on delete cascade,
  title            text not null,
  prompt_template  text not null,
  reference_images jsonb not null default '[]'::jsonb,
  videos_per_run   int not null default 1 check (videos_per_run between 1 and 3),
  interval_hours   int not null default 6,
  is_active        boolean not null default true,
  last_run_at      timestamptz,
  next_run_at      timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create index if not exists idx_brief_templates_user_id on public.brief_templates (user_id);
create index if not exists idx_brief_templates_active_schedule on public.brief_templates (is_active, next_run_at);

-- 3. Tabel content_items (Penyimpanan Konten Video 9:16)
create table if not exists public.content_items (
  id                text primary key default gen_random_uuid()::text,
  user_id           text not null default 'user_default' references public.users (id) on delete cascade,
  brief_template_id text references public.brief_templates (id) on delete set null,
  title             text not null,
  caption           text not null default '',
  video_url         text not null,
  thumbnail_url     text,
  source            text not null default 'AI_GENERATED'
                    check (source in ('AI_GENERATED', 'MANUAL_UPLOAD')),
  status            text not null default 'READY'
                    check (status in ('PROCESSING', 'READY', 'SCHEDULED', 'PUBLISHED', 'FAILED')),
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

create index if not exists idx_content_items_user_id on public.content_items (user_id, created_at desc);
create index if not exists idx_content_items_status on public.content_items (status);
create index if not exists idx_content_items_source on public.content_items (source);

-- 4. Tabel connected_accounts (Integrasi Repliz TikTok & Shopee)
create table if not exists public.connected_accounts (
  id                  text primary key default gen_random_uuid()::text,
  user_id             text not null default 'user_default' references public.users (id) on delete cascade,
  provider            text not null default 'REPLIZ'
                      check (provider in ('REPLIZ', 'CUSTOM')),
  platform            text not null
                      check (platform in ('TIKTOK', 'SHOPEE')),
  account_name        text not null,
  api_key             text not null,
  external_account_id text not null,
  is_connected        boolean not null default true,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);

create index if not exists idx_connected_accounts_user_id on public.connected_accounts (user_id);
create index if not exists idx_connected_accounts_platform on public.connected_accounts (platform);

-- 5. Tabel publish_logs (Log Distribusi Video ke TikTok & Shopee via Repliz)
create table if not exists public.publish_logs (
  id                   text primary key default gen_random_uuid()::text,
  content_item_id      text not null references public.content_items (id) on delete cascade,
  connected_account_id text not null references public.connected_accounts (id) on delete cascade,
  platform             text not null
                       check (platform in ('TIKTOK', 'SHOPEE')),
  status               text not null default 'PENDING'
                       check (status in ('PENDING', 'SUCCESS', 'FAILED')),
  scheduled_at         timestamptz,
  published_at         timestamptz,
  response_log         jsonb not null default '{}'::jsonb,
  created_at           timestamptz not null default now()
);

create index if not exists idx_publish_logs_content on public.publish_logs (content_item_id);
create index if not exists idx_publish_logs_account on public.publish_logs (connected_account_id);

-- 6. Row-Level Security (RLS) Policies untuk tabel public
-- Agar operasi baca & tulis tetap berjalan baik dengan SUPABASE_SERVICE_ROLE_KEY
-- maupun dengan NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY / ANON_KEY
alter table public.users enable row level security;
alter table public.brief_templates enable row level security;
alter table public.content_items enable row level security;
alter table public.connected_accounts enable row level security;
alter table public.publish_logs enable row level security;

drop policy if exists "Allow All Access Users" on public.users;
create policy "Allow All Access Users" on public.users
  for all using (true) with check (true);

drop policy if exists "Allow All Access Brief Templates" on public.brief_templates;
create policy "Allow All Access Brief Templates" on public.brief_templates
  for all using (true) with check (true);

drop policy if exists "Allow All Access Content Items" on public.content_items;
create policy "Allow All Access Content Items" on public.content_items
  for all using (true) with check (true);

drop policy if exists "Allow All Access Connected Accounts" on public.connected_accounts;
create policy "Allow All Access Connected Accounts" on public.connected_accounts
  for all using (true) with check (true);

drop policy if exists "Allow All Access Publish Logs" on public.publish_logs;
create policy "Allow All Access Publish Logs" on public.publish_logs
  for all using (true) with check (true);

-- 7. Trigger updated_at otomatis
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists set_updated_at on public.brief_templates;
create trigger set_updated_at before update on public.brief_templates
  for each row execute function public.set_updated_at();

drop trigger if exists set_updated_at on public.content_items;
create trigger set_updated_at before update on public.content_items
  for each row execute function public.set_updated_at();

drop trigger if exists set_updated_at on public.connected_accounts;
create trigger set_updated_at before update on public.connected_accounts
  for each row execute function public.set_updated_at();

-- 7. Supabase Storage Buckets (reference-images & content-videos)
insert into storage.buckets (id, name, public)
values
  ('reference-images', 'reference-images', true),
  ('content-videos', 'content-videos', true)
on conflict (id) do nothing;

-- Storage Policies (Public Read & Upload untuk bucket reference-images dan content-videos)
drop policy if exists "Public Access Reference Images" on storage.objects;
create policy "Public Access Reference Images" on storage.objects
  for all using (bucket_id in ('reference-images', 'content-videos'))
  with check (bucket_id in ('reference-images', 'content-videos'));
