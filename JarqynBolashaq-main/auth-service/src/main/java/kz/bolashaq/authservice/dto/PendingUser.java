package kz.bolashaq.authservice.dto;

public record PendingUser(
        String email,
        String hashedPassword,
        String firstName,
        String lastName,
        String patronymic,
        String iin,
        String otpCode,
        int attempts
) {
    public PendingUser withIncrementedAttempts() {
        return new PendingUser(email, hashedPassword, firstName, lastName, patronymic, iin, otpCode, attempts + 1);
    }
}