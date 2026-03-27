package kz.bolashaq.catalogservice.dto;

import java.util.List;

public record FiltersResponse(
        List<String> regions,
        List<String> degrees,
        List<String> languages,
        List<String> entProfiles,
        Integer minScore,
        Integer maxScore
) {}
