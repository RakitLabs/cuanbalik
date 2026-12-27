-- Add click-through resolution for the Cloudflare Worker.
-- The tracking token is a 128-bit random capability; only the matching token resolves.
begin;
alter table public.click_logs
  add column if not exists redirect_count integer not null default 0 check (redirect_count >= 0),
  add column if not exists last_redirect_at timestamptz;

create or replace function public.resolve_tracking_click(
  p_tracking_token text,
  p_user_agent text default null,
  p_referer text default null
)
returns table(destination_url text, marketplace public.marketplace_code)
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_tracking_token is null or p_tracking_token !~ '^cb_[a-f0-9]{32}$' then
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
revoke all on function public.resolve_tracking_click(text,text,text) from public;
grant execute on function public.resolve_tracking_click(text,text,text) to anon, authenticated;
commit;