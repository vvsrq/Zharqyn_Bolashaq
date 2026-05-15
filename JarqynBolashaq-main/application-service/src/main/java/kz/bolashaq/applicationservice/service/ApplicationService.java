package kz.bolashaq.applicationservice.service;

import kz.bolashaq.applicationservice.dto.*;
import kz.bolashaq.applicationservice.entity.*;
import kz.bolashaq.applicationservice.entity.enums.ApplicationStatus;
import kz.bolashaq.applicationservice.repository.*;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.dao.DataAccessException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Service
@Slf4j
@RequiredArgsConstructor
public class ApplicationService {

    private final ApplicationRepository applicationRepository;
    private final PersonalDataRepository personalDataRepository;
    private final EducationRepository educationRepository;
    private final PreferenceRepository preferenceRepository;
    private final AchievementRepository achievementRepository;
    private final JdbcTemplate jdbcTemplate;
    private final AiAnalysisPublisher aiAnalysisPublisher;
    private final ApplicationEventPublisher applicationEventPublisher;

    @Transactional
    public ApplicationSummaryResponse createDraft(UUID userId, String userEmail) {
        Application application = Application.builder()
                .userId(userId)
                .userEmail(userEmail)
                .status(ApplicationStatus.DRAFT)
                .currentStep("PERSONAL")
                .build();
        return ApplicationSummaryResponse.from(applicationRepository.save(application));
    }

    @Transactional(readOnly = true)
    public List<ApplicationSummaryResponse> getMyApplications(UUID userId) {
        return applicationRepository.findByUserIdOrderByCreatedAtDesc(userId)
                .stream().map(ApplicationSummaryResponse::from).toList();
    }

    @Transactional(readOnly = true)
    public ApplicationResponse getApplicationById(UUID id, UUID userId) {
        return ApplicationResponse.from(findAndCheckOwner(id, userId));
    }

    @Transactional
    public ApplicationResponse updatePersonal(UUID id, UUID userId, PersonalDataRequest req) {
        Application app = findAndCheckOwner(id, userId);
        requireEditable(app);

        PersonalData pd = personalDataRepository.findByApplicationId(id)
                .orElse(PersonalData.builder().application(app).build());

        pd.setFirstName(req.getFirstName());
        pd.setLastName(req.getLastName());
        pd.setPatronymic(req.getPatronymic());
        pd.setBirthDate(req.getBirthDate());
        pd.setGender(req.getGender());
        pd.setPhone(req.getPhone());
        pd.setCity(req.getCity());
        pd.setAddress(req.getAddress());
        pd.setNationality(req.getNationality());
        pd.setSocialStatus(req.getSocialStatus());
        pd.setRegionOfResidence(req.getRegionOfResidence());
        personalDataRepository.save(pd);

        if (req.getIin() != null) {
            app.setIin(req.getIin());
        }
        app.setCurrentStep("EDUCATION");
        applicationRepository.save(app);

        return ApplicationResponse.from(applicationRepository.findById(id).orElseThrow());
    }

    @Transactional
    public ApplicationResponse updateEducation(UUID id, UUID userId, EducationRequest req) {
        Application app = findAndCheckOwner(id, userId);
        requireEditable(app);

        Education edu = educationRepository.findByApplicationId(id)
                .orElse(Education.builder().application(app).build());

        edu.setSchoolName(req.getSchoolName());
        edu.setGraduationYear(req.getGraduationYear());
        edu.setGpa(req.getGpa());
        edu.setEntScore(req.getEntScore());
        edu.setEntCertificateNum(req.getEntCertificateNum());
        edu.setEntProfile(req.getEntProfile());
        educationRepository.save(edu);

        app.setCurrentStep("PREFERENCES");
        applicationRepository.save(app);

        return ApplicationResponse.from(applicationRepository.findById(id).orElseThrow());
    }

    @Transactional
    public ApplicationResponse updatePreferences(UUID id, UUID userId, PreferencesRequest req) {
        Application app = findAndCheckOwner(id, userId);
        requireEditable(app);

        if (req.getPreferences().size() > 4) {
            throw new IllegalArgumentException("Максимально допустимо 4 приоритета");
        }

        preferenceRepository.deleteByApplicationId(id);
        preferenceRepository.flush();

        List<Preference> preferences = req.getPreferences().stream()
                .map(item -> Preference.builder()
                        .application(app)
                        .priority(item.getPriority())
                        .regionId(item.getRegionId())
                        .universityId(item.getUniversityId())
                        .programId(item.getProgramId())
                        .build())
                .toList();
        preferenceRepository.saveAll(preferences);

        app.setCurrentStep("DOCUMENTS");
        applicationRepository.save(app);

        return ApplicationResponse.from(applicationRepository.findById(id).orElseThrow());
    }

