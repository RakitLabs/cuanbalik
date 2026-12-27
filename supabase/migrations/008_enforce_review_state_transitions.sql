begin;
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
  if auth.uid() is null then raise exception 'Authentication required' using errcode='28000'; end if;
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
     set status=p_status, notes=coalesce(p_note,notes), updated_at=now()
   where id=p_submission_id
     and (
       (status='submitted' and p_status in ('matched','rejected'))
       or (status='matched' and p_status in ('approved','rejected'))
       or (status='approved' and p_status='paid')
     );
  get diagnostics v_count = row_count;
  return v_count=1;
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
  if auth.uid() is null then raise exception 'Authentication required' using errcode='28000'; end if;
  if coalesce(auth.jwt() -> 'app_metadata' ->> 'role','') <> 'admin' then
    raise exception 'Admin permission required' using errcode='42501';
  end if;
  if p_status not in ('processing','completed','cancelled') then
    raise exception 'Invalid payout status' using errcode='22023';
  end if;
  update public.payouts
     set status=p_status,
         processed_at=case when p_status in ('completed','cancelled') then now() else processed_at end
   where id=p_payout_id
     and (
       (status='requested' and p_status in ('processing','cancelled'))
       or (status='processing' and p_status in ('completed','cancelled'))
     );
  get diagnostics v_count = row_count;
  return v_count=1;
end;
$$;
revoke all on function public.review_cashback_submission(uuid,public.cashback_status,text) from public,anon;
revoke all on function public.review_payout(uuid,public.payout_status) from public,anon;
grant execute on function public.review_cashback_submission(uuid,public.cashback_status,text) to authenticated;
grant execute on function public.review_payout(uuid,public.payout_status) to authenticated;
commit;