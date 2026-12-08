package com.monovault.api;

import jakarta.servlet.http.Cookie;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.MockMvc;

import java.util.UUID;

import static org.hamcrest.Matchers.hasSize;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest(properties = {
    "ADMIN_EMAIL=store-admin@example.test",
    "ADMIN_PASSWORD=integration-password"
})
@AutoConfigureMockMvc
class OrderControllerIntegrationTest {
    private static final String CUSTOMER_EMAIL = "customer-auth-test@example.test";

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private JdbcTemplate jdbc;

    @Autowired
    private com.monovault.cache.CatalogCacheService catalogCache;

    private UUID jacketId;
    private UUID runnerId;

    @BeforeEach
    void resetStock() {
        jacketId = findItemId("arc-field-jacket");
        runnerId = findItemId("void-runner-01");
        jdbc.update("UPDATE items SET stock_qty=100 WHERE id IN (?,?)", jacketId, runnerId);
        catalogCache.invalidate();
    }

    @AfterEach
    void restoreFeaturedItem() {
        jdbc.update("UPDATE items SET is_featured=(id=?)", findItemId("arc-field-jacket"));
        jdbc.update("DELETE FROM customers WHERE email=?", CUSTOMER_EMAIL);
        catalogCache.invalidate();
    }

    @Test
    void catalogIsSeededWithIndependentStockForEveryProduct() throws Exception {
        assertEquals(6, jdbc.queryForObject("SELECT COUNT(*) FROM items", Integer.class));
        assertEquals(0, jdbc.queryForObject(
            "SELECT COUNT(*) FROM items WHERE stock_qty<>100", Integer.class));
        assertEquals(1, featuredCount());
        assertEquals(jacketId, featuredItemId());

        mockMvc.perform(get("/api/items"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$", hasSize(6)));

        mockMvc.perform(get("/api/items/arc-field-jacket"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.stockQty").value(100))
            .andExpect(jsonPath("$.category").value("Outerwear"));
    }

    @Test
    void localMockAdminCanSignIn() throws Exception {
        MvcResult login = mockMvc.perform(post("/api/auth/login")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"admin\",\"password\":\"admin123\"}"))
            .andExpect(status().isOk())
            .andReturn();

        String setCookie = login.getResponse().getHeader(HttpHeaders.SET_COOKIE);
        assertNotNull(setCookie);
        String token = setCookie.substring("admin_token=".length(), setCookie.indexOf(';'));

        mockMvc.perform(get("/api/admin/items").cookie(new Cookie("admin_token", token)))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$", hasSize(6)));
    }

    @Test
    void localMockCustomerCanSignInWithoutAdminAccess() throws Exception {
        MvcResult login = mockMvc.perform(post("/api/auth/customer/login")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"demo.customer@monovault.local\",\"password\":\"customer123\"}"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.displayName").value("Demo Customer"))
            .andReturn();

        Cookie customerCookie = cookieFrom(login, "customer_token");
        mockMvc.perform(get("/api/auth/customer/me").cookie(customerCookie))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.email").value("demo.customer@monovault.local"));
        mockMvc.perform(get("/api/admin/items").cookie(customerCookie))
            .andExpect(status().isForbidden());
    }

    @Test
    void adminCanSelectMultipleFeaturedProductsAndCacheUpdates() throws Exception {
        jdbc.update("UPDATE items SET is_featured=FALSE");
        catalogCache.invalidate();
        Cookie adminCookie = adminCookie();
        UUID watchId = findItemId("mono-silver-watch");
        UUID jacketId = findItemId("arc-field-jacket");

        mockMvc.perform(patch("/api/admin/items/" + watchId)
                .cookie(adminCookie)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"featured\":true}"))
            .andExpect(status().isOk());
        assertEquals(1, featuredCount());

        mockMvc.perform(patch("/api/admin/items/" + jacketId)
                .cookie(adminCookie)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"featured\":true}"))
            .andExpect(status().isOk());
        assertEquals(2, featuredCount());

        mockMvc.perform(get("/api/items?featured=true"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$", hasSize(2)));

        mockMvc.perform(patch("/api/admin/items/" + jacketId)
                .cookie(adminCookie)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"featured\":false}"))
            .andExpect(status().isOk());
        assertEquals(1, featuredCount());
    }

    @Test
    void creatingFeaturedProductKeepsExistingHomepageFeatures() throws Exception {
        jdbc.update("UPDATE items SET is_featured=TRUE WHERE slug='arc-field-jacket'");
        jdbc.update("DELETE FROM items WHERE slug='featured-integration-item'");
        catalogCache.invalidate();
        UUID createdId = null;
        try {
            mockMvc.perform(post("/api/admin/items")
                    .cookie(adminCookie())
                    .contentType(MediaType.APPLICATION_JSON)
                    .content("{\"title\":\"Featured Integration Item\"," +
                        "\"description\":\"Integration test item\"," +
                        "\"category\":\"Accessories\",\"priceCents\":3200," +
                        "\"stockQty\":5,\"imageUrl\":\"https://example.test/item.jpg\"," +
                        "\"badge\":null,\"featured\":true,\"published\":true}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.featured").value(true));

            createdId = findItemId("featured-integration-item");
            assertEquals(2, featuredCount());
        } finally {
            if (createdId != null) {
                jdbc.update("DELETE FROM items WHERE id=?", createdId);
                catalogCache.invalidate();
            }
        }
    }

    @Test
    void adminOrdersEndpointListsCreatedOrdersAndUpdatesStatus() throws Exception {
        MvcResult created = mockMvc.perform(post("/api/orders")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"customerEmail\":\"orders-test@example.com\",\"items\":[{\"itemId\":\"" +
                    jacketId + "\",\"quantity\":1}]}"))
            .andExpect(status().isOk())
            .andReturn();
        String body = created.getResponse().getContentAsString();
        String orderId = body.split("\"id\":\"")[1].split("\"")[0];

        Cookie admin = adminCookie();
        mockMvc.perform(get("/api/admin/orders").cookie(admin))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$[0].customerEmail").value("orders-test@example.com"))
            .andExpect(jsonPath("$[0].items[0].title").value("ARC Field Jacket"));

        mockMvc.perform(patch("/api/admin/orders/" + orderId)
                .cookie(admin)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"status\":\"shipped\"}"))
            .andExpect(status().isOk());

        mockMvc.perform(get("/api/items/non-existent-slug"))
            .andExpect(status().isNotFound());
    }

    @Test
    void configuredAdminCanSignInWithUsernameOrCaseInsensitiveEmail() throws Exception {
        mockMvc.perform(post("/api/auth/login")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"store-admin\",\"password\":\"integration-password\"}"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.email").value("store-admin@example.test"));

        mockMvc.perform(post("/api/auth/login")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"STORE-ADMIN@EXAMPLE.TEST\",\"password\":\"integration-password\"}"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.email").value("store-admin@example.test"));

        mockMvc.perform(post("/api/auth/login")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"store-admin\",\"password\":\"incorrect\"}"))
            .andExpect(status().isUnauthorized());
    }

    @Test
    void customerCanRegisterSignInAndCannotAccessAdminResources() throws Exception {
        MvcResult registration = mockMvc.perform(post("/api/auth/customer/register")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"displayName\":\"Taylor Customer\"," +
                    "\"email\":\"Customer-Auth-Test@example.test\",\"password\":\"customer-pass-123\"}"))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.email").value(CUSTOMER_EMAIL))
            .andExpect(jsonPath("$.displayName").value("Taylor Customer"))
            .andReturn();

        Cookie customerCookie = cookieFrom(registration, "customer_token");
        mockMvc.perform(get("/api/auth/customer/me").cookie(customerCookie))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.email").value(CUSTOMER_EMAIL));
        mockMvc.perform(get("/api/admin/items").cookie(customerCookie))
            .andExpect(status().isForbidden());
        mockMvc.perform(post("/api/auth/customer/logout").cookie(customerCookie))
            .andExpect(status().isNoContent())
            .andExpect(result -> assertTrue(
                result.getResponse().getHeader(HttpHeaders.SET_COOKIE).contains("Max-Age=0")));

        mockMvc.perform(post("/api/auth/customer/login")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"CUSTOMER-AUTH-TEST@EXAMPLE.TEST\"," +
                    "\"password\":\"customer-pass-123\"}"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.email").value(CUSTOMER_EMAIL));

        mockMvc.perform(post("/api/auth/customer/register")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"displayName\":\"Duplicate Customer\"," +
                    "\"email\":\"" + CUSTOMER_EMAIL + "\",\"password\":\"customer-pass-123\"}"))
            .andExpect(status().isConflict());
    }

    @Test
    void customerSessionCannotAuthenticateAsAdminAndAdminCannotUseCustomerSession() throws Exception {
        mockMvc.perform(post("/api/auth/customer/register")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"displayName\":\"Taylor Customer\"," +
                    "\"email\":\"" + CUSTOMER_EMAIL + "\",\"password\":\"customer-pass-123\"}"))
            .andExpect(status().isCreated());

        Cookie customerCookie = cookieFrom(
            mockMvc.perform(post("/api/auth/customer/login")
                    .contentType(MediaType.APPLICATION_JSON)
                    .content("{\"email\":\"" + CUSTOMER_EMAIL + "\",\"password\":\"customer-pass-123\"}"))
                .andExpect(status().isOk())
                .andReturn(),
            "customer_token");
        mockMvc.perform(get("/api/auth/me").cookie(customerCookie))
            .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/auth/customer/me").cookie(adminCookie()))
            .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/admin/items").cookie(adminCookie(), customerCookie))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$", hasSize(6)));
        mockMvc.perform(get("/api/auth/customer/me").cookie(adminCookie(), customerCookie))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.email").value(CUSTOMER_EMAIL));
    }

    @Test
    void checkoutDecrementsStockAndUsesDatabasePrice() throws Exception {
        mockMvc.perform(post("/api/orders")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"customerEmail\":\"buyer@example.com\",\"items\":[{\"itemId\":\"" +
                    jacketId + "\",\"quantity\":1}]}"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.totalCents").value(14800));

        assertEquals(99, stockOf(jacketId));
        assertEquals(100, stockOf(runnerId));
    }

    @Test
    void insufficientStockRejectsOrderAndRollsBackEarlierStockUpdates() throws Exception {
        jdbc.update("UPDATE items SET stock_qty=0 WHERE id=?", runnerId);
        int ordersBefore = countOrders();

        mockMvc.perform(post("/api/orders")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"customerEmail\":\"buyer@example.com\",\"items\":[" +
                    "{\"itemId\":\"" + jacketId + "\",\"quantity\":1}," +
                    "{\"itemId\":\"" + runnerId + "\",\"quantity\":1}]}"))
            .andExpect(status().isConflict());

        assertEquals(100, stockOf(jacketId));
        assertEquals(0, stockOf(runnerId));
        assertEquals(ordersBefore, countOrders());
    }

    @Test
    void validationGuardsRejectUnsafeInputsAndDuplicateOrderLinesMergeCleanly() throws Exception {
        Cookie admin = adminCookie();

        // Negative stock rejected with 400 (not 500 DB constraint error)
        mockMvc.perform(patch("/api/admin/items/" + jacketId)
                .cookie(admin)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"stockQty\":-5}"))
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.error").exists());

        // Unsafe javascript: image URL rejected with 400
        mockMvc.perform(post("/api/admin/items")
                .cookie(admin)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"title\":\"Bad Image\",\"description\":\"Test\"," +
                    "\"category\":\"Tops\",\"priceCents\":1000,\"stockQty\":1," +
                    "\"imageUrl\":\"javascript:alert(1)\",\"featured\":false,\"published\":true}"))
            .andExpect(status().isBadRequest());

        // Malformed UUID returns clean 400 JSON
        mockMvc.perform(patch("/api/admin/items/not-a-uuid")
                .cookie(admin)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"stockQty\":10}"))
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.error").exists());

        // Duplicate itemId lines merge into one stock decrement & one order_items row
        mockMvc.perform(post("/api/orders")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"customerEmail\":\"merge@example.com\",\"items\":[" +
                    "{\"itemId\":\"" + jacketId + "\",\"quantity\":2}," +
                    "{\"itemId\":\"" + jacketId + "\",\"quantity\":3}]}"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.totalCents").value(14800 * 5));
        assertEquals(95, stockOf(jacketId));
    }

    @Test
    void basePalettePhotoColorExtractionAndItemColorPersistenceWork() throws Exception {
        Cookie admin = adminCookie();

        // 24 base editorial colors endpoint
        mockMvc.perform(get("/api/admin/colors/base").cookie(admin))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$", hasSize(24)));

        // Seeded item returns its demo colors
        mockMvc.perform(get("/api/items/arc-field-jacket"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.colors", hasSize(3)))
            .andExpect(jsonPath("$.colors[0].name").value("Obsidian"));

        // Invalid hex color rejected with 400
        mockMvc.perform(patch("/api/admin/items/" + jacketId)
                .cookie(admin)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"colors\":[{\"name\":\"Bad\",\"hex\":\"not-hex\"}]}"))
            .andExpect(status().isBadRequest());

        // Backend photo color extraction from a 1x1 solid slate-blue PNG data URL
        java.awt.image.BufferedImage img = new java.awt.image.BufferedImage(16, 16, java.awt.image.BufferedImage.TYPE_INT_RGB);
        for (int y = 0; y < 16; y++) {
            for (int x = 0; x < 16; x++) {
                img.setRGB(x, y, 0x4B5B73);
            }
        }
        java.io.ByteArrayOutputStream baos = new java.io.ByteArrayOutputStream();
        javax.imageio.ImageIO.write(img, "png", baos);
        String dataUrl = "data:image/png;base64," + java.util.Base64.getEncoder().encodeToString(baos.toByteArray());

        mockMvc.perform(post("/api/admin/colors/extract")
                .cookie(admin)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"imageUrl\":\"" + dataUrl + "\"}"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$[0].hex").value("#4B5B73"))
            .andExpect(jsonPath("$[0].name").value("Slate"));
    }

    private UUID findItemId(String slug) {
        return jdbc.queryForObject("SELECT id FROM items WHERE slug=?", UUID.class, slug);
    }

    private Cookie adminCookie() throws Exception {
        MvcResult login = mockMvc.perform(post("/api/auth/login")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"admin\",\"password\":\"admin123\"}"))
            .andExpect(status().isOk())
            .andReturn();
        return cookieFrom(login, "admin_token");
    }

    private Cookie cookieFrom(MvcResult result, String name) {
        String setCookie = result.getResponse().getHeaders(HttpHeaders.SET_COOKIE).stream()
            .filter(value -> value.startsWith(name + "="))
            .findFirst()
            .orElse(null);
        assertNotNull(setCookie);
        String token = setCookie.substring(name.length() + 1, setCookie.indexOf(';'));
        return new Cookie(name, token);
    }

    private int featuredCount() {
        return jdbc.queryForObject("SELECT COUNT(*) FROM items WHERE is_featured=TRUE", Integer.class);
    }

    private UUID featuredItemId() {
        return jdbc.queryForObject("SELECT id FROM items WHERE is_featured=TRUE", UUID.class);
    }

    private int stockOf(UUID itemId) {
        return jdbc.queryForObject("SELECT stock_qty FROM items WHERE id=?", Integer.class, itemId);
    }

    private int countOrders() {
        return jdbc.queryForObject("SELECT COUNT(*) FROM orders", Integer.class);
    }
}
