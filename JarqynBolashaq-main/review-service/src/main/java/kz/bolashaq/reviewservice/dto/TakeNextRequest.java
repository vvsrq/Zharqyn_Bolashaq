package kz.bolashaq.reviewservice.dto;

public record TakeNextRequest(Filters filters) {
    public record Filters(
            String region,
            String aiTier,
            Boolean hasAllDocs
    ) {
    }
}
