package com.monovault.api;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/items")
public class ItemController {
    private final JdbcTemplate jdbc;

    public ItemController(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    private final RowMapper<Dtos.ItemResponse> mapper = (rs, row) -> new Dtos.ItemResponse(
        rs.getObject("id", UUID.class), rs.getString("title"), rs.getString("slug"),
        rs.getString("description"), rs.getInt("price_cents"), rs.getInt("stock_qty"),
        rs.getString("image_url"), rs.getString("badge"), rs.getBoolean("is_featured"),
        rs.getBoolean("is_published"));

    @GetMapping
    public List<Dtos.ItemResponse> list(@RequestParam(required = false) String category,
                                        @RequestParam(required = false) Boolean featured,
                                        @RequestParam(required = false) String q) {
        String search = q == null || q.isBlank() ? null : "%" + q.toLowerCase() + "%";
        return jdbc.query(
            "SELECT i.* FROM items i LEFT JOIN categories c ON c.id=i.category_id " +
            "WHERE i.is_published=TRUE " +
            "AND (?=FALSE OR i.is_featured=TRUE) " +
            "AND (? IS NULL OR c.slug=?) " +
            "AND (? IS NULL OR LOWER(i.title) LIKE ? OR LOWER(i.description) LIKE ?) " +
            "ORDER BY i.created_at DESC",
            mapper, featured != null && featured, category, category, search, search, search);
    }

    @GetMapping("/{slug}")
    public Dtos.ItemResponse get(@PathVariable String slug) {
        return jdbc.queryForObject(
            "SELECT * FROM items WHERE slug=? AND is_published=TRUE", mapper, slug);
    }
}
