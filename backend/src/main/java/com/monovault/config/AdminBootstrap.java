package com.monovault.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

import java.util.UUID;

@Component
public class AdminBootstrap implements ApplicationRunner {
    private final JdbcTemplate jdbc;
    private final PasswordEncoder passwordEncoder;
    private final String adminEmail;
    private final String adminPassword;

    public AdminBootstrap(JdbcTemplate jdbc, PasswordEncoder passwordEncoder,
                          @Value("${ADMIN_EMAIL:}") String adminEmail,
                          @Value("${ADMIN_PASSWORD:}") String adminPassword) {
        this.jdbc = jdbc;
        this.passwordEncoder = passwordEncoder;
        this.adminEmail = adminEmail;
        this.adminPassword = adminPassword;
    }

    @Override
    public void run(ApplicationArguments args) {
        if (adminEmail == null || adminEmail.isBlank() || adminPassword == null || adminPassword.isBlank()) {
            return;
        }
        var existing = jdbc.query(
            "SELECT password_hash FROM admins WHERE email=?",
            (rs, row) -> rs.getString("password_hash"), adminEmail);
        if (!existing.isEmpty()) {
            if (!passwordEncoder.matches(adminPassword, existing.get(0))) {
                jdbc.update("UPDATE admins SET password_hash=?, display_name='Admin' WHERE email=?",
                    passwordEncoder.encode(adminPassword), adminEmail);
            }
            return;
        }
        jdbc.update("INSERT INTO admins (id,email,password_hash,display_name) VALUES (?,?,?,?)",
            UUID.randomUUID(), adminEmail, passwordEncoder.encode(adminPassword), "Admin");
    }
}
