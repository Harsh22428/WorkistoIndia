-- ============================================================
-- 0041 — Payments are employer-only
--
-- Candidates no longer buy plans or services, and ARC centres no longer pay
-- an activation fee. Every candidate feature that used to sit behind a plan
-- flag is now free in code, so the rows below only need to stop surfacing.
--
-- Deactivated rather than deleted: past payments reference these plans by
-- plan_id, and those rows are the record of what was actually charged.
-- Columns (candidate_profiles.current_plan_*, arc_profiles.activation_*) and
-- enum values are left in place for the same reason.
-- ============================================================

UPDATE public.plans
   SET active = FALSE
 WHERE plan_type IN ('candidate', 'partner')
    OR plan_key = 'arc_activation';

-- The profile-view trigger posted to /api/internal/boost-upsell to sell a paid
-- profile boost. There is nothing left to sell.
DROP TRIGGER IF EXISTS trg_profile_view_upsell ON public.profile_views;
DROP FUNCTION IF EXISTS public._on_profile_view();

NOTIFY pgrst, 'reload schema';
