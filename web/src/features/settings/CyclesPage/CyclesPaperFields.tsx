import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Select } from '../../../design-system/components';
import type { PayloadDto } from '../../../shared/payload';

/**
 * The start card names the paper it raises, picked from the types that exist. His words: "it is not
 * allowed to start or write any name and that's it; the papers he made must appear to him". So this
 * is a list, never free text, and when there is nothing to pick the card says so and offers to make
 * one, instead of letting a name be typed that means nothing.
 */
export function CyclesPaperFields({ node, types, i18n, nodeUpdate }: PayloadDto) {
  const { t } = useTranslation();
  const items = (types.data?.items ?? []).filter((type: PayloadDto) => type.enabled !== false);
  const chosen = (node.config.documentTypeCode as string | undefined) ?? '';
  const paper = items.find((type: PayloadDto) => type.code === chosen);
  const nameOf = (type: PayloadDto) => (i18n.language === 'ar' ? type.nameAr : type.nameEn) ?? type.code;
  if (items.length === 0) {
    return (
      <p className="cboard__hint">
        {t('canvas.noPapers')} <Link to="/settings/document-types">{t('canvas.noPapersAction')}</Link>
      </p>
    );
  }
  return (
    <>
      <Select label={t('canvas.paper')} required value={chosen}
        onChange={(e) => {
          const picked = items.find((type: PayloadDto) => type.code === e.target.value);
          // The card is named after the paper it raises, in the reader's language, so the board says
          // which paper it is instead of a code.
          nodeUpdate(node.id, { config: { ...node.config, documentTypeCode: picked?.code ?? null }, ...(picked ? { label: nameOf(picked) } : {}) });
        }}>
        <option value="">{t('canvas.choosePaper')}</option>
        {items.map((type: PayloadDto) => <option key={type.code} value={type.code}>{type.code} · {nameOf(type)}</option>)}
      </Select>
      {paper && (
        <p className="cboard__hint">
          {t('canvas.paperSummary', {
            roles: (paper.creatorRoles ?? []).join(', ') || t('canvas.paperNoRoles'),
            count: Array.isArray(paper.fields) ? paper.fields.length : 0,
          })}
        </p>
      )}
    </>
  );
}
