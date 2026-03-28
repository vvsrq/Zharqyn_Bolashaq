package kz.bolashaq.monitoringservice.dto;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import kz.bolashaq.monitoringservice.entity.ComplianceStatus;
import lombok.Data;

import java.math.BigDecimal;

@Data
public class UpsertAcademicPeriodRequest {

    @NotBlank(message = "Код периода обязателен")
    @Size(max = 50, message = "Код периода должен быть не длиннее 50 символов")
    private String periodCode;

    @NotBlank(message = "Название периода обязательно")
    @Size(max = 100, message = "Название периода должно быть не длиннее 100 символов")
    private String periodLabel;

    @DecimalMin(value = "0.00", message = "GPA не может быть отрицательным")
    @DecimalMax(value = "5.00", message = "GPA не может быть больше 5.00")
    private BigDecimal gpa;

    @Min(value = 0, message = "Количество кредитов не может быть отрицательным")
    @Max(value = 500, message = "Количество кредитов указано некорректно")
    private Integer creditsCompleted;

    @DecimalMin(value = "0.00", message = "Посещаемость не может быть меньше 0")
    @DecimalMax(value = "100.00", message = "Посещаемость не может быть больше 100")
    private BigDecimal attendanceRate;

    private ComplianceStatus complianceStatus;

    @Size(max = 4000, message = "Комментарий должен быть не длиннее 4000 символов")
    private String supportNote;
}
