-- 007: what the marketplace kept from each sale (commission + payment
-- processing), in CAD. Counted as a cost in the analytics views.
-- After applying on an existing DB, re-run create_views.sql, then see
-- scripts/backfill-platform-fees.sql for older orders. Idempotent.

ALTER TABLE orders ADD COLUMN IF NOT EXISTS platform_fees NUMERIC(10, 2) NOT NULL DEFAULT 0;
