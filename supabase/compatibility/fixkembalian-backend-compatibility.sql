-- Compatibility layer for the current FixKembalian dashboard on the original CuanBalik Supabase project.
-- Applied directly to project ryjfovewdzdhuugagspg on 2026-12-31.
-- Legacy source tables and rows are retained; this file is a reproducible record of the SQL applied.
begin;

create or replace function public.is_admin()
returns boolean language sql stable security invoker set search_path = ''
as $$ select coalesce((auth.jwt() -> 'app_metadata' ->> 'role'), '') = 'admin'; $$;
revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to authenticated;

alter table public.profiles add column if not exists full_name text, add column if not exists referral_code text;
alter table public.profiles alter column referral_code set default ('CB-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8)));
update public.profiles set full_name=coalesce(nullif(full_name,''),display_name), referral_code=coalesce(referral_code,'CB-'||upper(substr(replace(id::text,'-',''),1,8))) where full_name is null or referral_code is null;
create unique index if not exists profiles_referral_code_uidx on public.profiles(referral_code) where referral_code is not null;

create table if not exists public.wallets(user_id uuid primary key references auth.users(id) on delete cascade,balance numeric(14,2) not null default 0 check(balance>=0),updated_at timestamptz not null default now());
create table if not exists public.affiliate_commissions(id uuid primary key default gen_random_uuid(),user_id uuid not null references auth.users(id) on delete cascade,provider_code text not null,order_reference text,commission_amount numeric(14,2) not null default 0,cashback_amount numeric(14,2) not null default 0,status text not null default 'pending',created_at timestamptz not null default now());
create index if not exists affiliate_commissions_user_created_idx on public.affiliate_commissions(user_id,created_at desc);
create table if not exists public.wallet_transactions(id uuid primary key default gen_random_uuid(),user_id uuid not null references auth.users(id) on delete cascade,transaction_type text not null,amount numeric(14,2) not null,description text,reference_id uuid,created_at timestamptz not null default now());
create index if not exists wallet_transactions_user_created_idx on public.wallet_transactions(user_id,created_at desc);
create table if not exists public.withdrawals(id uuid primary key default gen_random_uuid(),user_id uuid not null references auth.users(id) on delete cascade,amount numeric(14,2) not null check(amount>=25000),method text not null check(method in('dana','gopay','shopeepay','bank')),account_name text not null,account_number text not null,status text not null default 'pending',request_key text,created_at timestamptz not null default now(),unique(user_id,request_key));
create index if not exists withdrawals_status_created_idx on public.withdrawals(status,created_at);

alter table public.wallets enable row level security;
alter table public.affiliate_commissions enable row level security;
alter table public.wallet_transactions enable row level security;
alter table public.withdrawals enable row level security;
drop policy if exists wallets_owner_select on public.wallets;
create policy wallets_owner_select on public.wallets for select to authenticated using((select auth.uid())=user_id or (select public.is_admin()));
drop policy if exists affiliate_commissions_owner_select on public.affiliate_commissions;
create policy affiliate_commissions_owner_select on public.affiliate_commissions for select to authenticated using((select auth.uid())=user_id or (select public.is_admin()));
drop policy if exists wallet_transactions_owner_select on public.wallet_transactions;
create policy wallet_transactions_owner_select on public.wallet_transactions for select to authenticated using((select auth.uid())=user_id or (select public.is_admin()));
drop policy if exists withdrawals_owner_select on public.withdrawals;
create policy withdrawals_owner_select on public.withdrawals for select to authenticated using((select auth.uid())=user_id or (select public.is_admin()));
drop policy if exists withdrawals_owner_insert on public.withdrawals;
create policy withdrawals_owner_insert on public.withdrawals for insert to authenticated with check((select auth.uid())=user_id);

insert into public.affiliate_commissions(id,user_id,provider_code,order_reference,commission_amount,cashback_amount,status,created_at)
select cs.id,cs.user_id,cs.marketplace::text,cs.order_id,0,coalesce(cs.cashback_amount,0),
case cs.status::text when 'submitted' then 'pending' when 'matched' then 'approved' when 'approved' then 'approved' when 'paid' then 'paid' when 'rejected' then 'rejected' else 'pending' end,cs.created_at
from public.cashback_submissions cs on conflict(id) do nothing;

create or replace function public.request_withdrawal(p_amount numeric,p_method text,p_account_name text,p_account_number text,p_request_key text)
returns uuid language plpgsql security invoker set search_path = ''
as $$
declare v_user_id uuid:=auth.uid(); v_id uuid;
begin
 if v_user_id is null then raise exception 'Authentication required' using errcode='28000'; end if;
 if p_amount is null or p_amount<25000 or p_amount<>trunc(p_amount) then raise exception 'Invalid withdrawal amount' using errcode='22023'; end if;
 if p_method not in('dana','gopay','shopeepay','bank') then raise exception 'Invalid withdrawal method' using errcode='22023'; end if;
 if nullif(btrim(p_account_name),'') is null or nullif(btrim(p_account_number),'') is null or nullif(btrim(p_request_key),'') is null then raise exception 'Withdrawal account details and request key are required' using errcode='22023'; end if;
 insert into public.withdrawals(user_id,amount,method,account_name,account_number,request_key)
 values(v_user_id,p_amount,p_method,left(btrim(p_account_name),120),left(btrim(p_account_number),120),left(btrim(p_request_key),100))
 on conflict(user_id,request_key) do nothing returning id into v_id;
 if v_id is null then select id into v_id from public.withdrawals where user_id=v_user_id and request_key=left(btrim(p_request_key),100); end if;
 return v_id;
end; $$;
revoke all on function public.request_withdrawal(numeric,text,text,text,text) from public;
grant execute on function public.request_withdrawal(numeric,text,text,text,text) to authenticated;

create or replace function public.sync_fixkembalian_profile_fields()
returns trigger language plpgsql security invoker set search_path = ''
as $$
begin
 if tg_op='INSERT' then new.full_name:=coalesce(nullif(new.full_name,''),new.display_name);
 elsif new.display_name is distinct from old.display_name and new.full_name is not distinct from old.full_name then new.full_name:=new.display_name; end if;
 if new.referral_code is null then new.referral_code:='CB-'||upper(substr(replace(gen_random_uuid()::text,'-',''),1,8)); end if;
 return new;
end; $$;
drop trigger if exists sync_fixkembalian_profile_fields on public.profiles;
create trigger sync_fixkembalian_profile_fields before insert or update of display_name,full_name on public.profiles for each row execute function public.sync_fixkembalian_profile_fields();

create or replace function public.ensure_fixkembalian_wallet()
returns trigger language plpgsql security invoker set search_path = ''
as $$ begin insert into public.wallets(user_id) values(new.id) on conflict(user_id) do nothing; return new; end; $$;
insert into public.wallets(user_id) select id from auth.users on conflict(user_id) do nothing;
drop trigger if exists create_wallet_for_new_profile on public.profiles;
create trigger create_wallet_for_new_profile after insert on public.profiles for each row execute function public.ensure_fixkembalian_wallet();

commit;
