import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowDown, ArrowUp, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Button, Card, EmptyState, IconButton, Input, QueryError, Select, SkeletonRows, useToast } from '../../design-system/components';
import { PageHeader } from '../../layout/PageHeader';
import { api } from '../../shared/api/client';
import { queries } from '../../shared/api/queries';
import type { AdminDocType, AdminStep, AttachmentSlot, FormField, SignaturePlacement } from '../../shared/api/types';
import { useAuth } from '../../shared/auth/AuthContext';
import { useApiError, useFieldErrors } from '../../shared/hooks/useApiError';
import i18next from '../../i18n';
import './DocTypeEditorPage.css';
import { PdfTemplatePanel } from './PdfTemplatePanel';

const resolverFor = (role: string): AdminStep['resolver'] =>
  role === 'dept_manager' ? 'creator_department_manager' : role === 'factory_manager' ? 'creator_factory_manager' : 'fixed_role';

const FIELD_TYPES: FormField['type'][] = ['text', 'longtext', 'number', 'date', 'select'];

/** The states a document can end in, after the stages of its cycle. */
const LIFECYCLE_CODES = ['RETURNED', 'RETURNED_TO_ADMIN', 'AT_PURCHASING', 'APPROVED', 'PAID', 'CANCELLED'];
const stageCode = (stepNo: number) => `STAGE_${stepNo}`;
const statusCodesFor = (stages: number) => ['DRAFT', ...Array.from({ length: stages }, (_, i) => stageCode(i + 1)), ...LIFECYCLE_CODES];

interface StatusLabel {
  code: string;
  nameEn: string | null;
  nameAr: string | null;
}

/**
 * A field as the editor holds it. `keyManual` is editor state, never sent: once someone types a key by
 * hand the English label stops driving it, because a person who has chosen a key has chosen it.
 */
type EditorField = FormField & { keyManual?: boolean };

interface State {
  code: string;
  nameEn: string;
  nameAr: string;
  enabled: boolean;
  amountRequired: boolean;
  minAttachments: number;
  requiresSignature: boolean;
  allowSelfPayment: boolean;
  approvalFields: string[];
  terminalState: 'APPROVED' | 'AT_PURCHASING';
  creatorRoles: string[];
  attachmentSlots: AttachmentSlot[];
  signaturePlacements: SignaturePlacement[];
  steps: AdminStep[];
  fields: EditorField[];
  statuses: StatusLabel[];
}

const EMPTY_STEP: AdminStep = { roleCode: 'dept_manager', resolver: 'creator_department_manager', actionKind: 'approve', returnTo: 'creator', requiresSignature: false };

const defaultStatuses = (stages: number): StatusLabel[] => statusCodesFor(stages).map((code) => ({ code, nameEn: null, nameAr: null }));

const CORE_APPROVAL_KEYS = ['amount', 'currency', 'summary'];

const EMPTY: State = {
  code: '', nameEn: '', nameAr: '', enabled: true, amountRequired: false, minAttachments: 0, requiresSignature: false, allowSelfPayment: false, approvalFields: [...CORE_APPROVAL_KEYS], terminalState: 'APPROVED',
  creatorRoles: ['standard_user'], attachmentSlots: [], signaturePlacements: [], steps: [EMPTY_STEP], fields: [], statuses: defaultStatuses(1),
};

const move = <T,>(arr: T[], i: number, d: number): T[] => {
  const j = i + d;
  if (j < 0 || j >= arr.length) return arr;
  const next = [...arr];
  [next[i], next[j]] = [next[j]!, next[i]!];
  return next;
};

/** Keeps the labels already typed for the stages that survive, and rebuilds the list when the cycle changes length. */
const reconcileStatuses = (current: StatusLabel[], stages: number): StatusLabel[] => {
  if (current.length === stages + 1 + LIFECYCLE_CODES.length) return current;
  const byCode = new Map(current.map((s) => [s.code, s]));
  return statusCodesFor(stages).map((code) => byCode.get(code) ?? { code, nameEn: null, nameAr: null });
};

