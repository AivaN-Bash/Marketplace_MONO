INSERT INTO categories (id, slug, name, blurb, sort_order)
SELECT CAST('10000000-0000-0000-0000-000000000001' AS UUID), 'outerwear',
       'Outerwear', 'Layering essentials', 1
WHERE NOT EXISTS (SELECT 1 FROM categories WHERE slug = 'outerwear');
INSERT INTO categories (id, slug, name, blurb, sort_order)
SELECT CAST('10000000-0000-0000-0000-000000000002' AS UUID), 'tops',
       'Tops', 'Everyday essentials', 2
WHERE NOT EXISTS (SELECT 1 FROM categories WHERE slug = 'tops');
INSERT INTO categories (id, slug, name, blurb, sort_order)
SELECT CAST('10000000-0000-0000-0000-000000000003' AS UUID), 'footwear',
       'Footwear', 'Built for movement', 3
WHERE NOT EXISTS (SELECT 1 FROM categories WHERE slug = 'footwear');
INSERT INTO categories (id, slug, name, blurb, sort_order)
SELECT CAST('10000000-0000-0000-0000-000000000004' AS UUID), 'accessories',
       'Accessories', 'Functional finishing pieces', 4
WHERE NOT EXISTS (SELECT 1 FROM categories WHERE slug = 'accessories');

INSERT INTO items (
  id, category_id, title, slug, description, price_cents, stock_qty, image_url,
  badge, is_featured, is_published
)
SELECT CAST('20000000-0000-0000-0000-000000000001' AS UUID),
       (SELECT id FROM categories WHERE slug = 'outerwear'),
       'ARC Field Jacket', 'arc-field-jacket', 'A lightweight field jacket for everyday utility.',
       14800, 100,
       'https://images.unsplash.com/photo-1551028719-00167b16eac5?auto=format&fit=crop&w=900&q=85',
       'HOT', TRUE, TRUE
WHERE NOT EXISTS (SELECT 1 FROM items WHERE slug = 'arc-field-jacket');
INSERT INTO items (
  id, category_id, title, slug, description, price_cents, stock_qty, image_url,
  badge, is_featured, is_published
)
SELECT CAST('20000000-0000-0000-0000-000000000002' AS UUID),
       (SELECT id FROM categories WHERE slug = 'footwear'),
       'VOID Runner 01', 'void-runner-01', 'A versatile runner with a considered profile.',
       13200, 100,
       'https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=900&q=85',
       'NEW', FALSE, TRUE
WHERE NOT EXISTS (SELECT 1 FROM items WHERE slug = 'void-runner-01');
INSERT INTO items (
  id, category_id, title, slug, description, price_cents, stock_qty, image_url,
  badge, is_featured, is_published
)
SELECT CAST('20000000-0000-0000-0000-000000000003' AS UUID),
       (SELECT id FROM categories WHERE slug = 'accessories'),
       'TERRA Carry Tote', 'terra-carry-tote', 'A durable carry tote for daily use.',
       8400, 100,
       'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?auto=format&fit=crop&w=900&q=85',
       NULL, FALSE, TRUE
WHERE NOT EXISTS (SELECT 1 FROM items WHERE slug = 'terra-carry-tote');
INSERT INTO items (
  id, category_id, title, slug, description, price_cents, stock_qty, image_url,
  badge, is_featured, is_published
)
SELECT CAST('20000000-0000-0000-0000-000000000004' AS UUID),
       (SELECT id FROM categories WHERE slug = 'tops'),
       'SABLE Knit Polo', 'sable-knit-polo', 'A soft knit polo with a clean silhouette.',
       9600, 100,
       'https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?auto=format&fit=crop&w=900&q=85',
       'LIMITED', FALSE, TRUE
WHERE NOT EXISTS (SELECT 1 FROM items WHERE slug = 'sable-knit-polo');
INSERT INTO items (
  id, category_id, title, slug, description, price_cents, stock_qty, image_url,
  badge, is_featured, is_published
)
SELECT CAST('20000000-0000-0000-0000-000000000005' AS UUID),
       (SELECT id FROM categories WHERE slug = 'outerwear'),
       'NOIR Utility Vest', 'noir-utility-vest', 'A utility vest with practical everyday storage.',
       11800, 100,
       'https://images.unsplash.com/photo-1523381210434-271e8be1f52b?auto=format&fit=crop&w=900&q=85',
       NULL, FALSE, TRUE
WHERE NOT EXISTS (SELECT 1 FROM items WHERE slug = 'noir-utility-vest');
INSERT INTO items (
  id, category_id, title, slug, description, price_cents, stock_qty, image_url,
  badge, is_featured, is_published
)
SELECT CAST('20000000-0000-0000-0000-000000000006' AS UUID),
       (SELECT id FROM categories WHERE slug = 'accessories'),
       'MONO Silver Watch', 'mono-silver-watch', 'A minimal timepiece with a brushed finish.',
       17600, 100,
       'https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=900&q=85',
       NULL, FALSE, TRUE
WHERE NOT EXISTS (SELECT 1 FROM items WHERE slug = 'mono-silver-watch');

UPDATE items
SET image_url = 'https://images.unsplash.com/photo-1544816155-12df9643f363?auto=format&fit=crop&w=900&q=85'
WHERE slug = 'terra-carry-tote';

UPDATE items
SET is_featured = (slug = 'arc-field-jacket')
WHERE (SELECT COUNT(*) FROM items WHERE is_featured = TRUE) > 1;

UPDATE items SET colors = '[{"name":"Obsidian","hex":"#1E2229"},{"name":"Slate","hex":"#4B5B73"},{"name":"Olive","hex":"#4E5D46"}]' WHERE slug = 'arc-field-jacket';
UPDATE items SET colors = '[{"name":"Crimson","hex":"#B9382F"},{"name":"Chalk","hex":"#F2EFE9"},{"name":"Obsidian","hex":"#1E2229"}]' WHERE slug = 'void-runner-01';
UPDATE items SET colors = '[{"name":"Earth","hex":"#6B543E"},{"name":"Sand","hex":"#C8B59B"},{"name":"Espresso","hex":"#3B2F27"}]' WHERE slug = 'terra-carry-tote';
UPDATE items SET colors = '[{"name":"Chalk","hex":"#F4F2ED"},{"name":"Silver","hex":"#C7CBD1"},{"name":"Navy","hex":"#263449"}]' WHERE slug = 'sable-knit-polo';
UPDATE items SET colors = '[{"name":"Charcoal","hex":"#2B2D33"},{"name":"Sand","hex":"#C8B59B"},{"name":"Sage","hex":"#5D7262"}]' WHERE slug = 'noir-utility-vest';
UPDATE items SET colors = '[{"name":"Silver","hex":"#C7CBD1"},{"name":"Graphite","hex":"#4A4F57"},{"name":"Gold","hex":"#D4BC8B"}]' WHERE slug = 'mono-silver-watch';
