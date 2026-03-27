package kz.bolashaq.applicationservice.dto;

import kz.bolashaq.applicationservice.entity.PersonalData;
import lombok.Builder;
import lombok.Data;

import java.time.LocalDate;

@Data
@Builder
public class PersonalDataResponse {

    private String firstName;
    private String lastName;
    private String patronymic;
    private LocalDate birthDate;
    private String gender;
    private String phone;
    private String city;
    private String address;
    private String nationality;

    public static PersonalDataResponse from(PersonalData pd) {
        if (pd == null) return null;
        return PersonalDataResponse.builder()
                .firstName(pd.getFirstName())
                .lastName(pd.getLastName())
                .patronymic(pd.getPatronymic())
                .birthDate(pd.getBirthDate())
                .gender(pd.getGender())
                .phone(pd.getPhone())
                .city(pd.getCity())
                .address(pd.getAddress())
                .nationality(pd.getNationality())
                .build();
    }
}