function fromType(d: AdminDocType): State {
  return {
    code: d.code, nameEn: d.nameEn, nameAr: d.nameAr, enabled: d.enabled, amountRequired: d.formSchema.amountRequired, minAttachments: d.minAttachments,
    requiresSignature: d.requiresSignature, allowSelfPayment: d.allowSelfPayment, approvalFields: d.approvalFields, terminalState: d.terminalState, creatorRoles: d.creatorRoles,
    attachmentSlots: d.attachmentSlots ?? [],
    signaturePlacements: d.signaturePlacements ?? [],
    steps: d.steps.map((s) => ({ roleCode: s.roleCode, assigneeUserId: s.assigneeUserId ?? null, assigneeName: s.assigneeName ?? null, resolver: s.resolver, actionKind: s.actionKind, returnTo: s.returnTo, requiresSignature: s.requiresSignature })),
    // Built-in fields only carry a translation key, so their labels are filled in from the translations and become editable.
    fields: d.formSchema.fields.map((f) => ({
      ...f,
      labelEn: f.labelEn ?? i18next.t(f.labelKey ?? `custom.${f.key}`, { lng: 'en', defaultValue: f.key }),
      labelAr: f.labelAr ?? i18next.t(f.labelKey ?? `custom.${f.key}`, { lng: 'ar', defaultValue: f.key }),
    })),
    statuses: d.statuses.map((s) => ({ code: s.code, nameEn: s.nameEn, nameAr: s.nameAr })),
  };
}

/** First letters of an Arabic label, so a label typed only in Arabic still yields a usable key. */
const ARABIC_LATIN: Record<string, string> = {
  ا: 'a', أ: 'a', إ: 'i', آ: 'a', ب: 'b', ت: 't', ث: 'th', ج: 'j', ح: 'h', خ: 'kh', د: 'd', ذ: 'dh',
  ر: 'r', ز: 'z', س: 's', ش: 'sh', ص: 's', ض: 'd', ط: 't', ظ: 'z', ع: 'a', غ: 'gh', ف: 'f', ق: 'q',
  ك: 'k', ل: 'l', م: 'm', ن: 'n', ه: 'h', و: 'w', ي: 'y', ى: 'a', ة: 'h', ء: 'a',
};
const LATIN = /[A-Za-z]/;

/**
 * The key a field label suggests: camelCase, starting with a lowercase letter, which is the rule the field
 * key input enforces. A person should never have to know that rule to add a field, so the English label
 * drives the key until somebody types one of their own; a label only in Arabic goes through the first
 * letter's Latin equivalent rather than being refused.
 */
export function keyFromLabel(label: string): string {
  const cleaned = label.normalize('NFKD').replace(/[^\p{Letter}\p{Number}\s]/gu, ' ').trim();
  // Every letter is transliterated, not just the first of each word: a label typed only in Arabic must
  // produce a key that is different from the next Arabic label, or the duplicate-key rule kills Save again
  // with a new cause and the same silence.
  const words = cleaned
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => (LATIN.test(w) ? w : [...w].map((ch) => ARABIC_LATIN[ch] ?? (/[0-9]/.test(ch) ? ch : '')).join('')))
    .filter((w) => w.length > 0);
  if (words.length === 0) return '';
  const camel = words.map((w, i) => (i === 0 ? w.toLowerCase() : w[0]!.toUpperCase() + w.slice(1).toLowerCase())).join('');
  // A key starts with a letter: "1st approver" loses its leading digit rather than producing 1stApprover.
  const ascii = camel.replace(/[^a-zA-Z0-9]/g, '').replace(/^[^a-zA-Z]+/, '');
  return ascii ? ascii[0]!.toLowerCase() + ascii.slice(1) : '';
}

/** The same key, made unique against the keys already on the form. */
export function uniqueKey(base: string, taken: string[]): string {
  if (!base) return base;
  if (!taken.includes(base)) return base;
  let n = 2;
  while (taken.includes(`${base}${n}`)) n++;
  return `${base}${n}`;
}

