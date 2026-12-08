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
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.HttpStatus;
import org.springframework.dao.DuplicateKeyException;

import java.util.Map;
import java.util.Locale;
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
        String displayName;
        if (demoEnabled && demoEmail.equalsIgnoreCase(identifier) && demoPassword.equals(request.password())) {
            id = UUID.randomUUID();
            authenticatedEmail = demoEmail;
            displayName = "Admin";
        } else {
            String lookupEmail = resolveAdminEmail(identifier);
            var admins = jdbc.query(
                "SELECT id,email,password_hash,display_name FROM admins WHERE LOWER(email)=LOWER(?)",
                (result, row) -> new AdminCredentials(
                    UUID.fromString(result.getString("id")),
                    result.getString("email"),
                    result.getString("password_hash"),
                    result.getString("display_name")),
                lookupEmail);
            if (admins.isEmpty() || !passwordEncoder.matches(request.password(), admins.get(0).passwordHash())) {
                return ResponseEntity.status(401).build();
            }
            AdminCredentials admin = admins.get(0);
            id = admin.id();
            authenticatedEmail = admin.email();
            displayName = admin.displayName();
        }
        String token = jwtService.createToken(id);
        response.addHeader(HttpHeaders.SET_COOKIE, sessionCookie("admin_token", token).toString());
        return ResponseEntity.ok(new Dtos.LoginResponse(id, authenticatedEmail, displayName));
    }

    @PostMapping("/customer/register")
    public ResponseEntity<Dtos.CustomerResponse> registerCustomer(
        @Valid @RequestBody Dtos.CustomerRegistrationRequest request,
        HttpServletResponse response) {
        String email = request.email().trim().toLowerCase(Locale.ROOT);
        UUID id = UUID.randomUUID();
        try {
            jdbc.update("INSERT INTO customers (id,email,password_hash,display_name) VALUES (?,?,?,?)",
                id, email, passwordEncoder.encode(request.password()), request.displayName().trim());
        } catch (DuplicateKeyException exception) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "An account with this email already exists");
        }
        response.addHeader(HttpHeaders.SET_COOKIE,
            sessionCookie("customer_token", jwtService.createCustomerToken(id)).toString());
        return ResponseEntity.status(HttpStatus.CREATED)
            .body(new Dtos.CustomerResponse(id, email, request.displayName().trim()));
    }

    @PostMapping("/customer/login")
    public ResponseEntity<Dtos.CustomerResponse> loginCustomer(
        @Valid @RequestBody Dtos.LoginRequest request, HttpServletResponse response) {
        String email = request.email().trim().toLowerCase(Locale.ROOT);
        var customers = jdbc.query(
            "SELECT id,email,password_hash,display_name FROM customers WHERE email=?",
            (result, row) -> new CustomerCredentials(
                UUID.fromString(result.getString("id")),
                result.getString("email"),
                result.getString("password_hash"),
                result.getString("display_name")),
            email);
        if (customers.isEmpty() || !passwordEncoder.matches(request.password(), customers.get(0).passwordHash())) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }
        CustomerCredentials customer = customers.get(0);
        response.addHeader(HttpHeaders.SET_COOKIE,
            sessionCookie("customer_token", jwtService.createCustomerToken(customer.id())).toString());
        return ResponseEntity.ok(new Dtos.CustomerResponse(customer.id(), customer.email(), customer.displayName()));
    }

    @PostMapping("/customer/logout")
    public ResponseEntity<Void> logoutCustomer(HttpServletResponse response) {
        response.addHeader(HttpHeaders.SET_COOKIE, sessionCookie("customer_token", "", 0).toString());
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/customer/me")
    public Dtos.CustomerResponse customerMe() {
        UUID id = UUID.fromString(org.springframework.security.core.context.SecurityContextHolder
            .getContext().getAuthentication().getName());
        var rows = jdbc.query(
            "SELECT id,email,display_name FROM customers WHERE id=?",
            (result, row) -> new Dtos.CustomerResponse(
                UUID.fromString(result.getString("id")), result.getString("email"),
                result.getString("display_name")),
            id);
        if (rows.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Customer session is no longer valid");
        }
        return rows.get(0);
    }

    private ResponseCookie sessionCookie(String name, String value) {
        return sessionCookie(name, value, 28800);
    }

    private ResponseCookie sessionCookie(String name, String value, long maxAgeSeconds) {
        return ResponseCookie.from(name, value)
            .httpOnly(true).secure(cookieSecure).sameSite("Lax").path("/").maxAge(maxAgeSeconds).build();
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

    private record AdminCredentials(UUID id, String email, String passwordHash, String displayName) {}
    private record CustomerCredentials(UUID id, String email, String passwordHash, String displayName) {}

    @PostMapping("/logout")
    public ResponseEntity<Void> logout(HttpServletResponse response) {
        response.addHeader(HttpHeaders.SET_COOKIE, sessionCookie("admin_token", "", 0).toString());
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/me")
    public Map<String, Object> me() {
        return Map.of("authenticated", true, "role", "admin");
    }
}
