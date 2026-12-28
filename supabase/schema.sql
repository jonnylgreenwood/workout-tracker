-- Run once in the Supabase SQL editor. Safe to run again.
create table if not exists public.records (
  user_id    uuid    not null default auth.uid() references auth.users (id) on delete cascade,
  kind       text    not null check (kind in ('exercise','workout','session','note','setting')),
  id         text    not null,
  data       jsonb,
  deleted    boolean not null default false,
  updated_at bigint  not null,            -- time of the edit on the device, in milliseconds
  primary key (user_id, kind, id)
);

-- Only the signed-in owner can see or change a row.
alter table public.records enable row level security;
drop policy if exists "owner only" on public.records;
create policy "owner only" on public.records for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
revoke all on public.records from anon;
grant select, insert, update on public.records to authenticated;

-- A device that has been offline cannot overwrite a newer edit with an older one.
create or replace function public.keep_newest() returns trigger language plpgsql as $$
begin
  if new.updated_at <= old.updated_at then return null; end if;
  return new;
end $$;
drop trigger if exists keep_newest on public.records;
create trigger keep_newest before update on public.records
  for each row execute function public.keep_newest();
