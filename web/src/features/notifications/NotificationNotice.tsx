import type { ReactNode } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import type { NotificationItem } from '../../shared/api/types';
import { DateText } from '../../shared/DateText';
import { notificationDto, type NotificationDto } from './notificationDto';

function automationNotice(dto: NotificationDto, lang: string): ReactNode | null {
  // The automation wrote its own subject and body in both languages; those are the words to show.
  const subject = (lang === 'ar' ? dto.subjectAr : dto.subjectEn) || dto.subjectEn || dto.subjectAr;
  const body = (lang === 'ar' ? dto.bodyAr : dto.bodyEn) || dto.bodyEn || dto.bodyAr;
  return subject || body ? <>{[subject, body].filter(Boolean).join(' — ')}</> : null;
}

/**
 * What a notice says, in words a person can read. A notice whose type has a sentence gets it; an
 * automation's own notice carries the words the workflow wrote, in the reader's language; and a type
 * nobody has written a sentence for still says what happened and to which paper rather than showing
 * a key or an empty card.
 */
export function NotificationNotice({ item }: { item: NotificationItem }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const dto = notificationDto(item);
  // A returned paper carries the whole comment, so the notice says why instead of only that it happened.
  const key = dto.event === 'returned' && dto.comment ? 'notifications.events.returned_with_comment' : `notifications.events.${dto.event}`;
  const type = t(`docTypes.${dto.typeCode}`, { defaultValue: dto.typeCode });
  if (dto.event === 'automation_notify') {
    const own = automationNotice(dto, lang);
    if (own) return own;
  }
  if (dto.event === 'automation_run_failed') {
    // The notice carries the reason and the paper, and said neither: a person was told only that
    // something stopped, while the sentence explaining it and the number of the paper sat unread in
    // the payload.
    const workflow = (lang === 'ar' ? dto.workflowNameAr : dto.workflowNameEn) || dto.workflowNameEn || dto.workflowNameAr;
    // exists(), not t(..., { defaultValue: '' }): an empty default is read as
    // a missing key and comes back as the neutral phrase, never as ''.
    const reasonKey = `errors.detail.${dto.reasonCode}`;
    const reason = dto.reasonCode && i18n.exists(reasonKey) ? t(reasonKey) : '';
    const head = dto.paperNumber
      ? t('notifications.events.automation_run_failed_paper', { workflow, number: dto.paperNumber })
      : t('notifications.events.automation_run_failed', { workflow });
    return <>{reason ? `${head}: ${reason}` : head}</>;
  }
  // Smart stage notice (#23): when the payload carries the paper summary and
  // stage x/y, say them; older notices keep the plain sentence below.
  if (dto.event === 'awaiting_action' && dto.summary !== '') {
    return (
      <Trans
        i18nKey="notifications.events.awaiting_action_summary"
        values={{ type, number: dto.number, summary: dto.summary, step: dto.step, totalSteps: dto.totalSteps }}
      />
    );
  }
  if (i18n.exists(key)) {
    return (
      <Trans
        i18nKey={key}
        values={{
          type,
          sender: dto.senderName,
          types: dto.typeCodes.map((c) => t(`docTypes.${c}`, { defaultValue: c })).join(', '),
          excerpt: dto.excerpt,
          hours: dto.hours,
          step: dto.step,
          note: dto.note,
          title: dto.title,
          from: dto.from,
          reason: dto.reason,
          name: dto.name,
          code: dto.code,
          number: dto.number,
          steps: dto.steps,
          parentNumber: dto.parentNumber,
          comment: dto.comment,
          holderNames: dto.holderNames,
        }}
        components={{ date: dto.dueAt ? <DateText value={dto.dueAt} withTime /> : <span /> }}
      />
    );
  }
  // A type we have no sentence for still has to read as a sentence: name the paper where the type is a
  // document type, and say "a paper" where it is not, rather than inlining a code like chat_message.
  const typeName = dto.typeCode && i18n.exists(`docTypes.${dto.typeCode}`) ? t(`docTypes.${dto.typeCode}`) : '';
  return typeName ? (
    <Trans i18nKey="notifications.events.unknownEvent" values={{ type: typeName, number: dto.number }} />
  ) : (
    <Trans i18nKey="notifications.events.unknownNotice" values={{ number: dto.number }} />
  );
}
