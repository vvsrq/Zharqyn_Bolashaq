package kz.bolashaq.applicationservice.dto;

import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import kz.bolashaq.applicationservice.entity.enums.SocialStatus;
import lombok.Data;

import java.time.LocalDate;

@Data
public class PersonalDataRequest {

    @Size(max = 100)
    private String firstName;

    @Size(max = 100)
    private String lastName;

    @Size(max = 100)
    private String patronymic;

    private LocalDate birthDate;

    private String gender;

    @Pattern(regexp = "^\\+?[0-9]{7,15}$", message = "Неверный формат телефона")
    private String phone;

    @Size(max = 100)
    private String city;

    private String address;

    @Size(max = 100)
    private String nationality;

    @Pattern(regexp = "^[0-9]{12}$", message = "ИИН должен содержать 12 цифр")
    private String iin;

    private SocialStatus socialStatus;

    @Size(max = 100)
    private String regionOfResidence;
}
