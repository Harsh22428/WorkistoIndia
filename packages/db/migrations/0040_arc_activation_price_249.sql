-- ============================================================
-- 0040 — ARC activation fee drops from ₹299 to ₹249
--
-- A new file rather than an edit to 0039: that migration is already recorded
-- as applied, so the runner would skip it and prod would keep the old price.
--
-- Only the plan row is touched. Payments already taken at ₹299 keep their
-- recorded amount — a payment row is a record of what was actually charged,
-- and rewriting it would put the ledger out of step with the bank statement.
-- ============================================================

UPDATE public.plans
   SET price = 249.00
 WHERE plan_key = 'arc_activation';

NOTIFY pgrst, 'reload schema';
