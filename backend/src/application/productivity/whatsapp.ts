import { publicDestination } from '../../domain/approved-destination.js';
import { pinnedRequest } from '../../shared/pinned-outbound.js';

/**
 * WhatsApp notifications. Two honest routes:
 *  - a wa.me deep link a person taps to send (works today, no secrets), and
 *  - the Meta WhatsApp Cloud API, which only runs when the operator supplies
 *    WHATSAPP_ACCESS_TOKEN + WHATSAPP_PHONE_NUMBER_ID in the environment and
 *    has an approved message template. Without them the status says so
 *    plainly instead of pretending a message was sent.
 */
export interface WhatsAppConfig {
  accessToken?: string | undefined;
  phoneNumberId?: string | undefined;
  templateName?: string | undefined;
  templateLanguage?: string | undefined;
}

export type WhatsAppStatus =
  | { configured: true; templateName: string }
  | { configured: false; missing: string[]; manualLinkAvailable: true };

export function whatsAppConfigFromEnv(env: { [key: string]: string | undefined }): WhatsAppConfig {
  return {
    accessToken: env.WHATSAPP_ACCESS_TOKEN || undefined,
    phoneNumberId: env.WHATSAPP_PHONE_NUMBER_ID || undefined,
    templateName: env.WHATSAPP_TEMPLATE_NAME || undefined,
    templateLanguage: env.WHATSAPP_TEMPLATE_LANGUAGE || undefined,
  };
}

export function whatsAppStatus(config: WhatsAppConfig): WhatsAppStatus {
  const missing: string[] = [];
  if (!config.accessToken) missing.push('WHATSAPP_ACCESS_TOKEN');
  if (!config.phoneNumberId) missing.push('WHATSAPP_PHONE_NUMBER_ID');
  if (!config.templateName) missing.push('WHATSAPP_TEMPLATE_NAME');
  return missing.length
    ? { configured: false, missing, manualLinkAvailable: true }
    : { configured: true, templateName: config.templateName! };
}

/** Digits only, international form. Returns null for anything that is not a plausible number. */
export function normalizePhone(input: string): string | null {
  const digits = input.replace(/[^\d]/g, '').replace(/^00/, '');
  return digits.length >= 8 && digits.length <= 15 ? digits : null;
}

export function whatsAppLink(phone: string, message: string): string | null {
  const normalized = normalizePhone(phone);
  return normalized ? `https://wa.me/${normalized}?text=${encodeURIComponent(message.slice(0, 1000))}` : null;
}

/** Cloud API template-message body (business-initiated messages must use an approved template). */
export function whatsAppTemplatePayload(
  config: WhatsAppConfig,
  phone: string,
  parameters: readonly string[],
): { [key: string]: unknown } | null {
  const to = normalizePhone(phone);
  if (!to || !config.templateName) return null;
  return {
    messaging_product: 'whatsapp',
    to,
    type: 'template',
    template: {
      name: config.templateName,
      language: { code: config.templateLanguage ?? 'ar' },
      components: parameters.length
        ? [{ type: 'body', parameters: parameters.map((text) => ({ type: 'text', text: text.slice(0, 500) })) }]
        : [],
    },
  };
}

export type WhatsAppSendResult =
  | { sent: true; providerMessageId: string | null }
  | { sent: false; reason: 'not_configured' | 'invalid_phone' | 'provider_error'; detail: string; manualLink: string | null };

type FetchLike = (url: string, init: { method: string; headers: { [k: string]: string }; body: string }) =>
  Promise<{ ok: boolean; status: number; json: () => Promise<unknown> }>;

export async function sendWhatsAppTemplate(
  config: WhatsAppConfig,
  phone: string,
  parameters: readonly string[],
  manualMessage: string,
  // Test seam only; production dials through the pinned transport below.
  fetchImpl?: FetchLike,
): Promise<WhatsAppSendResult> {
  const manualLink = whatsAppLink(phone, manualMessage);
  if (!normalizePhone(phone)) return { sent: false, reason: 'invalid_phone', detail: 'Phone number is not usable', manualLink: null };
  const status = whatsAppStatus(config);
  if (!status.configured) {
    return { sent: false, reason: 'not_configured', detail: `Missing ${status.missing.join(', ')}`, manualLink };
  }
  // The operator-supplied id goes into the path: digits only, so it can
  // never smuggle a different Graph path past the pinned destination.
  if (!/^\d{1,32}$/.test(config.phoneNumberId!)) {
    return { sent: false, reason: 'not_configured', detail: 'WHATSAPP_PHONE_NUMBER_ID is not a numeric id', manualLink };
  }
  const payload = whatsAppTemplatePayload(config, phone, parameters)!;
  const url = `https://graph.facebook.com/v21.0/${config.phoneNumberId}/messages`;
  const headers = { authorization: `Bearer ${config.accessToken}`, 'content-type': 'application/json' };
  try {
    // Same pinned transport as every other outbound call: fixed public
    // destination, public DNS answers only, redirects contained.
    const res = fetchImpl
      ? await fetchImpl(url, { method: 'POST', headers, body: JSON.stringify(payload) })
      : await pinnedRequest(url, {
          destination: publicDestination(url, '/'),
          method: 'POST',
          headers,
          body: JSON.stringify(payload),
        }).then((pinned) => ({
          ok: pinned.ok,
          status: pinned.status,
          json: async () => JSON.parse(pinned.text) as unknown,
        }));
    const body = (await res.json().catch(() => null)) as { messages?: { id?: string }[] } | null;
    if (!res.ok) return { sent: false, reason: 'provider_error', detail: `WhatsApp provider answered ${res.status}`, manualLink };
    return { sent: true, providerMessageId: body?.messages?.[0]?.id ?? null };
  } catch {
    return { sent: false, reason: 'provider_error', detail: 'WhatsApp provider could not be reached', manualLink };
  }
}
