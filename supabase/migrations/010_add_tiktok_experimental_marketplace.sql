-- Add TikTok as a supported marketplace code without changing existing values.
-- commission_verified defaults true so the three established marketplaces remain unchanged.
alter type public.marketplace_code add value if not exists 'tiktok';
alter table public.affiliate_configs
  add column if not exists commission_verified boolean not null default true;
