-- Corrects orders the Gmail worker imported before it recorded item costs: it
-- stored the sale price as the item's cost, so those orders show no profit.
-- Sets each such item to its product's cost, converted from CNY.
--
-- Preview (changes nothing):
--   psql "$DB" -v rate=0.20 -f scripts/fix-import-costs.sql
-- Apply:
--   psql "$DB" -v rate=0.20 -v apply=1 -f scripts/fix-import-costs.sql
-- rate = CAD per 1 CNY. Only single-item imports whose cost still equals the
-- sale price are touched, so hand-corrected orders are left alone.
\set ON_ERROR_STOP on
BEGIN;

UPDATE order_items oi
SET item_paid = ROUND(p.cost * :rate, 2)
FROM orders o, products p
WHERE o.order_id = oi.order_id
  AND p.product_id = oi.product_id
  AND o.note LIKE 'Auto-imported from Gmail%'
  AND oi.note LIKE 'Matched ''%'
  AND o.revenue > 0
  AND oi.item_paid = o.revenue
  AND (SELECT COUNT(*) FROM order_items x WHERE x.order_id = o.order_id) = 1
RETURNING o.order_id, p.product_name, o.revenue AS sold_for, o.revenue AS old_cost, oi.item_paid AS new_cost,
          o.revenue - o.shipping - o.platform_fees - oi.item_paid AS new_profit;

\if :{?apply}
COMMIT;
\echo 'Applied. Stats refresh within 10 minutes (cache).'
\else
ROLLBACK;
\echo 'Preview only, nothing changed. Add -v apply=1 to apply.'
\endif
