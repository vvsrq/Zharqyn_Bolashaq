package kz.bolashaq.authservice.service;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import kz.bolashaq.authservice.dto.*;
import kz.bolashaq.authservice.dto.kafka.NotificationEvent;
import kz.bolashaq.authservice.dto.kafka.NotificationType;
import kz.bolashaq.authservice.entity.AuthProvider;
import kz.bolashaq.authservice.entity.Role;
import kz.bolashaq.authservice.entity.User;
import kz.bolashaq.authservice.exception.BusinessException;
import kz.bolashaq.authservice.repository.RoleRepository;
import kz.bolashaq.authservice.repository.UserRepository;
import kz.bolashaq.authservice.security.JwtService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.util.Set;
import java.util.concurrent.TimeUnit;

@Slf4j
@Service
@RequiredArgsConstructor
public class AuthService {

    private final UserRepository userRepository;
    private final RoleRepository roleRepository;
    private final PasswordEncoder passwordEncoder;
    private final StringRedisTemplate redisTemplate;
    private final KafkaTemplate<String, Object> kafkaTemplate;
    private final JwtService jwtService;
    private final ObjectMapper objectMapper;

    private static final String KAFKA_TOPIC = "notification-otp-topic";
    private static final String REDIS_PENDING_USER_PREFIX = "pending_user:";
    private static final String REDIS_OTP_COOLDOWN_PREFIX = "otp_cooldown:";
    private static final String REDIS_REFRESH_TOKEN_PREFIX = "refresh_token:";
    private static final String REDIS_CHANGE_PASS_OTP_PREFIX = "change_pass_otp:";
    private final com.google.api.client.googleapis.auth.oauth2.GoogleIdTokenVerifier googleVerifier;



    @Transactional(readOnly = true)
    public void registerLocalUser(RegisterRequest request) {
        log.info("Начало регистрации пользователя: {}", request.email());

        if (Boolean.TRUE.equals(redisTemplate.hasKey(REDIS_OTP_COOLDOWN_PREFIX + request.email()))) {
            log.warn("Блокировка спам-регистрации для: {}", request.email());
            throw new BusinessException("Письмо уже отправлено. Подождите 1 минуту перед повторной попыткой.");
        }

        if (userRepository.existsByEmail(request.email())) {
            throw new BusinessException("Email уже зарегистрирован!");
        }
        if (userRepository.existsByIin(request.iin())) {
            throw new BusinessException("Пользователь с таким ИИН уже существует!");
        }

        String otpCode = String.format("%06d", new SecureRandom().nextInt(1000000));

        PendingUser pendingUser = new PendingUser(
                request.email(),
                passwordEncoder.encode(request.password()),
                request.firstName(),
                request.lastName(),
                request.patronymic(),
                request.iin(),
                otpCode,
                0
        );

        try {
            String json = objectMapper.writeValueAsString(pendingUser);
            redisTemplate.opsForValue().set(REDIS_PENDING_USER_PREFIX + request.email(), json, 5, TimeUnit.MINUTES);

            redisTemplate.opsForValue().set(REDIS_OTP_COOLDOWN_PREFIX + request.email(), "lock", 1, TimeUnit.MINUTES);
        } catch (JsonProcessingException e) {
            log.error("Ошибка сериализации пользователя для Redis", e);
            throw new BusinessException("Внутренняя ошибка сервера при регистрации");
        }

        NotificationEvent event = new NotificationEvent(request.email(), otpCode, NotificationType.REGISTRATION);
        kafkaTemplate.send(KAFKA_TOPIC, event);

        log.info("Временный профиль сохранен. OTP отправлен в Kafka для {}", request.email());
    }

