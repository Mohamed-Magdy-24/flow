import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useToast } from '../../design-system/components';
import { missingRequiredFields, namesOf } from './requiredFields';

/**
 * One place that answers a save with empty required fields, for every form on
 * the page. It listens in the capture phase, before a form's own handler, so
 * the answer is the same everywhere: the fields that are missing are named in
 * one sentence and the first of them takes the cursor.
 *
 * Forms whose save button is disabled until they are complete never reach
 * this; it is for the ones that submit and then fail.
 */
export function useRequiredFieldReport(): void {
  const toast = useToast();
  const { t } = useTranslation();

  useEffect(() => {
    const onSubmit = (event: Event) => {
      const form = event.target;
      if (!(form instanceof HTMLFormElement)) return;
      const missing = missingRequiredFields(form);
      if (missing.length === 0) return;
      event.preventDefault();
      event.stopPropagation();
      const names = new Intl.ListFormat(document.documentElement.lang || 'en', {
        style: 'long',
        type: 'conjunction',
      }).format(namesOf(missing));
      toast('error', t('common.missingRequired', { names }));
      missing[0]?.control.focus();
    };
    document.addEventListener('submit', onSubmit, true);
    return () => document.removeEventListener('submit', onSubmit, true);
  }, [toast, t]);
}
