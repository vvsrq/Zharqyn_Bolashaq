package kz.bolashaq.adminservice.dto;

import kz.bolashaq.adminservice.entity.Achievement;
import kz.bolashaq.adminservice.entity.AchievementCategory;
import kz.bolashaq.adminservice.entity.AchievementLevel;
import kz.bolashaq.adminservice.entity.AchievementResult;
import kz.bolashaq.adminservice.entity.Application;
import kz.bolashaq.adminservice.entity.ApplicationStatus;
import kz.bolashaq.adminservice.entity.Education;
import kz.bolashaq.adminservice.entity.PersonalData;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;
import java.util.stream.Stream;

public record AdminApplicationDetailResponse(
        UUID id,
        UUID userId,
        String userEmail,
        String applicantName,
        String iin,
        ApplicationStatus status,
        String currentStep,
        LocalDateTime submittedAt,
        String comment,
        String essay,
        String motivationLetter,
        LocalDateTime createdAt,
        LocalDateTime updatedAt,
        PersonalDataDetail personalData,
        EducationDetail education,
        List<PreferenceDto> preferences,
        List<AchievementDetail> achievements
) {
    public record PersonalDataDetail(
            String firstName, String lastName, String patronymic,
            LocalDate birthDate, String gender, String phone,
            String city, String address, String nationality
    ) {
        static PersonalDataDetail from(PersonalData pd) {
            if (pd == null) return null;
            return new PersonalDataDetail(pd.getFirstName(), pd.getLastName(), pd.getPatronymic(),
                    pd.getBirthDate(), pd.getGender(), pd.getPhone(),
                    pd.getCity(), pd.getAddress(), pd.getNationality());
        }
    }

    public record EducationDetail(
            String schoolName, Integer graduationYear, BigDecimal gpa,
            Integer entScore, String entCertificateNum, String entProfile
    ) {
        static EducationDetail from(Education e) {
            if (e == null) return null;
            return new EducationDetail(e.getSchoolName(), e.getGraduationYear(), e.getGpa(),
                    e.getEntScore(), e.getEntCertificateNum(), e.getEntProfile());
        }
    }

    public record AchievementDetail(
            UUID id,
            Integer sortOrder,
            AchievementCategory category,
            String title,
            String organizer,
            String subjectArea,
            AchievementLevel achievementLevel,
            AchievementResult result,
            Integer year,
            String description
    ) {
        static AchievementDetail from(Achievement achievement) {
            return new AchievementDetail(
                    achievement.getId(),
                    achievement.getSortOrder(),
                    achievement.getCategory(),
                    achievement.getTitle(),
                    achievement.getOrganizer(),
                    achievement.getSubjectArea(),
                    achievement.getAchievementLevel(),
                    achievement.getResult(),
                    achievement.getYear(),
                    achievement.getDescription()
            );
        }
    }

    public static AdminApplicationDetailResponse from(Application app) {
        List<PreferenceDto> prefs = app.getPreferences() == null ? List.of() :
                app.getPreferences().stream().map(PreferenceDto::from).toList();
        List<AchievementDetail> achievements = app.getAchievements() == null ? List.of() :
                app.getAchievements().stream().map(AchievementDetail::from).toList();

        String applicantName = null;
        PersonalData pd = app.getPersonalData();
        if (pd != null) {
            String joined = Stream.of(pd.getLastName(), pd.getFirstName(), pd.getPatronymic())
                    .filter(s -> s != null && !s.isBlank())
                    .collect(Collectors.joining(" "));
            applicantName = joined.isBlank() ? null : joined;
        }

        return new AdminApplicationDetailResponse(
                app.getId(), app.getUserId(), app.getUserEmail(), applicantName, app.getIin(),
                app.getStatus(), app.getCurrentStep(), app.getSubmittedAt(),
                app.getComment(), app.getEssay(), app.getMotivationLetter(),
                app.getCreatedAt(), app.getUpdatedAt(),
                PersonalDataDetail.from(app.getPersonalData()),
                EducationDetail.from(app.getEducation()),
                prefs,
                achievements
        );
    }
}
