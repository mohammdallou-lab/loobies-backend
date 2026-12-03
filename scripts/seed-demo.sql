-- Stable fixture identifiers keep reruns from duplicating records or restoring stock.
SELECT pg_advisory_xact_lock(hashtextextended('loobies-demo-seed', 0));
SELECT pg_advisory_xact_lock(hashtextextended('size-settings', 0));

INSERT INTO users(id, name, email, password_hash, locale)
VALUES ('10000000-0000-4000-8000-000000000001', 'لوبي - بائع تجريبي',
        'loopie-demo-seller@example.invalid', 'disabled', 'ar')
ON CONFLICT (id) DO NOTHING;

INSERT INTO wallets(user_id, balance_points)
VALUES ('10000000-0000-4000-8000-000000000001', 0)
ON CONFLICT (user_id) DO NOTHING;

INSERT INTO sizes(id, code, label, min_age_months, max_age_months,
                  min_height_cm, max_height_cm, is_active, size_rank)
SELECT demo.id, demo.code, demo.label, demo.min_age, demo.max_age,
       demo.min_height, demo.max_height, true, ranks.last_rank + demo.position
FROM (VALUES
  ('20000000-0000-4000-8000-000000000001'::uuid, 'DEMO-12-24', 'تجريبي - ١٢ إلى ٢٤ شهر', 12, 24, 74, 92, 1),
  ('20000000-0000-4000-8000-000000000002'::uuid, 'DEMO-24-36', 'تجريبي - ٢٤ إلى ٣٦ شهر', 24, 36, 92, 104, 2)
) AS demo(id, code, label, min_age, max_age, min_height, max_height, position)
CROSS JOIN (SELECT COALESCE(max(size_rank), 0) AS last_rank FROM sizes) ranks
ON CONFLICT (id) DO NOTHING;

INSERT INTO pickup_locations(id, name, address, is_active)
VALUES
  ('30000000-0000-4000-8000-000000000001', 'نقطة لوبي التجريبية - المزة', 'دمشق - عنوان تجريبي', true),
  ('30000000-0000-4000-8000-000000000002', 'نقطة لوبي التجريبية - باب توما', 'دمشق - عنوان تجريبي', true)
ON CONFLICT (id) DO NOTHING;

INSERT INTO products(id, name, description, condition, status, seller_id)
VALUES
  ('40000000-0000-4000-8000-000000000001', 'تجريبي - كنزة قطنية', 'بيانات لاختبار كتالوج لوبي', 'NEW', 'ACTIVE', '10000000-0000-4000-8000-000000000001'),
  ('40000000-0000-4000-8000-000000000002', 'تجريبي - بنطال أطفال', 'بيانات لاختبار كتالوج لوبي', 'USED', 'ACTIVE', '10000000-0000-4000-8000-000000000001'),
  ('40000000-0000-4000-8000-000000000003', 'تجريبي - جاكيت نفد مخزونه', 'بيانات لاختبار حالات التوفر', 'NEW', 'ACTIVE', '10000000-0000-4000-8000-000000000001'),
  ('40000000-0000-4000-8000-000000000004', 'تجريبي - فستان مسودة', 'بيانات لاختبار قائمة الأدمن', 'USED', 'DRAFT', '10000000-0000-4000-8000-000000000001'),
  ('40000000-0000-4000-8000-000000000005', 'تجريبي - قميص صيفي', 'قطعة متاحة منفردة أو ضمن صندوق شراء', 'NEW', 'ACTIVE', '10000000-0000-4000-8000-000000000001')
ON CONFLICT (id) DO NOTHING;

INSERT INTO product_variants(id, sku, price_points, available_qty,
  min_age_months, max_age_months, min_height_cm, max_height_cm, product_id, size_id)
VALUES
  ('50000000-0000-4000-8000-000000000001', 'DEMO-SWEATER-12', 120.50, 8, 12, 24, 74, 92, '40000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001'),
  ('50000000-0000-4000-8000-000000000002', 'DEMO-PANTS-12', 90, 8, 12, 24, 74, 92, '40000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000001'),
  ('50000000-0000-4000-8000-000000000003', 'DEMO-JACKET-24', 180, 0, 24, 36, 92, 104, '40000000-0000-4000-8000-000000000003', '20000000-0000-4000-8000-000000000002'),
  ('50000000-0000-4000-8000-000000000004', 'DEMO-DRESS-24', 110, 2, 24, 36, 92, 104, '40000000-0000-4000-8000-000000000004', '20000000-0000-4000-8000-000000000002'),
  ('50000000-0000-4000-8000-000000000005', 'DEMO-SWEATER-24', 135, 6, 24, 36, 92, 104, '40000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000002'),
  ('50000000-0000-4000-8000-000000000006', 'DEMO-SHIRT-12', 60, 8, 12, 24, 74, 92, '40000000-0000-4000-8000-000000000005', '20000000-0000-4000-8000-000000000001')
ON CONFLICT (id) DO NOTHING;

INSERT INTO sale_bundles(id, name, price, discount, height, size_id, audience, ends_at)
VALUES ('60000000-0000-4000-8000-000000000001', 'تجريبي - صندوق شراء ثلاث قطع',
        270.50, 20, 82, '20000000-0000-4000-8000-000000000001',
        'unisex', now() + interval '1 year')
ON CONFLICT (id) DO NOTHING;

INSERT INTO sale_bundle_items(bundle_id, variant_id)
VALUES
  ('60000000-0000-4000-8000-000000000001', '50000000-0000-4000-8000-000000000001'),
  ('60000000-0000-4000-8000-000000000001', '50000000-0000-4000-8000-000000000002'),
  ('60000000-0000-4000-8000-000000000001', '50000000-0000-4000-8000-000000000006')
ON CONFLICT (bundle_id, variant_id) DO NOTHING;

INSERT INTO garment_models(id, name, description, status)
VALUES ('70000000-0000-4000-8000-000000000001', 'تجريبي - طقم قطني',
        'طقم متوفر للإيجار أو ضمن صندوق الاشتراك', 'ACTIVE')
ON CONFLICT (id) DO NOTHING;

INSERT INTO garment_units(asset_code, condition_status, garment_model_id, size_id, keep_price_points)
SELECT 'DEMO-OUTFIT-' || demo_size.number || '-' || unit.number, 'GOOD',
       '70000000-0000-4000-8000-000000000001', demo_size.id, 65
FROM (VALUES
  (1, '20000000-0000-4000-8000-000000000001'::uuid),
  (2, '20000000-0000-4000-8000-000000000002'::uuid)
) AS demo_size(number, id)
CROSS JOIN generate_series(1, 4) AS unit(number)
ON CONFLICT (asset_code) DO NOTHING;

INSERT INTO rental_price_options(garment_model_id, months, price_points, conversion_price_points)
VALUES
  ('70000000-0000-4000-8000-000000000001', 1, 25.50, 80),
  ('70000000-0000-4000-8000-000000000001', 2, 43.75, 70)
ON CONFLICT (garment_model_id, months) DO NOTHING;

INSERT INTO plans(id, name, period_price_points, item_count, status,
                  period_months, exchange_limit, exchange_fee_points)
VALUES ('80000000-0000-4000-8000-000000000001', 'تجريبي - اشتراك صندوق شهري',
        80, 2, 'ACTIVE', 1, 1, 5.25)
ON CONFLICT (id) DO NOTHING;

INSERT INTO plan_sizes(plan_id, size_id)
VALUES
  ('80000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001'),
  ('80000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000002')
ON CONFLICT (plan_id, size_id) DO NOTHING;
