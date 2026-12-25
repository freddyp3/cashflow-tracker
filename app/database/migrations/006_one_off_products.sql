-- 006: third product kind, 'one_off': a single item bought to flip once, not
-- restocked. Unlike 'personal', one-offs are business sales and count in the
-- analytics views, which expose products.kind so the UI can group them.
-- After applying on an existing DB, re-run create_views.sql. Idempotent.

ALTER TABLE products DROP CONSTRAINT IF EXISTS products_kind_chk;
ALTER TABLE products
    ADD CONSTRAINT products_kind_chk CHECK (kind IN ('business', 'personal', 'one_off'));
