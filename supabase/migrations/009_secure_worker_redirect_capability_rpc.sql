begin;
create or replace function public.resolve_tracking_click(
  p_tracking_token text,
  p_user_agent text default null,
  p_referer text default null
)
returns table(destination_url text, marketplace public.marketplace_code)
language plpgsql
security definer
set search_path = pg_catalog, public
as $function$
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
         last_redirect_at = pg_catalog.now(),
         user_agent = pg_catalog.left(coalesce(p_user_agent,''), 1000),
         referer = pg_catalog.left(coalesce(p_referer,''), 2000)
   where cl.tracking_token = p_tracking_token
  returning cl.original_url, cl.marketplace;
end;
$function$;
revoke all on function public.resolve_tracking_click(text,text,text) from public, authenticated;
grant execute on function public.resolve_tracking_click(text,text,text) to anon;
commit;