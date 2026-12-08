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
        UUID orderId = UUID.randomUUID();
        long totalCents = 0;
        for (Dtos.OrderItemRequest item : request.items()) {
            int updated = jdbc.update(
                "UPDATE items SET stock_qty=stock_qty-?,updated_at=CURRENT_TIMESTAMP " +
                    "WHERE id=? AND is_published=TRUE AND stock_qty>=?",
                item.quantity(), item.itemId(), item.quantity());
            if (updated != 1) {
                throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "An item is unavailable or has insufficient stock");
            }

            Integer priceCents = jdbc.queryForObject(
                "SELECT price_cents FROM items WHERE id=?", Integer.class, item.itemId());
            long lineTotal = (long) priceCents * item.quantity();
            if (lineTotal > Integer.MAX_VALUE - totalCents) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Order total is too large");
            }
            totalCents += lineTotal;
        }

        jdbc.update("INSERT INTO orders (id,customer_email,total_cents,status) VALUES (?,?,?,?)",
            orderId, request.customerEmail(), totalCents, "pending");
        for (Dtos.OrderItemRequest item : request.items()) {
            jdbc.update("INSERT INTO order_items (order_id,item_id,quantity) VALUES (?,?,?)",
                orderId, item.itemId(), item.quantity());
        }
        catalogCache.invalidate();
        return new Dtos.OrderResponse(orderId, request.customerEmail(), (int) totalCents, "pending");
    }
}
