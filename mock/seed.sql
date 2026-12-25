-- Mock data: every product cost, customer and order here is made up. Cities are
-- real places so the globe works, but nobody in this file was shipped anything.
-- Deterministic (setseed); dates are relative to the day the database is created.

SELECT setseed(0.42);

INSERT INTO products (product_name, product_type, cost, stock_quantity, kind) VALUES
    ('Carhartt Detroit Jacket',        'Jackets',     260, 3, 'business'),
    ('Big Pony Rugby Polo',            'Shirts',      140, 6, 'business'),
    ('Leopard Print Belt',             'Accessories',  45, 9, 'business'),
    ('Studded Leather Belt',           'Accessories',  60, 7, 'business'),
    ('Penguin Graphic Tee',            'Shirts',       70, 8, 'business'),
    ('Washed Zip Hoodie',              'Hoodies',     130, 4, 'business'),
    ('Double Knee Work Pants',         'Pants',       150, 5, 'business'),
    ('Nylon Track Jacket',             'Jackets',     120, 1, 'business'),
    ('Ribbed Beanie',                  'Accessories',  30, 12, 'business'),
    ('Mohair Striped Sweater',         'Knitwear',    170, 2, 'business'),
    -- One-offs. The last three have not sold.
    ('Harley Davidson Tour Tee 1994',  'Shirts',       80, 1, 'one_off'),
    ('Suede Fringe Jacket',            'Jackets',     240, 1, 'one_off'),
    ('Hand-Painted Denim Jacket',      'Jackets',     190, 1, 'one_off'),
    ('Coogi-Style Knit Sweater',       'Knitwear',    210, 1, 'one_off'),
    ('Patchwork Flannel',              'Shirts',      110, 1, 'one_off'),
    ('Nascar Racing Jacket',           'Jackets',     230, 1, 'one_off'),
    ('Beaded Western Shirt',           'Shirts',      125, 1, 'one_off'),
    ('Leather Moto Pants',             'Pants',       260, 1, 'one_off'),
    ('Reworked Military Vest',         'Jackets',     140, 1, 'one_off'),
    ('Cropped Varsity Jacket',         'Jackets',     200, 1, 'one_off'),
    ('Silver Eagle Belt Buckle',       'Accessories',  55, 1, 'one_off'),
    ('Snakeskin Print Boots',          'Footwear',    220, 1, 'one_off'),
    ('Tie-Dye Band Hoodie',            'Hoodies',     115, 1, 'one_off'),
    ('Corduroy Trucker Jacket',        'Jackets',     160, 1, 'one_off'),
    ('Embroidered Souvenir Jacket',    'Jackets',     250, 1, 'one_off'),
    ('Dragon Big Pony RL-67 Custom Polo', 'Shirts',   120, 1, 'one_off'),
    ('Paisley Silk Shirt',             'Shirts',       95, 1, 'one_off'),
    ('Shearling Aviator Hat',          'Accessories',  75, 1, 'one_off');

CREATE TEMP TABLE mock_city (n int GENERATED ALWAYS AS IDENTITY, location text, lat numeric, lng numeric);
INSERT INTO mock_city (location, lat, lng) VALUES
    ('Toronto, ON, CAN', 43.6532, -79.3832),      ('Montreal, QC, CAN', 45.5019, -73.5674),
    ('Calgary, AB, CAN', 51.0447, -114.0719),     ('Halifax, NS, CAN', 44.6488, -63.5752),
    ('New York, NY, USA', 40.7128, -74.0060),     ('Los Angeles, CA, USA', 34.0522, -118.2437),
    ('Chicago, IL, USA', 41.8781, -87.6298),      ('Austin, TX, USA', 30.2672, -97.7431),
    ('Seattle, WA, USA', 47.6062, -122.3321),     ('Miami, FL, USA', 25.7617, -80.1918),
    ('Denver, CO, USA', 39.7392, -104.9903),      ('Atlanta, GA, USA', 33.7490, -84.3880),
    ('Nashville, TN, USA', 36.1627, -86.7816),    ('Boston, MA, USA', 42.3601, -71.0589),
    ('Phoenix, AZ, USA', 33.4484, -112.0740),     ('Honolulu, HI, USA', 21.3069, -157.8583),
    ('Mexico City, CMX, MEX', 19.4326, -99.1332), ('Sao Paulo, SP, BRA', -23.5505, -46.6333),
    ('London, England, GBR', 51.5074, -0.1278),   ('Manchester, England, GBR', 53.4808, -2.2426),
    ('Dublin, L, IRL', 53.3498, -6.2603),         ('Paris, IDF, FRA', 48.8566, 2.3522),
    ('Berlin, BE, DEU', 52.5200, 13.4050),        ('Amsterdam, NH, NLD', 52.3676, 4.9041),
    ('Stockholm, AB, SWE', 59.3293, 18.0686),     ('Milan, MI, ITA', 45.4642, 9.1900),
    ('Barcelona, CT, ESP', 41.3874, 2.1686),      ('Tokyo, 13, JPN', 35.6762, 139.6503),
    ('Osaka, 27, JPN', 34.6937, 135.5023),        ('Seoul, 11, KOR', 37.5665, 126.9780),
    ('Singapore, 01, SGP', 1.3521, 103.8198),     ('Sydney, NSW, AUS', -33.8688, 151.2093),
    ('Melbourne, VIC, AUS', -37.8136, 144.9631),  ('Auckland, AUK, NZL', -36.8509, 174.7645);

