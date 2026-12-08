package com.monovault.cache;

import com.monovault.api.Dtos;
import com.monovault.service.ColorService;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicReference;

/**
 * In-memory (RAM) catalog cache with stale-while-revalidate semantics.
 *
 * Keeps published products hot in JVM RAM so storefront reads return in <2ms
 * without waking a sleeping Neon Free Postgres compute. Any admin write or
 * order checkout immediately invalidates the snapshot so stock & featured
 * changes stay accurate.
 */
@Service
public class CatalogCacheService {
    private static final Duration TTL = Duration.ofMinutes(5);

    private static final String PUBLISHED_SQL =
        "SELECT i.*, c.name AS category_name, c.slug AS category_slug " +
        "FROM items i LEFT JOIN categories c ON c.id = i.category_id " +
        "WHERE i.is_published = TRUE ORDER BY i.created_at DESC, i.title ASC";

    private record CachedEntry(Dtos.ItemResponse item, String categorySlug) {}

    public record CatalogResult(List<Dtos.ItemResponse> items, String cacheState, Instant updatedAt) {}

    private record Snapshot(List<CachedEntry> entries, Instant loadedAt) {
        boolean isFresh(Instant now) {
            return loadedAt.plus(TTL).isAfter(now);
        }
    }

    private final JdbcTemplate jdbc;
    private final ColorService colorService;
    private final AtomicReference<Snapshot> snapshotRef = new AtomicReference<>();
    private final AtomicBoolean refreshing = new AtomicBoolean(false);
    private final Object coldLoadLock = new Object();

    private final RowMapper<CachedEntry> rowMapper;

    public CatalogCacheService(JdbcTemplate jdbc, ColorService colorService) {
        this.jdbc = jdbc;
        this.colorService = colorService;
        this.rowMapper = (rs, row) -> new CachedEntry(
            new Dtos.ItemResponse(
                rs.getObject("id", UUID.class),
                rs.getString("title"),
                rs.getString("slug"),
                rs.getString("description"),
                rs.getInt("price_cents"),
                rs.getInt("stock_qty"),
                rs.getString("image_url"),
                rs.getString("badge"),
                rs.getBoolean("is_featured"),
                rs.getBoolean("is_published"),
                rs.getString("category_name"),
                this.colorService.parseJson(rs.getString("colors"))),
            rs.getString("category_slug")
        );
    }

    public CatalogResult list(String categorySlug, Boolean featured, String query) {
        Snapshot snap = snapshotRef.get();
        Instant now = Instant.now();
        String state;

        if (snap == null) {
            snap = loadCold();
            state = "MISS";
        } else if (snap.isFresh(now)) {
            state = "HIT";
        } else {
            state = "STALE";
            triggerBackgroundRefresh();
        }

        List<Dtos.ItemResponse> filtered = filter(snap.entries(), categorySlug, featured, query);
        return new CatalogResult(filtered, state, snap.loadedAt());
    }

    public Optional<Dtos.ItemResponse> findBySlug(String slug) {
        if (slug == null || slug.isBlank()) return Optional.empty();
        CatalogResult all = list(null, null, null);
        return all.items().stream()
            .filter(item -> slug.equals(item.slug()))
            .findFirst();
    }

    /**
     * Clears the RAM cache AFTER the active DB transaction commits so concurrent
     * readers never repopulate the cache with stale pre-commit data.
     */
    public void invalidate() {
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    snapshotRef.set(null);
                }
            });
        } else {
            snapshotRef.set(null);
        }
    }

    private Snapshot loadCold() {
        synchronized (coldLoadLock) {
            Snapshot existing = snapshotRef.get();
            if (existing != null && existing.isFresh(Instant.now())) {
                return existing;
            }
            Snapshot fresh = fetchFromDatabase();
            snapshotRef.set(fresh);
            return fresh;
        }
    }

    private void triggerBackgroundRefresh() {
        if (!refreshing.compareAndSet(false, true)) return;
        Thread worker = new Thread(() -> {
            try {
                snapshotRef.set(fetchFromDatabase());
            } catch (Exception ignored) {
                // Keep serving last known good snapshot if Neon hiccups.
            } finally {
                refreshing.set(false);
            }
        }, "catalog-cache-refresh");
        worker.setDaemon(true);
        worker.start();
    }

    private Snapshot fetchFromDatabase() {
        List<CachedEntry> rows = List.copyOf(jdbc.query(PUBLISHED_SQL, rowMapper));
        return new Snapshot(rows, Instant.now());
    }

    private static List<Dtos.ItemResponse> filter(
        List<CachedEntry> entries, String categorySlug, Boolean featured, String query
    ) {
        String needle = (query != null && !query.isBlank()) ? query.trim().toLowerCase(Locale.ROOT) : null;
        String cat = (categorySlug != null && !categorySlug.isBlank()) ? categorySlug.trim() : null;
        boolean featuredOnly = Boolean.TRUE.equals(featured);

        if (!featuredOnly && cat == null && needle == null) {
            return entries.stream().map(CachedEntry::item).toList();
        }

        return entries.stream()
            .filter(e -> !featuredOnly || e.item().featured())
            .filter(e -> cat == null || cat.equalsIgnoreCase(e.categorySlug()))
            .filter(e -> needle == null
                || e.item().title().toLowerCase(Locale.ROOT).contains(needle)
                || (e.item().description() != null
                    && e.item().description().toLowerCase(Locale.ROOT).contains(needle)))
            .map(CachedEntry::item)
            .toList();
    }
}
