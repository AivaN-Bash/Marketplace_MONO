package com.monovault.api;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.UUID;

public class Dtos {
    public record LoginRequest(@NotBlank String email, @NotBlank String password) {}
    public record LoginResponse(UUID id, String email, String displayName) {}
    public record CustomerRegistrationRequest(@NotBlank @Size(max = 100) String displayName,
                                              @Email @NotBlank String email,
                                              @NotBlank @Size(min = 8, max = 128) String password) {}
    public record CustomerResponse(UUID id, String email, String displayName) {}
    public record ItemColor(@NotBlank @Size(max = 40) String name, @NotBlank String hex) {}
    public record ItemResponse(UUID id, String title, String slug, String description, int priceCents,
                               int stockQty, String imageUrl, String badge, boolean featured,
                               boolean published, String category, List<ItemColor> colors) {}
    public record CreateItemRequest(@NotBlank String title, String description, @NotBlank String category,
                                    @Min(0) int priceCents, @Min(0) int stockQty,
                                    @NotBlank String imageUrl, String badge, boolean featured,
                                    boolean published, List<@Valid ItemColor> colors) {}
    public record UpdateItemRequest(@Size(max = 255) String title,
                                    @Min(0) Integer priceCents,
                                    @Min(0) Integer stockQty,
                                    Boolean featured, Boolean published,
                                    List<@Valid ItemColor> colors) {}
    public record ExtractColorsRequest(@NotBlank String imageUrl) {}
    public record OrderItemRequest(@NotNull UUID itemId, @Min(1) int quantity) {}
    public record CreateOrderRequest(@Email @NotBlank String customerEmail,
                                     @NotEmpty List<@Valid OrderItemRequest> items) {}
    public record OrderResponse(UUID id, String customerEmail, int totalCents, String status) {}
    public record AdminOrderLine(String title, int quantity) {}
    public record AdminOrderResponse(UUID id, String customerEmail, int totalCents, String status,
                                     String createdAt, List<AdminOrderLine> items) {}
    public record UpdateOrderStatusRequest(@NotBlank String status) {}
    public record MetricsResponse(int activeSales, long revenueCents, long unitsSold, int score) {}
}
