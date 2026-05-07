package kz.bolashaq.applicationservice.dto;

import java.time.Instant;
import java.util.UUID;

public record CareerSessionResponse(
        UUID sessionId,
        Instant expiresAt
) {}
