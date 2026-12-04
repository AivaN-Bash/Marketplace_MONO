ALTER TABLE items ALTER COLUMN stock_qty SET DEFAULT 100;
UPDATE items SET stock_qty = 100;

INSERT INTO categories (id, slug, name, blurb, sort_order) VALUES
  ('10000000-0000-0000-0000-000000000001', 'outerwear', 'Outerwear', 'Layering essentials', 1),
  ('10000000-0000-0000-0000-000000000002', 'tops', 'Tops', 'Everyday essentials', 2),
  ('10000000-0000-0000-0000-000000000003', 'footwear', 'Footwear', 'Built for movement', 3),
  ('10000000-0000-0000-0000-000000000004', 'accessories', 'Accessories', 'Functional finishing pieces', 4)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO items (
  id, category_id, title, slug, description, price_cents, stock_qty, image_url,
  badge, is_featured, is_published
) VALUES
  (
    '20000000-0000-0000-0000-000000000001',
    (SELECT id FROM categories WHERE slug = 'outerwear'),
    'ARC Field Jacket', 'arc-field-jacket', 'A lightweight field jacket for everyday utility.',
    14800, 100,
    'https://images.unsplash.com/photo-1551028719-00167b16eac5?auto=format&fit=crop&w=900&q=85',
    'HOT', TRUE, TRUE
  ),
  (
    '20000000-0000-0000-0000-000000000002',
    (SELECT id FROM categories WHERE slug = 'footwear'),
    'VOID Runner 01', 'void-runner-01', 'A versatile runner with a considered profile.',
    13200, 100,
    'https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=900&q=85',
    'NEW', TRUE, TRUE
  ),
  (
    '20000000-0000-0000-0000-000000000003',
    (SELECT id FROM categories WHERE slug = 'accessories'),
    'TERRA Carry Tote', 'terra-carry-tote', 'A durable carry tote for daily use.',
    8400, 100,
    'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?auto=format&fit=crop&w=900&q=85',
    NULL, TRUE, TRUE
  ),
  (
    '20000000-0000-0000-0000-000000000004',
    (SELECT id FROM categories WHERE slug = 'tops'),
    'SABLE Knit Polo', 'sable-knit-polo', 'A soft knit polo with a clean silhouette.',
    9600, 100,
    'https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?auto=format&fit=crop&w=900&q=85',
    'LIMITED', TRUE, TRUE
  ),
  (
    '20000000-0000-0000-0000-000000000005',
    (SELECT id FROM categories WHERE slug = 'outerwear'),
    'NOIR Utility Vest', 'noir-utility-vest', 'A utility vest with practical everyday storage.',
    11800, 100,
    'https://images.unsplash.com/photo-1523381210434-271e8be1f52b?auto=format&fit=crop&w=900&q=85',
    NULL, TRUE, TRUE
  ),
  (
    '20000000-0000-0000-0000-000000000006',
    (SELECT id FROM categories WHERE slug = 'accessories'),
    'MONO Silver Watch', 'mono-silver-watch', 'A minimal timepiece with a brushed finish.',
    17600, 100,
    'https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=900&q=85',
    NULL, TRUE, TRUE
  )
ON CONFLICT (slug) DO NOTHING;
