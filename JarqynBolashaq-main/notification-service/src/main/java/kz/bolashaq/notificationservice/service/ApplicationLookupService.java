package kz.bolashaq.notificationservice.service;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.dao.EmptyResultDataAccessException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

import java.util.UUID;

@Slf4j
@Service
@RequiredArgsConstructor
public class ApplicationLookupService {

    private final JdbcTemplate jdbcTemplate;

    public String findEmailByApplicationId(UUID applicationId) {
        try {
            return jdbcTemplate.queryForObject(
                    "SELECT user_email FROM applications WHERE id = ?",
                    String.class,
                    applicationId
            );
        } catch (EmptyResultDataAccessException e) {
            log.debug("Заявка {} не найдена при поиске email", applicationId);
            return null;
        } catch (Exception e) {
            log.warn("Ошибка при поиске email для заявки {}: {}", applicationId, e.getMessage());
            return null;
        }
    }
}
