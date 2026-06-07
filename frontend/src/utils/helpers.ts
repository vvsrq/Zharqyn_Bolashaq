import { clsx, type ClassValue } from 'clsx';
import type {
  AchievementCategory,
  AchievementLevel,
  AchievementResult,
  AlertSeverity,
  AlertStatus,
  ApplicationEventType,
  ApplicationStatus,
  ComplianceStatus,
  DocumentType,
  DocumentVerificationStatus,
  RecipientMonitoringStatus,
  ReviewRecommendation,
} from '@/types';

export function cn(...inputs: ClassValue[]) {
  return clsx(inputs);
}

export const STATUS_LABELS: Record<ApplicationStatus, string> = {
  DRAFT: 'Черновик',
  SUBMITTED: 'Отправлена',
  ENT_VERIFIED: 'ЕНТ проверено',
  UNDER_REVIEW: 'На рассмотрении',
  APPROVED: 'Одобрена',
  REJECTED: 'Отклонена',
  WAITING_DOCUMENTS: 'Ожидание документов',
};

export const EVENT_TYPE_LABELS: Record<ApplicationEventType, string> = {
  SUBMITTED: 'Заявка отправлена',
  AI_ANALYSIS_COMPLETED: 'AI-анализ завершён',
  REVIEWER_ASSIGNED: 'Назначен рецензент',
  DOCUMENT_UPLOADED: 'Загружен документ',
  DOCUMENT_VERIFIED: 'Документ подтверждён',
  DOCUMENT_REJECTED: 'Документ отклонён',
  RECOMMENDATION_GIVEN: 'Рекомендация рецензента',
  FINAL_DECISION: 'Финальное решение',
  COMMENT_ADDED: 'Добавлен комментарий',
  STATUS_CHANGED: 'Изменён статус',
  CAREER_LINKED: 'Привязка профориентации',
};

export const STATUS_COLORS: Record<ApplicationStatus, string> = {
  DRAFT: 'bg-surface-200 text-surface-700',
  SUBMITTED: 'bg-blue-100 text-blue-800',
  ENT_VERIFIED: 'bg-cyan-100 text-cyan-800',
  UNDER_REVIEW: 'bg-amber-100 text-amber-800',
  APPROVED: 'bg-emerald-100 text-emerald-800',
  REJECTED: 'bg-red-100 text-red-800',
  WAITING_DOCUMENTS: 'bg-orange-100 text-orange-800',
};

export const DOCUMENT_TYPE_LABELS: Record<DocumentType, string> = {
  ID_CARD: 'Удостоверение личности',
  CERTIFICATE: 'Аттестат',
  ENT_RESULT: 'Результат ЕНТ',
  TRANSCRIPT: 'Транскрипт',
  ACHIEVEMENT_EVIDENCE: 'Подтверждение достижения',
  OTHER: 'Другое',
};

export const DOCUMENT_VERIFICATION_LABELS: Record<DocumentVerificationStatus, string> = {
  PENDING: 'На проверке',
  APPROVED: 'Подтверждён',
  REJECTED: 'Отклонён',
};

export const DOCUMENT_VERIFICATION_COLORS: Record<DocumentVerificationStatus, string> = {
  PENDING: 'bg-amber-100 text-amber-800',
  APPROVED: 'bg-emerald-100 text-emerald-800',
  REJECTED: 'bg-red-100 text-red-800',
};

export const REVIEW_RECOMMENDATION_LABELS: Record<ReviewRecommendation, string> = {
  APPROVE: 'Рекомендовать к одобрению',
  REJECT: 'Рекомендовать отклонение',
  REQUEST_DOCUMENTS: 'Запросить документы',
};

export const REVIEW_RECOMMENDATION_COLORS: Record<ReviewRecommendation, string> = {
  APPROVE: 'bg-emerald-100 text-emerald-800',
  REJECT: 'bg-red-100 text-red-800',
  REQUEST_DOCUMENTS: 'bg-amber-100 text-amber-800',
};

export const MONITORING_STATUS_LABELS: Record<RecipientMonitoringStatus, string> = {
  ACTIVE: 'Активен',
  ON_HOLD: 'На паузе',
  COMPLETED: 'Завершён',
  TERMINATED: 'Прекращён',
};

export const MONITORING_STATUS_COLORS: Record<RecipientMonitoringStatus, string> = {
  ACTIVE: 'bg-emerald-100 text-emerald-800',
  ON_HOLD: 'bg-amber-100 text-amber-800',
  COMPLETED: 'bg-cyan-100 text-cyan-800',
  TERMINATED: 'bg-red-100 text-red-800',
};

