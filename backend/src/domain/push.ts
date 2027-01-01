import { createHash } from 'node:crypto';
import { NOTIFICATION_EVENTS, type NotificationEvent } from './notification-events.js';

/** The two outside-app channels: FCM reaches the mobile app, Web Push reaches a browser. */
export type PushChannel = 'fcm' | 'webpush';

/** What a device hands over when it registers. Sealed before storage; never logged. */
export type PushSubscriptionInput =
  | { channel: 'fcm'; token: string; platform?: string | null }
  | { channel: 'webpush'; endpoint: string; keys: { p256dh: string; auth: string }; platform?: string | null };

/** The identity a subscription is deduplicated and unregistered by, without storing it. */
export function subscriptionFingerprint(input: PushSubscriptionInput): string {
  const identity = input.channel === 'fcm' ? `fcm:${input.token}` : `webpush:${input.endpoint}`;
  return createHash('sha256').update(identity).digest('hex');
}

/**
 * A Web Push endpoint is a URL the server will POST to, so it is held to the shape real
 * push services use: https, default port, a public host name. IP literals, loopback and
 * private suffixes are refused so a registration cannot aim the dispatcher at the LAN.
 * At send time the endpoint is a public destination on the pinned transport, so a
 * name resolving privately or to a metadata address is refused before the dial.
 */
export function isSafePushEndpoint(value: string): boolean {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return false;
  }
  if (url.protocol !== 'https:' || url.username || url.password) return false;
  if (url.port !== '' && url.port !== '443') return false;
  const host = url.hostname.toLowerCase();
  if (!host.includes('.') || host.endsWith('.local') || host.endsWith('.internal')) return false;
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host.includes(':')) return false;
  return true;
}

/** One push as the clients send it: a label and ids only, never payload content. */
export interface PushMessage {
  title: string;
  body: string;
  data: {[key: string]: string};
}

/**
 * A send that did not land. `invalidSubscription` means the device is gone (FCM
 * UNREGISTERED, Web Push 404/410) and its row is deleted; `retryable` means a later
 * attempt may succeed. `code` is a short provider/status label safe to store and log —
 * it never carries a token, endpoint or response body.
 */
export class PushSendError extends Error {
  constructor(
    readonly code: string,
    readonly retryable: boolean,
    readonly invalidSubscription = false,
    readonly retryAfterMs: number | null = null,
  ) {
    super(`push send failed: ${code}`);
    this.name = 'PushSendError';
  }
}

type Label = { en: string; ar: string };

/**
 * The outside-app wording for every notification event, in both app languages.
 * Deliberately generic: the push says what kind of thing happened and nothing about the
 * paper, the sender or the amounts — those stay inside the signed-in app. The event and
 * the notification/document ids ride along as data so the app can open the right place.
 */
