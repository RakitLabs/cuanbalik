-- Required for PostgreSQL UPDATE ... RETURNING inside the invoker RPC.
-- RLS token-capability policies still restrict anon to one matching row.
begin;
grant select on public.click_logs to anon;
commit;