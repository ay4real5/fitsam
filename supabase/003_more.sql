-- Notifications, squads, live sessions, camera form checks. Run once after 002_app.sql.

-- Web push: one row per phone/browser that said yes to notifications.
create table if not exists public.push_subs (
  id uuid primary key default gen_random_uuid(),
  endpoint text not null unique,
  who text not null check (who in ('coach','client')),
  client_id uuid references public.clients(id) on delete cascade,
  sub jsonb not null,
  created_at timestamptz not null default now()
);

-- Squads: small groups with a shared weekly goal.
create table if not exists public.squads (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  goal int not null default 12,
  created_at timestamptz not null default now()
);
alter table public.clients add column if not exists squad_id uuid references public.squads(id) on delete set null;

create table if not exists public.cheers (
  id uuid primary key default gen_random_uuid(),
  from_id uuid not null references public.clients(id) on delete cascade,
  to_id uuid not null references public.clients(id) on delete cascade,
  day date not null,
  created_at timestamptz not null default now(),
  unique (from_id, to_id, day)
);

-- Live sessions: audience is 'all' or a squad id.
create table if not exists public.live_sessions (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  starts_at timestamptz not null,
  minutes int not null default 45,
  link text not null,
  audience text not null default 'all',
  created_at timestamptz not null default now()
);

-- Camera form checks are a new kind of log.
alter table public.logs drop constraint if exists logs_kind_check;
alter table public.logs add constraint logs_kind_check check (kind in ('workout','habits','checkin','formcheck'));

alter table public.push_subs enable row level security;
alter table public.squads enable row level security;
alter table public.cheers enable row level security;
alter table public.live_sessions enable row level security;
