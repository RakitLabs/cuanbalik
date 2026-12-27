begin;
drop policy if exists affiliate_configs_admin_select on public.affiliate_configs;
create policy affiliate_configs_admin_select on public.affiliate_configs
for select to authenticated
using (coalesce((select auth.jwt() -> 'app_metadata' ->> 'role'), '') = 'admin');

drop policy if exists commission_splits_admin_select on public.commission_splits;
create policy commission_splits_admin_select on public.commission_splits
for select to authenticated
using (coalesce((select auth.jwt() -> 'app_metadata' ->> 'role'), '') = 'admin');

drop policy if exists click_logs_select_token_capability on public.click_logs;
create policy click_logs_select_token_capability on public.click_logs
for select to anon
using (
  tracking_token = coalesce(
    (select nullif(current_setting('request.headers', true), '')::jsonb ->> 'x-cb-token'),
    ''
  )
);

drop policy if exists click_logs_update_token_capability on public.click_logs;
create policy click_logs_update_token_capability on public.click_logs
for update to anon
using (
  tracking_token = coalesce(
    (select nullif(current_setting('request.headers', true), '')::jsonb ->> 'x-cb-token'),
    ''
  )
)
with check (
  tracking_token = coalesce(
    (select nullif(current_setting('request.headers', true), '')::jsonb ->> 'x-cb-token'),
    ''
  )
);
commit;