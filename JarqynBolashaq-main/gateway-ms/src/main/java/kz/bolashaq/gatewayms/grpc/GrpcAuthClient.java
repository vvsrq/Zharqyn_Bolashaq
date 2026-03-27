package kz.bolashaq.gatewayms.grpc;

import kz.bolashaq.authservice.grpc.AuthServiceGrpcGrpc;
import kz.bolashaq.authservice.grpc.ValidateTokenRequest;
import kz.bolashaq.authservice.grpc.ValidateTokenResponse;
import net.devh.boot.grpc.client.inject.GrpcClient;
import org.springframework.stereotype.Service;

@Service
public class GrpcAuthClient {

    @GrpcClient("auth-service-grpc")
    private AuthServiceGrpcGrpc.AuthServiceGrpcBlockingStub authServiceBlockingStub;

    public ValidateTokenResponse validateToken(String token) {
        ValidateTokenRequest request = ValidateTokenRequest.newBuilder()
                .setToken(token)
                .build();
        return authServiceBlockingStub.validateToken(request);
    }
}