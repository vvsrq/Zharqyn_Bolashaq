package kz.bolashaq.catalogservice.dto;

public record UniversityResponse(
        String id,
        String name,
        String nameKz,
        String nameEn,
        String city,
        String region
) {}
