package kz.bolashaq.catalogservice.entity;

import jakarta.persistence.*;
import kz.bolashaq.catalogservice.entity.converter.StringListConverter;
import lombok.Getter;
import lombok.Setter;

import java.util.List;
import java.util.UUID;

@Entity
@Table(name = "programs")
@Getter
@Setter
@NamedEntityGraph(
        name = "program-with-university",
        attributeNodes = @NamedAttributeNode("university")
)
public class Program {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "university_id", nullable = false)
    private University university;

    @Column(name = "program_code", nullable = false)
    private String programCode;

    @Column(name = "program_name", nullable = false)
    private String programName;

    @Column(name = "program_name_kz")
    private String programNameKz;

    @Column(name = "program_name_en")
    private String programNameEn;

    @Column(name = "accredited", nullable = false)
    private boolean accredited;

    @Column(name = "degree", nullable = false)
    private String degree;

    @Column(name = "duration", nullable = false)
    private String duration;

    @Convert(converter = StringListConverter.class)
    @Column(name = "languages", nullable = false)
    private List<String> languages;

    @Column(name = "grant_count")
    private Integer grantCount;

    @Column(name = "passing_score")
    private Integer passingScore;

    @Column(name = "ent_profile")
    private String entProfile;
}
