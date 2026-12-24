import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Button, Card, EmptyState, Input, QueryError, Select, SkeletonRows, Textarea, useToast } from '../../design-system/components';
import { PersonSelect } from './PersonSelect';
import { PageHeader } from '../../layout/PageHeader';
import { api, newIdempotencyKey } from '../../shared/api/client';
import { DEFAULT_CURRENCY } from '../../shared/format';
import { queries } from '../../shared/api/queries';
import type { DocumentDetail, FormField } from '../../shared/api/types';
import { ALL_SITES, useAuth } from '../../shared/auth/AuthContext';
import { useApiError, useFieldErrors } from '../../shared/hooks/useApiError';
import { DateField } from '../../shared/DateField';
import { parseAmountInput, parseNumberInput } from '../../shared/numerals';
import { clearDraft, loadDraft, useAutosaveDraft } from '../../shared/drafts/draft-store';
import { KeyboardNextBar } from '../../shared/keyboard/KeyboardNextBar';



/** The draft was saved but the submit step was refused. */
class DraftSavedError extends Error {
  constructor(readonly docId: string, readonly reason: unknown) {
    super('draft saved, submit refused');
  }
}

type Values = Record<string, string>;

function toPayload(fields: FormField[], values: Values): Record<string, unknown> {
  const payload: Record<string, unknown> = {};
  for (const f of fields) {
    const raw = (values[f.key] ?? '').trim();
    if (raw === '') continue;
    payload[f.key] = f.type === 'number' ? (parseNumberInput(raw) ?? raw) : raw;
  }
  return payload;
}