export function DocTypeEditorPage() {
  const { id } = useParams();
  const creating = id === 'new';
  const { t, i18n } = useTranslation();
  const { can, profile } = useAuth();
  const toast = useToast();
  const apiError = useApiError();
  const fieldErrors = useFieldErrors();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const allowed = can('manageDocuments');
  const list = useQuery({ queryKey: ['admin-doc-types'], queryFn: queries.adminDocTypes, enabled: allowed });
  const [state, setState] = useState<State | null>(creating ? EMPTY : null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const existing = list.data?.items.find((d) => d.id === id);
  if (!creating && existing && !state) setState(fromType(existing));

  const roles = profile?.catalog?.roles ?? [];
  const directory = useQuery({ queryKey: ['directory'], queryFn: () => api<{ items: { id: string; fullName: string }[] }>('/directory'), enabled: allowed });
  const people = directory.data?.items ?? [];
  const roleName = (r: string) => t(`roles.${r}`, { defaultValue: r });
  const statusName = (code: string) => {
    const stepNo = code.startsWith('STAGE_') ? Number(code.slice('STAGE_'.length)) : null;
    return stepNo ? t('docadmin.stage', { n: stepNo }) : t(`status.${code}`, { defaultValue: code });
  };

  const save = useMutation({
    mutationFn: () => {
      const s = state!;
      const body = {
        nameEn: s.nameEn.trim(), nameAr: s.nameAr.trim(), creatorRoles: s.creatorRoles, amountRequired: s.amountRequired, minAttachments: s.minAttachments,
        enabled: s.enabled, terminalState: s.terminalState, requiresSignature: s.requiresSignature, allowSelfPayment: s.allowSelfPayment,
        approvalFields: s.approvalFields.filter((key) => CORE_APPROVAL_KEYS.includes(key) || s.fields.some((f) => f.key === key && !f.reference)),
        fields: s.fields.map((f) => ({
          key: f.key, type: f.type, required: f.required, labelKey: f.labelKey || `custom.${f.key}`, labelEn: f.labelEn?.trim(), labelAr: f.labelAr?.trim(),
          ...(f.type === 'select' ? { options: f.options ?? [] } : {}), ...(f.maxLength ? { maxLength: f.maxLength } : {}),
          ...(f.reference ? { reference: true } : {}),
        })),
        attachmentSlots: s.attachmentSlots.map((slot) => ({ key: slot.key.trim(), nameEn: slot.nameEn.trim(), nameAr: slot.nameAr.trim(), required: slot.required })),
        signaturePlacements: s.signaturePlacements,
        steps: s.steps.map((step) => ({
          roleCode: step.assigneeUserId ? null : step.roleCode,
          assigneeUserId: step.assigneeUserId ?? null,
          resolver: step.assigneeUserId ? 'fixed_role' : step.resolver,
          actionKind: step.actionKind, returnTo: step.returnTo, requiresSignature: step.requiresSignature,
        })),
        statuses: s.statuses.map((x) => ({ code: x.code, nameEn: x.nameEn?.trim() || null, nameAr: x.nameAr?.trim() || null })),
      };
      return creating ? api('/admin/document-types', { method: 'POST', body: { ...body, code: s.code } }) : api(`/admin/document-types/${id}`, { method: 'PUT', body });
    },
    onSuccess: async () => {
      toast('success', creating ? t('docadmin.created') : t('docadmin.saved'));
      await queryClient.invalidateQueries({ queryKey: ['admin-doc-types'] });
      await queryClient.invalidateQueries({ queryKey: ['types'] });
      navigate('/settings/document-types');
    },
    onError: (e) => { setErrors(fieldErrors(e)); toast('error', apiError(e)); },
  });

  if (!allowed) return <EmptyState title={t('settings.noAccess')} />;
  if (!state) return list.isError ? <QueryError onRetry={() => { void list.refetch(); }} /> : <SkeletonRows label={t('common.loading')} />;

  const set = (patch: Partial<State>) => setState({ ...state, ...patch });
  const setSteps = (steps: AdminStep[]) => set({ steps, statuses: reconcileStatuses(state.statuses, steps.length) });
  const setStep = (i: number, patch: Partial<AdminStep>) => set({ steps: state.steps.map((s, k) => (k === i ? { ...s, ...patch } : s)) });
  const setField = (i: number, patch: Partial<EditorField>) => set({
    fields: state.fields.map((f, k) => (k === i ? { ...f, ...patch } : f)),
    ...(patch.key !== undefined && state.fields[i]?.key ? { approvalFields: state.approvalFields.map((key) => key === state.fields[i]?.key ? patch.key! : key) } : {}),
  });
  /** A label edit carries the key with it until somebody types a key of their own. */
  const labelPatch = (patch: Partial<EditorField>, f: EditorField): Partial<EditorField> => {
    if (f.keyManual) return patch;
    const base = keyFromLabel(patch.labelEn ?? f.labelEn ?? '') || keyFromLabel(f.labelAr ?? '') || f.key;
    const key = uniqueKey(base, state.fields.filter((x) => x !== f).map((x) => x.key));
    return { ...patch, key, labelKey: `custom.${key}` };
  };
  const keyLocked = (f: EditorField): boolean => Boolean(f.labelKey && !f.labelKey.startsWith('custom.') && !creating && existing?.formSchema.fields.some((x) => x.key === f.key));
  const keyOk = (f: EditorField): boolean => /^[a-z][a-zA-Z0-9]*$/.test(f.key);
  const setStatus = (i: number, patch: Partial<StatusLabel>) => set({ statuses: state.statuses.map((s, k) => (k === i ? { ...s, ...patch } : s)) });
  const keys = state.fields.map((f) => f.key);
  // Why the button is disabled, in the reader's words. A disabled button whose reasons only appear in the
  // submit handler it gates is a closed loop: the page refuses the input and then hides why, which is how
  // a field key nobody was told the rule for can stop a save for ever.
  const reasons: string[] = [];
  if (creating && !/^[A-Z]{2,6}$/.test(state.code)) reasons.push(t('docadmin.reason.code'));
  if (state.nameEn.trim().length < 2) reasons.push(t('docadmin.reason.nameEn'));
  if (state.nameAr.trim().length < 2) reasons.push(t('docadmin.reason.nameAr'));
  if (state.steps.length === 0) reasons.push(t('docadmin.reason.steps'));
  if (state.creatorRoles.length === 0) reasons.push(t('docadmin.reason.roles'));
  state.fields.forEach((f, i) => {
    if (!keyOk(f)) reasons.push(t('docadmin.reason.fieldKey', { n: i + 1 }));
    else if (!f.labelEn?.trim() || !f.labelAr?.trim()) reasons.push(t('docadmin.reason.fieldLabels', { n: i + 1 }));
    else if (f.type === 'select' && (f.options?.length ?? 0) === 0) reasons.push(t('docadmin.reason.fieldSelect', { n: i + 1 }));
  });
  if (new Set(keys).size !== keys.length) reasons.push(t('docadmin.reason.duplicateKey'));
  const valid = reasons.length === 0;

  return (
    <>
      <PageHeader
        title={creating ? t('docadmin.new') : `${state.code} · ${i18n.language === 'ar' ? state.nameAr : state.nameEn}`}
        subtitle={t('docadmin.subtitle')}
        actions={
          <>
            {!creating && <Link to={`/settings/document-types/${id}/canvas`} className="btn btn--secondary btn--sm">{t('canvas.open')}</Link>}
            <Link to="/settings/document-types" className="btn btn--ghost btn--sm">{t('docadmin.back')}</Link>
          </>
        }
      />
      <div className="docedit">
        <Card>
          <div className="docedit__grid">
            <Input label={t('docadmin.code')} hint={t('docadmin.codeHint')} value={state.code} onChange={(e) => set({ code: e.target.value.toUpperCase() })} disabled={!creating} maxLength={6} error={errors.code} />
            <Select label={t('common.status')} value={state.enabled ? '1' : '0'} onChange={(e) => set({ enabled: e.target.value === '1' })}>
              <option value="1">{t('docadmin.enabled')}</option>
              <option value="0">{t('docadmin.disabled')}</option>
            </Select>
            <Input label={t('docadmin.nameEn')} value={state.nameEn} onChange={(e) => set({ nameEn: e.target.value })} maxLength={80} error={errors.nameEn} />
            <Input label={t('docadmin.nameAr')} value={state.nameAr} onChange={(e) => set({ nameAr: e.target.value })} maxLength={80} dir="rtl" error={errors.nameAr} />
            <Select label={t('docadmin.amountRequired')} value={state.amountRequired ? '1' : '0'} onChange={(e) => set({ amountRequired: e.target.value === '1' })}>
              <option value="0">{t('common.no')}</option>
              <option value="1">{t('common.yes')}</option>
            </Select>
            <Input label={t('docadmin.minAttachments')} hint={t('docadmin.minAttachmentsHint')} type="number" min={0} max={20} value={state.minAttachments} onChange={(e) => set({ minAttachments: Math.max(0, Math.min(20, Number(e.target.value) || 0)) })} />
            <Select label={t('docadmin.requiresSignature')} value={state.requiresSignature ? '1' : '0'} onChange={(e) => set({ requiresSignature: e.target.value === '1' })}>
              <option value="0">{t('common.no')}</option>
              <option value="1">{t('common.yes')}</option>
            </Select>
            <Select label={t('docadmin.allowSelfPayment')} hint={t('docadmin.allowSelfPaymentHint')} value={state.allowSelfPayment ? '1' : '0'} onChange={(e) => set({ allowSelfPayment: e.target.value === '1' })}>
              <option value="0">{t('common.no')}</option>
              <option value="1">{t('common.yes')}</option>
            </Select>
          </div>
          <p className="field__hint docedit__note">{t('docadmin.requiresSignatureHint')}</p>
          <fieldset className="docedit__sub">
            <legend className="field__label">{t('docadmin.approvalFields')}</legend>
            <div className="docedit__checks">
              {[
                ...CORE_APPROVAL_KEYS.map((key) => ({ key, label: t(`common.${key}`) })),
                ...state.fields.filter((f) => f.key && !f.reference && !CORE_APPROVAL_KEYS.includes(f.key)).map((f) => ({ key: f.key, label: i18n.language === 'ar' ? f.labelAr : f.labelEn })),
              ].map(({ key, label }, i) => (
                <label key={`${key}:${i}`} className="docedit__check">
                  <input type="checkbox" checked={state.approvalFields.includes(key)} onChange={(e) => set({ approvalFields: e.target.checked ? [...state.approvalFields, key] : state.approvalFields.filter((x) => x !== key) })} />
                  {label || t('docadmin.unnamedApprovalField')}
                </label>
              ))}
            </div>
            <span className="field__hint">{t('docadmin.approvalFieldsHint')}</span>
          </fieldset>
          <div className="docedit__sub">
            <div className="field__label">{t('docadmin.creators')}</div>
            <div className="docedit__checks">
              {roles.map((r) => (
                <label key={r} className="docedit__check">
                  <input type="checkbox" checked={state.creatorRoles.includes(r)} onChange={(e) => set({ creatorRoles: e.target.checked ? [...state.creatorRoles, r] : state.creatorRoles.filter((x) => x !== r) })} />
                  {roleName(r)}
                </label>
              ))}
            </div>
            <span className="field__hint">{t('docadmin.creatorsHint')}</span>
            {state.creatorRoles.includes('standard_user') && <span className="field__hint">{t('docadmin.standardCreatorHint')}</span>}
          </div>
        </Card>

        <Card>
          <h3 className="card__title">{t('docadmin.steps')}</h3>
          {!creating && existing && existing.inFlight > 0 && <p className="field__hint docedit__note">{t('docadmin.newCycleNote', { count: existing.inFlight })}</p>}
          <ol className="docedit__list">
            {state.steps.map((s, i) => (
              <li key={i} className="docedit__row docedit__row--stage">
                <span className="docedit__num">{t('docadmin.stage', { n: i + 1 })}</span>
                <Select label={t('docadmin.holder')} value={s.assigneeUserId ? 'person' : 'role'} onChange={(e) => setStep(i, e.target.value === 'person'
                  ? { assigneeUserId: people[0]?.id ?? '', roleCode: null, resolver: 'fixed_role' }
                  : { assigneeUserId: null, roleCode: 'accounts_manager', resolver: 'fixed_role' })}>
                  <option value="role">{t('docadmin.holderRole')}</option>
                  <option value="person">{t('docadmin.holderPerson')}</option>
                </Select>
                {s.assigneeUserId ? (
                  <Select label={t('docadmin.person')} value={s.assigneeUserId} onChange={(e) => setStep(i, { assigneeUserId: e.target.value })}>
                    <option value="">{t('docadmin.choosePerson')}</option>
                    {s.assigneeUserId && !people.some((u) => u.id === s.assigneeUserId) && <option value={s.assigneeUserId}>{s.assigneeName ?? s.assigneeUserId}</option>}
                    {people.map((u) => <option key={u.id} value={u.id}>{u.fullName}</option>)}
                  </Select>
                ) : (
                  <Select label={t('docadmin.role')} value={s.roleCode ?? ''} onChange={(e) => setStep(i, { roleCode: e.target.value, resolver: resolverFor(e.target.value) })}>
                    {roles.map((r) => <option key={r} value={r}>{roleName(r)}</option>)}
                  </Select>
                )}
                <Select label={t('docadmin.action')} value={s.actionKind} onChange={(e) => setStep(i, { actionKind: e.target.value as AdminStep['actionKind'] })}>
                  <option value="approve">{t('docadmin.approve')}</option>
                  <option value="receive_and_approve">{t('docadmin.receiveApprove')}</option>
                </Select>
                <Select label={t('docadmin.returnTo')} value={s.returnTo} onChange={(e) => setStep(i, { returnTo: e.target.value as AdminStep['returnTo'] })}>
                  <option value="creator">{t('docadmin.returnCreator')}</option>
                  <option value="accounts_admin">{t('docadmin.returnAccountsAdmin')}</option>
                </Select>
                <label className="docedit__check docedit__check--stage">
                  <input type="checkbox" checked={s.requiresSignature} onChange={(e) => setStep(i, { requiresSignature: e.target.checked })} />
                  {t('docadmin.stageSignature')}
                </label>
                <span className="docedit__tools">
                  <IconButton label={t('docadmin.up')} variant="ghost" onClick={() => setSteps(move(state.steps, i, -1))}><ArrowUp size={15} /></IconButton>
                  <IconButton label={t('docadmin.down')} variant="ghost" onClick={() => setSteps(move(state.steps, i, 1))}><ArrowDown size={15} /></IconButton>
                  <IconButton label={t('docadmin.remove')} variant="ghost" disabled={state.steps.length === 1} onClick={() => setSteps(state.steps.filter((_, k) => k !== i))}><Trash2 size={15} /></IconButton>
                </span>
              </li>
            ))}
          </ol>
          <div className="docedit__foot">
            <Button variant="secondary" size="sm" disabled={state.steps.length >= 15} onClick={() => setSteps([...state.steps, { roleCode: 'accounts_manager', resolver: 'fixed_role', actionKind: 'approve', returnTo: 'creator', requiresSignature: false }])}>{t('docadmin.addStage')}</Button>
            <Select label={t('docadmin.terminal')} value={state.terminalState} onChange={(e) => set({ terminalState: e.target.value as State['terminalState'] })}>
              <option value="APPROVED">{t('docadmin.terminalApproved')}</option>
              <option value="AT_PURCHASING">{t('docadmin.terminalPurchasing')}</option>
            </Select>
          </div>
        </Card>


        <Card>
          <h3 className="card__title">{t('docadmin.slots')}</h3>
          <p className="field__hint docedit__note">{t('docadmin.slotsHint')}</p>
          {state.attachmentSlots.length === 0 && <p className="field__hint">{t('docadmin.noSlots')}</p>}
          <ol className="docedit__list">
            {state.attachmentSlots.map((slot, i) => (
              <li key={i} className="docedit__row docedit__row--field">
                <Input label={t('docadmin.slotKey')} value={slot.key} maxLength={40}
                  onChange={(e) => set({ attachmentSlots: state.attachmentSlots.map((x, k) => (k === i ? { ...x, key: e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, '') } : x)) })} />
                <Input label={t('docadmin.labelEn')} value={slot.nameEn} maxLength={80}
                  onChange={(e) => set({ attachmentSlots: state.attachmentSlots.map((x, k) => (k === i ? { ...x, nameEn: e.target.value } : x)) })} />
                <Input label={t('docadmin.labelAr')} value={slot.nameAr} dir="rtl" maxLength={80}
                  onChange={(e) => set({ attachmentSlots: state.attachmentSlots.map((x, k) => (k === i ? { ...x, nameAr: e.target.value } : x)) })} />
                <label className="docedit__check">
                  <input type="checkbox" checked={slot.required}
                    onChange={(e) => set({ attachmentSlots: state.attachmentSlots.map((x, k) => (k === i ? { ...x, required: e.target.checked } : x)) })} />
                  {t('docadmin.slotRequired')}
                </label>
                <span className="docedit__tools">
                  <IconButton label={t('docadmin.remove')} variant="ghost" onClick={() => set({ attachmentSlots: state.attachmentSlots.filter((_, k) => k !== i) })}><Trash2 size={15} /></IconButton>
                </span>
              </li>
            ))}
          </ol>
          <div className="docedit__foot">
            <Button variant="secondary" size="sm" disabled={state.attachmentSlots.length >= 20}
              onClick={() => set({ attachmentSlots: [...state.attachmentSlots, { key: `slot_${state.attachmentSlots.length + 1}`, nameEn: '', nameAr: '', required: true }] })}>
              {t('docadmin.addSlot')}
            </Button>
          </div>
        </Card>

        <Card>
          <h3 className="card__title">{t('docadmin.placements')}</h3>
          <p className="field__hint docedit__note">{t('docadmin.placementsHint')}</p>
          {state.signaturePlacements.length === 0 && <p className="field__hint">{t('docadmin.noPlacements')}</p>}
          <ol className="docedit__list">
            {state.signaturePlacements.map((pl, i) => {
              const setPl = (patch: Partial<SignaturePlacement>) =>
                set({ signaturePlacements: state.signaturePlacements.map((x, k) => (k === i ? { ...x, ...patch } : x)) });
              return (
                <li key={i} className="docedit__row docedit__row--field">
                  <Select label={t('docadmin.placementSubject')} value={pl.subjectKind}
                    onChange={(e) => setPl(e.target.value === 'person'
                      ? { subjectKind: 'person', roleCode: null, userId: people[0]?.id ?? null }
                      : { subjectKind: 'role', userId: null, roleCode: roles[0] ?? 'cfo' })}>
                    <option value="role">{t('docadmin.placementRole')}</option>
                    <option value="person">{t('docadmin.placementPerson')}</option>
                  </Select>
                  {pl.subjectKind === 'person' ? (
                    <Select label={t('docadmin.person')} value={pl.userId ?? ''} onChange={(e) => setPl({ userId: e.target.value || null })}>
                      <option value="">{t('docadmin.choosePerson')}</option>
                      {people.map((u) => <option key={u.id} value={u.id}>{u.fullName}</option>)}
                    </Select>
                  ) : (
                    <Select label={t('docadmin.role')} value={pl.roleCode ?? ''} onChange={(e) => setPl({ roleCode: e.target.value })}>
                      {roles.map((r) => <option key={r} value={r}>{roleName(r)}</option>)}
                    </Select>
                  )}
                  <Select label={t('docadmin.placementAnchor')} value={pl.anchor} onChange={(e) => setPl({ anchor: e.target.value })}>
                    <option value="header">{t('docadmin.anchorHeader')}</option>
                    <option value="footer">{t('docadmin.anchorFooter')}</option>
                    <option value="approvals">{t('docadmin.anchorApprovals')}</option>
                    {state.fields.filter((f) => f.key).map((f) => (
                      <option key={f.key} value={f.key}>{(i18n.language === 'ar' ? f.labelAr : f.labelEn) || f.key}</option>
                    ))}
                  </Select>
                  <span className="docedit__tools">
                    <IconButton label={t('docadmin.remove')} variant="ghost" onClick={() => set({ signaturePlacements: state.signaturePlacements.filter((_, k) => k !== i) })}><Trash2 size={15} /></IconButton>
                  </span>
                </li>
              );
            })}
          </ol>
          <div className="docedit__foot">
            <Button variant="secondary" size="sm" disabled={state.signaturePlacements.length >= 30}
              onClick={() => set({ signaturePlacements: [...state.signaturePlacements, { subjectKind: 'role', roleCode: roles[0] ?? 'cfo', userId: null, anchor: 'footer' }] })}>
              {t('docadmin.addPlacement')}
            </Button>
          </div>
        </Card>

        <Card>
          <h3 className="card__title">{t('docadmin.statuses')}</h3>
          <p className="field__hint docedit__note">{t('docadmin.statusesHint')}</p>
          <ol className="docedit__list">
            {state.statuses.map((s, i) => (
              <li key={s.code} className="docedit__row docedit__row--status">
                <span className="docedit__num">{i + 1}</span>
                <span className="docedit__status">{statusName(s.code)}</span>
                <Input label={t('docadmin.labelEn')} value={s.nameEn ?? ''} onChange={(e) => setStatus(i, { nameEn: e.target.value })} maxLength={80} />
                <Input label={t('docadmin.labelAr')} value={s.nameAr ?? ''} dir="rtl" onChange={(e) => setStatus(i, { nameAr: e.target.value })} maxLength={80} />
                <span className="docedit__tools">
                  <IconButton label={t('docadmin.up')} variant="ghost" onClick={() => set({ statuses: move(state.statuses, i, -1) })}><ArrowUp size={15} /></IconButton>
                  <IconButton label={t('docadmin.down')} variant="ghost" onClick={() => set({ statuses: move(state.statuses, i, 1) })}><ArrowDown size={15} /></IconButton>
                </span>
              </li>
            ))}
          </ol>
        </Card>

        <Card>
          <h3 className="card__title">{t('docadmin.fields')}</h3>
          {state.fields.length === 0 && <p className="field__hint">{t('docadmin.noFields')}</p>}
          <ol className="docedit__list">
            {state.fields.map((f, i) => (
              <li key={i} className="docedit__row docedit__row--field">
                <Input
                  label={t('docadmin.fieldKey')}
                  value={f.key}
                  disabled={keyLocked(f)}
                  hint={f.keyManual || keyLocked(f) ? t('docadmin.fieldKeyHint') : undefined}
                  error={keyOk(f) ? undefined : t('docadmin.fieldKeyInvalid')}
                  onChange={(e) => setField(i, { key: e.target.value, keyManual: true, ...((f.labelKey ?? '').startsWith('custom.') || !f.labelKey ? { labelKey: `custom.${e.target.value}` } : {}) })}
                  maxLength={40}
                />
                <Input label={t('docadmin.labelEn')} value={f.labelEn ?? ''} onChange={(e) => setField(i, labelPatch({ labelEn: e.target.value }, f))} maxLength={80} />
                <Input label={t('docadmin.labelAr')} value={f.labelAr ?? ''} dir="rtl" onChange={(e) => setField(i, labelPatch({ labelAr: e.target.value }, f))} maxLength={80} />
                <Select label={t('docadmin.fieldType')} value={f.type} onChange={(e) => setField(i, { type: e.target.value as FormField['type'] })}>
                  {FIELD_TYPES.map((x) => <option key={x} value={x}>{t(`docadmin.type.${x}`)}</option>)}
                </Select>
                <Select
                  label={t('docadmin.fieldRole')}
                  // The words about a reference field belong to a field that is one, and nowhere else.
                  hint={f.reference === true ? t('docadmin.fieldRoleHint') : undefined}
                  value={f.reference ? 'reference' : 'approver'}
                  onChange={(e) => setField(i, e.target.value === 'reference' ? { reference: true, required: false } : { reference: false })}
                >
                  <option value="approver">{t('docadmin.roleApprover')}</option>
                  <option value="reference">{t('docadmin.roleReference')}</option>
                </Select>
                <Select label={t('docadmin.required')} disabled={f.reference === true} value={f.required ? '1' : '0'} onChange={(e) => setField(i, { required: e.target.value === '1' })}>
                  <option value="1">{t('common.yes')}</option>
                  <option value="0">{t('common.no')}</option>
                </Select>
                {f.type === 'select' && <Input label={t('docadmin.options')} value={(f.options ?? []).join(',')} onChange={(e) => setField(i, { options: e.target.value.split(',').map((x) => x.trim()).filter(Boolean) })} />}
                <span className="docedit__tools">
                  <IconButton label={t('docadmin.up')} variant="ghost" onClick={() => set({ fields: move(state.fields, i, -1) })}><ArrowUp size={15} /></IconButton>
                  <IconButton label={t('docadmin.down')} variant="ghost" onClick={() => set({ fields: move(state.fields, i, 1) })}><ArrowDown size={15} /></IconButton>
                  <IconButton label={t('docadmin.remove')} variant="ghost" onClick={() => set({ fields: state.fields.filter((_, k) => k !== i) })}><Trash2 size={15} /></IconButton>
                </span>
              </li>
            ))}
          </ol>
          <div className="docedit__foot">
            <Button variant="secondary" size="sm" disabled={state.fields.length >= 30} onClick={() => set({ fields: [...state.fields, { key: '', type: 'text', required: false, labelKey: '', labelEn: '', labelAr: '' }] })}>{t('docadmin.addField')}</Button>
          </div>
        </Card>

        {!creating && id && <PdfTemplatePanel typeId={id} stageRoles={[...new Set(state.steps.map((s) => s.roleCode).filter((r): r is string => Boolean(r)))]} />}

        <div className="docedit__save">
          {!valid && (
            <p className="field__hint" role="status" data-save-reasons="true">
              {t('docadmin.reason.title')}: {reasons.join(' · ')}
            </p>
          )}
          <Button disabled={!valid} loading={save.isPending} onClick={() => { setErrors({}); save.mutate(); }}>{creating ? t('docadmin.create') : t('docadmin.save')}</Button>
        </div>
      </div>
    </>
  );
}