    @Transactional
    public AuthResponse verifyOtp(String email, String otpCode) {
        log.info("Проверка OTP для: {}", email);

        String key = REDIS_PENDING_USER_PREFIX + email;
        String json = redisTemplate.opsForValue().get(key);

        if (json == null) {
            throw new BusinessException("Код истек (прошло больше 5 минут) или не был запрошен");
        }

        try {
            PendingUser pendingUser = objectMapper.readValue(json, PendingUser.class);

            if (!pendingUser.otpCode().equals(otpCode)) {
                PendingUser updatedUser = pendingUser.withIncrementedAttempts();

                if (updatedUser.attempts() >= 3) {
                    redisTemplate.delete(key);
                    redisTemplate.delete(REDIS_OTP_COOLDOWN_PREFIX + email);
                    log.warn("Пользователь {} заблокирован за перебор OTP!", email);
                    throw new BusinessException("Слишком много неверных попыток. Зарегистрируйтесь заново.");
                } else {
                    Long expire = redisTemplate.getExpire(key, TimeUnit.SECONDS);
                    if (expire != null && expire > 0) {
                        redisTemplate.opsForValue().set(key, objectMapper.writeValueAsString(updatedUser), expire, TimeUnit.SECONDS);
                    }
                    throw new BusinessException("Неверный код! Осталось попыток: " + (3 - updatedUser.attempts()));
                }
            }

            Role userRole = roleRepository.findByName("ROLE_USER")
                    .orElseThrow(() -> new BusinessException("Роль ROLE_USER не найдена!"));

            User newUser = User.builder()
                    .email(pendingUser.email())
                    .password(pendingUser.hashedPassword())
                    .firstName(pendingUser.firstName())
                    .lastName(pendingUser.lastName())
                    .patronymic(pendingUser.patronymic())
                    .iin(pendingUser.iin())
                    .provider(AuthProvider.LOCAL)
                    .isActive(true)
                    .roles(Set.of(userRole))
                    .build();

            userRepository.save(newUser);

            redisTemplate.delete(key);
            redisTemplate.delete(REDIS_OTP_COOLDOWN_PREFIX + email);
            log.info("Пользователь {} успешно подтвердил почту и сохранен в БД!", email);

            String accessToken = jwtService.generateToken(newUser);
            String refreshToken = java.util.UUID.randomUUID().toString();

            redisTemplate.opsForValue().set(
                    REDIS_REFRESH_TOKEN_PREFIX + refreshToken,
                    newUser.getEmail(),
                    7, TimeUnit.DAYS
            );

            log.info("Автоматический вход после верификации для: {}", email);
            return new AuthResponse(accessToken, refreshToken);

        } catch (JsonProcessingException e) {
            log.error("Ошибка десериализации пользователя из Redis", e);
            throw new BusinessException("Ошибка при чтении данных регистрации");
        }
    }

    @Transactional(readOnly = true)
    public AuthResponse login(LoginRequest request) {
        log.info("Попытка входа: {}", request.email());

        User user = userRepository.findByEmail(request.email())
                .orElseThrow(() -> new BusinessException("Неверный email или пароль"));

        if (!passwordEncoder.matches(request.password(), user.getPassword())) {
            throw new BusinessException("Неверный email или пароль");
        }

        if (!user.getIsActive()) {
            throw new BusinessException("Аккаунт заблокирован или не активирован.");
        }

        String accessToken = jwtService.generateToken(user);

        String refreshToken = java.util.UUID.randomUUID().toString();

        redisTemplate.opsForValue().set(
                REDIS_REFRESH_TOKEN_PREFIX + refreshToken,
                user.getEmail(),
                7, TimeUnit.DAYS
        );

        log.info("Успешный вход: {}", request.email());

        return new AuthResponse(accessToken, refreshToken);
    }


    @Cacheable(value = "userProfile", key = "#email")
    @Transactional(readOnly = true)
    public UserProfileResponse getUserProfile(String email) {
        log.warn("Если ты видишь этот лог, значит кэша Redis не было для: {})", email);

        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new BusinessException("Пользователь не найден"));

