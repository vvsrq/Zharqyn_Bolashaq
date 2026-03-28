package kz.bolashaq.monitoringservice.dto;

public record MonitoringDashboardResponse(
        long activeRecipients,
        long onHoldRecipients,
        long completedRecipients,
        long terminatedRecipients,
        long onTrackRecipients,
        long warningRecipients,
        long nonCompliantRecipients,
        long openAlerts,
        long criticalOpenAlerts
) {
}
