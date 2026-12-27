begin;
-- Keep affiliate identifiers private: authenticated members receive no rows;
-- admins receive rows only when trusted app_metadata.role is set to 'admin'.
grant select on public.affiliate_configs, public.commission_splits to authenticated;
commit;