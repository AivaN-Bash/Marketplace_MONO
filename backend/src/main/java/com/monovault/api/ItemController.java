package com.monovault.api;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.web.bind.annotation.*;

import java.util.ArrayList;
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
        rs.getBoolean("is_published"), rs.getString("category_name"));

    @GetMapping
    public List<Dtos.ItemResponse> list(@RequestParam(required = false) String category,
                                        @RequestParam(required = false) Boolean featured,
                                        @RequestParam(required = false) String q) {
        StringBuilder sql = new StringBuilder(
            "SELECT i.*,c.name AS category_name FROM items i " +
                "LEFT JOIN categories c ON c.id=i.category_id WHERE i.is_published=TRUE");
        List<Object> parameters = new ArrayList<>();
        if (Boolean.TRUE.equals(featured)) {
            sql.append(" AND i.is_featured=TRUE");
        }
        if (category != null && !category.isBlank()) {
            sql.append(" AND c.slug=?");
            parameters.add(category);
        }
        if (q != null && !q.isBlank()) {
            String search = "%" + q.trim().toLowerCase() + "%";
            sql.append(" AND (LOWER(i.title) LIKE ? OR LOWER(i.description) LIKE ?)");
            parameters.add(search);
            parameters.add(search);
        }
        sql.append(" ORDER BY i.created_at DESC,i.title ASC");
        return jdbc.query(sql.toString(), mapper, parameters.toArray());
    }

    @GetMapping("/{slug}")
    public Dtos.ItemResponse get(@PathVariable String slug) {
        return jdbc.queryForObject(
            "SELECT i.*,c.name AS category_name FROM items i " +
                "LEFT JOIN categories c ON c.id=i.category_id " +
                "WHERE i.slug=? AND i.is_published=TRUE",
            mapper, slug);
    }
}
