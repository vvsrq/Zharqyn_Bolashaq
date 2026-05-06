package kz.bolashaq.reviewservice.entity;

public enum CriterionCode {
    ENT_SCORE(25),
    GPA(15),
    ACHIEVEMENTS(20),
    MOTIVATION(25),
    SOCIAL_STATUS(15);

    public static final int TOTAL_MAX_SCORE = 100;

    private final int maxScore;

    CriterionCode(int maxScore) {
        this.maxScore = maxScore;
    }

    public int getMaxScore() {
        return maxScore;
    }
}
