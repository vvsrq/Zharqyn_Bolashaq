import { clsx, type ClassValue } from 'clsx';
import type {
  AchievementCategory,
  AchievementLevel,
  AchievementResult,
  ApplicationStatus,
  DocumentType,
  DocumentVerificationStatus,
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
