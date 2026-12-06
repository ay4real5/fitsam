-- Client app + coach tools. Run once after schema.sql (SQL Editor > New query > Run).

create table if not exists public.clients (
  id uuid primary key references public.submissions(id) on delete cascade,
  created_at timestamptz not null default now(),
  program jsonb not null default '{}'::jsonb,
  link_version int not null default 1,
  last_seen timestamptz
);

create table if not exists public.logs (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients(id) on delete cascade,
  kind text not null check (kind in ('workout','habits','checkin')),
  day date not null,
  data jsonb not null default '{}'::jsonb,
  reviewed boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists logs_client_idx on public.logs (client_id, kind, day desc);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients(id) on delete cascade,
  sender text not null check (sender in ('coach','client')),
  body text not null,
  read boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists messages_client_idx on public.messages (client_id, created_at);

create table if not exists public.exercise_videos (
  name text primary key,
  path text not null,
  created_at timestamptz not null default now()
);

-- Locked: only the server (secret key) reads and writes.
alter table public.clients enable row level security;
alter table public.logs enable row level security;
alter table public.messages enable row level security;
alter table public.exercise_videos enable row level security;

-- Exercise demo videos are not personal, so this bucket is public (fast to stream).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('exercise-videos', 'exercise-videos', true, 104857600, array['video/mp4','video/quicktime','video/webm'])
on conflict (id) do nothing;
