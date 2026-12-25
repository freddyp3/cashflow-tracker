-- Estimates platform fees for older orders that have none recorded.
--
-- Pass each platform's fee as a fraction of the sale price; platforms you leave
-- out are not touched, and neither is any order that already has a fee.
--
-- Preview (changes nothing):
--   psql "$DB" -v grailed=0.12 -v depop=0.03 -f scripts/backfill-platform-fees.sql
-- Apply: the same with -v apply=1
-- Names: grailed, depop, ebay, instagram, facebook, website.
\set ON_ERROR_STOP on
\if :{?grailed}   \else \set grailed 0   \endif
\if :{?depop}     \else \set depop 0     \endif
\if :{?ebay}      \else \set ebay 0      \endif
\if :{?instagram} \else \set instagram 0 \endif
\if :{?facebook}  \else \set facebook 0  \endif
\if :{?website}   \else \set website 0   \endif
BEGIN;

WITH updated AS (
    UPDATE orders o
    SET platform_fees = ROUND(o.revenue * r.rate, 2)
    FROM (VALUES ('Grailed', :grailed::numeric), ('Depop', :depop), ('eBay', :ebay), ('Instagram', :instagram),
                 ('Facebook Marketplace', :facebook), ('Website', :website)) AS r(platform, rate)
    WHERE o.platform = r.platform AND r.rate > 0 AND o.platform_fees = 0 AND o.revenue > 0
    RETURNING o.platform, o.revenue, o.platform_fees
)
SELECT platform, COUNT(*) AS orders, SUM(revenue) AS revenue, SUM(platform_fees) AS estimated_fees
FROM updated GROUP BY platform ORDER BY platform;

\if :{?apply}
COMMIT;
\echo 'Applied. Stats refresh within 10 minutes (cache).'
\else
ROLLBACK;
\echo 'Preview only, nothing changed. Add -v apply=1 to apply.'
\endif
