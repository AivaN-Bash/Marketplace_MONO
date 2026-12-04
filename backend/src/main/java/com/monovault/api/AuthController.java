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
    private final boolean cookieSecure;
    private final JdbcTemplate jdbc;
    private final PasswordEncoder passwordEncoder;

    public AuthController(JwtService jwtService,
                          @Value("${app.demo-admin.enabled:true}") boolean demoEnabled,
                          @Value("${app.demo-admin.email:admin@monovault.local}") String demoEmail,
                          @Value("${app.demo-admin.password:admin123}") String demoPassword,
                          JdbcTemplate jdbc,
                          PasswordEncoder passwordEncoder,
                          @Value("${app.cookie-secure:false}") boolean cookieSecure) {
        this.jwtService = jwtService;
        this.demoEnabled = demoEnabled;
        this.demoEmail = demoEmail;
        this.demoPassword = demoPassword;
        this.jdbc = jdbc;
        this.passwordEncoder = passwordEncoder;
        this.cookieSecure = cookieSecure;
    }

    @PostMapping("/login")
    public ResponseEntity<Dtos.LoginResponse> login(@Valid @RequestBody Dtos.LoginRequest request,
                                                    HttpServletResponse response) {
        UUID id;
        if (demoEnabled && demoEmail.equalsIgnoreCase(request.email()) && demoPassword.equals(request.password())) {
            id = UUID.randomUUID();
        } else {
            try {
                var row = jdbc.queryForMap("SELECT id,password_hash,display_name FROM admins WHERE email=?", request.email());
                id = UUID.fromString(String.valueOf(row.get("id")));
                String hash = String.valueOf(row.get("password_hash"));
                if (!passwordEncoder.matches(request.password(), hash)) {
                    return ResponseEntity.status(401).build();
                }
            } catch (Exception ignored) {
                return ResponseEntity.status(401).build();
            }
        }
        String token = jwtService.createToken(id);
        ResponseCookie cookie = ResponseCookie.from("admin_token", token)
            .httpOnly(true).secure(cookieSecure).sameSite("Lax").path("/").maxAge(28800).build();
        response.setHeader(HttpHeaders.SET_COOKIE, cookie.toString());
        return ResponseEntity.ok(new Dtos.LoginResponse(id, request.email(), "Alex"));
    }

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
