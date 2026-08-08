-- ============================================================
-- 0038 — enum values for the ARC account activation fee
--
-- ARC centres pay a one-time ₹299 activation charge at registration. That
-- needs a payment_type to record the payment against, and a plan_type for the
-- priced row it is derived from (price is ALWAYS read server-side from
-- `plans` — the client never supplies an amount).
--
-- Enum additions live in their OWN migration on purpose: PostgreSQL will not
-- let a value added by ALTER TYPE be USED in the same transaction, and the
-- migration runner wraps each file in one. 0039 inserts the plan row that
-- references these values.
-- ============================================================

ALTER TYPE payment_type ADD VALUE IF NOT EXISTS 'arc_activation';

-- plan_type was ('candidate','employer'); partners now buy something too.
ALTER TYPE plan_type ADD VALUE IF NOT EXISTS 'partner';
