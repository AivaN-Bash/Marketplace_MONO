package com.monovault.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.monovault.api.Dtos;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import javax.imageio.ImageIO;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.InputStream;
import java.net.InetAddress;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.ArrayList;
import java.util.Base64;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.regex.Pattern;

@Service
public class ColorService {
    private static final Pattern HEX_PATTERN = Pattern.compile("^#[0-9A-Fa-f]{6}$");
    private static final int MAX_COLORS_PER_ITEM = 8;
    private static final int MAX_REMOTE_IMAGE_BYTES = 2 * 1024 * 1024;
    private static final List<Dtos.ItemColor> DEFAULT_COLORS = List.of(new Dtos.ItemColor("Obsidian", "#1E2229"));

    /** 24 curated editorial base colors available in Admin & used for nearest-name matching. */
    public static final List<Dtos.ItemColor> BASE_PALETTE = List.of(
        new Dtos.ItemColor("Obsidian", "#1E2229"),
        new Dtos.ItemColor("Charcoal", "#2B2D33"),
        new Dtos.ItemColor("Graphite", "#4A4F57"),
        new Dtos.ItemColor("Ash", "#8E939B"),
        new Dtos.ItemColor("Silver", "#C7CBD1"),
        new Dtos.ItemColor("Chalk", "#F4F2ED"),
        new Dtos.ItemColor("Ivory", "#EFE6D3"),
        new Dtos.ItemColor("Sand", "#C8B59B"),
        new Dtos.ItemColor("Taupe", "#9C8D7C"),
        new Dtos.ItemColor("Camel", "#B98F62"),
        new Dtos.ItemColor("Earth", "#6B543E"),
        new Dtos.ItemColor("Espresso", "#3B2F27"),
        new Dtos.ItemColor("Navy", "#263449"),
        new Dtos.ItemColor("Slate", "#4B5B73"),
        new Dtos.ItemColor("Steel", "#6F839C"),
        new Dtos.ItemColor("Powder Blue", "#A9C0D4"),
        new Dtos.ItemColor("Forest", "#2A4738"),
        new Dtos.ItemColor("Olive", "#4E5D46"),
        new Dtos.ItemColor("Sage", "#6E8573"),
        new Dtos.ItemColor("Blush", "#D9A196"),
        new Dtos.ItemColor("Terracotta", "#C96244"),
        new Dtos.ItemColor("Crimson", "#B9382F"),
        new Dtos.ItemColor("Burgundy", "#6E2B37"),
        new Dtos.ItemColor("Gold", "#D4BC8B")
    );

    private final ObjectMapper mapper;
    private final HttpClient httpClient = HttpClient.newBuilder()
        .connectTimeout(Duration.ofSeconds(5))
        .followRedirects(HttpClient.Redirect.NORMAL)
        .build();

    public ColorService(ObjectMapper mapper) {
        this.mapper = mapper;
    }

    public List<Dtos.ItemColor> basePalette() {
        return BASE_PALETTE;
    }

    public List<Dtos.ItemColor> parseJson(String raw) {
        if (raw == null || raw.isBlank()) return DEFAULT_COLORS;
        try {
            List<Dtos.ItemColor> parsed = mapper.readValue(raw, new TypeReference<>() {});
            return parsed == null || parsed.isEmpty() ? DEFAULT_COLORS : parsed;
        } catch (Exception ignored) {
            return DEFAULT_COLORS;
        }
    }

