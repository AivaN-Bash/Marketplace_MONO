ALTER TABLE items
  ADD COLUMN IF NOT EXISTS colors TEXT NOT NULL DEFAULT '[{"name":"Obsidian","hex":"#1E2229"}]';

UPDATE items SET colors = '[{"name":"Obsidian","hex":"#1E2229"},{"name":"Slate","hex":"#4B5B73"},{"name":"Olive","hex":"#4E5D46"}]'
  WHERE slug = 'arc-field-jacket';

UPDATE items SET colors = '[{"name":"Crimson","hex":"#B9382F"},{"name":"Chalk","hex":"#F2EFE9"},{"name":"Obsidian","hex":"#1E2229"}]'
  WHERE slug = 'void-runner-01';

UPDATE items SET colors = '[{"name":"Earth","hex":"#6B543E"},{"name":"Sand","hex":"#C8B59B"},{"name":"Espresso","hex":"#3B2F27"}]'
  WHERE slug = 'terra-carry-tote';

UPDATE items SET colors = '[{"name":"Chalk","hex":"#F4F2ED"},{"name":"Silver","hex":"#C7CBD1"},{"name":"Navy","hex":"#263449"}]'
  WHERE slug = 'sable-knit-polo';

UPDATE items SET colors = '[{"name":"Charcoal","hex":"#2B2D33"},{"name":"Sand","hex":"#C8B59B"},{"name":"Sage","hex":"#5D7262"}]'
  WHERE slug = 'noir-utility-vest';

UPDATE items SET colors = '[{"name":"Silver","hex":"#C7CBD1"},{"name":"Graphite","hex":"#4A4F57"},{"name":"Gold","hex":"#D4BC8B"}]'
  WHERE slug = 'mono-silver-watch';
