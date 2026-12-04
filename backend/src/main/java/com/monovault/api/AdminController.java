package com.monovault.api;

import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.web.bind.annotation.*;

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
        rs.getBoolean("is_published"));

    @PostMapping("/items")
    public ResponseEntity<Dtos.ItemResponse> create(@Valid @RequestBody Dtos.CreateItemRequest request) {
        UUID id = UUID.randomUUID();
        String slug = request.title().trim().toLowerCase()
            .replaceAll("[^a-z0-9]+", "-").replaceAll("^-|-$", "");
        jdbc.update("""
            INSERT INTO items (id,category_id,title,slug,description,price_cents,stock_qty,image_url,badge,is_featured,is_published)
            VALUES (?,?,?,?,?,?,?,?,?,?,?)
            """, id, request.categoryId(), request.title(), slug, request.description() == null ? "" : request.description(),
            request.priceCents(), request.stockQty(), request.imageUrl(), request.badge(),
            request.featured(), request.published());
        return ResponseEntity.status(201).body(jdbc.queryForObject("SELECT * FROM items WHERE id=?", mapper, id));
    }

    @PatchMapping("/items/{id}")
    public ResponseEntity<Void> update(@PathVariable UUID id, @RequestBody Dtos.UpdateItemRequest request) {
        jdbc.update("""
            UPDATE items SET title=COALESCE(?,title),price_cents=COALESCE(?,price_cents),
            stock_qty=COALESCE(?,stock_qty),is_featured=COALESCE(?,is_featured),
            is_published=COALESCE(?,is_published),updated_at=CURRENT_TIMESTAMP WHERE id=?
            """, request.title(), request.priceCents(), request.stockQty(),
            request.featured(), request.published(), id);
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
