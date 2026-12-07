-- Clips YT v2: cola de descargas MP4 + bucket público "clips"
-- Pega esto en Supabase > SQL Editor > New query > Run (se puede correr varias veces)

create table if not exists public.clip_jobs (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid null default auth.uid(),
  video_id   text not null,
  start_sec  numeric(10,2) not null,
  end_sec    numeric(10,2) not null,
  label      text,
  status     text not null default 'pending' check (status in ('pending','processing','done','error')),
  file_url   text,
  error      text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists clip_jobs_status_idx on public.clip_jobs (status, created_at);
create index if not exists clip_jobs_lookup_idx on public.clip_jobs (video_id, start_sec, end_sec);

alter table public.clip_jobs enable row level security;

drop policy if exists "clip_jobs_insert_all" on public.clip_jobs;
drop policy if exists "clip_jobs_select_all" on public.clip_jobs;
create policy "clip_jobs_insert_all" on public.clip_jobs
  for insert to anon, authenticated with check (true);
create policy "clip_jobs_select_all" on public.clip_jobs
  for select to anon, authenticated using (true);
-- Sin update/delete para clientes: solo el servidor (service_role) los cambia.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('clips', 'clips', true, 52428800, array['video/mp4'])
on conflict (id) do update set public = true;
