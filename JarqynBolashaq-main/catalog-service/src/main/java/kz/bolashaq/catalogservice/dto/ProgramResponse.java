package kz.bolashaq.catalogservice.dto;

import java.util.List;

public record ProgramResponse(
        String id,
        String universityId,
        String universityName,
        String city,
        String programCode,
        String programName,
        String degree,
        String duration,
        String regions,
        List<String> language,
        Integer grantCount,
        Integer passingScore
) {}
