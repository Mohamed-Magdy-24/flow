import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRef, useState, type FormEvent } from 'react';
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
    payload[f.key] = f.type === 'number' ? Number(raw) : raw;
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

  const save = useMutation({
    mutationFn: async (submitAfter: boolean) => {
      const body = {
        summary: summary.trim(),
        amount: amount.trim() === '' ? null : amount.trim(),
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

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    setErrors({});
    save.mutate(false);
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
        <form onSubmit={onSubmit} style={{ display: 'grid', gap: 'var(--space-5)', maxWidth: '40rem' }}>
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
          {type && (
            <>
              <Input label={t('common.summary')} value={summary} onChange={(e) => setSummary(e.target.value)} minLength={3} maxLength={300} required error={errors.summary} />
              <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 'var(--space-4)' }}>
                <Input
                  label={t('common.amount')}
                  inputMode="decimal"
                  pattern="\d{1,16}(\.\d{1,2})?"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  required={type.formSchema.amountRequired}
                  hint={type.formSchema.amountRequired ? undefined : t('common.optional')}
                  error={errors.amount}
                />
                <Input label={t('common.currency')} value={currency} onChange={(e) => setCurrency(e.target.value.toUpperCase())} maxLength={3} pattern="[A-Z]{3}" />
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
                return <Input key={f.key} {...common} type={f.type === 'number' ? 'number' : 'text'} maxLength={f.maxLength} onChange={(e) => set(e.target.value)} />;
              })}
              <div style={{ display: 'flex', gap: 'var(--space-3)', flexWrap: 'wrap' }}>
                <Button type="submit" variant="secondary" loading={save.isPending}>
                  {t('documents.saveDraft')}
                </Button>
                <Button type="button" loading={save.isPending} onClick={() => { setErrors({}); save.mutate(true); }}>
                  {t('documents.saveAndSubmit')}
                </Button>
              </div>
              {(type.minAttachments ?? 0) > 0 && <div className="field__hint">{t('docadmin.needsAttachments', { count: type.minAttachments })}</div>}
            </>
          )}
        </form>
      </Card>
    </>
  );
}
