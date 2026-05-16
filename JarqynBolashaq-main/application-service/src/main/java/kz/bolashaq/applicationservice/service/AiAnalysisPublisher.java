package kz.bolashaq.applicationservice.service;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import kz.bolashaq.applicationservice.entity.Achievement;
import kz.bolashaq.applicationservice.entity.Application;
import kz.bolashaq.applicationservice.entity.Education;
import kz.bolashaq.applicationservice.entity.PersonalData;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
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

        // Структурированный контекст — без него LLM ставит нули и помечает поля как missing.
        Education edu = application.getEducation();
        if (edu != null) {
            payload.put("ent_score", edu.getEntScore());
            payload.put("ent_profile", edu.getEntProfile());
            payload.put("gpa", edu.getGpa());
            payload.put("school_name", edu.getSchoolName());
            payload.put("graduation_year", edu.getGraduationYear());
        }

        PersonalData pd = application.getPersonalData();
        if (pd != null) {
            payload.put("social_status", pd.getSocialStatus() == null ? null : pd.getSocialStatus().name());
            payload.put("region_of_residence", pd.getRegionOfResidence());
            payload.put("city", pd.getCity());
            payload.put("nationality", pd.getNationality());
        }

        List<Achievement> achievements = application.getAchievements();
        if (achievements != null && !achievements.isEmpty()) {
            List<Map<String, Object>> serialized = new ArrayList<>(achievements.size());
            for (Achievement a : achievements) {
                Map<String, Object> item = new LinkedHashMap<>();
                item.put("category", a.getCategory() == null ? null : a.getCategory().name());
                item.put("title", a.getTitle());
                item.put("organizer", a.getOrganizer());
                item.put("subject_area", a.getSubjectArea());
                item.put("level", a.getAchievementLevel() == null ? null : a.getAchievementLevel().name());
                item.put("result", a.getResult() == null ? null : a.getResult().name());
                item.put("year", a.getYear());
                item.put("description", a.getDescription());
                serialized.add(item);
            }
            payload.put("achievements", serialized);
        }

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
