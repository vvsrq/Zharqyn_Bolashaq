package kz.bolashaq.adminservice.dto;

import kz.bolashaq.adminservice.entity.Application;
import kz.bolashaq.adminservice.entity.ApplicationStatus;
import kz.bolashaq.adminservice.entity.PersonalData;

import java.time.LocalDateTime;
import java.util.UUID;
import java.util.stream.Collectors;
import java.util.stream.Stream;

public record AdminApplicationListItem(
        UUID id,
        String applicantName,
        String iin,
        Integer entScore,
        LocalDateTime createdAt,
        ApplicationStatus status
) {
    public static AdminApplicationListItem from(Application app) {
        String name = null;
        PersonalData pd = app.getPersonalData();
        if (pd != null) {
            name = Stream.of(pd.getLastName(), pd.getFirstName(), pd.getPatronymic())
                    .filter(s -> s != null && !s.isBlank())
                    .collect(Collectors.joining(" "));
        }
        Integer entScore = app.getEducation() != null ? app.getEducation().getEntScore() : null;

        return new AdminApplicationListItem(
                app.getId(),
                name,
                app.getIin(),
                entScore,
                app.getCreatedAt(),
                app.getStatus()
        );
    }
}