export const COMPLIANCE_STATUS_LABELS: Record<ComplianceStatus, string> = {
  ON_TRACK: 'В норме',
  WARNING: 'Есть риски',
  NON_COMPLIANT: 'Не соответствует',
};

export const COMPLIANCE_STATUS_COLORS: Record<ComplianceStatus, string> = {
  ON_TRACK: 'bg-emerald-100 text-emerald-800',
  WARNING: 'bg-amber-100 text-amber-800',
  NON_COMPLIANT: 'bg-red-100 text-red-800',
};

export const ALERT_STATUS_LABELS: Record<AlertStatus, string> = {
  OPEN: 'Открыт',
  ACKNOWLEDGED: 'В работе',
  RESOLVED: 'Закрыт',
};

export const ALERT_STATUS_COLORS: Record<AlertStatus, string> = {
  OPEN: 'bg-red-100 text-red-800',
  ACKNOWLEDGED: 'bg-amber-100 text-amber-800',
  RESOLVED: 'bg-emerald-100 text-emerald-800',
};

export const ALERT_SEVERITY_LABELS: Record<AlertSeverity, string> = {
  INFO: 'Info',
  WARNING: 'Warning',
  CRITICAL: 'Critical',
};

export const ALERT_SEVERITY_COLORS: Record<AlertSeverity, string> = {
  INFO: 'bg-cyan-100 text-cyan-800',
  WARNING: 'bg-amber-100 text-amber-800',
  CRITICAL: 'bg-red-100 text-red-800',
};

export const ACHIEVEMENT_CATEGORY_LABELS: Record<AchievementCategory, string> = {
  OLYMPIAD: 'Олимпиада',
  COMPETITION: 'Соревнование',
  SPORTS: 'Спорт',
  SCIENCE: 'Наука',
  PROJECT: 'Проект',
  VOLUNTEERING: 'Волонтёрство',
  LEADERSHIP: 'Лидерство',
  CREATIVE: 'Творчество',
  OTHER: 'Другое',
};

export const ACHIEVEMENT_LEVEL_LABELS: Record<AchievementLevel, string> = {
  SCHOOL: 'Школьный',
  DISTRICT: 'Районный',
  CITY: 'Городской',
  REGIONAL: 'Областной',
  NATIONAL: 'Республиканский',
  INTERNATIONAL: 'Международный',
};

export const ACHIEVEMENT_RESULT_LABELS: Record<AchievementResult, string> = {
  WINNER: 'Победитель',
  PRIZE_WINNER: 'Призёр',
  FIRST_PLACE: '1 место',
  SECOND_PLACE: '2 место',
  THIRD_PLACE: '3 место',
  FINALIST: 'Финалист',
  PARTICIPANT: 'Участник',
  OTHER: 'Другое',
};

export function formatDate(dateStr: string | null): string {
  if (!dateStr) return '—';
  return new Date(dateStr).toLocaleDateString('ru-RU', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

export function formatDateTime(dateStr: string | null): string {
  if (!dateStr) return '—';
  return new Date(dateStr).toLocaleString('ru-RU', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

const GENDER_LABELS: Record<string, string> = {
  MALE: 'Мужчина',
  FEMALE: 'Женщина',
};

export function formatGender(gender: string | null | undefined): string {
  if (!gender) return '—';
  return GENDER_LABELS[gender] || gender;
}

export function formatNumber(value: number | null | undefined, digits = 2): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return '—';
  }

  return new Intl.NumberFormat('ru-RU', {
    minimumFractionDigits: 0,
    maximumFractionDigits: digits,
  }).format(value);
}

export function downloadBlob(blob: Blob, fileName: string) {
  const objectUrl = window.URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(objectUrl);
}

export const SOCIAL_STATUS_LABELS: Record<string, string> = {
  NONE: 'Нет (на общих основаниях)',
  ORPHAN: 'Сирота / Оставшийся без попечения',
  LARGE_FAMILY: 'Многодетная семья',
  DISABILITY: 'Инвалидность (1-2 группа)',
  LOW_INCOME: 'Низкий доход',
  RURAL: 'Сельская квота',
};

export const AI_TIER_COLORS = {
  STRONG: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  MEDIUM: 'bg-amber-100 text-amber-800 border-amber-200',
  WEAK: 'bg-red-100 text-red-800 border-red-200',
};

export function maskName(fullName: string | null): string {
  if (!fullName) return 'Скрыто';
  const parts = fullName.trim().split(' ');
  if (parts.length < 2) return fullName;
  return `${parts[0][0]}. ${parts[1]}`;
}