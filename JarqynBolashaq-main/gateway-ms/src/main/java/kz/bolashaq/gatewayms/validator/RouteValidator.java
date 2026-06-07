package kz.bolashaq.gatewayms.validator;

import org.springframework.http.server.reactive.ServerHttpRequest;
import org.springframework.stereotype.Component;
import org.springframework.util.AntPathMatcher;

import java.util.List;
import java.util.function.Predicate;

@Component
    public class RouteValidator {

    private final AntPathMatcher pathMatcher = new AntPathMatcher();

    public static final List<String> openApiEndpoints = List.of(
            "/api/v1/auth/**",
            "/api/v1/catalog/**",
            "/api/v1/public/**",
            // Публичные эндпоинты сброса пароля — пользователь не авторизован
            "/api/v1/users/password/request-otp",
            "/api/v1/users/password/confirm",
            // Internal endpoints защищены X-Internal-Secret на уровне сервиса —
            // JWT здесь не требуется (например telegram link consume для бота).
            "/api/v1/internal/**",
            "/v3/api-docs/**",
            "/swagger-ui/**",
            "/swagger-ui.html",
            "/webjars/**"
    );

    public Predicate<ServerHttpRequest> isSecured =
            request -> openApiEndpoints
                    .stream()
                    .noneMatch(uri -> pathMatcher.match(uri, request.getURI().getPath()));
}