package kz.bolashaq.notificationservice.service;

import jakarta.mail.MessagingException;
import jakarta.mail.internet.MimeMessage;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.MailException;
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

        String html = String.format(
                "<div style='font-family: Arial, sans-serif; padding: 20px; text-align: center;'>" +
                        "<h2>%s</h2>" +
                        "<p>%s</p>" +
                        "<h1 style='color: #0047AB; letter-spacing: 5px;'>%s</h1>" +
                        "<p>Код действителен в течение 5 минут. Никому его не сообщайте.</p>" +
                        "</div>", title, actionText, otpCode);

        sendHtml(to, subject, html, "OTP " + type, true);
    }

    public void sendApplicationSubmitted(String to) {
        String html = renderSimple(
                "Заявка получена",
                "Ваша заявка на грант успешно отправлена и принята в обработку. " +
                        "Мы напишем, как только статус изменится.");
        sendHtml(to, "Заявка получена | Программа Болашак", html, "SUBMITTED", false);
    }

    public void sendFinalDecision(String to, String finalStatus, String comment) {
        String header = switch (safe(finalStatus)) {
            case "APPROVED" -> "Поздравляем — заявка одобрена!";
            case "REJECTED" -> "Решение по вашей заявке";
            default -> "Статус заявки обновлён";
        };
        String body = "APPROVED".equals(finalStatus)
                ? "Ваша заявка одобрена. Дальнейшие шаги по оформлению гранта мы пришлём отдельным письмом."
                : "По итогам рассмотрения вашей заявки принято решение: <b>" + safe(finalStatus) + "</b>." +
                  (comment != null && !comment.isBlank()
                          ? "<br/><br/><i>Комментарий: " + escape(comment) + "</i>"
                          : "");

        sendHtml(to, "Решение по заявке | Программа Болашак",
                renderSimple(header, body), "FINAL_DECISION", false);
    }

    public void sendDocumentRejected(String to, String comment) {
        String body = "Один из ваших документов был отклонён проверяющим. Зайдите в личный кабинет, " +
                "посмотрите комментарий и загрузите исправленную версию." +
                (comment != null && !comment.isBlank()
                        ? "<br/><br/><i>Комментарий: " + escape(comment) + "</i>"
                        : "");
        sendHtml(to, "Документ требует исправления | Программа Болашак",
                renderSimple("Документ отклонён", body), "DOCUMENT_REJECTED", false);
    }

    public void sendWaitingDocuments(String to, String comment) {
        String body = "По вашей заявке требуется дополнительная информация или документы." +
                (comment != null && !comment.isBlank()
                        ? "<br/><br/><i>Что нужно: " + escape(comment) + "</i>"
                        : "");
        sendHtml(to, "Запрос дополнительной информации | Программа Болашак",
                renderSimple("Нужны документы", body), "WAITING_DOCUMENTS", false);
    }

    public void sendStatusChanged(String to, String fromStatus, String toStatus, String comment) {
        String header = switch (safe(toStatus)) {
            case "APPROVED" -> "Заявка одобрена!";
            case "REJECTED" -> "Заявка отклонена";
            case "UNDER_REVIEW" -> "Заявка на рассмотрении";
            case "WAITING_DOCUMENTS" -> "Требуются документы";
            default -> "Статус заявки изменён";
        };
        String body = "Статус вашей заявки изменён"
                + (fromStatus != null && !fromStatus.isBlank()
                   ? " с <b>" + escape(fromStatus) + "</b>" : "")
                + " на <b>" + escape(safe(toStatus)) + "</b>."
                + (comment != null && !comment.isBlank()
                   ? "<br/><br/><i>Комментарий: " + escape(comment) + "</i>" : "");

        sendHtml(to, "Статус заявки изменён | Программа Болашак",
                renderSimple(header, body), "STATUS_CHANGED", false);
    }

    public void sendAiAnalysisReady(String to, String tier) {
        String tierLabel = tier != null && !tier.isBlank() ? tier : "—";
        String body = "Автоматический AI-анализ вашей заявки завершён."
                + "<br/><br/>Итоговая оценка системы: <b>" + escape(tierLabel) + "</b>."
                + "<br/>Ревьюер ознакомится с результатами при рассмотрении вашей заявки.";

        sendHtml(to, "AI-анализ завершён | Программа Болашак",
                renderSimple("AI-анализ завершён", body), "AI_ANALYSIS_COMPLETED", false);
    }

    // ─── helpers ─────────────────────────────────────────────────────────────

    private String renderSimple(String header, String bodyHtml) {
        return "<div style='font-family: Arial, sans-serif; padding: 20px; max-width: 560px; margin: 0 auto;'>" +
                "<h2 style='color: #0047AB;'>" + escape(header) + "</h2>" +
                "<p style='font-size: 15px; line-height: 1.5;'>" + bodyHtml + "</p>" +
                "<hr style='border: none; border-top: 1px solid #eee; margin: 20px 0;'/>" +
                "<p style='color: #888; font-size: 12px;'>Это автоматическое уведомление платформы " +
                "<b>Жарқын Болашақ</b>. Не отвечайте на это письмо.</p>" +
                "</div>";
    }

    private void sendHtml(String to, String subject, String html, String tag, boolean retryOnSmtpFail) {
        try {
            MimeMessage message = mailSender.createMimeMessage();
            MimeMessageHelper helper = new MimeMessageHelper(message, true, "UTF-8");
            helper.setFrom(fromEmail);
            helper.setTo(to);
            helper.setSubject(subject);
            helper.setText(html, true);
            mailSender.send(message);
            log.info("Письмо [{}] отправлено на {}", tag, maskEmail(to));
        } catch (MessagingException | MailException e) {
            if (retryOnSmtpFail) {
                log.error("Ошибка SMTP [{}] на {}: {}", tag, maskEmail(to), e.getMessage());
                throw new RuntimeException("Не удалось отправить email. Kafka сделает retry.", e);
            } else {
                log.warn("Не удалось отправить [{}] на {}: {}. Письмо пропущено.",
                        tag, maskEmail(to), e.getMessage());
            }
        }
    }

    private String safe(String s) {
        return s == null ? "" : s;
    }

    private String escape(String raw) {
        if (raw == null) return "";
        return raw.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;");
    }

    private String maskEmail(String email) {
        if (email == null || !email.contains("@")) return "invalid-email";
        int atIndex = email.indexOf("@");
        if (atIndex <= 2) return "...@" + email.substring(atIndex + 1);
        return email.substring(0, 2) + "***" + email.substring(atIndex - 2);
    }
}
