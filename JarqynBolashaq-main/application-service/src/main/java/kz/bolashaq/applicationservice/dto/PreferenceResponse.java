package kz.bolashaq.applicationservice.dto;

import kz.bolashaq.applicationservice.entity.Preference;
import lombok.Builder;
import lombok.Data;

import java.util.UUID;

@Data
@Builder
public class PreferenceResponse {

    private Integer priority;
    private String regionId;
    private UUID universityId;
    private UUID programId;

    public static PreferenceResponse from(Preference p) {
        return PreferenceResponse.builder()
                .priority(p.getPriority())
                .regionId(p.getRegionId())
                .universityId(p.getUniversityId())
                .programId(p.getProgramId())
                .build();
    }
}
