import { useTranslation } from 'react-i18next';
import type { ReactNode } from 'react';
import './Disclosure.css';

/**
 * A section of a form that starts closed: the fields a person rarely needs stay out of the way,
 * and anything already filled is opened by the caller so nothing is hidden behind a summary.
 */
export function Disclosure({ children, open = false, titleKey = 'common.advanced' }: { children: ReactNode; open?: boolean; titleKey?: string }) {
  const { t } = useTranslation();
  return (
    <details className="disclosure" open={open}>
      <summary className="disclosure__summary">{t(titleKey)}</summary>
      <div className="disclosure__body">{children}</div>
    </details>
  );
}
