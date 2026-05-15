package kz.bolashaq.applicationservice.dto;

import com.fasterxml.jackson.annotation.JsonInclude;

@JsonInclude(JsonInclude.Include.NON_NULL)
public record CareerSessionUpdateRequest(
        String motivationDraft
) {}
