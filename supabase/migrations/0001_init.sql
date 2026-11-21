-- ────────────────────────────────────────────────────────────────────────────
-- Manajemen Konten — skema awal (migration 0001)
-- Jalankan di Supabase Studio → SQL Editor → New query → Run
-- ────────────────────────────────────────────────────────────────────────────

-- ── profiles ────────────────────────────────────────────────────────────────
create table if not exists public.profiles (
  id           uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default '',
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

-- ── contents ────────────────────────────────────────────────────────────────
create table if not exists public.contents (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null references auth.users (id) on delete cascade,
  judul          text not null check (char_length(btrim(judul)) between 1 and 300),
  deskripsi      text not null default '',
  platform       text not null default 'tiktok'
                 check (platform in ('tiktok', 'instagram', 'youtube', 'shopee')),
  status         text not null default 'draft'
                 check (status in ('draft', 'produksi', 'terjadwal', 'terbit', 'gagal')),
  jadwal         timestamptz,
  link_affiliate text not null default '',
  tags           jsonb not null default '[]'::jsonb,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

create index if not exists contents_user_id_created_idx
  on public.contents (user_id, created_at desc);
create index if not exists contents_user_jadwal_idx
  on public.contents (user_id, jadwal);

-- ── content_stages (5 tahap produksi per konten) ────────────────────────────
create table if not exists public.content_stages (
  id           uuid primary key default gen_random_uuid(),
  content_id   uuid not null references public.contents (id) on delete cascade,
  user_id      uuid not null references auth.users (id) on delete cascade,
  stage_key    text not null
               check (stage_key in ('Drafting', 'Shoot', 'Editing', 'Desain', 'Upload')),
  urutan       int  not null check (urutan between 1 and 5),
  status       text not null default 'pending'
               check (status in ('pending', 'in_progress', 'done')),
  due_date     date,
  completed_at timestamptz,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (content_id, stage_key)
);

create index if not exists content_stages_user_idx
  on public.content_stages (user_id, status);
create index if not exists content_stages_content_idx
  on public.content_stages (content_id, urutan);

-- ── updated_at otomatis ─────────────────────────────────────────────────────
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists set_updated_at on public.profiles;
create trigger set_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();

drop trigger if exists set_updated_at on public.contents;
create trigger set_updated_at before update on public.contents
  for each row execute function public.set_updated_at();

drop trigger if exists set_updated_at on public.content_stages;
create trigger set_updated_at before update on public.content_stages
  for each row execute function public.set_updated_at();

-- ── profil otomatis saat user mendaftar ─────────────────────────────────────
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    coalesce(
      nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''),
      split_part(coalesce(new.email, ''), '@', 1)
    )
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ── Row Level Security: tiap user hanya melihat miliknya sendiri ────────────
alter table public.profiles      enable row level security;
alter table public.contents      enable row level security;
alter table public.content_stages enable row level security;

drop policy if exists "profil sendiri" on public.profiles;
create policy "profil sendiri" on public.profiles
  for all using (auth.uid() = id) with check (auth.uid() = id);

drop policy if exists "konten sendiri" on public.contents;
create policy "konten sendiri" on public.contents
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "tahap sendiri" on public.content_stages;
create policy "tahap sendiri" on public.content_stages
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