        return new UserProfileResponse(
                user.getId(),
                user.getEmail(),
                user.getFirstName(),
                user.getLastName(),
                user.getIin()
        );
    }

    @Transactional(readOnly = true)
    public AuthResponse refreshToken(RefreshTokenRequest request) {
        String oldRefreshToken = request.refreshToken();
        String redisKey = REDIS_REFRESH_TOKEN_PREFIX + oldRefreshToken;

        String email = redisTemplate.opsForValue().get(redisKey);

        if (email == null) {
            throw new BusinessException("Refresh token недействителен или истек. Пожалуйста, авторизуйтесь заново.");
        }

        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new BusinessException("Пользователь не найден"));

        if (!user.getIsActive()) {
            redisTemplate.delete(redisKey);
            throw new BusinessException("Аккаунт деактивирован.");
        }

        redisTemplate.delete(redisKey);

        String newAccessToken = jwtService.generateToken(user);
        String newRefreshToken = java.util.UUID.randomUUID().toString();

        redisTemplate.opsForValue().set(
                REDIS_REFRESH_TOKEN_PREFIX + newRefreshToken,
                user.getEmail(),
                7, TimeUnit.DAYS
        );

        log.info("Токены успешно обновлены для: {}", email);

        return new AuthResponse(newAccessToken, newRefreshToken);
    }


    @Transactional
    public AuthResponse loginWithGoogle(GoogleLoginRequest request) {
        try {
            com.google.api.client.googleapis.auth.oauth2.GoogleIdToken idToken =
                    googleVerifier.verify(request.idToken());

            if (idToken == null) {
                throw new BusinessException("Недействительный токен Google");
            }

            com.google.api.client.googleapis.auth.oauth2.GoogleIdToken.Payload payload = idToken.getPayload();
            String email = payload.getEmail();
            String firstName = (String) payload.get("given_name");
            String lastName = (String) payload.get("family_name");

            User user = userRepository.findByEmail(email).orElseGet(() -> {
                log.info("Регистрация нового пользователя через Google: {}", email);

                Role userRole = roleRepository.findByName("ROLE_USER")
                        .orElseThrow(() -> new BusinessException("Роль ROLE_USER не найдена!"));

                User newUser = User.builder()
                        .email(email)
                        .firstName(firstName)
                        .lastName(lastName != null ? lastName : "")
                        .provider(AuthProvider.GOOGLE)
                        .isActive(true)
                        .roles(Set.of(userRole))
                        .build();

                return userRepository.save(newUser);
            });

            if (!user.getIsActive()) {
                throw new BusinessException("Аккаунт деактивирован.");
            }

            String accessToken = jwtService.generateToken(user);
            String refreshToken = java.util.UUID.randomUUID().toString();

            redisTemplate.opsForValue().set(
                    REDIS_REFRESH_TOKEN_PREFIX + refreshToken,
                    user.getEmail(),
                    7, TimeUnit.DAYS
            );

            log.info("Успешный вход через Google для: {}", email);
            return new AuthResponse(accessToken, refreshToken);

        } catch (Exception e) {
            log.error("Ошибка при авторизации через Google: {}", e.getMessage());
            throw new BusinessException("Ошибка авторизации через Google. Попробуйте еще раз.");
        }
    }

    @Transactional(readOnly = true)
    public void requestPasswordChangeOtp(String email) {
        log.info("Запрос OTP для смены пароля: {}", email);

        if (Boolean.TRUE.equals(redisTemplate.hasKey(REDIS_OTP_COOLDOWN_PREFIX + email))) {
            throw new BusinessException("Письмо уже отправлено. Подождите 1 минуту перед повторной попыткой.");
        }

        userRepository.findByEmail(email)
                .orElseThrow(() -> new BusinessException("Пользователь не найден"));

        String otpCode = String.format("%06d", new SecureRandom().nextInt(1000000));

        redisTemplate.opsForValue().set(REDIS_CHANGE_PASS_OTP_PREFIX + email, otpCode, 5, TimeUnit.MINUTES);
        redisTemplate.opsForValue().set(REDIS_OTP_COOLDOWN_PREFIX + email, "lock", 1, TimeUnit.MINUTES);

        NotificationEvent event = new NotificationEvent(email, otpCode, NotificationType.PASSWORD_RESET);
        kafkaTemplate.send(KAFKA_TOPIC, event);

        log.info("OTP для смены пароля сохранен и отправлен в Kafka для {}", email);
    }

    @Transactional
    public void confirmPasswordChange(String email, ChangePasswordRequest request) {
        log.info("Подтверждение смены пароля для: {}", email);

        String key = REDIS_CHANGE_PASS_OTP_PREFIX + email;
        String savedOtp = redisTemplate.opsForValue().get(key);

        if (savedOtp == null) {
            throw new BusinessException("Код истек (прошло больше 5 минут) или не был запрошен.");
        }

        if (!savedOtp.equals(request.otpCode())) {
            throw new BusinessException("Неверный код подтверждения!");
        }

        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new BusinessException("Пользователь не найден"));

        user.setPassword(passwordEncoder.encode(request.newPassword()));
        userRepository.save(user);

        redisTemplate.delete(key);
        redisTemplate.delete(REDIS_OTP_COOLDOWN_PREFIX + email);

        log.info("Пароль успешно изменен для: {}", email);
    }


    @Transactional
    public void logout(LogoutRequest request) {
        log.info("Запрос на выход (Logout). Удаление refresh токена...");

        String redisKey = REDIS_REFRESH_TOKEN_PREFIX + request.refreshToken();

        Boolean hasKey = redisTemplate.hasKey(redisKey);

        if (Boolean.TRUE.equals(hasKey)) {
            redisTemplate.delete(redisKey);
            log.info("Refresh token успешно удален из Redis.");
        } else {
            log.warn("Попытка логаута с несуществующим или уже удаленным refresh токеном.");
        }
    }


}