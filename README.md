# FixKembalian

FixKembalian cashback dashboard (React + Vite + Supabase).

## Local development
1. Copy `.env.example` to `.env.local`.
2. Run `npm install`.
3. Run `npm run dev`.

## Environment
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_PUBLISHABLE_KEY` (publishable/anon key only; never put service_role here)
- `VITE_ROUTER_BASE_URL` (Cloudflare Worker workers.dev base URL)

## Authorization
- Member access is constrained by Supabase RLS.
- Owner access requires trusted Supabase Auth `app_metadata.role=admin`.
- Never assign admin through user-editable user_metadata or profiles.role. Set app_metadata from Supabase Dashboard / trusted server only.
- Cashback and payout review use `review_cashback_submission` and `review_payout` RPCs.

## Scope
Member dashboard, smart-link generation, batch converter, fee/split simulator, price watchlist, CSV reconciliation and duplicate-order guard; owner review queues for cashback and payouts.

## First owner setup
1. Register the owner account from the deployed app.
2. In Supabase SQL Editor, replace the email below with that exact account email and run this once:

```sql
update auth.users
set raw_app_meta_data =
  coalesce(raw_app_meta_data, '{}'::jsonb) || '{"role":"admin"}'::jsonb
where email = 'OWNER_EMAIL';

update public.profiles p
set role = 'admin'
from auth.users u
where p.id = u.id
  and u.email = 'OWNER_EMAIL';
```

3. Sign out and sign in again so the refreshed JWT contains `app_metadata.role=admin`.
Never use `user_metadata` or a client-side profile update to grant admin access.
