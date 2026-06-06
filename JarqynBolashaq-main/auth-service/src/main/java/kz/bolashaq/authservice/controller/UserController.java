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
    public ResponseEntity<ApiResponse> requestPasswordChangeOtp(@Valid @RequestBody EmailRequest request) {
        
        authService.requestPasswordChangeOtp(request.email());
        
        return ResponseEntity.ok(new ApiResponse("ok", "Код для смены пароля отправлен на почту."));
    }

    @PostMapping("/password/confirm")
    public ResponseEntity<ApiResponse> confirmPasswordChange(@Valid @RequestBody ChangePasswordRequest request) {

        authService.confirmPasswordChange(request.email(), request);
        
        return ResponseEntity.ok(new ApiResponse("ok", "Пароль успешно изменен!"));
    }
}