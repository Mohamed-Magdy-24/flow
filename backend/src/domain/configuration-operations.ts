import { z } from 'zod';
import { configEmail, roleCode } from './configuration-fields.js';
import { DESTINATION_PURPOSES } from './approved-destination.js';
import { NOTIFICATION_EVENTS, type NotificationEvent } from './notification-events.js';

/**
 * Operational settings in the configuration file (#59): the outbound
 * destination registry, separation-of-duties rules and each person's
 * notification quiet hours. None carries a secret or an id.
 *
 * A destination's approval never travels: the file has no status field,
 * so an imported destination always lands pending and an administrator
 * here approves it before anything dials it — the same maker-checker the
 * registry applies to a newly configured address. A separation-of-duties
 * rule travels with its enabled flag, but the import only ever
 * strengthens: it will not disable a rule this installation has on.
 * Quiet hours travel without the snooze instant, which is transient.
 * Notification mutes travel additively — a file can mute, never
 * unmute — and the security-critical events below never travel at
 * all: a file must not silence the alerts that guard authority.
 */
export const configOutboundDestination = z
  .object({
    scheme: z.enum(['http', 'https']),
    /** Lowercase hostname, or a bracketed IPv6 literal; never credentials. */
    host: z.string().regex(/^(?:\[[0-9a-f:]+\]|[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)*)$/).max(253),
    port: z.number().int().min(1).max(65535),
    basePath: z.string().regex(/^\/(?:[^\s?#]*[^\s?#/])?$/).max(500),
    allowPrivate: z.boolean(),
    purpose: z.enum(DESTINATION_PURPOSES),
    // No note field: it is free text an administrator typed, and free text
    // is where a pasted secret would travel. The import writes its own.
  })
  .strict();

export type ConfigOutboundDestination = z.infer<typeof configOutboundDestination>;

export const outboundDestinationKey = (d: ConfigOutboundDestination): string =>
  `${d.scheme}://${d.host}:${d.port}${d.basePath}`;

const sodRole = z.union([z.literal('*'), roleCode]);

export const configSodRule = z
  .object({
    action: z.string().regex(/^[a-z][a-z0-9_]{0,59}$/),
    creatorRole: sodRole,
    approverRole: sodRole,
    enabled: z.boolean(),
  })
  .strict();

export type ConfigSodRule = z.infer<typeof configSodRule>;

export const sodRuleKey = (r: ConfigSodRule): string =>
  `${r.action}:${r.creatorRole}>${r.approverRole}`;

export const configNotificationPrefs = z
  .object({
    email: configEmail,
    enabled: z.boolean(),
    startMinute: z.number().int().min(0).max(1439),
    endMinute: z.number().int().min(0).max(1439),
    timeZone: z.string().trim().min(1).max(64),
    digestMinutes: z.union([z.literal(0), z.literal(60), z.literal(240), z.literal(720)]).default(0),
  })
  .strict();

export type ConfigNotificationPrefs = z.infer<typeof configNotificationPrefs>;

export const configNotificationMute = z
  .object({
    email: configEmail,
    event: z.enum(NOTIFICATION_EVENTS),
  })
  .strict();

export type ConfigNotificationMute = z.infer<typeof configNotificationMute>;

export const notificationMuteKey = (m: ConfigNotificationMute): string => `${m.email}:${m.event}`;

/**
 * Events a configuration file may never mute, on export or import:
 * the paper awaiting a decision, escalations, break-glass and the
 * access/privilege-change alerts. A person may mute these for
 * themselves in the app; a file may not do it for them.
 */
export const UNMUTEABLE_BY_FILE: ReadonlySet<NotificationEvent> = new Set([
  'awaiting_action', 'step_escalated', 'break_glass',
  'access_granted', 'access_request_submitted', 'access_request_approved', 'access_request_rejected',
  'privilege_change_submitted', 'privilege_change_approved', 'privilege_change_rejected',
  'privilege_change_cancelled', 'privilege_change_conflict',
]);
