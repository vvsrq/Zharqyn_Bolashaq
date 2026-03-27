package kz.bolashaq.applicationservice.dto;

import kz.bolashaq.applicationservice.entity.Education;
import lombok.Builder;
import lombok.Data;

import java.math.BigDecimal;

@Data
@Builder
public class EducationResponse {

    private String schoolName;
    private Integer graduationYear;
    private BigDecimal gpa;
    private Integer entScore;
    private String entCertificateNum;
    private String entProfile;

    public static EducationResponse from(Education edu) {
        if (edu == null) return null;
        return EducationResponse.builder()
                .schoolName(edu.getSchoolName())
                .graduationYear(edu.getGraduationYear())
                .gpa(edu.getGpa())
                .entScore(edu.getEntScore())
                .entCertificateNum(edu.getEntCertificateNum())
                .entProfile(edu.getEntProfile())
                .build();
    }
}
