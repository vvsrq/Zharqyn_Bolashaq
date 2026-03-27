package kz.bolashaq.applicationservice.security;

import io.jsonwebtoken.Claims;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.lang.NonNull;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.Arrays;
import java.util.List;

@Slf4j
@Component
@RequiredArgsConstructor
public class JwtAuthenticationFilter extends OncePerRequestFilter {

    private final JwtService jwtService;

    @Value("${app.internal-secret:}")
    private String internalSecret;

    @Override
    @SuppressWarnings("unchecked")
    protected void doFilterInternal(
            @NonNull HttpServletRequest request,
            @NonNull HttpServletResponse response,
            @NonNull FilterChain filterChain
    ) throws ServletException, IOException {

        // Путь от gateway: заголовки X-User-Id, X-User-Email, X-User-Roles, X-Internal-Secret
        String userId = request.getHeader("X-User-Id");
        String userEmail = request.getHeader("X-User-Email");
        String userRoles = request.getHeader("X-User-Roles");
        String incomingSecret = request.getHeader("X-Internal-Secret");

        if (userId != null && userEmail != null && incomingSecret != null) {
            if (internalSecret.equals(incomingSecret)) {
                List<SimpleGrantedAuthority> authorities = Arrays.stream(userRoles != null ? userRoles.split(",") : new String[0])
                        .map(role -> new SimpleGrantedAuthority(role.trim()))
                        .toList();

                // principal = userId (UUID), details = email
                UsernamePasswordAuthenticationToken authToken =
                        new UsernamePasswordAuthenticationToken(userId, userEmail, authorities);
                SecurityContextHolder.getContext().setAuthentication(authToken);
                log.debug("Gateway auth: userId={}", userId);
            } else {
                log.error("Неверный X-Internal-Secret");
                response.sendError(HttpServletResponse.SC_FORBIDDEN, "Неверный внутренний ключ");
                return;
            }
            filterChain.doFilter(request, response);
            return;
        }

        // Прямой доступ через JWT (для разработки / Swagger)
        String authHeader = request.getHeader("Authorization");
        if (authHeader == null || !authHeader.startsWith("Bearer ")) {
            filterChain.doFilter(request, response);
            return;
        }

        String jwt = authHeader.substring(7);
        if (jwtService.isTokenValid(jwt) && SecurityContextHolder.getContext().getAuthentication() == null) {
            Claims claims = jwtService.extractAllClaims(jwt);
            String jwtUserId = claims.get("id", String.class);
            String jwtEmail = claims.getSubject();
            List<String> roles = claims.get("roles", List.class);

            List<SimpleGrantedAuthority> authorities = roles == null ? List.of() :
                    roles.stream().map(SimpleGrantedAuthority::new).toList();

            UsernamePasswordAuthenticationToken authToken =
                    new UsernamePasswordAuthenticationToken(jwtUserId, jwtEmail, authorities);
            SecurityContextHolder.getContext().setAuthentication(authToken);
            log.debug("JWT auth: userId={}", jwtUserId);
        }

        filterChain.doFilter(request, response);
    }
}
