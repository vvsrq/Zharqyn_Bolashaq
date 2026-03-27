package kz.bolashaq.applicationservice.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Size;
import lombok.Data;

import java.util.List;

@Data
public class PreferencesRequest {

    @NotEmpty(message = "Список приоритетов не может быть пустым")
    @Size(max = 4, message = "Максимально 4 приоритета")
    @Valid
    private List<PreferenceItem> preferences;
}