    @Transactional
    public ApplicationResponse updateAchievements(UUID id, UUID userId, AchievementsRequest req) {
        Application app = findAndCheckOwner(id, userId);
        requireEditable(app);

        List<Achievement> existingAchievements = achievementRepository.findByApplicationIdOrderBySortOrderAsc(id);
        Map<UUID, Achievement> existingById = new LinkedHashMap<>();
        for (Achievement achievement : existingAchievements) {
            existingById.put(achievement.getId(), achievement);
        }

        List<Achievement> achievements = new ArrayList<>();
        for (int i = 0; i < req.getAchievements().size(); i++) {
            AchievementItemRequest item = req.getAchievements().get(i);
            Achievement achievement;

            if (item.getId() != null) {
                achievement = existingById.remove(item.getId());
                if (achievement == null) {
                    throw new IllegalArgumentException("Достижение не найдено в этой заявке: " + item.getId());
                }
            } else {
                achievement = Achievement.builder()
                        .application(app)
                        .build();
            }

            achievement.setApplication(app);
            achievement.setSortOrder(i + 1);
            achievement.setCategory(item.getCategory());
            achievement.setTitle(normalize(item.getTitle()));
            achievement.setOrganizer(normalize(item.getOrganizer()));
            achievement.setSubjectArea(normalize(item.getSubjectArea()));
            achievement.setAchievementLevel(item.getAchievementLevel());
            achievement.setResult(item.getResult());
            achievement.setYear(item.getYear());
            achievement.setDescription(normalize(item.getDescription()));

            achievements.add(achievement);
        }

        List<Achievement> removedAchievements = new ArrayList<>(existingById.values());
        ensureAchievementsCanBeRemoved(removedAchievements);

        if (!removedAchievements.isEmpty()) {
            achievementRepository.deleteAll(removedAchievements);
        }
        achievementRepository.saveAll(achievements);

        return ApplicationResponse.from(applicationRepository.findById(id).orElseThrow());
    }

    @Transactional
    public ApplicationResponse updateNarrative(UUID id, UUID userId, NarrativeRequest req) {
        Application app = findAndCheckOwner(id, userId);
        requireEditable(app);

        app.setEssay(normalize(req.getEssay()));
        app.setMotivationLetter(normalize(req.getMotivationLetter()));
        applicationRepository.save(app);

        return ApplicationResponse.from(app);
    }

    @Transactional
    public ApplicationResponse submitApplication(UUID id, UUID userId) {
        Application app = findAndCheckOwner(id, userId);

        if (app.getStatus() != ApplicationStatus.DRAFT
                && app.getStatus() != ApplicationStatus.WAITING_DOCUMENTS) {
            throw new IllegalArgumentException("Нельзя подать заявку со статусом: " + app.getStatus());
        }
        if (app.getPersonalData() == null) {
            throw new IllegalArgumentException("Личные данные не заполнены");
        }
        if (app.getEducation() == null) {
            throw new IllegalArgumentException("Данные об образовании не заполнены");
        }
        if (app.getPreferences() == null || app.getPreferences().isEmpty()) {
            throw new IllegalArgumentException("Не выбраны приоритеты направлений");
        }

        ApplicationStatus previousStatus = app.getStatus();
        app.setStatus(ApplicationStatus.SUBMITTED);
        app.setCurrentStep("SUBMITTED");
        app.setSubmittedAt(LocalDateTime.now());
        applicationRepository.save(app);

        applicationEventPublisher.publish(ApplicationEvent.builder()
                .applicationId(app.getId())
                .eventType(ApplicationEventType.SUBMITTED)
                .actorId(userId)
                .actorRole("USER")
                .fromStatus(previousStatus.name())
                .toStatus(app.getStatus().name())
                .payload(Map.of("userEmail", app.getUserEmail()))
                .occurredAt(Instant.now())
                .build());

        try {
            aiAnalysisPublisher.publish(app);
        } catch (Exception ex) {
            // AI-анализ не должен блокировать подачу заявки.
            log.warn("Не удалось отправить заявку {} в AI-анализ: {}", app.getId(), ex.getMessage());
        }

        return ApplicationResponse.from(app);
    }

    // ─── helpers ─────────────────────────────────────────────────────────────

    private Application findAndCheckOwner(UUID id, UUID userId) {
        Application app = applicationRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Заявка не найдена: " + id));
        if (!app.getUserId().equals(userId)) {
            throw new IllegalArgumentException("Нет доступа к этой заявке");
        }
        return app;
    }

    private void requireEditable(Application app) {
        if (app.getStatus() != ApplicationStatus.DRAFT
                && app.getStatus() != ApplicationStatus.WAITING_DOCUMENTS) {
            throw new IllegalArgumentException(
                    "Редактирование недоступно. Статус заявки: " + app.getStatus());
        }
    }

    private String normalize(String value) {
        if (value == null) {
            return null;
        }
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }

    private void ensureAchievementsCanBeRemoved(List<Achievement> removedAchievements) {
        for (Achievement achievement : removedAchievements) {
            if (hasLinkedAchievementDocuments(achievement.getId())) {
                throw new IllegalArgumentException(
                        "Сначала удалите подтверждающие документы для достижения \"" + achievement.getTitle() + "\""
                );
            }
        }
    }

    private boolean hasLinkedAchievementDocuments(UUID achievementId) {
        try {
            Boolean linked = jdbcTemplate.queryForObject(
                    "select exists(select 1 from documents where achievement_id = ?)",
                    Boolean.class,
                    achievementId
            );
            return Boolean.TRUE.equals(linked);
        } catch (DataAccessException ex) {
            return false;
        }
    }
}
