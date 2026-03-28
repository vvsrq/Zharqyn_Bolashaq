package kz.bolashaq.monitoringservice.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import kz.bolashaq.monitoringservice.entity.AlertStatus;
import lombok.Data;

@Data
public class UpdateMonitoringAlertRequest {

    @NotNull(message = "Нужно указать новый статус алерта")
    private AlertStatus status;

    @Size(max = 4000, message = "Комментарий к алерту должен быть не длиннее 4000 символов")
    private String actionNote;
}
