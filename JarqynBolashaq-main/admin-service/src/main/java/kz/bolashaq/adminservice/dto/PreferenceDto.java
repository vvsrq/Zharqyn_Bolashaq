package kz.bolashaq.adminservice.dto;

import kz.bolashaq.adminservice.entity.Preference;

import java.util.UUID;

public record PreferenceDto(
        Integer priority,
        String regionId,
        UUID universityId,
        UUID programId
) {
    public static PreferenceDto from(Preference p) {
        return new PreferenceDto(p.getPriority(), p.getRegionId(), p.getUniversityId(), p.getProgramId());
    }
}
