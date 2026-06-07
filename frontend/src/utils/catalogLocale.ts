import i18n from '@/i18n';
import type { Program, University } from '@/types';

type Lang = 'ru' | 'kk' | 'en';

function activeLang(): Lang {
  const code = (i18n.resolvedLanguage || i18n.language || 'ru').toLowerCase();
  if (code.startsWith('kk') || code.startsWith('kz')) return 'kk';
  if (code.startsWith('en')) return 'en';
  return 'ru';
}

function pickLocalized(
  ru: string,
  kz?: string | null,
  en?: string | null,
): string {
  const lang = activeLang();
  if (lang === 'kk' && kz && kz.trim()) return kz;
  if (lang === 'en' && en && en.trim()) return en;
  return ru;
}

export function programDisplayName(p: Program): string {
  return pickLocalized(p.programName, p.programNameKz, p.programNameEn);
}

export function universityDisplayName(p: Program): string {
  return pickLocalized(p.universityName, p.universityNameKz, p.universityNameEn);
}

export function universityListName(u: University): string {
  return pickLocalized(u.name, u.nameKz, u.nameEn);
}

/**
 * Перевод значений из конечных множеств (degree, region, ent profile и т.д.),
 * которые сервер возвращает только по-русски. Если перевода в i18n нет —
 * показываем исходную строку.
 */
export function translateDict(namespace: string, value: string | null | undefined): string {
  if (!value) return '';
  const key = `${namespace}.${value}`;
  const translated = i18n.t(key);
  return translated === key ? value : translated;
}
