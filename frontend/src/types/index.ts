// ==================== Enums ====================

export type ApplicationStatus =
  | 'DRAFT'
  | 'SUBMITTED'
  | 'ENT_VERIFIED'
  | 'UNDER_REVIEW'
  | 'APPROVED'
  | 'REJECTED'
  | 'WAITING_DOCUMENTS';

export type AppRole = 'USER' | 'ADMIN' | 'REVIEWER';

export type DocumentType =
  | 'ID_CARD'
  | 'CERTIFICATE'
  | 'ENT_RESULT'
  | 'TRANSCRIPT'
  | 'ACHIEVEMENT_EVIDENCE'
  | 'OTHER';

export type DocumentVerificationStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export type ApplicationStep =
  | 'PERSONAL'
  | 'EDUCATION'
  | 'PREFERENCES'
  | 'DOCUMENTS'
  | 'SUBMITTED';

// ==================== Auth ====================

export interface RegisterRequest {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  patronymic?: string;
  iin: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface GoogleLoginRequest {
  idToken: string;
}

export interface TokenResponse {
  accessToken: string;
  refreshToken: string;
}

export interface StatusMessageResponse {
  status: string;
  message: string;
}

export interface ConfirmPasswordRequest {
  email: string;
  otpCode: string;
  newPassword: string;
}

// ==================== User ====================

export interface User {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  iin: string;
  role?: AppRole;
  roles?: string[];
}

// ==================== Application ====================

export interface PersonalData {
  firstName: string;
  lastName: string;
  patronymic?: string;
  birthDate: string;
  gender: string;
  phone: string;
  city: string;
  address: string;
  nationality: string;
  iin?: string;
  socialStatus?: string;      
  regionOfResidence?: string;
}

export interface Education {
  schoolName: string;
  graduationYear: number;
  gpa: number;
  entScore: number;
  entCertificateNum: string;
  entProfile: string;
}

export interface Preference {
  priority: number;
  regionId: string;
  universityId: string;
  programId: string;
}

export type AchievementCategory =
  | 'OLYMPIAD'
  | 'COMPETITION'
  | 'SPORTS'
  | 'SCIENCE'
  | 'PROJECT'
  | 'VOLUNTEERING'
  | 'LEADERSHIP'
  | 'CREATIVE'
  | 'OTHER';

export type AchievementLevel =
  | 'SCHOOL'
  | 'DISTRICT'
  | 'CITY'
  | 'REGIONAL'
  | 'NATIONAL'
  | 'INTERNATIONAL';

export type AchievementResult =
  | 'WINNER'
  | 'PRIZE_WINNER'
  | 'FIRST_PLACE'
  | 'SECOND_PLACE'
  | 'THIRD_PLACE'
  | 'FINALIST'
  | 'PARTICIPANT'
  | 'OTHER';

export interface Achievement {
  id?: string;
  sortOrder?: number;
  category: AchievementCategory;
  title: string;
  organizer?: string;
  subjectArea?: string;
  achievementLevel?: AchievementLevel;
  result?: AchievementResult;
  year: number;
  description?: string;
}

export interface Application {
  id: string;
  userId?: string;
  userEmail?: string;
  iin: string;
  status: ApplicationStatus;
  currentStep: string;
  submittedAt: string | null;
  comment?: string;
  essay?: string | null;
  motivationLetter?: string | null;
  createdAt: string;
  updatedAt: string;
  personalData?: PersonalData;
  education?: Education;
  preferences?: Preference[];
  achievements?: Achievement[];
}

export interface ApplicationListItem {
  id: string;
  iin: string;
  status: ApplicationStatus;
  currentStep: string;
  submittedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export type ApplicationEventType =
  | 'SUBMITTED'
  | 'AI_ANALYSIS_COMPLETED'
  | 'REVIEWER_ASSIGNED'
  | 'DOCUMENT_UPLOADED'
  | 'DOCUMENT_VERIFIED'
  | 'DOCUMENT_REJECTED'
  | 'RECOMMENDATION_GIVEN'
  | 'FINAL_DECISION'
  | 'COMMENT_ADDED'
  | 'STATUS_CHANGED'
  | 'CAREER_LINKED';

export interface ApplicationHistoryItem {
  id: string;
  eventType: ApplicationEventType;
  fromStatus?: string | null;
  toStatus?: string | null;
  actorId?: string | null;
  actorRole?: string | null;
  comment?: string | null;
  payload?: Record<string, unknown> | null;
  occurredAt: string;
}

// ==================== Catalog ====================

export interface University {
  id: string;
  name: string;
  nameKz?: string | null;
  nameEn?: string | null;
  city: string;
  region: string;
}

export interface Program {
  id: string;
  universityId: string;
  universityName: string;
  universityNameKz?: string | null;
  universityNameEn?: string | null;
  city: string;
  programCode: string;
  programName: string;
  programNameKz?: string | null;
  programNameEn?: string | null;
  degree: string;
  duration: string;
  regions: string;
  language: string[];
  accredited?: boolean | null;
  grantCount: number;
  passingScore: number;
}

export interface CatalogFilters {
  regions: string[];
  degrees: string[];
  languages: string[];
  entProfiles: string[];
  minScore: number;
  maxScore: number;
}

export interface PaginatedResponse<T> {
  content: T[];
  page: number;
  limit: number;
  totalElements: number;
  totalPages: number;
}

// ==================== Documents ====================

export interface ApplicationDocument {
  id: string;
  achievementId?: string | null;
  type: DocumentType;
  fileName: string;
  url: string;
  uploadedAt: string;
  verificationStatus?: DocumentVerificationStatus | null;
  reviewComment?: string | null;
  reviewedBy?: string | null;
  reviewedAt?: string | null;
}

export interface AddDocumentRequest {
  type: DocumentType;
  fileName: string;
  url: string;
  achievementId?: string;
}

// ==================== Status ====================

export interface ApplicationStatusResponse {
  id: string;
  iin: string;
  status: ApplicationStatus;
  currentStep: string;
  submittedAt: string | null;
  comment?: string;
}

// ==================== Admin ====================

export interface AdminApplicationListItem {
  id: string;
  applicantName: string;
  iin: string;
  entScore: number;
  createdAt: string;
  status: ApplicationStatus;
}

export interface AdminApplicationsParams {
  search?: string;
  status?: ApplicationStatus;
  page?: number;
  limit?: number;
  dateFrom?: string;
  dateTo?: string;
}

export interface AssignRoleRequest {
  email: string;
  roleName: string;
}

// ==================== Manager AI & Analytics ====================
// Бэкенд (admin-service /admin/ai/assist) отдаёт snake_case в applications[]
// и поле sql_used. До унификации DTO держим формат как есть.
export interface ApplicationRef {
  application_id?: string;
  applicant_name?: string;
  region?: string;
  status?: ApplicationStatus | string;
  program_name?: string;
  ai_score?: number;
  reviewer_total_score?: number;
  recommendation?: string;
}

export type AiConfidence = 'HIGH' | 'MEDIUM' | 'LOW';

export interface AiAssistResponse {
  answer: string;
  applications: ApplicationRef[];
  raw_rows?: Record<string, unknown>[];
  confidence: AiConfidence;
  sql_used?: string;
  conversation_id: string;
  message_id: string;
  created_at: string;
}

export interface ChatSummary {
  id: string;
  title: string;
  created_at: string;
  updated_at: string;
  message_count: number;
}

export type ChatRole = 'user' | 'assistant';

export interface ChatMessage {
  id: string;
  role: ChatRole;
  content: string;
  sql_used?: string | null;
  applications?: ApplicationRef[] | null;
  confidence?: AiConfidence | null;
  created_at: string;
}

export interface ChatDetail {
  id: string;
  title: string;
  created_at: string;
  updated_at: string;
  messages: ChatMessage[];
}

// Соответствует AnalyticsResponse из admin-service.
// conversionRate — доля 0..1 (умножить на 100 для процентов в UI).
export interface AdminAnalyticsRegion {
  region: string;
  total: number;
  approved: number;
  avgAIScore: number;
  avgReviewerScore: number;
}

export interface AdminAnalyticsResponse {
  totalApplications: number;
  byStatus: Partial<Record<ApplicationStatus, number>>;
  conversionRate: number;
  avgAIScore: number;
  avgReviewerScore: number;
  byRegion: AdminAnalyticsRegion[];
  topRejectionReasons: { reason: string; count: number }[];
}

// ==================== Review ====================

export type ReviewRecommendation = 'APPROVE' | 'REJECT' | 'REQUEST_DOCUMENTS';

export interface ReviewApplicationListItem {
  applicationId: string;
  applicantName: string | null;
  iin: string;
  userEmail: string;
  status: ApplicationStatus;
  submittedAt: string | null;
  assignedAt: string;
  recommendation?: ReviewRecommendation | null;
  region?: string;
  gpa?: number;
  entScore?: number;
  aiScore?: number;
  aiTier?: 'STRONG' | 'MEDIUM' | 'WEAK';
  daysSinceSubmission?: number;
  aiFlagsCount?: number;
  approvedDocsCount?: number;
  totalDocsCount?: number;
  hasRejectedDocs?: boolean;
}

export interface ReviewDocumentSummary {
  totalDocuments: number;
  approvedDocuments: number;
  rejectedDocuments: number;
  pendingDocuments: number;
  canApprove: boolean;
  shouldRequestDocuments: boolean;
}

export interface AiAnalysisData {
  summary?: string | null;
  extractedAchievements: string[];
  statedGoals?: string | null;
  missingInformationFlags: string[];
  consistencyWarnings: string[];
  reviewerSupportNotes?: string | null;

