package kz.bolashaq.catalogservice.dto;

public record UniversityResponse(
        String id,
        String name,
        String city,
        String region
) {}
