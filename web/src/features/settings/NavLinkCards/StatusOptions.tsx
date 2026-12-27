import type { AdminDocType } from '../../../shared/api/types';

export function statusOptions(type: AdminDocType | undefined, lang: string): { code: string; label: string }[] {
  if (!type) return [];
  return type.statuses.map((s) => ({
    code: s.code,
    label: (lang === 'ar' ? s.nameAr ?? s.nameEn : s.nameEn ?? s.nameAr) ?? s.code,
  }));
}
