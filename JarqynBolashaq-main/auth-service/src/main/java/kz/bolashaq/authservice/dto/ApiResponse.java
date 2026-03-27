package kz.bolashaq.authservice.dto;

public record ApiResponse(
        String status,
        String message
) {}