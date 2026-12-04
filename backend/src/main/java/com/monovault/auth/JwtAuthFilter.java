package com.monovault.auth;

import io.jsonwebtoken.Claims;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.List;

@Component
public class JwtAuthFilter extends OncePerRequestFilter {
    private final JwtService jwtService;

    public JwtAuthFilter(JwtService jwtService) {
        this.jwtService = jwtService;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
        throws ServletException, IOException {
        String path = request.getRequestURI();
        String expectedRole = path.startsWith("/api/admin/") || path.equals("/api/auth/me") ||
            path.equals("/api/auth/logout")
            ? "admin"
            : path.startsWith("/api/auth/customer/") ? "customer" : null;
        if (request.getCookies() != null) {
            for (Cookie cookie : request.getCookies()) {
                String role = switch (cookie.getName()) {
                    case "admin_token" -> "admin";
                    case "customer_token" -> "customer";
                    default -> null;
                };
                if (role != null && (expectedRole == null || role.equals(expectedRole))) {
                    try {
                        Claims claims = jwtService.parse(cookie.getValue());
                        if (role.equals(claims.get("role", String.class))) {
                            var auth = new UsernamePasswordAuthenticationToken(
                                claims.getSubject(), null,
                                List.of(new SimpleGrantedAuthority("ROLE_" + role.toUpperCase())));
                            SecurityContextHolder.getContext().setAuthentication(auth);
                        } else {
                            SecurityContextHolder.clearContext();
                        }
                    } catch (Exception ignored) {
                        SecurityContextHolder.clearContext();
                    }
                }
            }
        }
        chain.doFilter(request, response);
    }
}
