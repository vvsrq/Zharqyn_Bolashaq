package kz.bolashaq.authservice.grpc;

import io.grpc.stub.StreamObserver;
import kz.bolashaq.authservice.entity.User;
import kz.bolashaq.authservice.repository.UserRepository;
import kz.bolashaq.authservice.security.JwtService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import net.devh.boot.grpc.server.service.GrpcService;

@Slf4j
@GrpcService
@RequiredArgsConstructor
public class AuthGrpcService extends AuthServiceGrpcGrpc.AuthServiceGrpcImplBase {

    private final JwtService jwtService;
    private final UserRepository userRepository;

    @Override
    public void validateToken(ValidateTokenRequest request, StreamObserver<ValidateTokenResponse> responseObserver) {
        String token = request.getToken();
        ValidateTokenResponse.Builder responseBuilder = ValidateTokenResponse.newBuilder();

        try {
            if (jwtService.isTokenValid(token)) {
                String email = jwtService.extractEmail(token);

                User user = userRepository.findByEmail(email).orElse(null);

                if (user != null && user.getIsActive()) {
                    responseBuilder.setIsValid(true)
                            .setEmail(email)
                            .setUserId(user.getId().toString())
                            .addAllRoles(jwtService.extractRoles(token));
                    log.debug("gRPC: Токен валиден для {}", email);
                } else {
                    responseBuilder.setIsValid(false)
                            .setErrorMessage("Аккаунт заблокирован или не найден");
                }
            } else {
                responseBuilder.setIsValid(false)
                        .setErrorMessage("Невалидный или истекший токен");
            }
        } catch (Exception e) {
            log.error("gRPC Ошибка проверки токена", e);
            responseBuilder.setIsValid(false).setErrorMessage("Ошибка обработки токена");
        }

        responseObserver.onNext(responseBuilder.build());
        responseObserver.onCompleted();
    }
}