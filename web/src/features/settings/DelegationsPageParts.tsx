import type { TFunction } from 'i18next';
import { Badge, Button, Card, Dialog, EmptyState, Select, Table, Textarea, type Column } from '../../design-system/components';
import { DateText } from '../../shared/DateText';
import { DateTimeField } from '../../shared/DateTimeField';
import { DirectionalPair } from '../../shared/DirectionalText';
import type { Delegation } from '../../shared/api/types';
import { PersonMentionPicker } from './PersonMentionPicker';

export function DelegationsTable({ items, now, profileId, canManageOthers, t, onRemove, onAnswer }: {
  items: Delegation[];
  now: number;
  profileId?: string;
  canManageOthers: boolean;
  t: TFunction;
  onRemove: (id: string) => void;
  /** The delegate's answer: accepting is what puts the delegation in force (his section 32). */
  onAnswer: (id: string, accept: boolean) => void;
}) {
  const columns: Column<Delegation>[] = [
    { key: 'delegator', header: t('delegation.delegator'), render: (item) => item.delegatorName },
    { key: 'delegate', header: t('delegation.delegate'), render: (item) => item.delegateName },
    { key: 'window', header: t('delegation.window'), render: (item) => <DirectionalPair from={<DateText value={item.startsAt} withTime />} to={<DateText value={item.endsAt} withTime />} /> },
    { key: 'state', header: t('common.status'), render: (item) => {
      const active = Date.parse(item.startsAt) <= now && now < Date.parse(item.endsAt);
      const pending = !item.acceptedAt && !item.declinedAt;
      return <span style={{ display: 'inline-flex', gap: 'var(--space-2)' }}>
        {pending
          ? <Badge tone="warning">{t('delegation.pending')}</Badge>
          : item.declinedAt
            ? <Badge tone="danger">{t('delegation.declined')}</Badge>
            : <Badge tone={active ? 'success' : 'neutral'}>{active ? t('common.active') : t('delegation.inactive')}</Badge>}
        {item.origin === 'escalation' && <Badge tone="warning">{t('delegation.escalation')}</Badge>}
      </span>;
    } },
    { key: 'act', header: '', render: (item) => {
      const pending = !item.acceptedAt && !item.declinedAt && Date.parse(item.endsAt) > now;
      return <span style={{ display: 'inline-flex', gap: 'var(--space-2)' }}>
        {pending && item.delegateId === profileId && <>
          <Button size="sm" onClick={() => onAnswer(item.id, true)}>{t('delegation.accept')}</Button>
          <Button size="sm" variant="ghost" onClick={() => onAnswer(item.id, false)}>{t('delegation.decline')}</Button>
        </>}
        {item.delegatorId === profileId || canManageOthers
          ? <Button size="sm" variant="danger" onClick={() => onRemove(item.id)}>{t('common.delete')}</Button>
          : null}
      </span>;
    } },
  ];
  return <Card>{items.length === 0 ? <EmptyState title={t('delegation.empty')} /> : <Table columns={columns} rows={items} rowKey={(item) => item.id} />}</Card>;
}

export interface DelegationForm {
  delegatorId: string;
  delegateId: string;
  startsAt: string;
  endsAt: string;
}

export function DelegationDialogs({ asking, creating, askNote, form, reasons, valid, pendingAsk, pendingCreate, createFields, canManageOthers, profileId, profileName, users, contacts, t, onAskNote, onForm, onCloseAsk, onSendAsk, onCloseCreate, onCreate }: {
  asking: boolean;
  creating: boolean;
  askNote: string;
  form: DelegationForm;
  reasons: string[];
  valid: boolean;
  pendingAsk: boolean;
  pendingCreate: boolean;
  /** The refusal's reasons, under the field each one belongs to. */
  createFields: {[key: string]: string};
  canManageOthers: boolean;
  profileId?: string;
  profileName: string;
  users: { id: string; fullName: string }[];
  contacts: { id: string; full_name: string }[];
  t: TFunction;
  onAskNote: (value: string) => void;
  onForm: (value: DelegationForm) => void;
  onCloseAsk: () => void;
  onSendAsk: () => void;
  onCloseCreate: () => void;
  onCreate: () => void;
}) {
  return (
    <>
      {asking && <Dialog title={t('granular.requestDelegation')} onClose={onCloseAsk} actions={<><Button variant="ghost" onClick={onCloseAsk}>{t('common.cancel')}</Button><Button disabled={askNote.trim().length < 2} loading={pendingAsk} onClick={onSendAsk}>{t('granular.send')}</Button></>}>
        <p>{t('granular.requestDelegationBody')}</p>
        <Textarea label={t('granular.note')} required value={askNote} onChange={(event) => onAskNote(event.target.value)} maxLength={1000} />
      </Dialog>}
      {creating && <Dialog title={t('delegation.new')} onClose={onCloseCreate} actions={<><Button variant="ghost" onClick={onCloseCreate}>{t('common.cancel')}</Button><Button disabled={!valid} loading={pendingCreate} onClick={onCreate}>{t('delegation.create')}</Button></>}>
        <div style={{ display: 'grid', gap: 'var(--space-4)' }}>
          {!valid && <p className="field__hint" role="status" data-save-reasons="true">{t('delegation.reason.title')}: {reasons.join(' · ')}</p>}
          {canManageOthers && <Select label={t('delegation.delegator')} required error={createFields.delegatorId} value={form.delegatorId} onChange={(event) => onForm({ ...form, delegatorId: event.target.value })}>
            <option value="">{t('delegation.myself', { name: profileName })}</option>
            {users.filter((user) => user.id !== profileId).map((user) => <option key={user.id} value={user.id}>{user.fullName}</option>)}
          </Select>}
          {/* His section 32: "he types @ and it appears in a box" - the delegate is named, not scrolled for. */}
          <PersonMentionPicker label={t('delegation.delegate')} value={form.delegateId || null}
            people={contacts.filter((contact) => contact.id !== (form.delegatorId || profileId)).map((contact) => ({ id: contact.id, fullName: contact.full_name }))}
            onSelect={(person) => onForm({ ...form, delegateId: person?.id ?? '' })} />
          {createFields.delegateId && <p className="field__error" role="alert">{createFields.delegateId}</p>}
          <DateTimeField label={t('delegation.startsAt')} value={form.startsAt} error={createFields.startsAt} onChange={(startsAt) => onForm({ ...form, startsAt })} required />
          <DateTimeField label={t('delegation.endsAt')} value={form.endsAt} error={createFields.endsAt} onChange={(endsAt) => onForm({ ...form, endsAt })} required />
        </div>
      </Dialog>}
    </>
  );
}
