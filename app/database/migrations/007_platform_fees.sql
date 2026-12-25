-- 007: what the marketplace kept from each sale (commission + payment
-- processing), in CAD. Counted as a cost in the analytics views.
-- Existing orders start at 0. After applying on an existing DB, re-run
-- create_views.sql. Idempotent.

ALTER TABLE orders ADD COLUMN IF NOT EXISTS platform_fees NUMERIC(10, 2) NOT NULL DEFAULT 0;