/** Create a draft, or edit an existing draft or returned document (spec S03). */
export function DocumentFormPage() {
  const { id } = useParams();
  const editing = Boolean(id);
  const { t, i18n } = useTranslation();
  const { profile, activeSite, can } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const queryClient = useQueryClient();
  const apiError = useApiError();
  const fieldErrors = useFieldErrors();

  const [searchParams] = useSearchParams();
  const fromId = searchParams.get('from');
  const types = useQuery({ queryKey: ['types'], queryFn: queries.types });
  const existing = useQuery({ queryKey: ['document', id], queryFn: () => queries.detail(id!), enabled: editing });
  const duplicateSource = useQuery({ queryKey: ['document', fromId], queryFn: () => queries.detail(fromId!), enabled: !editing && Boolean(fromId) });

  const [typeCode, setTypeCode] = useState('');
  const [onBehalf, setOnBehalf] = useState('');
  const [siteId, setSiteId] = useState(() => (activeSite !== ALL_SITES ? activeSite : (profile?.sites.find((s) => s.isDefault)?.id ?? profile?.sites[0]?.id ?? '')));
  const [summary, setSummary] = useState('');
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState(DEFAULT_CURRENCY);
  const [values, setValues] = useState<Values>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [hydrated, setHydrated] = useState(false);
  // One idempotency key per intended paper: retrying the same body (a lost
  // answer, a double click) replays the first creation instead of raising a
  // duplicate draft, and editing the form mints a fresh key for the new body.
  const createKey = useRef<{ body: string; key: string } | null>(null);
  // Synchronous double-submit lock: isPending only flips on the next render,
  // so two taps in the same tick would both pass a state check. The client
  // also dedupes the identical in-flight write and the create carries an
  // idempotency key, so a repeat can never raise a second paper.
  const submitLock = useRef(false);
  const [draftRestored, setDraftRestored] = useState(false);

  const detail: DocumentDetail | undefined = existing.data ?? duplicateSource.data;
  if (detail && !hydrated) {
    setHydrated(true);
    setTypeCode(detail.typeCode);
    setSiteId(detail.siteId);
    setSummary(detail.summary);
    setAmount(detail.amount ?? '');
    setCurrency(detail.currency ?? DEFAULT_CURRENCY);
    setValues(Object.fromEntries(Object.entries(detail.payload).map(([k, v]) => [k, String(v)])));
  }

  const type = types.data?.items.find((x) => x.code === typeCode);
  // A reference field is written by a system outside Flow, so the person filling the form never sees it.
  const fields = (type?.formSchema.fields ?? []).filter((f) => f.reference !== true);

  // Autosave, non-sensitive choices only: the paper type, factory and
  // currency, plus select/date answers. The summary, the amount and every
  // written or numeric field stay off the device -- they are the paper's
  // content, and localStorage is readable by anyone holding it unlocked.
  const draftFormId = 'document-new';
  const draftAllowedKeys = useMemo(() => {
    const keys = ['typeCode', 'siteId', 'currency'];
    for (const item of types.data?.items ?? [])
      for (const f of item.formSchema.fields) if (f.type === 'select' || f.type === 'date') keys.push(`field:${f.key}`);
    return keys;
  }, [types.data]);
  const draftValues = useMemo(() => {
    const out: Record<string, string> = { typeCode, siteId, currency };
    for (const f of fields) if (f.type === 'select' || f.type === 'date') out[`field:${f.key}`] = values[f.key] ?? '';
    return out;
    // fields is derived from typeCode, already a dependency through it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [typeCode, siteId, currency, values]);
  useAutosaveDraft({
    userId: profile?.id ?? '',
    formId: draftFormId,
    values: draftValues,
    allowedKeys: draftAllowedKeys,
    enabled: !editing && !fromId && Boolean(profile?.id),
  });
  const draftRestoreTried = useRef(false);
  useEffect(() => {
    if (editing || fromId || !profile?.id || !types.data || draftRestoreTried.current) return;
    draftRestoreTried.current = true;
    const draft = loadDraft(profile.id, draftFormId, draftAllowedKeys);
    if (!draft) return;
    if (draft.typeCode && types.data.items.some((x) => x.code === draft.typeCode)) setTypeCode(draft.typeCode);
    if (draft.siteId && profile.sites.some((x) => x.id === draft.siteId)) setSiteId(draft.siteId);
    if (draft.currency) setCurrency(draft.currency);
    const restoredValues = Object.fromEntries(
      Object.entries(draft).filter(([k]) => k.startsWith('field:')).map(([k, v]) => [k.slice('field:'.length), v]),
    );
    if (Object.keys(restoredValues).length > 0) setValues(restoredValues);
    setDraftRestored(true);
  }, [editing, fromId, profile, types.data, draftAllowedKeys]);

  const save = useMutation({
    mutationFn: async (submitAfter: boolean) => {
      const body = {
        summary: summary.trim(),
        amount: amount.trim() === '' ? null : (parseAmountInput(amount) ?? amount.trim()),
        currency: amount.trim() === '' ? null : currency,
        payload: toPayload(fields, values),
      };
      let docId = id;
      let version = detail?.version ?? 0;
      if (editing && detail) {
        await api(`/documents/${id}`, { method: 'PATCH', body: { ...body, version } });
        version += 1;
      } else {
        const createBody = { ...body, typeCode, siteId, ...(onBehalf ? { onBehalfOfId: onBehalf } : {}) };
        const fingerprint = JSON.stringify(createBody);
        if (createKey.current?.body !== fingerprint) createKey.current = { body: fingerprint, key: newIdempotencyKey() };
        const created = await api<{ id: string; version: number }>('/documents', { method: 'POST', body: createBody, idempotencyKey: createKey.current.key });
        docId = created.id;
        version = created.version;
      }
      if (submitAfter) {
        // The draft is already saved; if the submit is refused (for example a missing attachment) the page opens that draft instead of creating another.
        try {
          await api(`/documents/${docId}/submit`, { method: 'POST', body: { version } });
        } catch (reason) {
          throw new DraftSavedError(docId!, reason);
        }
      }
      return docId!;
    },
    onSuccess: async (docId) => {
      if (!editing && profile?.id) clearDraft(profile.id, draftFormId);
      await queryClient.invalidateQueries();
      toast('success', t('actions.done'));
      navigate(`/documents/${docId}`);
    },
    onError: (err) => {
      if (err instanceof DraftSavedError) {
        void queryClient.invalidateQueries();
        const needs = type?.minAttachments ?? 0;
        toast('error', needs > 0 ? t('docadmin.needsAttachments', { count: needs }) : apiError(err.reason));
        navigate(`/documents/${err.docId}`);
        return;
      }
      setErrors(fieldErrors(err));
      toast('error', apiError(err));
    },
  });

  if (types.isLoading || (editing && existing.isLoading)) return <SkeletonRows label={t('common.loading')} />;
  if (types.isError) return <QueryError onRetry={() => { void types.refetch(); }} />;
  if (!editing && types.data!.items.length === 0) return <EmptyState title={t('documents.noTypes')} />;

  // Inline errors, checked here so the person is told beside the field --
  // including an amount typed with Arabic numerals, which is accepted and
  // only refused when it is not a figure at all.
  const validate = (): Record<string, string> => {
    const out: Record<string, string> = {};
    if (summary.trim().length < 3) out.summary = t('errors.field.required');
    if (amount.trim() === '') {
      if (type?.formSchema.amountRequired) out.amount = t('errors.field.required');
    } else if (!parseAmountInput(amount)) out.amount = t('errors.field.number');
    if (amount.trim() !== '' && !/^[A-Z]{3}$/.test(currency)) out.currency = t('errors.field.invalid');
    for (const f of fields) {
      const raw = (values[f.key] ?? '').trim();
      if (f.required && raw === '') out[f.key] = t('errors.field.required');
      else if (f.type === 'number' && raw !== '' && parseNumberInput(raw) === null) out[f.key] = t('errors.field.number');
    }
    return out;
  };

  const guardedSave = (submitAfter: boolean) => {
    if (submitLock.current || save.isPending) return;
    const found = validate();
    setErrors(found);
    const firstBad = Object.keys(found)[0];
    if (firstBad) {
      requestAnimationFrame(() => document.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
      return;
    }
    submitLock.current = true;
    save.mutate(submitAfter, { onSettled: () => { submitLock.current = false; } });
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    guardedSave(false);
  };

  const label = (f: { key: string; labelKey?: string; labelEn?: string; labelAr?: string }) => {
    const own = i18n.language === 'ar' ? f.labelAr ?? f.labelEn : f.labelEn ?? f.labelAr;
    if (own) return own;
    const key = f.labelKey ?? `custom.${f.key}`;
    return t(key, { defaultValue: f.labelEn ?? f.labelAr ?? f.key });
  };
  const typeName = (c: string, fallback: string) => t(`docTypes.${c}`, { defaultValue: fallback });

  return (
    <>
      <PageHeader
        title={editing ? t('actions.edit') : t('documents.newTitle')}
        subtitle={typeCode ? t('documents.formCode', { code: typeCode }) : undefined}
      />
      <Card>
        <form onSubmit={onSubmit} noValidate style={{ display: 'grid', gap: 'var(--space-5)', maxWidth: '40rem' }}>
          {!editing && (
            <>
              <Select label={t('documents.chooseType')} value={typeCode} onChange={(e) => { setTypeCode(e.target.value); setValues({}); }} required>
                <option value="" disabled>{t('common.choose')}</option>
                {types.data!.items.map((x) => (
                  <option key={x.id} value={x.code}>
                    {typeName(x.code, i18n.language === 'ar' ? x.nameAr : x.nameEn)}
                  </option>
                ))}
              </Select>
              <Select label={t('documents.chooseFactory')} value={siteId} onChange={(e) => setSiteId(e.target.value)} required>
                {profile?.sites.map((s) => (
                  <option key={s.id} value={s.id}>
                    {i18n.language === 'ar' ? s.nameAr : s.nameEn}
                  </option>
                ))}
              </Select>
              {!editing && can('documents.createOnBehalf') && <PersonSelect label={t('granular.onBehalf')} value={onBehalf} onChange={setOnBehalf} />}
            </>
          )}
          {draftRestored && !editing && <div className="field__hint" role="status">{t('documents.draftRestored')}</div>}
          {type && (
            <>
              <Input label={t('common.summary')} value={summary} onChange={(e) => setSummary(e.target.value)} minLength={3} maxLength={300} required error={errors.summary} />
              <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 'var(--space-4)' }}>
                <Input
                  label={t('common.amount')}
                  inputMode="decimal"
                  value={amount}
                  onChange={(e) => { setAmount(e.target.value); setErrors((prev) => ({ ...prev, amount: '' })); }}
                  required={type.formSchema.amountRequired}
                  hint={type.formSchema.amountRequired ? undefined : t('common.optional')}
                  error={errors.amount}
                />
                <Input label={t('common.currency')} value={currency} onChange={(e) => setCurrency(e.target.value.toUpperCase())} maxLength={3} error={errors.currency} />
              </div>
              {fields.map((f) => {
                const common = { label: label(f), value: values[f.key] ?? '', required: f.required, error: errors[f.key] };
                const set = (v: string) => setValues((prev) => ({ ...prev, [f.key]: v }));
                if (f.type === 'longtext') return <Textarea key={f.key} {...common} onChange={(e) => set(e.target.value)} />;
                if (f.type === 'select')
                  return (
                    <Select key={f.key} {...common} onChange={(e) => set(e.target.value)}>
                      <option value="" disabled />
                      {f.options?.map((o) => (
                        <option key={o} value={o}>
                          {t(`forms.options.${o}`, { defaultValue: o })}
                        </option>
                      ))}
                    </Select>
                  );
                // A date field on a paper is a calendar day, so it is the app's own field: a native date
                // input draws the browser's placeholder and digit order, which reads as an English control
                // on an Arabic form.
                if (f.type === 'date') return <DateField key={f.key} {...common} onChange={(iso) => set(iso)} />;
                return (
                  <Input
                    key={f.key}
                    {...common}
                    type="text"
                    inputMode={f.type === 'number' ? 'decimal' : undefined}
                    maxLength={f.maxLength}
                    onChange={(e) => set(e.target.value)}
                  />
                );
              })}
              <div style={{ display: 'flex', gap: 'var(--space-3)', flexWrap: 'wrap' }}>
                <Button type="submit" variant="secondary" loading={save.isPending}>
                  {t('documents.saveDraft')}
                </Button>
                <Button type="button" loading={save.isPending} onClick={() => guardedSave(true)}>
                  {t('documents.saveAndSubmit')}
                </Button>
              </div>
              {(type.minAttachments ?? 0) > 0 && <div className="field__hint">{t('docadmin.needsAttachments', { count: type.minAttachments })}</div>}
            </>
          )}
          <KeyboardNextBar />
        </form>
      </Card>
    </>
  );
}