-- 150 orders of catalog products over ~14 months, denser towards today, then
-- one order for each of the 15 sold one-offs. MATERIALIZED: roll random() once.
CREATE TEMP TABLE mock_order AS
WITH picks AS MATERIALIZED (
    SELECT i,
           CASE WHEN i > 150 THEN i - 140                               -- one-offs: products 11-25
                ELSE 1 + floor(10 * power(random(), 1.4))::int END AS product_id,
           CASE WHEN random() < 0.65 THEN 1 + floor(16 * random())::int -- mostly North America
                ELSE 17 + floor(18 * random())::int END AS city,
           random() AS r_platform, random() AS r_margin, random() AS r_ship,
           floor(425 * power(random(), 1.15))::int AS days_ago
    FROM generate_series(1, 165) AS i
)
SELECT row_number() OVER (ORDER BY k.days_ago DESC, k.i) AS order_id,
       k.product_id, c.location, c.lat, c.lng, CURRENT_DATE - k.days_ago AS order_date,
       CASE WHEN k.r_platform < 0.50 THEN 'Grailed' WHEN k.r_platform < 0.72 THEN 'Depop'
            WHEN k.r_platform < 0.84 THEN 'eBay'    WHEN k.r_platform < 0.89 THEN 'Instagram'
            WHEN k.r_platform < 0.95 THEN 'Website' ELSE 'Facebook Marketplace' END AS platform,
       ROUND(p.cost * 0.2, 2) AS cost_cad,                              -- ~0.20 CAD per CNY
       ROUND((35 + p.cost * 0.2 * (1.5 + 1.1 * k.r_margin))::numeric, 0) AS revenue,
       ROUND((9 + 14 * k.r_ship)::numeric, 2) AS shipping,
       (ARRAY['Avery','Blake','Casey','Devon','Emery','Finley','Gray','Harper','Indigo','Jules','Kai','Logan','Morgan'])[1 + k.i % 13]
           || ' ' ||
       (ARRAY['Ashdown','Birch','Calloway','Dunmore','Elmwood','Fairley','Greaves','Holloway','Inglewood','Juniper','Kestrel'])[1 + k.i % 11] AS customer
FROM picks k
JOIN products p USING (product_id)
JOIN mock_city c ON c.n = k.city;

INSERT INTO orders (platform, shipping, revenue, platform_fees, customer_name, shipping_location, latitude, longitude,
                    disputed, draft, order_date, delivered_date, note, external_ref)
SELECT platform, shipping, revenue,
       -- Estimated from each platform's published rates for a Canadian seller.
       ROUND(CASE platform
                 WHEN 'Grailed' THEN revenue * 0.11 + 1.35    -- 6% commission, 5% + US$0.98 processing (per a real sale email)
                 WHEN 'Depop'   THEN revenue * 0.129 + 0.30   -- 10% selling fee, 2.9% + 0.30 processing
                 WHEN 'eBay'    THEN revenue * 0.1325 + 0.40  -- final value fee + per-order fee
                 WHEN 'Website' THEN revenue * CASE WHEN location LIKE '%CAN' THEN 0.029 ELSE 0.037 END + 0.30 -- Stripe only
                 ELSE 0                                       -- Facebook Marketplace and Instagram: paid directly
             END, 2),
       customer, location, lat, lng,
       order_id = 60, order_id = 163, order_date,
       CASE WHEN order_date < CURRENT_DATE - 12 THEN order_date + 8 END,
       CASE WHEN order_id = 163 THEN 'Auto-imported from Gmail (' || platform || ', msg mock-163). Order ref: MOCK-163. Review needed: price not found in email.'
            WHEN platform IN ('Grailed', 'Depop', 'eBay')
                THEN 'Auto-imported from Gmail (' || platform || ', msg mock-' || order_id || '). Order ref: MOCK-' || order_id || '.' END,
       CASE WHEN order_id = 163 OR platform IN ('Grailed', 'Depop', 'eBay') THEN 'MOCK-' || order_id END
FROM mock_order
ORDER BY order_id;

INSERT INTO order_items (order_id, product_id, item_paid, item_size)
SELECT order_id, product_id, cost_cad,
       CASE WHEN p.product_type = 'Accessories' THEN 'One Size'
            ELSE (ARRAY['S','M','L','XL'])[1 + order_id % 4] END
FROM mock_order JOIN products p USING (product_id)
ORDER BY order_id;

DROP TABLE mock_order, mock_city;
