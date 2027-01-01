import type { NotificationItem } from '../../shared/api/types';

/**
 * A notice's payload, parsed once into named fields. Render code reads this DTO;
 * the raw payload bag (and its untyped extras) never reaches JSX.
 */
export interface NotificationDto {
  event: string;
  typeCode: string;
  number: string;
  paperNumber: string;
  senderName: string;
  typeCodes: string[];
  excerpt: string;
  hours: string;
  step: string;
  totalSteps: string;
  note: string;
  title: string;
  from: string;
  reason: string;
  name: string;
  code: string;
  steps: string;
  parentNumber: string;
  summary: string;
  dueAt: string;
  /** Why a paper came back, in the words of the person who returned it. */
  comment: string;
  /** Who holds the paper now, when a notice says it moved. */
  holderNames: string;
  subjectAr: string;
  subjectEn: string;
  bodyAr: string;
  bodyEn: string;
  workflowNameAr: string;
  workflowNameEn: string;
  reasonCode: string;
  conversationId: string;
  /** The person a notice is about, when it is about one. */
  personId: string;
}

const text = (value: unknown): string => (value === null || value === undefined ? '' : String(value));

export function notificationDto(item: NotificationItem): NotificationDto {
  const payload = item.payload ?? {};
  return {
    event: item.event,
    typeCode: text(payload.typeCode),
    number: text(payload.number ?? payload.paperNumber),
    paperNumber: text(payload.paperNumber ?? payload.number),
    senderName: text(payload.senderName),
    typeCodes: Array.isArray(payload.typeCodes) ? payload.typeCodes.map(text) : [],
    excerpt: text(payload.excerpt),
    hours: text(payload.hours),
    step: text(payload.step),
    totalSteps: text(payload.totalSteps),
    note: text(payload.note),
    title: text(payload.title),
    from: text(payload.from),
    reason: text(payload.reason),
    name: text(payload.name),
    code: text(payload.code),
    steps: text(payload.steps),
    parentNumber: text(payload.parentNumber),
    summary: text(payload.summary),
    dueAt: text(payload.dueAt),
    comment: text(payload.comment),
    holderNames: text(payload.holderNames),
    subjectAr: text(payload.subjectAr),
    subjectEn: text(payload.subjectEn),
    bodyAr: text(payload.bodyAr),
    bodyEn: text(payload.bodyEn),
    workflowNameAr: text(payload.workflowNameAr),
    workflowNameEn: text(payload.workflowNameEn),
    reasonCode: text(payload.reasonCode ?? payload.reason),
    conversationId: text(payload.conversationId),
    personId: text(payload.userId),
  };
}

/** Where opening a notice goes, decided from the DTO rather than in the click handler. */
export function notificationDestination(item: NotificationItem): string | null {
  const dto = notificationDto(item);
  if (dto.event === 'dm_message' && dto.conversationId) return `/inbox?c=${dto.conversationId}`;
  if (dto.event === 'cycle_created') return '/settings/document-types';
  // His section 15: the new-member notice opens that person's profile.
  if (dto.event === 'new_member' && dto.personId) return `/people/${dto.personId}`;
  if (item.documentId) return `/documents/${item.documentId}`;
  return null;
}
