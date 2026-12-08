package com.monovault.api;

import com.monovault.cache.CatalogCacheService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import java.util.UUID;

@RestController
public class OrderController {
    private final JdbcTemplate jdbc;
    private final CatalogCacheService catalogCache;

    public OrderController(JdbcTemplate jdbc, CatalogCacheService catalogCache) {
        this.jdbc = jdbc;
        this.catalogCache = catalogCache;
    }

    @PostMapping("/api/orders")
    @Transactional
    public Dtos.OrderResponse create(@Valid @RequestBody Dtos.CreateOrderRequest request) {
        // Merge duplicate itemIds and sort canonically by UUID to eliminate row-lock deadlocks
        // when concurrent shoppers check out overlapping items in different orders.
        Map<UUID, Integer> merged = new TreeMap<>();
        for (Dtos.OrderItemRequest item : request.items()) {
            merged.merge(item.itemId(), item.quantity(), Integer::sum);
        }

        UUID orderId = UUID.randomUUID();
        long totalCents = 0;

        for (Map.Entry<UUID, Integer> entry : merged.entrySet()) {
            UUID itemId = entry.getKey();
            int qty = entry.getValue();
            int updated = jdbc.update(
                "UPDATE items SET stock_qty=stock_qty-?,updated_at=CURRENT_TIMESTAMP " +
                    "WHERE id=? AND is_published=TRUE AND stock_qty>=?",
                qty, itemId, qty);
            if (updated != 1) {
                throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "An item is unavailable or has insufficient stock");
            }

            Integer priceCents = jdbc.queryForObject(
                "SELECT price_cents FROM items WHERE id=?", Integer.class, itemId);
            if (priceCents == null) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "Item pricing unavailable");
            }
            long lineTotal = (long) priceCents * qty;
            if (lineTotal > Integer.MAX_VALUE - totalCents) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Order total is too large");
            }
            totalCents += lineTotal;
        }

        String normalizedEmail = request.customerEmail().trim().toLowerCase();
        jdbc.update("INSERT INTO orders (id,customer_email,total_cents,status) VALUES (?,?,?,?)",
            orderId, normalizedEmail, totalCents, "pending");

        List<Object[]> batchArgs = new ArrayList<>(merged.size());
        for (Map.Entry<UUID, Integer> entry : merged.entrySet()) {
            batchArgs.add(new Object[]{orderId, entry.getKey(), entry.getValue()});
        }
        jdbc.batchUpdate("INSERT INTO order_items (order_id,item_id,quantity) VALUES (?,?,?)", batchArgs);

        catalogCache.invalidate();
        return new Dtos.OrderResponse(orderId, normalizedEmail, (int) totalCents, "pending");
    }
}
