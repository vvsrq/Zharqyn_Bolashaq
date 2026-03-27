package kz.bolashaq.catalogservice.spec;

import jakarta.persistence.criteria.Join;
import jakarta.persistence.criteria.JoinType;
import jakarta.persistence.criteria.Predicate;
import kz.bolashaq.catalogservice.entity.Program;
import kz.bolashaq.catalogservice.entity.University;
import org.springframework.data.jpa.domain.Specification;

import java.util.ArrayList;
import java.util.List;

public class ProgramSpecification {

    private ProgramSpecification() {}

    public static Specification<Program> build(String search, String region, String entProfile, Integer minScore) {
        return (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();

            boolean needsUniJoin = (search != null && !search.isBlank())
                    || (region != null && !region.isBlank());

            Join<Program, University> uniJoin = needsUniJoin
                    ? root.join("university", JoinType.LEFT)
                    : null;

            if (search != null && !search.isBlank()) {
                String pattern = "%" + search.toLowerCase() + "%";
                predicates.add(cb.or(
                        cb.like(cb.lower(root.get("programName")), pattern),
                        cb.like(cb.lower(root.get("programCode")), pattern),
                        cb.like(cb.lower(uniJoin.get("name")), pattern)
                ));
            }

            if (region != null && !region.isBlank()) {
                predicates.add(cb.equal(cb.lower(uniJoin.get("region")), region.toLowerCase()));
            }

            if (entProfile != null && !entProfile.isBlank()) {
                predicates.add(cb.equal(cb.lower(root.get("entProfile")), entProfile.toLowerCase()));
            }

            if (minScore != null) {
                predicates.add(cb.greaterThanOrEqualTo(root.get("passingScore"), minScore));
            }

            return cb.and(predicates.toArray(new Predicate[0]));
        };
    }
}
