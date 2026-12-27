-- Replace the temporary SECURITY DEFINER resolver with a least-privilege
-- token-capability policy. The Worker must send x-cb-token equal to the URL token.
begin;

drop policy if exists click_logs_select_token_capability on public.click_logs;
create policy click_logs_select_token_capability
on public.click_logs for select to anon
using (
  tracking_token = coalesce(
    (nullif(current_setting('request.headers', true), '')::jsonb ->> 'x-cb-token'),
    ''
  )
);

drop policy if exists click_logs_update_token_capability on public.click_logs;
create policy click_logs_update_token_capability
on public.click_logs for update to anon
using (
  tracking_token = coalesce(
    (nullif(current_setting('request.headers', true), '')::jsonb ->> 'x-cb-token'),
    ''
  )
)
with check (
  tracking_token = coalesce(
    (nullif(current_setting('request.headers', true), '')::jsonb ->> 'x-cb-token'),
    ''
  )
);

grant select (tracking_token, original_url, marketplace) on public.click_logs to anon;
grant update (redirect_count, last_redirect_at, user_agent, referer) on public.click_logs to anon;

create or replace function public.resolve_tracking_click(
  p_tracking_token text,
  p_user_agent text default null,
  p_referer text default null
)
returns table(destination_url text, marketplace public.marketplace_code)
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_capability text;
begin
  v_capability := coalesce(
    (nullif(current_setting('request.headers', true), '')::jsonb ->> 'x-cb-token'),
    ''
  );

  if p_tracking_token is null
     or p_tracking_token !~ '^cb_[a-f0-9]{32}$'
     or p_tracking_token <> v_capability then
    return;
  end if;

  return query
  update public.click_logs cl
     set redirect_count = cl.redirect_count + 1,
         last_redirect_at = now(),
         user_agent = left(coalesce(p_user_agent,''), 1000),
         referer = left(coalesce(p_referer,''), 2000)
   where cl.tracking_token = p_tracking_token
  returning cl.original_url, cl.marketplace;
end;
$$;

revoke all on function public.resolve_tracking_click(text,text,text) from public, authenticated;
grant execute on function public.resolve_tracking_click(text,text,text) to anon;
commit;