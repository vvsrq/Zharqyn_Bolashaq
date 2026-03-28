// ==================== Enums ====================

export type ApplicationStatus =
  | 'DRAFT'
  | 'SUBMITTED'
  | 'ENT_VERIFIED'
  | 'UNDER_REVIEW'
  | 'APPROVED'
  | 'REJECTED'
  | 'WAITING_DOCUMENTS';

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
  role?: string;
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

// ==================== Catalog ====================

export interface University {
  id: string;
  name: string;
  city: string;
  region: string;
}

export interface Program {
  id: string;
  universityId: string;
  universityName: string;
  city: string;
  programCode: string;
  programName: string;
  degree: string;
  duration: string;
  regions: string;
  language: string[];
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
