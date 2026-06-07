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

    @Value("${app.mail.from}")
    private String fromEmail;

    private record TrilingualText(String kk, String ru, String en) {}

    public void sendOtpEmail(String to, String otpCode, kz.bolashaq.notificationservice.dto.NotificationType type) {
        TrilingualText titles;
        TrilingualText texts;

        switch (type) {
            case PASSWORD_RESET -> {
                titles = new TrilingualText("Құпиясөзді өзгерту", "Смена пароля", "Password Reset");
                texts = new TrilingualText(
                        "Құпиясөзді өзгертуді растау коды:",
                        "Ваш код для подтверждения смены пароля:",
                        "Your password reset confirmation code is:"
                );
            }
            case REGISTRATION -> {
                titles = new TrilingualText("Жүйеге қош келдіңіз!", "Добро пожаловать в систему!", "Welcome to the system!");
                texts = new TrilingualText(
                        "Аккаунтты іске қосу коды:",
                        "Ваш код для активации аккаунта:",
                        "Your account activation code is:"
                );
            }
            default -> {
                titles = new TrilingualText("Хабарлама", "Уведомление", "Notification");
                texts = new TrilingualText("Растау коды:", "Код подтверждения:", "Confirmation code:");
            }
        }

        String html = buildTrilingualHtml(titles, texts, otpCode, null);
        sendHtml(to, "Жарқын Болашақ | Растау / Подтверждение / Confirmation", html, "OTP " + type, true);
    }

    public void sendApplicationSubmitted(String to) {
        TrilingualText titles = new TrilingualText("Өтінім қабылданды", "Заявка получена", "Application Received");
        TrilingualText texts = new TrilingualText(
                "Грантқа өтініміңіз сәтті жіберілді және өңдеуге қабылданды. Мәртебесі өзгерген кезде сізге хабарлаймыз.",
                "Ваша заявка на грант успешно отправлена и принята в обработку. Мы напишем, как только статус изменится.",
                "Your grant application has been successfully submitted and is being processed. We will notify you when the status changes."
        );

        sendHtml(to, "Жарқын Болашақ | Өтінім / Заявка / Application", buildTrilingualHtml(titles, texts, null, null), "SUBMITTED", false);
    }

    public void sendFinalDecision(String to, String finalStatus, String comment) {
        TrilingualText statuses = translateStatus(finalStatus);
        
        TrilingualText titles;
        TrilingualText texts;

        if ("APPROVED".equals(finalStatus)) {
            titles = new TrilingualText("Құттықтаймыз — өтінім мақұлданды!", "Поздравляем — заявка одобрена!", "Congratulations — application approved!");
            texts = new TrilingualText(
                    "Сіздің өтініміңіз мақұлданды. Грантты рәсімдеу бойынша келесі қадамдарды жеке хатпен жібереміз.",
                    "Ваша заявка одобрена. Дальнейшие шаги по оформлению гранта мы пришлём отдельным письмом.",
                    "Your application has been approved. Further steps for processing the grant will be sent in a separate email."
            );
        } else {
            titles = new TrilingualText("Өтінім бойынша шешім", "Решение по вашей заявке", "Decision on your application");
            texts = new TrilingualText(
                    "Сіздің өтініміңізді қарау қорытындысы бойынша шешім қабылданды: <b>" + statuses.kk() + "</b>.",
                    "По итогам рассмотрения вашей заявки принято решение: <b>" + statuses.ru() + "</b>.",
                    "Based on the review of your application, a decision has been made: <b>" + statuses.en() + "</b>."
            );
        }

        sendHtml(to, "Жарқын Болашақ | Шешім / Решение / Decision", buildTrilingualHtml(titles, texts, null, comment), "FINAL_DECISION", false);
    }

    public void sendDocumentRejected(String to, String comment) {
        TrilingualText titles = new TrilingualText("Құжат қабылданбады", "Документ отклонён", "Document Rejected");
        TrilingualText texts = new TrilingualText(
                "Тексеруші құжаттарыңыздың бірін қабылдамады. Жеке кабинетке кіріп, түсініктемені оқып, түзетілген нұсқасын жүктеңіз.",
                "Один из ваших документов был отклонён проверяющим. Зайдите в личный кабинет, посмотрите комментарий и загрузите исправленную версию.",
                "One of your documents was rejected by the reviewer. Please log in to your account, read the comment, and upload the corrected version."
        );

        sendHtml(to, "Жарқын Болашақ | Құжаттар / Документы / Documents", buildTrilingualHtml(titles, texts, null, comment), "DOCUMENT_REJECTED", false);
    }

    public void sendWaitingDocuments(String to, String comment) {
        TrilingualText titles = new TrilingualText("Құжаттар қажет", "Нужны документы", "Documents Required");
        TrilingualText texts = new TrilingualText(
                "Өтініміңіз бойынша қосымша ақпарат немесе құжаттар қажет.",
                "По вашей заявке требуется дополнительная информация или документы.",
                "Additional information or documents are required for your application."
        );

        sendHtml(to, "Жарқын Болашақ | Құжаттар күтілуде / Ожидание документов / Waiting for documents", 
                buildTrilingualHtml(titles, texts, null, comment), "WAITING_DOCUMENTS", false);
    }

    public void sendStatusChanged(String to, String fromStatus, String toStatus, String comment) {
        TrilingualText from = translateStatus(fromStatus);
        TrilingualText toStat = translateStatus(toStatus);

        TrilingualText titles = new TrilingualText("Мәртебе өзгерді", "Статус изменен", "Status Changed");
        
        String kkText = "Өтініміңіздің мәртебесі" + (fromStatus != null ? " <b>" + from.kk() + "</b> мәртебесінен" : "") + " <b>" + toStat.kk() + "</b> мәртебесіне өзгертілді.";
        String ruText = "Статус вашей заявки изменен" + (fromStatus != null ? " с <b>" + from.ru() + "</b>" : "") + " на <b>" + toStat.ru() + "</b>.";
        String enText = "The status of your application has changed" + (fromStatus != null ? " from <b>" + from.en() + "</b>" : "") + " to <b>" + toStat.en() + "</b>.";

        TrilingualText texts = new TrilingualText(kkText, ruText, enText);

        sendHtml(to, "Жарқын Болашақ | Мәртебе / Статус / Status", buildTrilingualHtml(titles, texts, null, comment), "STATUS_CHANGED", false);
    }

    public void sendAiAnalysisReady(String to, String tier) {
        String tierLabel = tier != null && !tier.isBlank() ? tier : "—";
        TrilingualText titles = new TrilingualText("AI-талдау аяқталды", "AI-анализ завершен", "AI Analysis Completed");
        TrilingualText texts = new TrilingualText(
                "Жүйенің қорытынды бағасы: <b>" + escape(tierLabel) + "</b>.<br/>Ревьюер өтінімді қарау кезінде нәтижелермен танысады.",
                "Итоговая оценка системы: <b>" + escape(tierLabel) + "</b>.<br/>Ревьюер ознакомится с результатами при рассмотрении вашей заявки.",
                "Final system rating: <b>" + escape(tierLabel) + "</b>.<br/>The reviewer will examine the results when reviewing your application."
        );

        sendHtml(to, "Жарқын Болашақ | AI-талдау / AI-анализ / AI Analysis", buildTrilingualHtml(titles, texts, null, null), "AI_ANALYSIS_COMPLETED", false);
    }

    // ─── helpers ─────────────────────────────────────────────────────────────

    private TrilingualText translateStatus(String status) {
        if (status == null) return new TrilingualText("", "", "");
        return switch (status.toUpperCase()) {
            case "SUBMITTED" -> new TrilingualText("Жіберілді", "Отправлена", "Submitted");
            case "UNDER_REVIEW" -> new TrilingualText("Қаралуда", "На рассмотрении", "Under Review");
            case "WAITING_DOCUMENTS" -> new TrilingualText("Құжаттар күтілуде", "Ожидание документов", "Waiting for Documents");
            case "DOCUMENT_VERIFIED" -> new TrilingualText("Құжаттар тексерілді", "Документы проверены", "Documents Verified");
            case "DOCUMENT_REJECTED" -> new TrilingualText("Құжаттар қабылданбады", "Документы отклонены", "Documents Rejected");
            case "APPROVED" -> new TrilingualText("Мақұлданды", "Одобрена", "Approved");
            case "REJECTED" -> new TrilingualText("Қабылданбады", "Отклонена", "Rejected");
            default -> new TrilingualText(status, status, status); 
        };
    }

    private String buildTrilingualHtml(TrilingualText titles, TrilingualText texts, String highlightText, String comment) {
        StringBuilder sb = new StringBuilder();
        sb.append("<div style='font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #e0e0e0; border-radius: 8px; overflow: hidden;'>");
        
        sb.append("<div style='background-color: #0047AB; padding: 20px; text-align: center;'>");
        sb.append("<h2 style='color: #ffffff; margin: 0; font-size: 24px;'>Жарқын Болашақ</h2>");
        sb.append("</div>");

        if (highlightText != null && !highlightText.isBlank()) {
            sb.append("<div style='text-align: center; padding: 20px 20px 0 20px;'>");
            sb.append("<h1 style='color: #0047AB; letter-spacing: 5px; margin: 0; font-size: 36px;'>").append(escape(highlightText)).append("</h1>");
            sb.append("</div>");
        }

        sb.append(buildLangBlock("Қазақша", titles.kk(), texts.kk()));
        sb.append("<hr style='border: none; border-top: 1px solid #eee; margin: 0;'/>");
        
        sb.append(buildLangBlock("Русский", titles.ru(), texts.ru()));
        sb.append("<hr style='border: none; border-top: 1px solid #eee; margin: 0;'/>");
        
        sb.append(buildLangBlock("English", titles.en(), texts.en()));

        if (comment != null && !comment.isBlank()) {
            sb.append("<div style='background-color: #fff9e6; padding: 15px 20px; border-left: 5px solid #ffcc00;'>");
            sb.append("<p style='margin: 0; font-size: 13px; color: #666;'><b>Пікір / Комментарий / Comment:</b></p>");
            sb.append("<p style='margin: 5px 0 0 0; font-size: 15px; color: #333;'><i>").append(escape(comment)).append("</i></p>");
            sb.append("</div>");
        }

        sb.append("<div style='background-color: #f9f9f9; padding: 15px; text-align: center;'>");
        sb.append("<p style='color: #888; font-size: 12px; margin: 0;'>Бұл автоматты түрде жасалған хат. Жауап берудің қажеті жоқ.<br/>");
        sb.append("Это автоматическое уведомление. Не отвечайте на это письмо.<br/>");
        sb.append("This is an automated notification. Do not reply to this email.</p>");
        sb.append("</div>");

        sb.append("</div>");
        return sb.toString();
    }

    private String buildLangBlock(String langLabel, String title, String text) {
        return "<div style='padding: 20px;'>" +
               "<div style='font-size: 11px; color: #888; text-transform: uppercase; letter-spacing: 1px; margin-bottom: 6px; font-weight: bold;'>" + escape(langLabel) + "</div>" +
               "<h3 style='color: #0047AB; margin-top: 0; margin-bottom: 12px; font-size: 18px;'>" + escape(title) + "</h3>" +
               // Текст уведомления
               "<p style='font-size: 15px; color: #333; line-height: 1.6; margin: 0;'>" + text + "</p>" +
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