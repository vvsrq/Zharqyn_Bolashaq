package kz.bolashaq.applicationservice.dto;

import kz.bolashaq.applicationservice.entity.PersonalData;
import kz.bolashaq.applicationservice.entity.enums.SocialStatus;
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
    private SocialStatus socialStatus;
    private String regionOfResidence;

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
                .socialStatus(pd.getSocialStatus())
                .regionOfResidence(pd.getRegionOfResidence())
                .build();
    }
}
