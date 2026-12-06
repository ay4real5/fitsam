-- Run once in Supabase: SQL Editor > New query > paste > Run.
-- Pick a London (eu-west-2) project region when creating the project.

create table if not exists public.submissions (
  id uuid primary key,
  created_at timestamptz not null default now(),
  name text not null,
  email text not null,
  phone text not null,
  goal text not null,
  health_flag boolean not null default false,
  status text not null default 'new' check (status in ('new','contacted','client','not_fit')),
  answers jsonb not null,
  photos text[] not null default '{}'
);

create index if not exists submissions_created_at_idx on public.submissions (created_at desc);

-- Lock the table: no public access at all. Only the server (secret key) reads/writes.
alter table public.submissions enable row level security;

-- Private bucket for progress photos (no public URLs).
insert into storage.buckets (id, name, public)
values ('intake-photos', 'intake-photos', false)
on conflict (id) do nothing;
