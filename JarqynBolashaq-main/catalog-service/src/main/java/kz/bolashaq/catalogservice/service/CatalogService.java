package kz.bolashaq.catalogservice.service;

import kz.bolashaq.catalogservice.dto.FiltersResponse;
import kz.bolashaq.catalogservice.dto.PagedResponse;
import kz.bolashaq.catalogservice.dto.ProgramResponse;
import kz.bolashaq.catalogservice.dto.UniversityResponse;
import kz.bolashaq.catalogservice.entity.Program;
import kz.bolashaq.catalogservice.entity.University;
import kz.bolashaq.catalogservice.exception.BusinessException;
import kz.bolashaq.catalogservice.repository.ProgramRepository;
import kz.bolashaq.catalogservice.repository.UniversityRepository;
import kz.bolashaq.catalogservice.spec.ProgramSpecification;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Arrays;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class CatalogService {

    private final ProgramRepository programRepository;
    private final UniversityRepository universityRepository;

    public PagedResponse<ProgramResponse> getPrograms(
            String search, String region, String entProfile,
            Integer minScore, int page, int limit) {

        Specification<Program> spec = ProgramSpecification.build(search, region, entProfile, minScore);
        Pageable pageable = PageRequest.of(page, limit);
        Page<Program> programs = programRepository.findAll(spec, pageable);

        List<ProgramResponse> content = programs.getContent().stream()
                .map(this::toResponse)
                .toList();

        return new PagedResponse<>(content, page, limit, programs.getTotalElements(), programs.getTotalPages());
    }

    public ProgramResponse getProgramById(String id) {
        Program program = programRepository.findByIdWithUniversity(UUID.fromString(id))
                .orElseThrow(() -> new BusinessException("Программа не найдена: " + id));
        return toResponse(program);
    }

    public List<String> getRegions() {
        return universityRepository.findDistinctRegions();
    }

    public List<UniversityResponse> getUniversities(String region) {
        List<University> universities = (region != null && !region.isBlank())
                ? universityRepository.findByRegionIgnoreCase(region)
                : universityRepository.findAll();
        return universities.stream()
                .map(u -> new UniversityResponse(
                        u.getId().toString(),
                        u.getName(),
                        u.getNameKz(),
                        u.getNameEn(),
                        u.getCity(),
                        u.getRegion()))
                .toList();
    }

    public FiltersResponse getFilters() {
        List<String> regions = universityRepository.findDistinctRegions();
        List<String> degrees = programRepository.findDistinctDegrees();
        List<String> entProfiles = programRepository.findDistinctEntProfiles();

        List<String> languages = programRepository.findAllLanguageStrings().stream()
                .flatMap(s -> Arrays.stream(s.split(",")))
                .map(String::trim)
                .filter(s -> !s.isBlank())
                .distinct()
                .sorted()
                .toList();

        Integer minScore = programRepository.findMinPassingScore();
        Integer maxScore = programRepository.findMaxPassingScore();

        return new FiltersResponse(regions, degrees, languages, entProfiles, minScore, maxScore);
    }

    private ProgramResponse toResponse(Program p) {
        University u = p.getUniversity();
        return new ProgramResponse(
                p.getId().toString(),
                u.getId().toString(),
                u.getName(),
                u.getNameKz(),
                u.getNameEn(),
                u.getCity(),
                p.getProgramCode(),
                p.getProgramName(),
                p.getProgramNameKz(),
                p.getProgramNameEn(),
                p.getDegree(),
                p.getDuration(),
                u.getRegion(),
                p.getLanguages(),
                p.isAccredited(),
                p.getGrantCount(),
                p.getPassingScore()
        );
    }
}
