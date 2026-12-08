package com.monovault.api;

import com.monovault.cache.CatalogCacheService;
import com.monovault.service.ColorService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.sql.Timestamp;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

@RestController
@RequestMapping("/api/admin")
public class AdminController {
    private static final Set<String> VALID_ORDER_STATUSES = Set.of("pending", "paid", "shipped", "cancelled");
    private static final int MAX_IMAGE_URL_LENGTH = 512_000;

    private static boolean isSafeImageUrl(String url) {
        if (url == null || url.isBlank() || url.length() > MAX_IMAGE_URL_LENGTH) return false;
        String trimmed = url.trim();
        return trimmed.startsWith("https://")
            || trimmed.startsWith("http://")
            || trimmed.startsWith("/")
            || trimmed.startsWith("data:image/webp;base64,")
            || trimmed.startsWith("data:image/jpeg;base64,")
            || trimmed.startsWith("data:image/png;base64,");
    }

    private final JdbcTemplate jdbc;
    private final CatalogCacheService catalogCache;
    private final ColorService colorService;
    private final RowMapper<Dtos.ItemResponse> mapper;

    public AdminController(JdbcTemplate jdbc, CatalogCacheService catalogCache, ColorService colorService) {
        this.jdbc = jdbc;
        this.catalogCache = catalogCache;
        this.colorService = colorService;
        this.mapper = (rs, row) -> new Dtos.ItemResponse(
            rs.getObject("id", UUID.class), rs.getString("title"), rs.getString("slug"),
            rs.getString("description"), rs.getInt("price_cents"), rs.getInt("stock_qty"),
            rs.getString("image_url"), rs.getString("badge"), rs.getBoolean("is_featured"),
            rs.getBoolean("is_published"), rs.getString("category_name"),
            this.colorService.parseJson(rs.getString("colors")));
    }

    @GetMapping("/colors/base")
    public List<Dtos.ItemColor> baseColors() {
        return colorService.basePalette();
    }

    @PostMapping("/colors/extract")
    public List<Dtos.ItemColor> extractColors(@Valid @RequestBody Dtos.ExtractColorsRequest request) {
        return colorService.extractFromImage(request.imageUrl());
    }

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
        if (!isSafeImageUrl(request.imageUrl())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid or unsupported product image URL");
        }
        UUID id = UUID.randomUUID();
        List<UUID> categoryIds = jdbc.query(
            "SELECT id FROM categories WHERE LOWER(name)=LOWER(?)",
            (rs, row) -> rs.getObject("id", UUID.class), request.category().trim());
        if (categoryIds.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Unknown product category");
        }
        String baseSlug = request.title().trim().toLowerCase()
            .replaceAll("[^a-z0-9]+", "-").replaceAll("^-|-$", "");
        String slug = baseSlug.isEmpty() ? id.toString().substring(0, 8) : baseSlug;
        Integer slugExists = jdbc.queryForObject("SELECT COUNT(*) FROM items WHERE slug=?", Integer.class, slug);
        if (slugExists != null && slugExists > 0) {
            slug = slug + "-" + id.toString().substring(0, 4);
        }

