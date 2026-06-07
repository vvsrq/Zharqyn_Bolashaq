package kz.bolashaq.adminservice.service;

import jakarta.persistence.criteria.JoinType;
import kz.bolashaq.adminservice.dto.*;
import kz.bolashaq.adminservice.entity.*;
import kz.bolashaq.adminservice.exception.BusinessException;
import kz.bolashaq.adminservice.repository.AdminApplicationRepository;
import kz.bolashaq.adminservice.repository.AdminRoleRepository;
import kz.bolashaq.adminservice.repository.AdminUserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.data.redis.core.Cursor;
import org.springframework.data.redis.core.ScanOptions;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Slf4j
@Service
@RequiredArgsConstructor
public class AdminService {

    private final AdminApplicationRepository applicationRepository;
    private final AdminUserRepository userRepository;
    private final AdminRoleRepository roleRepository;
    private final StringRedisTemplate redisTemplate;
    private final ApplicationEventPublisher applicationEventPublisher;

    private static final String REFRESH_TOKEN_PREFIX = "refresh_token:";

    @Transactional(readOnly = true)
    public PageResponse<AdminApplicationListItem> getApplications(
            String search, ApplicationStatus status,
            LocalDate dateFrom, LocalDate dateTo,
            int page, int limit
    ) {
        Specification<Application> spec = buildSpec(search, status, dateFrom, dateTo);
        PageRequest pageable = PageRequest.of(page, limit, Sort.by("createdAt").descending());
        Page<AdminApplicationListItem> result = applicationRepository.findAll(spec, pageable)
                .map(AdminApplicationListItem::from);
        return PageResponse.from(result);
    }

    @Transactional(readOnly = true)
    public AdminApplicationDetailResponse getApplicationById(UUID id) {
        Application app = applicationRepository.findDetailedById(id)
                .orElseThrow(() -> new BusinessException("Заявка не найдена: " + id));
        return AdminApplicationDetailResponse.from(app);
    }

    @Transactional
    public void updateStatus(UUID id, ApplicationStatus newStatus, String comment, UUID adminId) { 
        Application app = applicationRepository.findById(id)
                .orElseThrow(() -> new BusinessException("Заявка не найдена: " + id));
        ApplicationStatus prev = app.getStatus();
        log.info("Смена статуса заявки {}: {} → {}", id, prev, newStatus);
        
        app.setStatus(newStatus);
        
        if (comment != null && !comment.isBlank()) {
            app.setComment(comment);
        }
        
        applicationRepository.save(app);

        applicationEventPublisher.publish(ApplicationEvent.builder()
                .applicationId(id)
                .eventType(ApplicationEventType.STATUS_CHANGED)
                .actorId(adminId)
                .actorRole("ADMIN")
                .fromStatus(prev == null ? null : prev.name())
                .toStatus(newStatus.name())
                .comment(comment) 
                .build());
    }

    @Transactional
    public void addComment(UUID id, String comment, UUID adminId) {
        Application app = applicationRepository.findById(id)
                .orElseThrow(() -> new BusinessException("Заявка не найдена: " + id));
        log.info("Добавление комментария к заявке {}", id);
        app.setComment(comment);
        applicationRepository.save(app);

        applicationEventPublisher.publish(ApplicationEvent.builder()
                .applicationId(id)
                .eventType(ApplicationEventType.COMMENT_ADDED)
                .actorId(adminId)
                .actorRole("ADMIN")
                .comment(comment) 
                .toStatus(app.getStatus().name()) 
                .payload(Map.of("source", "admin"))
                .build());
    }

    @Transactional
    public void assignRole(String email, String roleName) {
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new BusinessException("Пользователь не найден: " + email));
        Role role = roleRepository.findByName(roleName)
                .orElseThrow(() -> new BusinessException("Роль не найдена: " + roleName));

        if (user.getRoles().stream().anyMatch(r -> r.getName().equals(roleName))) {
            throw new BusinessException("Пользователь уже имеет роль: " + roleName);
        }

        user.getRoles().add(role);
        userRepository.save(user);
        log.info("Роль {} выдана пользователю {}", roleName, email);

        invalidateUserSessions(email);
    }

    // Удаляем все refresh-токены юзера — он будет вынужден перелогиниться и получит новый JWT с новой ролью
    private void invalidateUserSessions(String email) {
        ScanOptions options = ScanOptions.scanOptions()
                .match(REFRESH_TOKEN_PREFIX + "*")
                .count(100)
                .build();

        try (Cursor<String> cursor = redisTemplate.scan(options)) {
            while (cursor.hasNext()) {
                String key = cursor.next();
                if (email.equals(redisTemplate.opsForValue().get(key))) {
                    redisTemplate.delete(key);
                    log.info("Инвалидирован refresh-токен для: {}", email);
                }
            }
        }
    }

    // ─── Specification builder ────────────────────────────────────────────────

    private Specification<Application> buildSpec(
            String search, ApplicationStatus status,
            LocalDate dateFrom, LocalDate dateTo
    ) {
        return (root, query, cb) -> {
            List<jakarta.persistence.criteria.Predicate> predicates = new ArrayList<>();

            if (status != null) {
                predicates.add(cb.equal(root.get("status"), status));
            }
            if (dateFrom != null) {
                predicates.add(cb.greaterThanOrEqualTo(
                        root.get("createdAt"), dateFrom.atStartOfDay()
                ));
            }
            if (dateTo != null) {
                predicates.add(cb.lessThan(
                        root.get("createdAt"), dateTo.plusDays(1).atStartOfDay()
                ));
            }
            if (search != null && !search.isBlank()) {
                String pattern = "%" + search.toLowerCase() + "%";
                var pd = root.join("personalData", JoinType.LEFT);
                predicates.add(cb.or(
                        cb.like(cb.lower(root.get("iin")), pattern),
                        cb.like(cb.lower(pd.get("firstName")), pattern),
                        cb.like(cb.lower(pd.get("lastName")), pattern),
                        cb.like(cb.lower(pd.get("patronymic")), pattern)
                ));
            }

            return cb.and(predicates.toArray(new jakarta.persistence.criteria.Predicate[0]));
        };
    }
}
