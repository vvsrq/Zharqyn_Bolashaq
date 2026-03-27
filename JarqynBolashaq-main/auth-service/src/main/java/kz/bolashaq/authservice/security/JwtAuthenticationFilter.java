package kz.bolashaq.authservice.security;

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

        String gatewayUserEmail = request.getHeader("X-User-Email");
        String gatewayUserRoles = request.getHeader("X-User-Roles");
        String incomingSecret = request.getHeader("X-Internal-Secret");
        if (gatewayUserEmail != null || incomingSecret != null) {
            log.info("--- ПРОВЕРКА ЗАГОЛОВКОВ ОТ GATEWAY ---");
            log.info("X-User-Email: {}", gatewayUserEmail);
            log.info("X-User-Roles: {}", gatewayUserRoles);
            log.info("Ожидаемый секрет: {}", internalSecret);
            log.info("Пришедший секрет: {}", incomingSecret);
            log.info("---------------------------------------");
        }

        if (gatewayUserEmail != null && gatewayUserRoles != null) {
            if (internalSecret.equals(incomingSecret)) {
                List<SimpleGrantedAuthority> authorities = java.util.Arrays.stream(gatewayUserRoles.split(","))
                        .map(role -> new SimpleGrantedAuthority(role.trim()))
                        .toList();

                UsernamePasswordAuthenticationToken authToken = new UsernamePasswordAuthenticationToken(
                        gatewayUserEmail, null, authorities
                );
                SecurityContextHolder.getContext().setAuthentication(authToken);

                log.info("Успешная внутренняя авторизация для: {}", gatewayUserEmail);
                filterChain.doFilter(request, response);
                return;
            } else {
                log.error("Неверный ключ доступа");
                response.sendError(HttpServletResponse.SC_FORBIDDEN, "Неверный внутренний секретный ключ");
                return;
            }
        }

        final String authHeader = request.getHeader("Authorization");
        if (authHeader == null || !authHeader.startsWith("Bearer ")) {
            filterChain.doFilter(request, response);
            return;
        }

        String jwt = authHeader.substring(7);

        if (jwtService.isTokenValid(jwt) && SecurityContextHolder.getContext().getAuthentication() == null) {
            Claims claims = jwtService.extractAllClaims(jwt);
            String userEmail = claims.getSubject();
            List<String> roles = claims.get("roles", List.class);

            var authorities = roles.stream()
                    .map(SimpleGrantedAuthority::new)
                    .toList();

            UsernamePasswordAuthenticationToken authToken = new UsernamePasswordAuthenticationToken(
                    userEmail, null, authorities
            );
            SecurityContextHolder.getContext().setAuthentication(authToken);
            log.info("Успешная авторизация по JWT  для: {}", userEmail);
        }

        filterChain.doFilter(request, response);
    }
}