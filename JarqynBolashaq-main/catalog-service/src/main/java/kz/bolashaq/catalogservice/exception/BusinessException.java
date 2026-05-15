package kz.bolashaq.catalogservice.exception;

/**
 * Кидается из бизнес-кода с сообщением, которое безопасно показать пользователю.
 * GlobalExceptionHandler возвращает .getMessage() как есть.
 *
 * Любой другой RuntimeException считается системным: в ответе будет generic
 * "Bad request", полный стектрейс — только в логе.
 */
public class BusinessException extends RuntimeException {
    public BusinessException(String message) {
        super(message);
    }

    public BusinessException(String message, Throwable cause) {
        super(message, cause);
    }
}
