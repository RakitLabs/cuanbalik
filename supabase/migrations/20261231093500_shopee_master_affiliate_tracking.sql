alter table public.click_logs
  add column if not exists sub_id text;

alter table public.click_logs
  drop constraint if exists click_logs_sub_id_length_check;

alter table public.click_logs
  add constraint click_logs_sub_id_length_check
  check (sub_id is null or length(sub_id) <= 255);

create index if not exists click_logs_marketplace_sub_id_idx
  on public.click_logs (marketplace, sub_id)
  where sub_id is not null;

alter table public.commission_splits
  alter column member_percent set default 30;

alter table public.commission_splits
  alter column platform_percent set default 70;

insert into public.commission_splits (marketplace, member_percent, platform_percent, is_active)
select 'shopee'::public.marketplace_code, 30, 70, true
where not exists (
  select 1 from public.commission_splits
  where marketplace = 'shopee'::public.marketplace_code and is_active = true
);

create or replace function public.create_tracking_click(
  p_marketplace public.marketplace_code,
  p_original_url text
)
returns table(click_id uuid, tracking_token text)
language plpgsql
set search_path = public
as $function$
declare
  v_user_id uuid := auth.uid();
  v_id uuid;
  v_token text;
  v_sub_id text;
  v_expected_affiliate_id text;
  v_received_affiliate_id text;
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;

  if p_original_url is null
     or length(p_original_url) > 4096
     or p_original_url !~* '^https://[^[:space:]]+$' then
    raise exception 'Invalid destination URL' using errcode = '22023';
  end if;

  v_sub_id := nullif(substring(p_original_url from '[?&]sub_id=([^&]+)'), '');

  if p_marketplace = 'shopee' then
    select ac.affiliate_id
      into v_expected_affiliate_id
      from public.affiliate_configs ac
     where ac.marketplace = 'shopee'
       and ac.is_active = true
       and ac.commission_verified = true
     order by ac.updated_at desc
     limit 1;

    v_received_affiliate_id := nullif(substring(p_original_url from '[?&]affiliate_id=([^&]+)'), '');

    if v_expected_affiliate_id is null
       or v_received_affiliate_id is distinct from v_expected_affiliate_id
       or v_sub_id is null then
      raise exception 'Shopee Master affiliate configuration or SubID is invalid'
        using errcode = '22023';
    end if;

    if length(v_sub_id) > 120 or v_sub_id !~ '^[A-Za-z0-9_-]+$' then
      raise exception 'Shopee SubID format is invalid'
        using errcode = '22023';
    end if;
  end if;

  insert into public.click_logs(user_id, marketplace, original_url, sub_id)
  values (v_user_id, p_marketplace, p_original_url, v_sub_id)
  returning id, public.click_logs.tracking_token into v_id, v_token;

  return query select v_id, v_token;
end;
$function$;
