package kz.bolashaq.catalogservice.controller;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import kz.bolashaq.catalogservice.dto.FiltersResponse;
import kz.bolashaq.catalogservice.dto.PagedResponse;
import kz.bolashaq.catalogservice.dto.ProgramResponse;
import kz.bolashaq.catalogservice.dto.UniversityResponse;
import kz.bolashaq.catalogservice.service.CatalogService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1/catalog")
@RequiredArgsConstructor
@Tag(name = "Catalog", description = "Каталог грантов, вузов и программ")
public class CatalogController {

    private final CatalogService catalogService;

    @GetMapping("/programs")
    @Operation(summary = "Список программ с фильтрацией и пагинацией")
    public PagedResponse<ProgramResponse> getPrograms(
            @RequestParam(required = false) String search,
            @RequestParam(required = false) String region,
            @RequestParam(required = false) String entProfile,
            @RequestParam(required = false) Integer minScore,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int limit) {
        return catalogService.getPrograms(search, region, entProfile, minScore, page, limit);
    }

    @GetMapping("/programs/{id}")
    @Operation(summary = "Программа по ID")
    public ProgramResponse getProgramById(@PathVariable String id) {
        return catalogService.getProgramById(id);
    }

    @GetMapping("/regions")
    @Operation(summary = "Список доступных регионов")
    public List<String> getRegions() {
        return catalogService.getRegions();
    }

    @GetMapping("/universities")
    @Operation(summary = "Список вузов с фильтрацией по региону")
    public List<UniversityResponse> getUniversities(@RequestParam(required = false) String region) {
        return catalogService.getUniversities(region);
    }

    @GetMapping("/filters")
    @Operation(summary = "Доступные фильтры каталога (регионы, степени, языки, ЕНТ-профили, баллы)")
    public FiltersResponse getFilters() {
        return catalogService.getFilters();
    }
}
