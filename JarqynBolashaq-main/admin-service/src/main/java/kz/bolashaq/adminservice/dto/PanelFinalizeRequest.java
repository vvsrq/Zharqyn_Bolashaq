package kz.bolashaq.adminservice.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import kz.bolashaq.adminservice.entity.ApplicationStatus;

import java.util.List;
import java.util.UUID;

public record PanelFinalizeRequest(
        @NotEmpty
        @Valid
        List<Decision> decisions
) {
    public record Decision(
            @NotNull UUID applicationId,
            @NotNull ApplicationStatus finalStatus,
            String comment
    ) {
    }
}
