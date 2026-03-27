package kz.bolashaq.applicationservice.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import lombok.Data;

import java.util.UUID;

@Data
public class PreferenceItem {

    @NotNull
    @Min(1) @Max(4)
    private Integer priority;

    private String regionId;

    private UUID universityId;

    private UUID programId;
}
