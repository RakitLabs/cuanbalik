begin;
create extension if not exists pgcrypto;
do $$ begin create type public.user_role as enum ('member','admin'); exception when duplicate_object then null; end $$;
do $$ begin create type public.marketplace_code as enum ('shopee','lazada','blibli'); exception when duplicate_object then null; end $$;
do $$ begin create type public.cashback_status as enum ('pending_click','submitted','matched','approved','rejected','paid'); exception when duplicate_object then null; end $$;
do $$ begin create type public.payout_status as enum ('requested','processing','completed','cancelled'); exception when duplicate_object then null; end $$;
create table if not exists public.profiles (
 id uuid primary key references auth.users(id) on delete cascade, display_name text,
 role public.user_role not null default 'member', payout_method text, payout_account text,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.affiliate_configs (
 id uuid primary key default gen_random_uuid(), marketplace public.marketplace_code not null unique,
 affiliate_id text not null, is_active boolean not null default true,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.commission_splits (
 id uuid primary key default gen_random_uuid(), marketplace public.marketplace_code not null,
 member_percent numeric(5,2) not null default 70 check(member_percent between 0 and 100),
 platform_percent numeric(5,2) not null default 30 check(platform_percent between 0 and 100),
 is_active boolean not null default true, created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(), check(member_percent + platform_percent = 100)
);
create table if not exists public.click_logs (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
 marketplace public.marketplace_code not null, original_url text not null,
 tracking_token text not null unique default ('cb_' || encode(gen_random_bytes(16),'hex')),
 clicked_at timestamptz not null default now(), user_agent text, referer text
);
create index if not exists click_logs_user_clicked_idx on public.click_logs(user_id,clicked_at desc);
create index if not exists click_logs_token_idx on public.click_logs(tracking_token);
create table if not exists public.cashback_submissions (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
 marketplace public.marketplace_code not null, order_id text not null, order_date timestamptz,
 order_amount numeric(14,2) not null check(order_amount >= 0), cashback_amount numeric(14,2) check(cashback_amount >= 0),
 tracking_token text, status public.cashback_status not null default 'submitted',
 source_row jsonb not null default '{}'::jsonb, notes text,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 unique(user_id,marketplace,order_id)
);
create index if not exists cashback_submissions_user_created_idx on public.cashback_submissions(user_id,created_at desc);
create table if not exists public.csv_imports (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
 marketplace public.marketplace_code not null, file_name text, row_count integer not null default 0 check(row_count >= 0),
 imported_count integer not null default 0 check(imported_count >= 0), error_count integer not null default 0 check(error_count >= 0),
 created_at timestamptz not null default now()
);
create table if not exists public.payouts (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
 amount numeric(14,2) not null check(amount > 0), note text, status public.payout_status not null default 'requested',
 requested_at timestamptz not null default now(), processed_at timestamptz
);
create index if not exists payouts_user_requested_idx on public.payouts(user_id,requested_at desc);
insert into public.affiliate_configs(marketplace,affiliate_id) values
 ('shopee','11393331057'),('lazada','493630302'),('blibli','6a7b694de0bc110921e8e46a')
on conflict(marketplace) do update set affiliate_id=excluded.affiliate_id,updated_at=now();
create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path='' as $$
begin
 insert into public.profiles(id,display_name) values(new.id,coalesce(nullif(new.raw_user_meta_data->>'display_name',''),nullif(new.raw_user_meta_data->>'full_name',''),nullif(new.raw_user_meta_data->>'name',''))) on conflict(id) do nothing;
 return new;
end; $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute procedure public.handle_new_user();
create or replace function public.create_tracking_click(p_marketplace public.marketplace_code,p_original_url text)
returns table(click_id uuid,tracking_token text) language plpgsql security invoker set search_path=public as $$
declare v_user_id uuid:=auth.uid(); v_id uuid; v_token text;
begin
 if v_user_id is null then raise exception 'Authentication required' using errcode='28000'; end if;
 if p_original_url is null or length(p_original_url)>4096 or p_original_url !~* '^https?://[^[:space:]]+$' then raise exception 'Invalid destination URL' using errcode='22023'; end if;
 insert into public.click_logs(user_id,marketplace,original_url) values(v_user_id,p_marketplace,p_original_url) returning id,tracking_token into v_id,v_token;
 return query select v_id,v_token;
end; $$;
create or replace function public.request_payout(p_amount numeric,p_note text default null)
returns uuid language plpgsql security invoker set search_path=public as $$
declare v_user_id uuid:=auth.uid(); v_id uuid;
begin
 if v_user_id is null then raise exception 'Authentication required' using errcode='28000'; end if;
 if p_amount is null or p_amount<=0 then raise exception 'Payout amount must be positive' using errcode='22023'; end if;
 if p_note is not null and length(p_note)>500 then raise exception 'Payout note is too long' using errcode='22023'; end if;
 insert into public.payouts(user_id,amount,note) values(v_user_id,p_amount,p_note) returning id into v_id;
 return v_id;
end; $$;
alter table public.profiles enable row level security;
alter table public.affiliate_configs enable row level security;
alter table public.commission_splits enable row level security;
alter table public.click_logs enable row level security;
alter table public.cashback_submissions enable row level security;
alter table public.csv_imports enable row level security;
alter table public.payouts enable row level security;
revoke all on public.profiles,public.affiliate_configs,public.commission_splits,public.click_logs,public.cashback_submissions,public.csv_imports,public.payouts from anon,authenticated;
grant select on public.profiles,public.click_logs,public.cashback_submissions,public.csv_imports,public.payouts to authenticated;
grant update(display_name,payout_method,payout_account) on public.profiles to authenticated;
grant insert on public.click_logs,public.payouts to authenticated;
grant usage on type public.user_role,public.marketplace_code,public.cashback_status,public.payout_status to authenticated;
create policy profiles_select_self on public.profiles for select to authenticated using((select auth.uid())=id);
create policy profiles_update_self on public.profiles for update to authenticated using((select auth.uid())=id) with check((select auth.uid())=id);
create policy affiliate_configs_admin_select on public.affiliate_configs for select to authenticated using(coalesce((select auth.jwt()->'app_metadata'->>'role'),'')='admin');
create policy commission_splits_admin_select on public.commission_splits for select to authenticated using(coalesce((select auth.jwt()->'app_metadata'->>'role'),'')='admin');
create policy click_logs_select_owner on public.click_logs for select to authenticated using((select auth.uid())=user_id);
create policy click_logs_insert_owner on public.click_logs for insert to authenticated with check((select auth.uid())=user_id);
create policy cashback_submissions_select_owner on public.cashback_submissions for select to authenticated using((select auth.uid())=user_id);
create policy cashback_submissions_insert_owner on public.cashback_submissions for insert to authenticated with check((select auth.uid())=user_id);
create policy csv_imports_select_owner on public.csv_imports for select to authenticated using((select auth.uid())=user_id);
create policy csv_imports_insert_owner on public.csv_imports for insert to authenticated with check((select auth.uid())=user_id);
create policy payouts_select_owner on public.payouts for select to authenticated using((select auth.uid())=user_id);
create policy payouts_insert_owner on public.payouts for insert to authenticated with check((select auth.uid())=user_id);
revoke all on function public.handle_new_user() from public,anon,authenticated;
revoke all on function public.create_tracking_click(public.marketplace_code,text) from public,anon;
revoke all on function public.request_payout(numeric,text) from public,anon;
grant execute on function public.create_tracking_click(public.marketplace_code,text) to authenticated;
grant execute on function public.request_payout(numeric,text) to authenticated;
commit;