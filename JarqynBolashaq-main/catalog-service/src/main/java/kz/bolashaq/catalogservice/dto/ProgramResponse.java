package kz.bolashaq.catalogservice.dto;

import java.util.List;

public record ProgramResponse(
        String id,
        String universityId,
        String universityName,
        String universityNameKz,
        String universityNameEn,
        String city,
        String programCode,
        String programName,
        String programNameKz,
        String programNameEn,
        String degree,
        String duration,
        String regions,
        List<String> language,
        Boolean accredited,
        Integer grantCount,
        Integer passingScore
) {}
