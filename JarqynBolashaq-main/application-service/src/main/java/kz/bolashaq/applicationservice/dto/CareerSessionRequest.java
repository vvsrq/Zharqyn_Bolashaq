package kz.bolashaq.applicationservice.dto;

import com.fasterxml.jackson.annotation.JsonInclude;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;

import java.util.List;

@JsonInclude(JsonInclude.Include.NON_NULL)
public record CareerSessionRequest(

        @NotBlank
        @Pattern(regexp = "TEST|TEXT", message = "source must be TEST or TEXT")
        String source,

        @NotNull
        List<Object> directions,

        String selected,

        String motivationDraft
) {}
