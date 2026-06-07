package kz.bolashaq.statusservice.service;

import kz.bolashaq.statusservice.dto.ApplicationStatusResponse;
import kz.bolashaq.statusservice.entity.Application;
import kz.bolashaq.statusservice.repository.ApplicationRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.UUID;

@Service
@RequiredArgsConstructor
public class StatusService {

    private final ApplicationRepository applicationRepository;

    @Transactional(readOnly = true)
    public ApplicationStatusResponse getStatusById(UUID applicationId, UUID userId) {
        Application app = applicationRepository.findById(applicationId)
                .orElseThrow(() -> new IllegalArgumentException("Заявка не найдена: " + applicationId));
        if (!app.getUserId().equals(userId)) {
            throw new IllegalArgumentException("Нет доступа к этой заявке");
        }
        return ApplicationStatusResponse.from(app);
    }

    @Transactional(readOnly = true)
    public ApplicationStatusResponse getStatusByIin(String iin) {
        Application app = applicationRepository.findFirstByIinOrderByCreatedAtDesc(iin)
                .orElseThrow(() -> new IllegalArgumentException("Заявка с ИИН " + iin + " не найдена"));
        return ApplicationStatusResponse.from(app);
    }
}
