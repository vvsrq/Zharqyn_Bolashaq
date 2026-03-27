package kz.bolashaq.notificationservice.service;

import jakarta.mail.MessagingException;
import jakarta.mail.internet.MimeMessage;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Service;

@Slf4j
@Service
@RequiredArgsConstructor
public class EmailService {

    private final JavaMailSender mailSender;

    @Value("${spring.mail.username}")
    private String fromEmail;

    public void sendOtpEmail(String to, String otpCode, kz.bolashaq.notificationservice.dto.NotificationType type) {
        try {
            MimeMessage message = mailSender.createMimeMessage();
            MimeMessageHelper helper = new MimeMessageHelper(message, true, "UTF-8");

            helper.setFrom(fromEmail);
            helper.setTo(to);

            String subject;
            String title;
            String actionText;

            switch (type) {
                case PASSWORD_RESET -> {
                    subject = "Смена пароля | Программа Болашак";
                    title = "Смена пароля";
                    actionText = "Ваш код для подтверждения смены пароля:";
                }
                case REGISTRATION -> {
                    subject = "Активация аккаунта | Программа Болашак";
                    title = "Добро пожаловать в систему Болашак!";
                    actionText = "Ваш код для активации аккаунта:";
                }
                default -> {
                    subject = "Код подтверждения | Программа Болашак";
                    title = "Уведомление";
                    actionText = "Ваш код подтверждения:";
                }
            }

            helper.setSubject(subject);

            String htmlContent = String.format(
                    "<div style='font-family: Arial, sans-serif; padding: 20px; text-align: center;'>" +
                            "<h2>%s</h2>" +
                            "<p>%s</p>" +
                            "<h1 style='color: #0047AB; letter-spacing: 5px;'>%s</h1>" +
                            "<p>Код действителен в течение 5 минут. Никому его не сообщайте.</p>" +
                            "</div>", title, actionText, otpCode);

            helper.setText(htmlContent, true);
            mailSender.send(message);

            log.info("Успешно отправлено письмо ({}) на {}", type, maskEmail(to));

        } catch (MessagingException e) {
            log.error("Ошибка при отправке письма на {}: {}", maskEmail(to), e.getMessage());
            throw new RuntimeException("Не удалось отправить email. Kafka сделает retry.", e);
        }
    }

    private String maskEmail(String email) {
        if (email == null || !email.contains("@")) return "invalid-email";
        int atIndex = email.indexOf("@");
        if (atIndex <= 2) return "...@" + email.substring(atIndex + 1);
        return email.substring(0, 2) + "***" + email.substring(atIndex - 2);
    }
}