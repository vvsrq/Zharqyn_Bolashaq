package kz.bolashaq.applicationservice.service;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import kz.bolashaq.applicationservice.entity.Application;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.util.LinkedHashMap;
import java.util.Map;

@Slf4j
@Service
@RequiredArgsConstructor
public class AiAnalysisPublisher {

    private final RabbitTemplate rabbitTemplate;
    private final ObjectMapper objectMapper;

    @Value("${app.ai-analysis.queue:analysis.requests}")
    private String queueName;

    public void publish(Application application) {
        String essay = safe(application.getEssay());
        String motivation = safe(application.getMotivationLetter());

        if (essay.isBlank() && motivation.isBlank()) {
            log.info("Пропускаю AI-анализ для заявки {}: narrative-поля пока пустые", application.getId());
            return;
        }

        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("application_id", application.getId());
        payload.put("essay_text", essay);
        payload.put("motivation_text", motivation);

        try {
            rabbitTemplate.convertAndSend(queueName, objectMapper.writeValueAsString(payload));
            log.info("Заявка {} отправлена в очередь AI-анализа {}", application.getId(), queueName);
        } catch (JsonProcessingException ex) {
            throw new IllegalStateException("Не удалось сериализовать payload для AI-анализа", ex);
        }
    }

    private String safe(String value) {
        return value == null ? "" : value.trim();
    }
}
