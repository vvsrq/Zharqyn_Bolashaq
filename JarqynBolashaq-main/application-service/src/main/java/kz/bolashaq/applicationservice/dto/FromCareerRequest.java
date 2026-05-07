package kz.bolashaq.applicationservice.dto;

import jakarta.validation.constraints.NotNull;

import java.util.UUID;

public record FromCareerRequest(

        @NotNull
        UUID sessionId,

        String selected
) {}
