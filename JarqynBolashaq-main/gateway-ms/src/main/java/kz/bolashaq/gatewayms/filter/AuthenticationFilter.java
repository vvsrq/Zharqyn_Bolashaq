package kz.bolashaq.gatewayms.filter;

import kz.bolashaq.gatewayms.grpc.GrpcAuthClient;
import kz.bolashaq.gatewayms.validator.RouteValidator;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.cloud.gateway.filter.GatewayFilterChain;
import org.springframework.cloud.gateway.filter.GlobalFilter;
import org.springframework.core.Ordered;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.server.reactive.ServerHttpRequest;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ServerWebExchange;
import reactor.core.publisher.Mono;
import reactor.core.scheduler.Schedulers;

@Slf4j
@Component
@RequiredArgsConstructor
public class AuthenticationFilter implements GlobalFilter, Ordered {

    private final RouteValidator validator;
    private final GrpcAuthClient grpcAuthClient;

    @Value("${app.internal-secret:secret000}")
    private String internalSecret;

    @Override
    public Mono<Void> filter(ServerWebExchange exchange, GatewayFilterChain chain) {
        ServerHttpRequest request = exchange.getRequest();

        if (!validator.isSecured.test(request)) {
            return chain.filter(exchange);
        }

        if (!request.getHeaders().containsKey(HttpHeaders.AUTHORIZATION)) {
            log.warn("Отсутствует Authorization header");
            return this.onError(exchange, "Отсутствует токен авторизации", HttpStatus.UNAUTHORIZED);
        }

        String authHeader = request.getHeaders().getFirst(HttpHeaders.AUTHORIZATION);
        if (authHeader == null || !authHeader.startsWith("Bearer ")) {
            return this.onError(exchange, "Неверный формат токена", HttpStatus.UNAUTHORIZED);
        }

        String token = authHeader.substring(7);

        return Mono.fromCallable(() -> grpcAuthClient.validateToken(token))
                .subscribeOn(Schedulers.boundedElastic())
                .flatMap(response -> {
                    if (!response.getIsValid()) {
                        log.warn("Токен недействителен: {}", response.getErrorMessage());
                        return this.onError(exchange, response.getErrorMessage(), HttpStatus.UNAUTHORIZED);
                    }

                    ServerHttpRequest modifiedRequest = exchange.getRequest().mutate()
                            .header("X-User-Id", response.getUserId())
                            .header("X-User-Email", response.getEmail())
                            .header("X-User-Roles", String.join(",", response.getRolesList()))
                            .header("X-Internal-Secret", internalSecret)
                            // ИСПРАВЛЕНО: Явно указали имя переменной httpHeaders
                            .headers(httpHeaders -> httpHeaders.remove(HttpHeaders.AUTHORIZATION))
                            .build();

                    log.debug("Успешная авторизация для: {}", response.getEmail());

                    return chain.filter(exchange.mutate().request(modifiedRequest).build());
                })
                .onErrorResume(e -> {
                    log.error("Ошибка при вызове gRPC Auth-Service: {}", e.getMessage());
                    return this.onError(exchange, "Сервис авторизации временно недоступен", HttpStatus.INTERNAL_SERVER_ERROR);
                });
    }

    private Mono<Void> onError(ServerWebExchange exchange, String err, HttpStatus httpStatus) {
        exchange.getResponse().setStatusCode(httpStatus);
        return exchange.getResponse().setComplete();
    }

    @Override
    public int getOrder() {
        return -1;
    }
}