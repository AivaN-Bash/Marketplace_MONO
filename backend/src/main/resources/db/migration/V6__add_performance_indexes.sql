-- Foreign key indexes (prevents sequential scans on JOINs & ON DELETE checks)
CREATE INDEX IF NOT EXISTS idx_items_category_id ON items (category_id);
CREATE INDEX IF NOT EXISTS idx_order_items_order_id ON order_items (order_id);
CREATE INDEX IF NOT EXISTS idx_order_items_item_id ON order_items (item_id);

-- Partial composite index for published catalog reads & ordering
CREATE INDEX IF NOT EXISTS idx_items_published_created
  ON items (created_at DESC, title ASC)
  WHERE is_published = TRUE;

-- Admin orders list (ordered by newest) and active-status metrics
CREATE INDEX IF NOT EXISTS idx_orders_created_at ON orders (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders (status);

-- Case-insensitive admin login lookup
CREATE INDEX IF NOT EXISTS idx_admins_email_lower ON admins (LOWER(email));
