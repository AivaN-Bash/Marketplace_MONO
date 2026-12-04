package com.monovault.api;

import jakarta.servlet.http.Cookie;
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
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest(properties = {
    "ADMIN_EMAIL=store-admin@example.test",
    "ADMIN_PASSWORD=integration-password"
})
@AutoConfigureMockMvc
class OrderControllerIntegrationTest {
    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private JdbcTemplate jdbc;

    private UUID jacketId;
    private UUID runnerId;

    @BeforeEach
    void resetStock() {
        jacketId = findItemId("arc-field-jacket");
        runnerId = findItemId("void-runner-01");
        jdbc.update("UPDATE items SET stock_qty=100 WHERE id IN (?,?)", jacketId, runnerId);
    }

    @Test
    void catalogIsSeededWithIndependentStockForEveryProduct() throws Exception {
        assertEquals(6, jdbc.queryForObject("SELECT COUNT(*) FROM items", Integer.class));
        assertEquals(0, jdbc.queryForObject(
            "SELECT COUNT(*) FROM items WHERE stock_qty<>100", Integer.class));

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

    private UUID findItemId(String slug) {
        return jdbc.queryForObject("SELECT id FROM items WHERE slug=?", UUID.class, slug);
    }

    private int stockOf(UUID itemId) {
        return jdbc.queryForObject("SELECT stock_qty FROM items WHERE id=?", Integer.class, itemId);
    }

    private int countOrders() {
        return jdbc.queryForObject("SELECT COUNT(*) FROM orders", Integer.class);
    }
}
