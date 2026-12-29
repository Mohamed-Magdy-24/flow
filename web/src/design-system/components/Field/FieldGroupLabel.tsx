import { useTranslation } from 'react-i18next';
import './Field.css';

/**
 * The label above a group of controls (roles, sites): the same required and optional marking the
 * single fields carry, so a group never reads as mandatory when it is not.
 */
export function FieldGroupLabel({ label, required, optional }: { label: string; required?: boolean; optional?: boolean }) {
  const { t } = useTranslation();
  return (
    <div className="field__head">
      <div className="field__labelgroup">
        <span className="field__label">{label}</span>
        {required && (
          <span className="field__required" aria-hidden="true">
            *
          </span>
        )}
        {required && <span className="field__sr-only">{t('common.required')}</span>}
      </div>
      {!required && optional && <span className="field__optional">{t('common.optional')}</span>}
    </div>
  );
}
