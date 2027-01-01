import { useTranslation } from 'react-i18next';
import { PRINT_PARTS, type PaperSize, type PrintPart } from './usePrintOptions';

/** The choice of parts and paper, above the sheet and never printed with it. */
export function PrintOptions({ parts, toggle, paper, setPaper }: {
  parts: Record<PrintPart, boolean>;
  toggle: (part: PrintPart, on: boolean) => void;
  paper: PaperSize;
  setPaper: (paper: PaperSize) => void;
}) {
  const { t } = useTranslation();
  return (
    <div className="sheet-page__options" role="group" aria-label={t('print.chooseParts')}>
      {PRINT_PARTS.map((part) => (
        <label key={part} className="sheet-page__option">
          <input type="checkbox" checked={parts[part]} onChange={(event) => toggle(part, event.target.checked)}
            aria-label={t(`print.parts.${part}`)} />
          {t(`print.parts.${part}`)}
        </label>
      ))}
      <label className="sheet-page__option">
        {t('print.paper')}
        <select value={paper} onChange={(event) => setPaper(event.target.value as PaperSize)} aria-label={t('print.paper')}>
          {(['A4', 'A5'] as PaperSize[]).map((size) => (
            <option key={size} value={size}>{t(`print.papers.${size}`)}</option>
          ))}
        </select>
      </label>
    </div>
  );
}
