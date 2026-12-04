package com.monovault.api;

import jakarta.validation.Valid;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

@RestController
public class OrderController {
    private final JdbcTemplate jdbc;

    public OrderController(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    @PostMapping("/api/orders")
    public Dtos.OrderResponse create(@Valid @RequestBody Dtos.CreateOrderRequest request) {
        UUID orderId = UUID.randomUUID();
        jdbc.update("INSERT INTO orders (id,customer_email,total_cents,status) VALUES (?,?,?,?)",
            orderId, request.customerEmail(), request.totalCents(), "pending");
        for (Dtos.OrderItemRequest item : request.items()) {
            jdbc.update("INSERT INTO order_items (order_id,item_id,quantity) VALUES (?,?,?)",
                orderId, item.itemId(), item.quantity());
        }
        return new Dtos.OrderResponse(orderId, request.customerEmail(), request.totalCents(), "pending");
    }
}
