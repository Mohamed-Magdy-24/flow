import { useMutation } from '@tanstack/react-query';
import { useRef } from 'react';
import { useViewModelState } from '../../../shared/hooks/useViewModelState';
import { useTranslation } from 'react-i18next';
import { useToast } from '../../../design-system/components';
import { queries } from '../../../shared/api/queries';
import { ALL_SITES, useAuth } from '../../../shared/auth/AuthContext';
import { useApiError, useFieldErrors } from '../../../shared/hooks/useApiError';
import { isZipImport } from './archiveImportReport';
import type { ImportReport } from './ImportReport';
import { ImportNothing } from './ImportNothing';

export interface ArchiveAddForm {
  siteId: string; typeCode: string; title: string; referenceNo: string;
  docDate: string; notes: string; files: File[]; bulk: boolean;
  report: ImportReport | null; confirmDiscard: boolean;
}

/** Archive add-dialog state and save flow; AddDialog only renders this model. */
export function useArchiveAddDialog(onClose: () => void, onDone: (createdSiteId?: string) => void) {
  const { t } = useTranslation();
  const { profile, activeSite } = useAuth();
  const toast = useToast();
  const apiError = useApiError();
  const fieldErrors = useFieldErrors();
  const fileRef = useRef<HTMLInputElement | null>(null);
  const defaultSite = activeSite !== ALL_SITES ? activeSite : (profile?.sites[0]?.id ?? '');
  const { state: form, patch } = useViewModelState<ArchiveAddForm>(() => ({
    siteId: defaultSite, typeCode: '', title: '', referenceNo: '', docDate: '',
    notes: '', files: [], bulk: false, report: null, confirmDiscard: false,
  }));
  const { siteId, typeCode, title, referenceNo, docDate, notes, files, bulk } = form;
  const isZip = isZipImport(files);

  const save = useMutation({
    mutationFn: async () => {
      if (isZip) {
        const r = await queries.archiveImport(files[0]!, { siteId, typeCode: typeCode.trim(), docDate });
        patch({ report: r });
        if (r.created === 0) throw new ImportNothing();
        return r;
      } else if (bulk) {
        for (const f of files) {
          const item = await queries.archiveCreate({ siteId, typeCode: typeCode.trim(), title: f.name, referenceNo: referenceNo.trim() || undefined, docDate, notes: notes.trim() || undefined });
          await queries.archiveUpload(item.id, f);
        }
      } else {
        const item = await queries.archiveCreate({ siteId, typeCode: typeCode.trim(), title: title.trim(), referenceNo: referenceNo.trim() || undefined, docDate, notes: notes.trim() || undefined });
        for (const f of files) await queries.archiveUpload(item.id, f);
        return item;
      }
    },
    onSuccess: (r) => {
      if (r && 'created' in r) { toast('success', t('archive.importDone', { count: r.created })); return; }
      toast('success', t('archive.created')); onDone((r as { siteId?: string } | undefined)?.siteId);
    },
    onError: (e) => { if (!(e instanceof ImportNothing)) toast('error', apiError(e)); },
  });

  const ready = !!siteId && !!typeCode.trim() && !!docDate && (isZip ? files.length === 1 : bulk ? files.length > 0 : !!title.trim());
  // A panel that closes on any click outside it throws away six filled fields without a word. Nothing is
  // stored until Save, so leaving with something typed asks first; an untouched panel still closes freely.
  const dirty = Boolean(typeCode.trim() || title.trim() || referenceNo.trim() || docDate || notes.trim() || files.length);
  const requestClose = () => {
    if (dirty) { patch({ confirmDiscard: true }); return; }
    onClose();
  };
  return { profile, fileRef, form, patch, isZip, save, saveFields: fieldErrors(save.error), ready, requestClose };
}
