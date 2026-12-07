-- Clips YT: tabla de clips + seguridad (RLS)
-- Pega esto en Supabase > SQL Editor > New query > Run

create table if not exists public.clips (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade default auth.uid(),
  video_id    text not null,
  video_url   text not null,
  video_title text,
  start_sec   numeric(10,2) not null check (start_sec >= 0),
  end_sec     numeric(10,2) not null,
  label       text,
  created_at  timestamptz not null default now(),
  constraint clips_end_after_start check (end_sec > start_sec)
);

create index if not exists clips_user_video_idx on public.clips (user_id, video_id, start_sec);

alter table public.clips enable row level security;

drop policy if exists "clips_select_own" on public.clips;
drop policy if exists "clips_insert_own" on public.clips;
drop policy if exists "clips_update_own" on public.clips;
drop policy if exists "clips_delete_own" on public.clips;

create policy "clips_select_own" on public.clips
  for select using (auth.uid() = user_id);
create policy "clips_insert_own" on public.clips
  for insert with check (auth.uid() = user_id);
create policy "clips_update_own" on public.clips
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "clips_delete_own" on public.clips
  for delete using (auth.uid() = user_id);
