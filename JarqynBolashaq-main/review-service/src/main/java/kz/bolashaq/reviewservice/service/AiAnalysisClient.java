package kz.bolashaq.reviewservice.service;

import kz.bolashaq.reviewservice.dto.AiAnalysisResponse;
import kz.bolashaq.reviewservice.dto.ReviewWorkspaceResponse;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientResponseException;

@Slf4j
@Service
@RequiredArgsConstructor
public class AiAnalysisClient {

    private final RestClient.Builder restClientBuilder;

    @Value("${app.ai-analysis.base-url:http://localhost:8000}")
    private String aiAnalysisBaseUrl;

    @Value("${app.internal-secret:}")
    private String internalSecret;

    /** Чтение готового результата (без повторного вызова Gemini). */
    public ReviewWorkspaceResponse.AiAnalysisDetail getAnalysis(java.util.UUID applicationId) {
        try {
            AiAnalysisResponse response = restClientBuilder
                    .baseUrl(aiAnalysisBaseUrl)
                    .build()
                    .get()
                    .uri("/api/v1/analysis/{applicationId}", applicationId)
                    .retrieve()
                    .body(AiAnalysisResponse.class);

            return response == null ? null : ReviewWorkspaceResponse.AiAnalysisDetail.from(response);
        } catch (HttpClientErrorException.NotFound ex) {
            return null;
        } catch (RestClientResponseException ex) {
            log.warn("AI-сервис вернул {} для заявки {}: {}", ex.getStatusCode(), applicationId, ex.getResponseBodyAsString());
            return ReviewWorkspaceResponse.AiAnalysisDetail.unavailable("AI-анализ временно недоступен");
        } catch (Exception ex) {
            log.warn("Не удалось получить AI-анализ для заявки {}: {}", applicationId, ex.getMessage());
            return ReviewWorkspaceResponse.AiAnalysisDetail.unavailable("AI-анализ временно недоступен");
        }
    }

    /**
     * Перезапуск AI-анализа на стороне ai-analysis-service. Реально дёргает Gemini
     * и перезаписывает analysis_results. Может занять 5–15 секунд.
     */
    public ReviewWorkspaceResponse.AiAnalysisDetail retryAnalysis(java.util.UUID applicationId) {
        try {
            AiAnalysisResponse response = restClientBuilder
                    .baseUrl(aiAnalysisBaseUrl)
                    .build()
                    .post()
                    .uri("/api/v1/analysis/{applicationId}/retry", applicationId)
                    .header("X-Internal-Secret", internalSecret == null ? "" : internalSecret)
                    .retrieve()
                    .body(AiAnalysisResponse.class);

            return response == null ? null : ReviewWorkspaceResponse.AiAnalysisDetail.from(response);
        } catch (HttpClientErrorException.NotFound ex) {
            return null;
        } catch (RestClientResponseException ex) {
            log.warn("AI-сервис ретрая вернул {} для заявки {}: {}", ex.getStatusCode(), applicationId, ex.getResponseBodyAsString());
            return ReviewWorkspaceResponse.AiAnalysisDetail.unavailable("AI-анализ временно недоступен");
        } catch (Exception ex) {
            log.warn("Не удалось перезапустить AI-анализ для заявки {}: {}", applicationId, ex.getMessage());
            return ReviewWorkspaceResponse.AiAnalysisDetail.unavailable("AI-анализ временно недоступен");
        }
    }
}
