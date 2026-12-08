-- A compare-and-swap loss is an HTTP conflict, not a serialization failure.
-- PostgREST 14 retries SQLSTATE 40001 raised inside an RPC.
create or replace function public.bartleby_vault_write(expected_version bigint, new_ciphertext text)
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
            using errcode = 'PT409';
    end if;
    return next_version;
end;
$$;

revoke all on function public.bartleby_vault_write(bigint, text) from public, anon;
grant execute on function public.bartleby_vault_write(bigint, text) to authenticated;