        String colorsJson = colorService.validateAndSerialize(request.colors());
        jdbc.update(
            "INSERT INTO items (id,category_id,title,slug,description,price_cents,stock_qty,image_url,badge,colors,is_featured,is_published) " +
                "VALUES (?,?,?,?,?,?,?,?,?,?,?,?)",
            id, categoryIds.get(0), request.title(), slug, request.description() == null ? "" : request.description(),
            request.priceCents(), request.stockQty(), request.imageUrl(), request.badge(), colorsJson,
            request.featured(), request.published());
        catalogCache.invalidate();
        return ResponseEntity.status(201).body(jdbc.queryForObject(
            "SELECT i.*,c.name AS category_name FROM items i " +
                "LEFT JOIN categories c ON c.id=i.category_id WHERE i.id=?",
            mapper, id));
    }

    @PatchMapping("/items/{id}")
    @Transactional
    public ResponseEntity<Void> update(@PathVariable UUID id, @Valid @RequestBody Dtos.UpdateItemRequest request) {
        String colorsJson = request.colors() != null ? colorService.validateAndSerialize(request.colors()) : null;
        int updated = jdbc.update(
            "UPDATE items SET title=COALESCE(?,title),price_cents=COALESCE(?,price_cents)," +
                "stock_qty=COALESCE(?,stock_qty),colors=COALESCE(?,colors),is_featured=COALESCE(?,is_featured)," +
                "is_published=COALESCE(?,is_published),updated_at=CURRENT_TIMESTAMP WHERE id=?",
            request.title(), request.priceCents(), request.stockQty(), colorsJson,
            request.featured(), request.published(), id);
        if (updated == 0) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Product not found");
        }
        catalogCache.invalidate();
        return ResponseEntity.ok().build();
    }

    @DeleteMapping("/items/{id}")
    public ResponseEntity<Void> delete(@PathVariable UUID id) {
        jdbc.update("DELETE FROM items WHERE id=?", id);
        catalogCache.invalidate();
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/orders")
    public List<Dtos.AdminOrderResponse> listOrders() {
        Map<UUID, OrderAccumulator> orders = new LinkedHashMap<>();
        jdbc.query(
            "SELECT o.id, o.customer_email, o.total_cents, o.status, o.created_at, " +
                "i.title AS item_title, oi.quantity " +
                "FROM (SELECT id, customer_email, total_cents, status, created_at " +
                "      FROM orders ORDER BY created_at DESC LIMIT 100) o " +
                "LEFT JOIN order_items oi ON oi.order_id = o.id " +
                "LEFT JOIN items i ON i.id = oi.item_id " +
                "ORDER BY o.created_at DESC",
            rs -> {
            UUID id = rs.getObject("id", UUID.class);
            OrderAccumulator acc = orders.computeIfAbsent(id, key -> {
                try {
                    Timestamp ts = rs.getTimestamp("created_at");
                    return new OrderAccumulator(
                        id,
                        rs.getString("customer_email"),
                        rs.getInt("total_cents"),
                        rs.getString("status"),
                        ts != null ? ts.toInstant().toString() : "",
                        new ArrayList<>());
                } catch (Exception e) {
                    throw new RuntimeException(e);
                }
            });
            int qty = rs.getInt("quantity");
            if (!rs.wasNull() && qty > 0) {
                String itemTitle = rs.getString("item_title");
                acc.items().add(new Dtos.AdminOrderLine(itemTitle != null ? itemTitle : "Deleted item", qty));
            }
        });
        return orders.values().stream()
            .map(a -> new Dtos.AdminOrderResponse(
                a.id(), a.customerEmail(), a.totalCents(), a.status(), a.createdAt(), a.items()))
            .toList();
    }

    @PatchMapping("/orders/{id}")
    public ResponseEntity<Void> updateOrderStatus(
        @PathVariable UUID id,
        @Valid @RequestBody Dtos.UpdateOrderStatusRequest request
    ) {
        String status = request.status().trim().toLowerCase();
        if (!VALID_ORDER_STATUSES.contains(status)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid order status");
        }
        int updated = jdbc.update("UPDATE orders SET status=? WHERE id=?", status, id);
        if (updated == 0) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Order not found");
        }
        return ResponseEntity.ok().build();
    }

    @GetMapping("/metrics")
    public Dtos.MetricsResponse metrics() {
        Long revenueValue = jdbc.queryForObject(
            "SELECT COALESCE(SUM(total_cents),0) FROM orders WHERE status<> 'cancelled'", Long.class);
        Long unitsValue = jdbc.queryForObject(
            "SELECT COALESCE(SUM(oi.quantity),0) FROM order_items oi " +
                "JOIN orders o ON o.id=oi.order_id WHERE o.status<>'cancelled'", Long.class);
        long revenue = revenueValue == null ? 0 : revenueValue;
        long units = unitsValue == null ? 0 : unitsValue;
        Integer active = jdbc.queryForObject(
            "SELECT COUNT(*) FROM orders WHERE status IN ('pending','paid')", Integer.class);
        Integer totalItems = jdbc.queryForObject("SELECT COUNT(*) FROM items WHERE is_published=TRUE", Integer.class);
        Integer inStockItems = jdbc.queryForObject(
            "SELECT COUNT(*) FROM items WHERE is_published=TRUE AND stock_qty>0", Integer.class);
        int score = (totalItems != null && totalItems > 0 && inStockItems != null)
            ? (int) Math.round((inStockItems * 100.0) / totalItems)
            : 100;
        return new Dtos.MetricsResponse(active == null ? 0 : active, revenue, units, score);
    }

    @PostMapping("/upload-url")
    public ResponseEntity<?> uploadUrl() {
        return ResponseEntity.status(503).body(Map.of(
            "error", "Configure R2 or Vercel Blob credentials before requesting an upload URL"));
    }

    private record OrderAccumulator(
        UUID id, String customerEmail, int totalCents, String status,
        String createdAt, List<Dtos.AdminOrderLine> items
    ) {}
}
