-- Enable experimental Smart Link routing while explicitly keeping commission reconciliation unverified.
insert into public.affiliate_configs (marketplace, affiliate_id, is_active, commission_verified)
values ('tiktok', '7719901176270963732', true, false)
on conflict (marketplace) do update set
  affiliate_id = excluded.affiliate_id,
  is_active = excluded.is_active,
  commission_verified = excluded.commission_verified,
  updated_at = now();