export const PUSH_LABELS: { [K in NotificationEvent]: Label } = {
  awaiting_action: { en: 'A paper is waiting for your action', ar: 'توجد ورقة بانتظار إجراء منك' },
  approved: { en: 'Your paper was approved', ar: 'تمت الموافقة على ورقتك' },
  at_purchasing: { en: 'Your paper reached purchasing', ar: 'وصلت ورقتك إلى المشتريات' },
  returned: { en: 'Your paper was returned', ar: 'تم إرجاع ورقتك' },
  return_to_relay: { en: 'A returned paper needs relaying', ar: 'توجد ورقة مرجعة تحتاج إلى تمرير' },
  paid: { en: 'Your paper was paid', ar: 'تم دفع ورقتك' },
  purchased: { en: 'Your paper was purchased', ar: 'تم شراء ورقتك' },
  cancelled: { en: 'Your paper was cancelled', ar: 'تم إلغاء ورقتك' },
  chat_message: { en: 'New message on a paper', ar: 'رسالة جديدة على ورقة' },
  chat_mention: { en: 'You were mentioned on a paper', ar: 'تمت الإشارة إليك في ورقة' },
  dm_message: { en: 'New direct message', ar: 'رسالة مباشرة جديدة' },
  stage_moved: { en: 'Your paper moved to the next stage', ar: 'ورقتك انتقلت إلى المرحلة التالية' },
  paper_problem: { en: 'Your paper met a problem', ar: 'ورقتك واجهت مشكلة' },
  delegation_started: { en: 'A delegation to you started', ar: 'بدأ تفويض إليك' },
  access_granted: { en: 'Your access was updated', ar: 'تم تحديث صلاحياتك' },
  access_request_submitted: { en: 'A new access request is waiting', ar: 'يوجد طلب صلاحية جديد بانتظارك' },
  access_request_approved: { en: 'Your access request was approved', ar: 'تمت الموافقة على طلب الصلاحية' },
  access_request_rejected: { en: 'Your access request was declined', ar: 'تم رفض طلب الصلاحية' },
  step_reminder: { en: 'Reminder: a paper is waiting on you', ar: 'تذكير: توجد ورقة بانتظارك' },
  step_escalated: { en: 'A waiting paper was escalated', ar: 'تم تصعيد ورقة منتظرة' },
  draft_created_for_you: { en: 'A draft paper was created for you', ar: 'تم إنشاء مسودة ورقة لك' },
  document_forwarded: { en: 'A paper was forwarded to you', ar: 'تم تحويل ورقة إليك' },
  document_reassigned: { en: 'A paper was reassigned to you', ar: 'تمت إعادة إسناد ورقة إليك' },
  break_glass: { en: 'Emergency access was used on a paper', ar: 'تم استخدام وصول طارئ على ورقة' },
  announcement: { en: 'A new announcement', ar: 'يوجد إعلان جديد' },
  delegation_requested: { en: 'Someone asked you to act for them', ar: 'طلب منك أحدهم التصرف نيابة عنه' },
  new_member: { en: 'Someone new joined your department', ar: 'انضم شخص جديد إلى إدارتك' },
  delegation_accepted: { en: 'Your delegation was accepted', ar: 'تم قبول تفويضك' },
  delegation_declined: { en: 'Your delegation was declined', ar: 'تم رفض تفويضك' },
  paper_transferred: { en: 'A paper original was handed to you', ar: 'تم تسليمك أصل ورقة' },
  document_created: { en: 'A new paper was created', ar: 'تم إنشاء ورقة جديدة' },
  cycle_created: { en: 'A new cycle was created', ar: 'تم إنشاء دورة جديدة' },
  resubmit_due_soon: { en: 'A returned paper is due back soon', ar: 'اقترب موعد إعادة إرسال ورقة مرجعة' },
  resubmit_overdue: { en: 'A returned paper is overdue', ar: 'تأخرت إعادة إرسال ورقة مرجعة' },
  paper_spawned: { en: 'A linked paper was created from yours', ar: 'تم إنشاء ورقة مرتبطة من ورقتك' },
  automation_notify: { en: 'An automation sent you a notice', ar: 'أرسلت لك أتمتة إشعارًا' },
  automation_run_failed: { en: 'An automation run failed', ar: 'فشل تشغيل أتمتة' },
  privilege_change_submitted: { en: 'A privilege change is waiting for a checker', ar: 'يوجد تغيير صلاحية بانتظار مراجع' },
  privilege_change_approved: { en: 'A privilege change was approved', ar: 'تمت الموافقة على تغيير صلاحية' },
  privilege_change_rejected: { en: 'A privilege change was declined', ar: 'تم رفض تغيير صلاحية' },
  privilege_change_cancelled: { en: 'A privilege change was cancelled', ar: 'تم إلغاء تغيير صلاحية' },
  privilege_change_conflict: { en: 'A privilege change needs proposing again', ar: 'يحتاج تغيير صلاحية إلى إعادة تقديم' },
  followed_paper_update: { en: 'A paper you follow moved', ar: 'تحرك مستند تتابعه' },
  security_two_factor_reset: { en: 'An administrator reset your two-factor authentication', ar: 'أعاد مسؤول ضبط المصادقة الثنائية لحسابك' },
  security_password_reset: { en: 'An administrator reset your password', ar: 'أعاد مسؤول ضبط كلمة المرور لحسابك' },
  recurring_paper_created: { en: 'Your recurring paper was raised', ar: 'تم إنشاء مستندك المتكرر' },
};

const FALLBACK: Label = { en: 'You have a new notification', ar: 'لديك إشعار جديد' };
const OPEN_FLOW: Label = { en: 'Open Flow to view it.', ar: 'افتح Flow لعرضه.' };

/** Events whose notification may carry Approve/Return buttons (#36). */
export const ACTIONABLE_NOTIFICATION_EVENTS = new Set([
  'awaiting_action', 'step_reminder', 'step_escalated', 'document_forwarded', 'document_reassigned',
]);

export function pushMessageFor(
  event: string,
  locale: 'en' | 'ar',
  ids: { notificationId: string; documentId: string | null },
): PushMessage {
  const known = (NOTIFICATION_EVENTS as readonly string[]).includes(event)
    ? PUSH_LABELS[event as NotificationEvent]
    : FALLBACK;
  return {
    title: 'Flow',
    body: `${known[locale]} ${OPEN_FLOW[locale]}`,
    data: {
      event,
      // So a client rendering Approve/Return buttons (#36) labels them in the
      // same language as the body, without holding any account state.
      locale,
      notificationId: ids.notificationId,
      tag: ids.notificationId,
      url: ids.documentId ? `/documents/${ids.documentId}` : '/notifications',
      route: ids.documentId ? `/documents/${ids.documentId}` : '/notifications',
      ...(ids.documentId ? { documentId: ids.documentId } : {}),
      // Native action buttons (#36): the category tells Android/iOS to render
      // Approve/Return; tapping one opens the paper inside the signed-in app,
      // where authority, version and signature are checked as usual.
      ...(ids.documentId && ACTIONABLE_NOTIFICATION_EVENTS.has(event)
        ? { category: 'paper_approval', actions: 'approve,return' }
        : { category: 'paper_update' }),
    },
  };
}
