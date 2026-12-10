-- Oblomov sync: one row per user holds all their synced records.
create table if not exists public.oblomov_habit_sync (
  user_id uuid primary key default auth.uid() references auth.users on delete cascade,
  entries jsonb not null default '{}',
  version integer not null default 0,
  updated_at timestamptz not null default now()
);

alter table public.oblomov_habit_sync enable row level security;

create policy "Users read and write their own row" on public.oblomov_habit_sync
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
