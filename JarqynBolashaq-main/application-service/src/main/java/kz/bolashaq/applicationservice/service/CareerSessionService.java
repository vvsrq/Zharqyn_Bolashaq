package kz.bolashaq.applicationservice.service;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import kz.bolashaq.applicationservice.dto.*;
import kz.bolashaq.applicationservice.entity.Application;
import kz.bolashaq.applicationservice.entity.CareerSession;
import kz.bolashaq.applicationservice.entity.Preference;
import kz.bolashaq.applicationservice.entity.enums.ApplicationStatus;
import kz.bolashaq.applicationservice.repository.ApplicationRepository;
import kz.bolashaq.applicationservice.repository.CareerSessionRepository;
import kz.bolashaq.applicationservice.repository.PreferenceRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.client.RestTemplate;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Slf4j
@Service
@RequiredArgsConstructor
public class CareerSessionService {

    private final CareerSessionRepository careerSessionRepository;
    private final ApplicationRepository applicationRepository;
    private final PreferenceRepository preferenceRepository;
    private final ApplicationEventPublisher applicationEventPublisher;
    private final ObjectMapper objectMapper;
    private final RestTemplate restTemplate;

    @Value("${app.catalog.base-url:http://catalog-service:8083}")
    private String catalogBaseUrl;

    @Transactional
    public CareerSessionResponse createSession(UUID userId, CareerSessionRequest req) {
        String directionsJson;
        try {
            directionsJson = objectMapper.writeValueAsString(req.directions());
        } catch (JsonProcessingException e) {
            throw new IllegalArgumentException("Невалидный формат directions", e);
        }

        CareerSession session = CareerSession.builder()
                .userId(userId)
                .source(req.source())
                .directions(directionsJson)
                .selected(req.selected())
                .motivationDraft(req.motivationDraft())
                .build();

        CareerSession saved = careerSessionRepository.save(session);
        return new CareerSessionResponse(
                saved.getId(),
                saved.getExpiresAt().toInstant(java.time.ZoneOffset.UTC)
        );
    }

    @Transactional
    public void updateSession(UUID userId, UUID sessionId, CareerSessionUpdateRequest req) {
        CareerSession session = careerSessionRepository
                .findByIdAndUserIdAndExpiresAtAfter(sessionId, userId, LocalDateTime.now())
                .orElseThrow(() -> new IllegalArgumentException(
                        "Сессия не найдена, истекла или не принадлежит текущему пользователю"));

        if (req.motivationDraft() != null) {
            session.setMotivationDraft(req.motivationDraft());
        }

        careerSessionRepository.save(session);
    }

    @Transactional
    public ApplicationResponse createFromCareer(UUID userId, String userEmail, FromCareerRequest req) {
        CareerSession session = careerSessionRepository
                .findByIdAndUserIdAndExpiresAtAfter(req.sessionId(), userId, LocalDateTime.now())
                .orElseThrow(() -> new IllegalArgumentException(
                        "Сессия не найдена, истекла или не принадлежит текущему пользователю"));

        String selected = (req.selected() != null && !req.selected().isBlank())
                ? req.selected()
                : session.getSelected();

        Application app = Application.builder()
                .userId(userId)
                .userEmail(userEmail)
                .status(ApplicationStatus.DRAFT)
                .currentStep("PERSONAL")
                .build();

        if (session.getMotivationDraft() != null && !session.getMotivationDraft().isBlank()) {
            app.setMotivationLetter(session.getMotivationDraft());
        }

        Application saved = applicationRepository.save(app);

        if (selected != null && !selected.isBlank()) {
            tryLinkCatalogProgram(saved, selected);
        }

        applicationEventPublisher.publish(ApplicationEvent.builder()
                .applicationId(saved.getId())
                .eventType(ApplicationEventType.CAREER_LINKED)
                .actorId(userId)
                .actorRole("APPLICANT")
                .payload(Map.of(
                        "userEmail", userEmail,
                        "source", session.getSource(),
                        "selected", selected != null ? selected : "",
                        "sessionId", session.getId().toString()
                ))
                .build());

        return ApplicationResponse.from(applicationRepository.findById(saved.getId()).orElse(saved));
    }

    private void tryLinkCatalogProgram(Application app, String selected) {
        try {
            String url = catalogBaseUrl + "/api/v1/catalog/programs?q=" + selected + "&size=1";
            @SuppressWarnings("unchecked")
            Map<String, Object> response = restTemplate.getForObject(url, Map.class);
            if (response == null) return;

            @SuppressWarnings("unchecked")
            List<Map<String, Object>> content = (List<Map<String, Object>>) response.get("content");
            if (content == null || content.isEmpty()) return;

            Map<String, Object> program = content.get(0);
            UUID programId = UUID.fromString(program.get("id").toString());

            Preference pref = new Preference();
            pref.setApplication(app);
            pref.setPriority(1);
            pref.setProgramId(programId);
            preferenceRepository.save(pref);

            app.setCurrentStep("EDUCATION");
            log.info("Подобрана программа {} для заявки {}", programId, app.getId());
        } catch (Exception e) {
            log.warn("Не удалось подобрать программу из каталога для selected='{}': {}", selected, e.getMessage());
        }
    }
}
