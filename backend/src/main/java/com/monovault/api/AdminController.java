package com.monovault.api;

import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/admin")
public class AdminController {
    private final JdbcTemplate jdbc;

    public AdminController(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    private final RowMapper<Dtos.ItemResponse> mapper = (rs, row) -> new Dtos.ItemResponse(
        rs.getObject("id", UUID.class), rs.getString("title"), rs.getString("slug"),
        rs.getString("description"), rs.getInt("price_cents"), rs.getInt("stock_qty"),
        rs.getString("image_url"), rs.getString("badge"), rs.getBoolean("is_featured"),
        rs.getBoolean("is_published"), rs.getString("category_name"));

    @GetMapping("/items")
    public List<Dtos.ItemResponse> listItems() {
        return jdbc.query(
            "SELECT i.*,c.name AS category_name FROM items i " +
                "LEFT JOIN categories c ON c.id=i.category_id ORDER BY i.created_at DESC",
            mapper);
    }

    @PostMapping("/items")
    @Transactional
    public ResponseEntity<Dtos.ItemResponse> create(@Valid @RequestBody Dtos.CreateItemRequest request) {
        UUID id = UUID.randomUUID();
        List<UUID> categoryIds = jdbc.query(
            "SELECT id FROM categories WHERE LOWER(name)=LOWER(?)",
            (rs, row) -> rs.getObject("id", UUID.class), request.category().trim());
        if (categoryIds.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Unknown product category");
        }
        String slug = request.title().trim().toLowerCase()
            .replaceAll("[^a-z0-9]+", "-").replaceAll("^-|-$", "");
        jdbc.update("""
            INSERT INTO items (id,category_id,title,slug,description,price_cents,stock_qty,image_url,badge,is_featured,is_published)
            VALUES (?,?,?,?,?,?,?,?,?,?,?)
            """, id, categoryIds.get(0), request.title(), slug, request.description() == null ? "" : request.description(),
            request.priceCents(), request.stockQty(), request.imageUrl(), request.badge(),
            request.featured(), request.published());
        if (request.featured()) {
            jdbc.update("UPDATE items SET is_featured=(id=?)", id);
        }
        return ResponseEntity.status(201).body(jdbc.queryForObject(
            "SELECT i.*,c.name AS category_name FROM items i " +
                "LEFT JOIN categories c ON c.id=i.category_id WHERE i.id=?",
            mapper, id));
    }

    @PatchMapping("/items/{id}")
    @Transactional
    public ResponseEntity<Void> update(@PathVariable UUID id, @RequestBody Dtos.UpdateItemRequest request) {
        if (Boolean.TRUE.equals(request.featured())) {
            Integer exists = jdbc.queryForObject("SELECT COUNT(*) FROM items WHERE id=?", Integer.class, id);
            if (exists == null || exists == 0) {
                throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Product not found");
            }
            jdbc.update("UPDATE items SET is_featured=(id=?)", id);
        }
        int updated = jdbc.update("""
            UPDATE items SET title=COALESCE(?,title),price_cents=COALESCE(?,price_cents),
            stock_qty=COALESCE(?,stock_qty),is_featured=COALESCE(?,is_featured),
            is_published=COALESCE(?,is_published),updated_at=CURRENT_TIMESTAMP WHERE id=?
            """, request.title(), request.priceCents(), request.stockQty(),
            request.featured(), request.published(), id);
        if (updated == 0) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Product not found");
        }
        return ResponseEntity.ok().build();
    }

    @DeleteMapping("/items/{id}")
    public ResponseEntity<Void> delete(@PathVariable UUID id) {
        jdbc.update("DELETE FROM items WHERE id=?", id);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/metrics")
    public Dtos.MetricsResponse metrics() {
        Long revenueValue = jdbc.queryForObject(
            "SELECT COALESCE(SUM(total_cents),0) FROM orders WHERE status<> 'cancelled'", Long.class);
        Long unitsValue = jdbc.queryForObject("SELECT COALESCE(SUM(quantity),0) FROM order_items", Long.class);
        long revenue = revenueValue == null ? 0 : revenueValue;
        long units = unitsValue == null ? 0 : unitsValue;
        Integer active = jdbc.queryForObject(
            "SELECT COUNT(*) FROM orders WHERE status IN ('pending','paid')", Integer.class);
        return new Dtos.MetricsResponse(active == null ? 0 : active, revenue, units, 84);
    }

    @PostMapping("/upload-url")
    public ResponseEntity<?> uploadUrl() {
        return ResponseEntity.status(503).body(java.util.Map.of(
            "error", "Configure R2 or Vercel Blob credentials before requesting an upload URL"));
    }
}
