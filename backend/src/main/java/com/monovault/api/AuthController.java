package com.monovault.api;

import com.monovault.auth.JwtService;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseCookie;
import org.springframework.http.ResponseEntity;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;

import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/auth")
public class AuthController {
    private final JwtService jwtService;
    private final boolean demoEnabled;
    private final String demoEmail;
    private final String demoPassword;
    private final String configuredAdminEmail;
    private final boolean cookieSecure;
    private final JdbcTemplate jdbc;
    private final PasswordEncoder passwordEncoder;

    public AuthController(JwtService jwtService,
                          @Value("${app.demo-admin.enabled:true}") boolean demoEnabled,
                          @Value("${app.demo-admin.email:admin@monovault.local}") String demoEmail,
                          @Value("${app.demo-admin.password:admin123}") String demoPassword,
                          @Value("${ADMIN_EMAIL:}") String configuredAdminEmail,
                          JdbcTemplate jdbc,
                          PasswordEncoder passwordEncoder,
                          @Value("${app.cookie-secure:false}") boolean cookieSecure) {
        this.jwtService = jwtService;
        this.demoEnabled = demoEnabled;
        this.demoEmail = demoEmail;
        this.demoPassword = demoPassword;
        this.configuredAdminEmail = configuredAdminEmail;
        this.jdbc = jdbc;
        this.passwordEncoder = passwordEncoder;
        this.cookieSecure = cookieSecure;
    }

    @PostMapping("/login")
    public ResponseEntity<Dtos.LoginResponse> login(@Valid @RequestBody Dtos.LoginRequest request,
                                                    HttpServletResponse response) {
        String identifier = request.email().trim();
        UUID id;
        String authenticatedEmail;
        if (demoEnabled && demoEmail.equalsIgnoreCase(identifier) && demoPassword.equals(request.password())) {
            id = UUID.randomUUID();
            authenticatedEmail = demoEmail;
        } else {
            String lookupEmail = resolveAdminEmail(identifier);
            var admins = jdbc.query(
                "SELECT id,email,password_hash FROM admins WHERE LOWER(email)=LOWER(?)",
                (result, row) -> new AdminCredentials(
                    UUID.fromString(result.getString("id")),
                    result.getString("email"),
                    result.getString("password_hash")),
                lookupEmail);
            if (admins.isEmpty() || !passwordEncoder.matches(request.password(), admins.get(0).passwordHash())) {
                return ResponseEntity.status(401).build();
            }
            AdminCredentials admin = admins.get(0);
            id = admin.id();
            authenticatedEmail = admin.email();
        }
        String token = jwtService.createToken(id);
        ResponseCookie cookie = ResponseCookie.from("admin_token", token)
            .httpOnly(true).secure(cookieSecure).sameSite("Lax").path("/").maxAge(28800).build();
        response.setHeader(HttpHeaders.SET_COOKIE, cookie.toString());
        return ResponseEntity.ok(new Dtos.LoginResponse(id, authenticatedEmail, "Alex"));
    }

    private String resolveAdminEmail(String identifier) {
        if (configuredAdminEmail.isBlank()) return identifier;
        int separator = configuredAdminEmail.indexOf('@');
        String username = separator > 0
            ? configuredAdminEmail.substring(0, separator)
            : configuredAdminEmail;
        if (identifier.equalsIgnoreCase(configuredAdminEmail) || identifier.equalsIgnoreCase(username)) {
            return configuredAdminEmail;
        }
        return identifier;
    }

    private record AdminCredentials(UUID id, String email, String passwordHash) {}

    @PostMapping("/logout")
    public ResponseEntity<Void> logout(HttpServletResponse response) {
        ResponseCookie cookie = ResponseCookie.from("admin_token", "")
            .httpOnly(true).secure(cookieSecure).sameSite("Lax").path("/").maxAge(0).build();
        response.setHeader(HttpHeaders.SET_COOKIE, cookie.toString());
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/me")
    public Map<String, Object> me() {
        return Map.of("authenticated", true);
    }
}
