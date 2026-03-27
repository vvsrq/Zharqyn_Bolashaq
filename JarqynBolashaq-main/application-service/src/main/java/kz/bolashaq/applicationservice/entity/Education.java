package kz.bolashaq.applicationservice.entity;

import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;
import java.util.UUID;

@Entity
@Table(name = "education")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Education {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @OneToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "application_id", nullable = false, unique = true)
    private Application application;

    @Column(name = "school_name")
    private String schoolName;

    @Column(name = "graduation_year")
    private Integer graduationYear;

    @Column(name = "gpa", precision = 4, scale = 2)
    private BigDecimal gpa;

    @Column(name = "ent_score")
    private Integer entScore;

    @Column(name = "ent_certificate_num", length = 100)
    private String entCertificateNum;

    @Column(name = "ent_profile", length = 100)
    private String entProfile;
}
