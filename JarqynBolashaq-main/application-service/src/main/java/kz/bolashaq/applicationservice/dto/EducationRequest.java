package kz.bolashaq.applicationservice.dto;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import lombok.Data;

import java.math.BigDecimal;

@Data
public class EducationRequest {

    private String schoolName;

    private Integer graduationYear;

    @DecimalMin(value = "0.0") @DecimalMax(value = "5.0")
    private BigDecimal gpa;

    @Min(0) @Max(140)
    private Integer entScore;

    private String entCertificateNum;

    private String entProfile;
}
