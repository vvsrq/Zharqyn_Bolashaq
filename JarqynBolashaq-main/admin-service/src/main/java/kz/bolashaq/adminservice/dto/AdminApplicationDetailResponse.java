package kz.bolashaq.adminservice.dto;

import kz.bolashaq.adminservice.entity.Application;
import kz.bolashaq.adminservice.entity.ApplicationStatus;
import kz.bolashaq.adminservice.entity.Education;
import kz.bolashaq.adminservice.entity.PersonalData;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

public record AdminApplicationDetailResponse(
        UUID id,
        UUID userId,
        String userEmail,
        String iin,
        ApplicationStatus status,
        String currentStep,
        LocalDateTime submittedAt,
        String comment,
        LocalDateTime createdAt,
        LocalDateTime updatedAt,
        PersonalDataDetail personalData,
        EducationDetail education,
        List<PreferenceDto> preferences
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

    public static AdminApplicationDetailResponse from(Application app) {
        List<PreferenceDto> prefs = app.getPreferences() == null ? List.of() :
                app.getPreferences().stream().map(PreferenceDto::from).toList();

        return new AdminApplicationDetailResponse(
                app.getId(), app.getUserId(), app.getUserEmail(), app.getIin(),
                app.getStatus(), app.getCurrentStep(), app.getSubmittedAt(),
                app.getComment(), app.getCreatedAt(), app.getUpdatedAt(),
                PersonalDataDetail.from(app.getPersonalData()),
                EducationDetail.from(app.getEducation()),
                prefs
        );
    }
}
