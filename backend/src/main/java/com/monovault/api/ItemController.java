package com.monovault.api;

import com.monovault.cache.CatalogCacheService;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.time.Duration;
import java.util.List;

@RestController
@RequestMapping("/api/items")
public class ItemController {
    private static final CacheControl CATALOG_CACHE_HEADER = CacheControl
        .maxAge(Duration.ofSeconds(15))
        .cachePublic()
        .staleWhileRevalidate(Duration.ofMinutes(5));

    private final CatalogCacheService catalogCache;

    public ItemController(CatalogCacheService catalogCache) {
        this.catalogCache = catalogCache;
    }

    @GetMapping
    public ResponseEntity<List<Dtos.ItemResponse>> list(
        @RequestParam(required = false) String category,
        @RequestParam(required = false) Boolean featured,
        @RequestParam(required = false) String q
    ) {
        CatalogCacheService.CatalogResult result = catalogCache.list(category, featured, q);
        return ResponseEntity.ok()
            .cacheControl(CATALOG_CACHE_HEADER)
            .header("X-Catalog-Cache", result.cacheState())
            .header("X-Catalog-Updated-At", result.updatedAt().toString())
            .body(result.items());
    }

    @GetMapping("/{slug}")
    public ResponseEntity<Dtos.ItemResponse> get(@PathVariable String slug) {
        Dtos.ItemResponse item = catalogCache.findBySlug(slug)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Product not found"));
        return ResponseEntity.ok()
            .cacheControl(CATALOG_CACHE_HEADER)
            .body(item);
    }
}