    public String validateAndSerialize(List<Dtos.ItemColor> requested) {
        List<Dtos.ItemColor> sanitized = sanitize(requested);
        try {
            return mapper.writeValueAsString(sanitized);
        } catch (Exception e) {
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "Could not serialize colors");
        }
    }

    public List<Dtos.ItemColor> sanitize(List<Dtos.ItemColor> requested) {
        if (requested == null || requested.isEmpty()) return DEFAULT_COLORS;
        if (requested.size() > MAX_COLORS_PER_ITEM) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                "A product can have at most " + MAX_COLORS_PER_ITEM + " colors");
        }
        Map<String, Dtos.ItemColor> uniqueByHex = new LinkedHashMap<>();
        for (Dtos.ItemColor color : requested) {
            if (color == null || color.hex() == null || !HEX_PATTERN.matcher(color.hex().trim()).matches()) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Colors must use #RRGGBB hex format");
            }
            String hex = color.hex().trim().toUpperCase(Locale.ROOT);
            String name = (color.name() == null || color.name().isBlank())
                ? nearestName(hex)
                : color.name().trim();
            if (name.length() > 40) name = name.substring(0, 40);
            uniqueByHex.putIfAbsent(hex, new Dtos.ItemColor(name, hex));
        }
        return new ArrayList<>(uniqueByHex.values());
    }

    /**
     * Extracts up to 4 dominant distinct colors from a product image (data URL or public HTTPS image)
     * by sampling the center product area and quantizing RGB buckets.
     */
    public List<Dtos.ItemColor> extractFromImage(String imageUrl) {
        BufferedImage image = readImage(imageUrl);
        if (image == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                "Could not decode image. Use a PNG or JPEG photo.");
        }

        int w = image.getWidth();
        int h = image.getHeight();
        // Focus on the center 70% where the product sits, skipping studio margins
        int x0 = (int) (w * 0.15);
        int x1 = Math.max(x0 + 1, (int) (w * 0.85));
        int y0 = (int) (h * 0.15);
        int y1 = Math.max(y0 + 1, (int) (h * 0.85));
        int stepX = Math.max(1, (x1 - x0) / 48);
        int stepY = Math.max(1, (y1 - y0) / 48);

        Map<Integer, int[]> buckets = new HashMap<>();
        for (int y = y0; y < y1; y += stepY) {
            for (int x = x0; x < x1; x += stepX) {
                int argb = image.getRGB(x, y);
                int alpha = (argb >>> 24) & 0xFF;
                if (alpha < 180) continue;
                int r = (argb >>> 16) & 0xFF;
                int g = (argb >>> 8) & 0xFF;
                int b = argb & 0xFF;
                // Quantize to 5-bit per channel (32x32x32 grid)
                int key = ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3);
                int[] acc = buckets.computeIfAbsent(key, k -> new int[4]);
                acc[0] += r;
                acc[1] += g;
                acc[2] += b;
                acc[3] += 1;
            }
        }

        List<int[]> sorted = buckets.values().stream()
            .sorted(Comparator.comparingInt((int[] a) -> a[3]).reversed())
            .toList();

        List<int[]> picked = new ArrayList<>();
        for (int[] bucket : sorted) {
            int count = bucket[3];
            int r = bucket[0] / count;
            int g = bucket[1] / count;
            int b = bucket[2] / count;
            boolean tooClose = false;
            for (int[] existing : picked) {
                int dr = r - existing[0];
                int dg = g - existing[1];
                int db = b - existing[2];
                if (dr * dr + dg * dg + db * db < 48 * 48) {
                    tooClose = true;
                    break;
                }
            }
            if (!tooClose) {
                picked.add(new int[]{r, g, b});
                if (picked.size() >= 4) break;
            }
        }

        if (picked.isEmpty()) return DEFAULT_COLORS;

        List<Dtos.ItemColor> result = new ArrayList<>(picked.size());
        for (int[] rgb : picked) {
            String hex = String.format("#%02X%02X%02X", rgb[0], rgb[1], rgb[2]);
            result.add(new Dtos.ItemColor(nearestName(hex), hex));
        }
        return result;
    }

    public String nearestName(String hex) {
        int r = Integer.parseInt(hex.substring(1, 3), 16);
        int g = Integer.parseInt(hex.substring(3, 5), 16);
        int b = Integer.parseInt(hex.substring(5, 7), 16);
        String bestName = "Slate";
        int bestDist = Integer.MAX_VALUE;
        for (Dtos.ItemColor base : BASE_PALETTE) {
            int br = Integer.parseInt(base.hex().substring(1, 3), 16);
            int bg = Integer.parseInt(base.hex().substring(3, 5), 16);
            int bb = Integer.parseInt(base.hex().substring(5, 7), 16);
            int dist = (r - br) * (r - br) + (g - bg) * (g - bg) + (b - bb) * (b - bb);
            if (dist < bestDist) {
                bestDist = dist;
                bestName = base.name();
            }
        }
        return bestName;
    }

    private BufferedImage readImage(String source) {
        if (source == null || source.isBlank()) return null;
        String trimmed = source.trim();
        try {
            if (trimmed.startsWith("data:image/")) {
                int comma = trimmed.indexOf(',');
                if (comma < 0) return null;
                byte[] bytes = Base64.getDecoder().decode(trimmed.substring(comma + 1));
                if (bytes.length > MAX_REMOTE_IMAGE_BYTES) return null;
                return ImageIO.read(new ByteArrayInputStream(bytes));
            }
            if (trimmed.startsWith("https://")) {
                URI uri = URI.create(trimmed);
                String host = uri.getHost();
                if (host == null || host.isBlank()) return null;
                // SSRF guard: reject loopback, link-local, and private network hosts
                InetAddress addr = InetAddress.getByName(host);
                if (addr.isLoopbackAddress() || addr.isSiteLocalAddress()
                    || addr.isLinkLocalAddress() || addr.isAnyLocalAddress()) {
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Blocked private image host");
                }
                HttpRequest req = HttpRequest.newBuilder(uri)
                    .timeout(Duration.ofSeconds(6))
                    .GET()
                    .build();
                HttpResponse<InputStream> res = httpClient.send(req, HttpResponse.BodyHandlers.ofInputStream());
                if (res.statusCode() < 200 || res.statusCode() >= 300) return null;
                byte[] bytes = res.body().readNBytes(MAX_REMOTE_IMAGE_BYTES);
                return ImageIO.read(new ByteArrayInputStream(bytes));
            }
            return null;
        } catch (ResponseStatusException e) {
            throw e;
        } catch (Exception e) {
            return null;
        }
    }
}
