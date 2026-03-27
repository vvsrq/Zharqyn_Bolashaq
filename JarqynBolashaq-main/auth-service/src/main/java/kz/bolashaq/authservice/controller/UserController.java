package kz.bolashaq.authservice.controller;

import jakarta.validation.Valid;
import kz.bolashaq.authservice.dto.ApiResponse;
import kz.bolashaq.authservice.dto.ChangePasswordRequest;
import kz.bolashaq.authservice.dto.UserProfileResponse;
import kz.bolashaq.authservice.service.AuthService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.security.Principal;

@RestController
@RequestMapping("/api/v1/users")
@RequiredArgsConstructor
public class UserController {

    private final AuthService authService;

    @GetMapping("/me")
    public ResponseEntity<UserProfileResponse> getMyProfile(Principal principal) {
        String email = principal.getName();
        return ResponseEntity.ok(authService.getUserProfile(email));
    }

    @PostMapping("/password/request-otp")
    public ResponseEntity<ApiResponse> requestPasswordChangeOtp(Principal principal) {
        String email = principal.getName();
        authService.requestPasswordChangeOtp(email);
        return ResponseEntity.ok(new ApiResponse("ok", "Код для смены пароля отправлен на почту."));
    }

    @PostMapping("/password/confirm")
    public ResponseEntity<ApiResponse> confirmPasswordChange(
            Principal principal,
            @Valid @RequestBody ChangePasswordRequest request) {

        String email = principal.getName();
        authService.confirmPasswordChange(email, request);
        return ResponseEntity.ok(new ApiResponse("ok", "Пароль успешно изменен!"));
    }
}