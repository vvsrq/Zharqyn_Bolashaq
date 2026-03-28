package kz.bolashaq.applicationservice.dto;

import jakarta.validation.constraints.Size;
import lombok.Data;

@Data
public class NarrativeRequest {

    @Size(max = 10000, message = "Эссе не должно превышать 10000 символов")
    private String essay;

    @Size(max = 10000, message = "Мотивационное письмо не должно превышать 10000 символов")
    private String motivationLetter;
}
