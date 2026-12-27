begin;

-- Admin-only visibility for owner dashboard. Role comes exclusively from trusted app_metadata.
drop policy if exists profiles_admin_select on public.profiles;
create policy profiles_admin_select on public.profiles
for select to authenticated
using (coalesce((select auth.jwt() -> 'app_metadata' ->> 'role'), '') = 'admin');

drop policy if exists click_logs_admin_select on public.click_logs;
create policy click_logs_admin_select on public.click_logs
for select to authenticated
using (coalesce((select auth.jwt() -> 'app_metadata' ->> 'role'), '') = 'admin');

drop policy if exists cashback_submissions_admin_select on public.cashback_submissions;
create policy cashback_submissions_admin_select on public.cashback_submissions
for select to authenticated
using (coalesce((select auth.jwt() -> 'app_metadata' ->> 'role'), '') = 'admin');

drop policy if exists cashback_submissions_admin_update on public.cashback_submissions;
create policy cashback_submissions_admin_update on public.cashback_submissions
for update to authenticated
using (coalesce((select auth.jwt() -> 'app_metadata' ->> 'role'), '') = 'admin')
with check (coalesce((select auth.jwt() -> 'app_metadata' ->> 'role'), '') = 'admin');

drop policy if exists csv_imports_admin_select on public.csv_imports;
create policy csv_imports_admin_select on public.csv_imports
for select to authenticated
using (coalesce((select auth.jwt() -> 'app_metadata' ->> 'role'), '') = 'admin');

drop policy if exists payouts_admin_select on public.payouts;
create policy payouts_admin_select on public.payouts
for select to authenticated
using (coalesce((select auth.jwt() -> 'app_metadata' ->> 'role'), '') = 'admin');

drop policy if exists payouts_admin_update on public.payouts;
create policy payouts_admin_update on public.payouts
for update to authenticated
using (coalesce((select auth.jwt() -> 'app_metadata' ->> 'role'), '') = 'admin')
with check (coalesce((select auth.jwt() -> 'app_metadata' ->> 'role'), '') = 'admin');

grant select on public.profiles, public.click_logs, public.cashback_submissions, public.csv_imports, public.payouts to authenticated;
grant update(status, notes, updated_at) on public.cashback_submissions to authenticated;
grant update(status, processed_at) on public.payouts to authenticated;

create table if not exists public.price_watchlist (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  marketplace public.marketplace_code not null,
  product_url text not null check (length(product_url) <= 4096),
  product_title text not null check (length(product_title) between 1 and 300),
  target_price numeric(14,2) check (target_price is null or target_price > 0),
  current_price numeric(14,2) check (current_price is null or current_price >= 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists price_watchlist_user_created_idx on public.price_watchlist(user_id, created_at desc);
alter table public.price_watchlist enable row level security;
revoke all on public.price_watchlist from anon, authenticated;
grant select, insert, update, delete on public.price_watchlist to authenticated;
drop policy if exists price_watchlist_owner_all on public.price_watchlist;
create policy price_watchlist_owner_all on public.price_watchlist
for all to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

create or replace function public.review_cashback_submission(
  p_submission_id uuid,
  p_status public.cashback_status,
  p_note text default null
)
returns boolean
language plpgsql
security invoker
set search_path = public
as $$
declare v_count integer;
begin
  if auth.uid() is null then
    raise exception 'Authentication required' using errcode='28000';
  end if;
  if coalesce(auth.jwt() -> 'app_metadata' ->> 'role','') <> 'admin' then
    raise exception 'Admin permission required' using errcode='42501';
  end if;
  if p_status not in ('matched','approved','rejected','paid') then
    raise exception 'Invalid review status' using errcode='22023';
  end if;
  if p_note is not null and length(p_note) > 1000 then
    raise exception 'Note too long' using errcode='22023';
  end if;
  update public.cashback_submissions
     set status = p_status,
         notes = coalesce(p_note, notes),
         updated_at = now()
   where id = p_submission_id;
  get diagnostics v_count = row_count;
  return v_count = 1;
end;
$$;

create or replace function public.review_payout(
  p_payout_id uuid,
  p_status public.payout_status
)
returns boolean
language plpgsql
security invoker
set search_path = public
as $$
declare v_count integer;
begin
  if auth.uid() is null then
    raise exception 'Authentication required' using errcode='28000';
  end if;
  if coalesce(auth.jwt() -> 'app_metadata' ->> 'role','') <> 'admin' then
    raise exception 'Admin permission required' using errcode='42501';
  end if;
  if p_status not in ('processing','completed','cancelled') then
    raise exception 'Invalid payout status' using errcode='22023';
  end if;
  update public.payouts
     set status = p_status,
         processed_at = case when p_status in ('completed','cancelled') then now() else processed_at end
   where id = p_payout_id;
  get diagnostics v_count = row_count;
  return v_count = 1;
end;
$$;

revoke all on function public.review_cashback_submission(uuid,public.cashback_status,text) from public, anon;
revoke all on function public.review_payout(uuid,public.payout_status) from public, anon;
grant execute on function public.review_cashback_submission(uuid,public.cashback_status,text) to authenticated;
grant execute on function public.review_payout(uuid,public.payout_status) to authenticated;

commit;