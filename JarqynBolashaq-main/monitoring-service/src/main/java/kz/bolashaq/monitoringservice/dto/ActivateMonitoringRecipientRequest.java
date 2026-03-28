package kz.bolashaq.monitoringservice.dto;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.Data;

import java.math.BigDecimal;
import java.time.LocalDate;

@Data
public class ActivateMonitoringRecipientRequest {

    @NotBlank(message = "Нужно указать учебное заведение получателя гранта")
    @Size(max = 255, message = "Название учебного заведения должно быть не длиннее 255 символов")
    private String institutionName;

    @NotBlank(message = "Нужно указать специализацию")
    @Size(max = 255, message = "Специализация должна быть не длиннее 255 символов")
    private String specialization;

    @NotBlank(message = "Нужно указать период гранта")
    @Size(max = 100, message = "Период гранта должен быть не длиннее 100 символов")
    private String grantPeriodLabel;

    private LocalDate grantStartDate;

    private LocalDate grantEndDate;

    @DecimalMin(value = "0.00", message = "Минимальный GPA не может быть отрицательным")
    @DecimalMax(value = "5.00", message = "Минимальный GPA не может быть больше 5.00")
    private BigDecimal minimumGpa;

    @Size(max = 4000, message = "Комментарий должен быть не длиннее 4000 символов")
    private String notes;
}
