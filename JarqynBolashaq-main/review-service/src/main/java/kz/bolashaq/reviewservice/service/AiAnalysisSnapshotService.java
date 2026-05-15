package kz.bolashaq.reviewservice.service;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import kz.bolashaq.reviewservice.dto.AiAnalysisResponse;
import kz.bolashaq.reviewservice.dto.ReviewWorkspaceResponse;
import kz.bolashaq.reviewservice.entity.AiAnalysisSnapshot;
import kz.bolashaq.reviewservice.repository.AiAnalysisSnapshotRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.UUID;

/**
 * Локальный snapshot ответа AI-сервиса.
 *
 *  - getSnapshot: только чтение из БД, ничего не дёргает.
 *  - getOrAutoFetch: если снапшота нет — один раз сходить в AI-сервис и положить в БД.
 *    Все следующие вызовы — из БД.
 *  - refresh: явный запрос reviewer'а «обнови» — всегда идёт в AI-сервис.
 *
 * Цель — не стучать в AI-сервис при каждом открытии review workspace.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class AiAnalysisSnapshotService {

    private final AiAnalysisSnapshotRepository repository;
    private final AiAnalysisClient aiAnalysisClient;
    private final ObjectMapper objectMapper;

    @Transactional(readOnly = true)
    public ReviewWorkspaceResponse.AiAnalysisDetail getSnapshot(UUID applicationId) {
        return repository.findByApplicationId(applicationId)
                .map(this::toDetail)
                .orElse(null);
    }

    private static final String STATUS_SUCCESS = "SUCCESS";

    @Transactional
    public ReviewWorkspaceResponse.AiAnalysisDetail getOrAutoFetch(UUID applicationId) {
        var existing = repository.findByApplicationId(applicationId);
        // Используем кэш ТОЛЬКО для успешных снапшотов. FAILED/PROCESSING/UNAVAILABLE —
        // транзиентные, всегда переспрашиваем у AI-сервиса (он мог ожить или дойти до SUCCESS).
        if (existing.isPresent() && STATUS_SUCCESS.equalsIgnoreCase(existing.get().getStatus())) {
            return toDetail(existing.get());
        }
        // Только READ из AI-сервиса — Gemini не дёргаем. Если там SUCCESS — закэшируем.
        return persistIfSuccess(applicationId, aiAnalysisClient.getAnalysis(applicationId));
    }

    /** Явный refresh от пользователя — реально перезапускает Gemini. */
    @Transactional
    public ReviewWorkspaceResponse.AiAnalysisDetail refresh(UUID applicationId) {
        return persistIfSuccess(applicationId, aiAnalysisClient.retryAnalysis(applicationId));
    }

    private ReviewWorkspaceResponse.AiAnalysisDetail persistIfSuccess(
            UUID applicationId, ReviewWorkspaceResponse.AiAnalysisDetail fresh
    ) {
        if (fresh == null) {
            // AI-сервис вернул 404 — анализа ещё нет. Снапшот не пишем,
            // следующее открытие снова попробует.
            return null;
        }

        // Кэшируем только SUCCESS — failure/processing меняются, нет смысла фиксировать.
        if (!STATUS_SUCCESS.equalsIgnoreCase(fresh.status())) {
            return fresh;
        }

        AiAnalysisSnapshot snapshot = repository.findByApplicationId(applicationId)
                .orElseGet(() -> AiAnalysisSnapshot.builder().applicationId(applicationId).build());

        snapshot.setStatus(fresh.status());
        snapshot.setModelVersion(fresh.modelVersion());
        snapshot.setGeneratedAt(fresh.generatedAt());
        snapshot.setFetchedAt(LocalDateTime.now());
        snapshot.setErrorMessage(fresh.errorMessage());

        if (fresh.analysisData() != null) {
            snapshot.setAiScore(fresh.analysisData().score());
            snapshot.setTier(fresh.analysisData().tier());
            snapshot.setPayload(serializeAnalysis(fresh.analysisData()));
        } else {
            snapshot.setAiScore(null);
            snapshot.setTier(null);
            snapshot.setPayload(null);
        }

        repository.save(snapshot);
        return toDetail(snapshot);
    }

    /** Снапшот → DTO для workspace. Десериализует payload обратно в AnalysisData. */
    private ReviewWorkspaceResponse.AiAnalysisDetail toDetail(AiAnalysisSnapshot snapshot) {
        ReviewWorkspaceResponse.AnalysisData data = deserializeAnalysis(snapshot.getPayload());
        return new ReviewWorkspaceResponse.AiAnalysisDetail(
                snapshot.getStatus(),
                snapshot.getModelVersion(),
                snapshot.getGeneratedAt(),
                data,
                snapshot.getErrorMessage()
        );
    }

    public Integer scoreFor(UUID applicationId) {
        return repository.findByApplicationId(applicationId)
                .map(AiAnalysisSnapshot::getAiScore)
                .orElse(null);
    }

    private String serializeAnalysis(ReviewWorkspaceResponse.AnalysisData data) {
        try {
            return objectMapper.writeValueAsString(data);
        } catch (JsonProcessingException e) {
            log.warn("Не удалось сериализовать AnalysisData для снапшота: {}", e.getMessage());
            return null;
        }
    }

    private ReviewWorkspaceResponse.AnalysisData deserializeAnalysis(String json) {
        if (json == null || json.isBlank()) {
            return null;
        }
        try {
            return objectMapper.readValue(json, ReviewWorkspaceResponse.AnalysisData.class);
        } catch (JsonProcessingException e) {
            log.warn("Не удалось десериализовать payload снапшота: {}", e.getMessage());
            return null;
        }
    }
}
