package kz.bolashaq.reviewservice.entity;

import jakarta.persistence.*;
import lombok.*;

import java.util.UUID;

@Entity
@Table(name = "preferences")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Preference {

    @Id
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "application_id", nullable = false)
    private Application application;

    @Column(name = "priority", nullable = false)
    private Integer priority;

    @Column(name = "region_id")
    private String regionId;

    @Column(name = "university_id")
    private UUID universityId;

    @Column(name = "program_id")
    private UUID programId;
}
