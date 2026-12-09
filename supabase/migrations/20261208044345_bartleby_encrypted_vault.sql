-- One opaque, versioned snapshot per account. Direct writes are denied so every
-- upload passes through the compare-and-swap function below.
create table public.bartleby_vaults (
    user_id uuid primary key references auth.users (id) on delete cascade,
    version bigint not null check (version > 0),
    ciphertext text not null check (octet_length(ciphertext) between 1 and 6291456),
    updated_at timestamptz not null default now()
);

alter table public.bartleby_vaults enable row level security;
revoke all on public.bartleby_vaults from anon, authenticated;
grant select on public.bartleby_vaults to authenticated;

create policy "Read own encrypted vault"
on public.bartleby_vaults for select to authenticated
using ((select auth.uid()) = user_id);

create function public.bartleby_vault_write(expected_version bigint, new_ciphertext text)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
    caller uuid := auth.uid();
    next_version bigint;
begin
    if caller is null then
        raise exception 'Sign in before syncing.' using errcode = '28000';
    end if;
    if expected_version < 0 or expected_version = 9223372036854775807 then
        raise exception 'Invalid vault version.' using errcode = '22003';
    end if;
    if octet_length(new_ciphertext) not between 1 and 6291456 then
        raise exception 'Encrypted vault exceeds the size limit.' using errcode = '22001';
    end if;
    next_version := expected_version + 1;
    insert into public.bartleby_vaults (user_id, version, ciphertext)
    values (caller, next_version, new_ciphertext)
    on conflict (user_id) do update
        set version = excluded.version,
            ciphertext = excluded.ciphertext,
            updated_at = now()
        where public.bartleby_vaults.version = expected_version
    returning version into next_version;
    if next_version is null then
        raise exception 'Vault changed on another device; download and merge again.'
            using errcode = '40001';
    end if;
    return next_version;
end;
$$;

revoke all on function public.bartleby_vault_write(bigint, text) from public, anon;
grant execute on function public.bartleby_vault_write(bigint, text) to authenticated;

-- This project also hosts Habit Tracker. Remove only Bartleby's vault.
create function public.bartleby_vault_delete()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
    caller uuid := auth.uid();
begin
    if caller is null then
        raise exception 'Sign in before deleting Bartleby cloud data.' using errcode = '28000';
    end if;
    delete from public.bartleby_vaults where user_id = caller;
end;
$$;

revoke all on function public.bartleby_vault_delete() from public, anon;
grant execute on function public.bartleby_vault_delete() to authenticated;
