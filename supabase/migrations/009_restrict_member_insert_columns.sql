begin;

-- Remove broad INSERT grants so clients cannot choose generated tracking tokens,
-- mark their own cashback as approved/paid, or mark their own payout as completed.
revoke insert on public.click_logs from authenticated;
revoke insert on public.cashback_submissions from authenticated;
revoke insert on public.csv_imports from authenticated;
revoke insert on public.payouts from authenticated;

-- Narrow member insert surface; RLS owner policies still enforce auth.uid() = user_id.
grant insert (user_id, marketplace, original_url)
  on public.click_logs to authenticated;

grant insert (
  user_id, marketplace, order_id, order_date, order_amount,
  cashback_amount, tracking_token, source_row, notes
) on public.cashback_submissions to authenticated;

grant insert (
  user_id, marketplace, file_name, row_count, imported_count, error_count
) on public.csv_imports to authenticated;

grant insert (user_id, amount, note)
  on public.payouts to authenticated;

commit;