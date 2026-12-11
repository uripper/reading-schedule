-- Habit sync, shared by the earlier habit tracker app and Oblomov: one row per user holds all their synced records.
-- Prod already has this table (created in the SQL editor before migrations), so every statement is a no-op there.
create table if not exists public.habit_sync (
  user_id uuid primary key default auth.uid() references auth.users on delete cascade,
  entries jsonb not null default '{}',
  version integer not null default 0,
  updated_at timestamptz not null default now()
);

alter table public.habit_sync enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'habit_sync' and policyname = 'Users read and write their own row'
  ) then
    create policy "Users read and write their own row" on public.habit_sync
      for all to authenticated
      using ((select auth.uid()) = user_id)
      with check ((select auth.uid()) = user_id);
  end if;
end
$$;