  score: number;
  tier: 'STRONG' | 'MEDIUM' | 'WEAK';
  perCriterionScores: {
    ENT_SCORE: number;
    GPA: number;
    ACHIEVEMENTS: number;
    MOTIVATION: number;
    SOCIAL_STATUS: number;
  };
  perCriterionReasoning: {
    ENT_SCORE: string;
    GPA: string;
    ACHIEVEMENTS: string;
    MOTIVATION: string;
    SOCIAL_STATUS: string;
  };
}

export interface AiAnalysisDetail {
  status: string;
  modelVersion?: string | null;
  generatedAt?: string | null;
  analysisData?: AiAnalysisData | null;
  errorMessage?: string | null;
}

export interface ReviewAssignmentDetail {
  id: string;
  applicationId: string;
  reviewerId: string;
  reviewerEmail: string;
  assignedBy: string;
  assignedAt: string;
}

export interface ReviewScoreDetail {
  id?: string;
  criterionCode: string;
  score: number;
  note?: string | null;
}

export interface ReviewAssessmentDetail {
  id: string;
  applicationId: string;
  reviewerId: string;
  recommendation: ReviewRecommendation;
  justification: string;
  aiOverrideNote?: string | null;
  finalStatus?: ApplicationStatus | null;
  finalComment?: string | null;
  decidedBy?: string | null;
  decidedAt?: string | null;
  createdAt: string;
  updatedAt: string;
  scores: ReviewScoreDetail[];
}

export interface ReviewWorkspaceApplication extends Application {
  applicantName?: string | null;
}

export interface ReviewWorkspace {
  application: ReviewWorkspaceApplication;
  documents: ApplicationDocument[];
  documentSummary: ReviewDocumentSummary;
  assignment?: ReviewAssignmentDetail | null;
  assessment?: ReviewAssessmentDetail | null;
  aiAnalysis?: AiAnalysisDetail | null;
}

export interface ReviewAssessmentRequestPayload {
  recommendation: ReviewRecommendation;
  justification: string;
  aiOverrideNote?: string;
  scores: Array<{
    criterionCode: string;
    score: number;
    note?: string;
  }>;
}

export interface ReviewDecisionRequestPayload {
  status: ApplicationStatus;
  comment?: string;
}

export interface AssignReviewerPayload {
  reviewerEmail: string;
}

// ==================== Monitoring ====================

export type RecipientMonitoringStatus = 'ACTIVE' | 'ON_HOLD' | 'COMPLETED' | 'TERMINATED';
export type ComplianceStatus = 'ON_TRACK' | 'WARNING' | 'NON_COMPLIANT';
export type AlertStatus = 'OPEN' | 'ACKNOWLEDGED' | 'RESOLVED';
export type AlertSeverity = 'INFO' | 'WARNING' | 'CRITICAL';

export interface MonitoringDashboardSummary {
  activeRecipients: number;
  onHoldRecipients: number;
  completedRecipients: number;
  terminatedRecipients: number;
  onTrackRecipients: number;
  warningRecipients: number;
  nonCompliantRecipients: number;
  openAlerts: number;
  criticalOpenAlerts: number;
}

export interface MonitoringRecipientListItem {
  id: string;
  applicationId: string;
  applicantName: string;
  userEmail: string;
  iin: string;
  institutionName: string;
  specialization: string;
  grantPeriodLabel: string;
  grantStartDate?: string | null;
  grantEndDate?: string | null;
  status: RecipientMonitoringStatus;
  currentComplianceStatus: ComplianceStatus;
  latestPeriodLabel?: string | null;
  latestRecordedGpa?: number | null;
  openAlerts: number;
  activatedAt: string;
  updatedAt: string;
}

export interface MonitoringAcademicPeriod {
  id: string;
  periodCode: string;
  periodLabel: string;
  gpa?: number | null;
  creditsCompleted?: number | null;
  attendanceRate?: number | null;
  complianceStatus?: ComplianceStatus | null;
  supportNote?: string | null;
  reportedBy?: string | null;
  reportedAt?: string | null;
}

export interface MonitoringAlert {
  id: string;
  academicPeriodId?: string | null;
  severity: AlertSeverity;
  status: AlertStatus;
  title: string;
  message: string;
  thresholdValue?: number | null;
  observedValue?: number | null;
  actionNote?: string | null;
  triggeredAt: string;
  acknowledgedBy?: string | null;
  acknowledgedAt?: string | null;
  resolvedBy?: string | null;
  resolvedAt?: string | null;
}

export interface MonitoringRecipient {
  id: string;
  applicationId: string;
  recipientUserId: string;
  applicantName: string;
  userEmail: string;
  iin: string;
  institutionName: string;
  specialization: string;
  grantPeriodLabel: string;
  grantStartDate?: string | null;
  grantEndDate?: string | null;
  minimumGpa: number;
  status: RecipientMonitoringStatus;
  currentComplianceStatus: ComplianceStatus;
  latestPeriodLabel?: string | null;
  latestRecordedGpa?: number | null;
  notes?: string | null;
  activatedBy: string;
  activatedAt: string;
  updatedAt: string;
  periods: MonitoringAcademicPeriod[];
  alerts: MonitoringAlert[];
}

export interface ActivateMonitoringRecipientRequest {
  institutionName: string;
  specialization: string;
  grantPeriodLabel: string;
  grantStartDate?: string;
  grantEndDate?: string;
  minimumGpa?: number;
  notes?: string;
}

export interface MonitoringRecipientsParams {
  status?: RecipientMonitoringStatus;
  complianceStatus?: ComplianceStatus;
}

export interface UpsertAcademicPeriodRequest {
  periodCode: string;
  periodLabel: string;
  gpa?: number;
  creditsCompleted?: number;
  attendanceRate?: number;
  complianceStatus?: ComplianceStatus;
  supportNote?: string;
}

export interface UpdateMonitoringAlertRequest {
  status: AlertStatus;
  actionNote?: string;
}
