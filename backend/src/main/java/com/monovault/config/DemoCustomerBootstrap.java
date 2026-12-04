package com.monovault.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

import java.util.Locale;
import java.util.UUID;

@Component
public class DemoCustomerBootstrap implements ApplicationRunner {
    private final JdbcTemplate jdbc;
    private final PasswordEncoder passwordEncoder;
    private final boolean enabled;
    private final String email;
    private final String password;

    public DemoCustomerBootstrap(
        JdbcTemplate jdbc,
        PasswordEncoder passwordEncoder,
        @Value("${app.demo-customer.enabled:true}") boolean enabled,
        @Value("${app.demo-customer.email:demo.customer@monovault.local}") String email,
        @Value("${app.demo-customer.password:customer123}") String password) {
        this.jdbc = jdbc;
        this.passwordEncoder = passwordEncoder;
        this.enabled = enabled;
        this.email = email;
        this.password = password;
    }

    @Override
    public void run(ApplicationArguments args) {
        if (!enabled || email.isBlank() || password.isBlank()) return;

        String normalizedEmail = email.trim().toLowerCase(Locale.ROOT);
        Integer count = jdbc.queryForObject(
            "SELECT COUNT(*) FROM customers WHERE email=?", Integer.class, normalizedEmail);
        if (count != null && count > 0) {
            jdbc.update("UPDATE customers SET password_hash=?,display_name='Demo Customer' WHERE email=?",
                passwordEncoder.encode(password), normalizedEmail);
            return;
        }
        jdbc.update("INSERT INTO customers (id,email,password_hash,display_name) VALUES (?,?,?,?)",
            UUID.randomUUID(), normalizedEmail, passwordEncoder.encode(password), "Demo Customer");
    }
}
