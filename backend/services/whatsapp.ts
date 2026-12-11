import type { DatabaseSync } from 'node:sqlite';
import { env, isWhatsAppConfigured } from '../config/env.js';

export type WhatsAppEventType =
  | 'booking_received'
  | 'admin_alert'
  | 'booking_confirmed'
  | 'booking_rescheduled'
  | 'booking_cancelled';

export interface BookingNotificationContext {
  bookingId: string;
  bookingRef: string;
  customerName: string;
  customerMobile: string;
  programName: string;
  preferredDate: string;
  preferredTime: string;
  rescheduledDate?: string | null;
  rescheduledTime?: string | null;
  whatsappConsent: boolean;
}

export interface WhatsAppDispatchResult {
  eventType: WhatsAppEventType;
  recipientType: 'customer' | 'admin';
  configured: boolean;
  deliveryStatus: 'sent' | 'failed' | 'not_configured' | 'skipped_no_consent' | 'duplicate_skipped';
  providerMessageId: string | null;
  errorMessage: string | null;
  fallbackUrl: string | null;
  previewText: string;
}

export function normalizePhoneForWhatsApp(rawPhone: string): string {
  const digits = rawPhone.replace(/\D/g, '');
  if (!digits) return '';
  // Default India country code (91) when a 10-digit Indian mobile number is provided
  if (digits.length === 10) return `91${digits}`;
  if (digits.length === 11 && digits.startsWith('0')) return `91${digits.slice(1)}`;
  return digits;
}

export function buildClickToWhatsAppUrl(phone: string | null | undefined, message: string): string | null {
  const normalized = normalizePhoneForWhatsApp(phone || '');
  const encoded = encodeURIComponent(message);
  if (!normalized) {
    return `https://wa.me/?text=${encoded}`;
  }
  return `https://wa.me/${normalized}?text=${encoded}`;
}

export function buildWhatsAppMessageText(
  eventType: WhatsAppEventType,
  ctx: BookingNotificationContext,
): string {
  switch (eventType) {
    case 'booking_received':
      return `Hello ${ctx.customerName}! Thank you for choosing Agilam Yoga Centre. We have received your booking request for ${ctx.programName} on ${ctx.preferredDate} (${ctx.preferredTime}). Your booking reference is ${ctx.bookingRef}. Our team will contact you to confirm your session.`;
    case 'admin_alert':
      return `New Agilam Booking Request (${ctx.bookingRef}): ${ctx.customerName} (${ctx.customerMobile}) requested ${ctx.programName} on ${ctx.preferredDate} at ${ctx.preferredTime}. Please review in /admin.`;
    case 'booking_confirmed':
      return `Hello ${ctx.customerName}! Your booking (${ctx.bookingRef}) for ${ctx.programName} at Agilam Yoga Centre on ${ctx.preferredDate} (${ctx.preferredTime}) is now CONFIRMED. We look forward to welcoming you.`;
    case 'booking_rescheduled': {
      const nextDate = ctx.rescheduledDate || ctx.preferredDate;
      const nextTime = ctx.rescheduledTime || ctx.preferredTime;
      return `Hello ${ctx.customerName}, your booking (${ctx.bookingRef}) for ${ctx.programName} at Agilam Yoga Centre has been rescheduled to ${nextDate} at ${nextTime}. Please reply if you need any assistance.`;
    }
    case 'booking_cancelled':
      return `Hello ${ctx.customerName}, your booking (${ctx.bookingRef}) for ${ctx.programName} at Agilam Yoga Centre has been cancelled. You are welcome to submit a new booking request anytime.`;
  }
}

async function sendMetaCloudMessage(
  toNumber: string,
  textBody: string,
  eventType: WhatsAppEventType,
  ctx: BookingNotificationContext,
): Promise<{ ok: boolean; messageId: string | null; error: string | null }> {
  const endpoint = `https://graph.facebook.com/v21.0/${env.whatsappPhoneNumberId}/messages`;

  // Use approved template for initial business-initiated acknowledgement when template is configured,
  // and text message when replying inside an active session or if template fails fallback.
  const useTemplate = eventType === 'booking_received' && Boolean(env.whatsappTemplateName);

  const payload = useTemplate
    ? {
        messaging_product: 'whatsapp',
        to: toNumber,
        type: 'template',
        template: {
          name: env.whatsappTemplateName,
          language: { code: 'en' },
          components: [
            {
              type: 'body',
              parameters: [
                { type: 'text', text: ctx.customerName },
                { type: 'text', text: ctx.programName },
                { type: 'text', text: ctx.preferredDate },
                { type: 'text', text: ctx.bookingRef },
              ],
            },
          ],
        },
      }
    : {
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to: toNumber,
        type: 'text',
        text: { preview_url: false, body: textBody },
      };

  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.whatsappAccessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    const data = (await response.json().catch(() => ({}))) as {
      messages?: Array<{ id?: string }>;
      error?: { message?: string; code?: number };
    };

    if (!response.ok) {
      return {
        ok: false,
        messageId: null,
        error: data?.error?.message || `WhatsApp Cloud API HTTP ${response.status}`,
      };
    }

    return {
      ok: true,
      messageId: data?.messages?.[0]?.id || null,
      error: null,
    };
  } catch (err) {
    return {
      ok: false,
      messageId: null,
      error: err instanceof Error ? err.message : 'Network error calling WhatsApp Cloud API',
    };
  }
}

export async function dispatchWhatsAppNotification(
  db: DatabaseSync,
  options: {
    eventType: WhatsAppEventType;
    recipientType: 'customer' | 'admin';
    ctx: BookingNotificationContext;
    idempotencySuffix?: string;
    adminPhoneOverride?: string | null;
  },
): Promise<WhatsAppDispatchResult> {
  const { eventType, recipientType, ctx, idempotencySuffix = '', adminPhoneOverride } = options;
  const previewText = buildWhatsAppMessageText(eventType, ctx);

  const rawTarget =
    recipientType === 'customer'
      ? ctx.customerMobile
      : adminPhoneOverride || env.adminWhatsappNumber || '';
  const normalizedTarget = normalizePhoneForWhatsApp(rawTarget);
  const fallbackUrl = buildClickToWhatsAppUrl(normalizedTarget, previewText);

  const idempotencyKey = `${ctx.bookingId}:${recipientType}:${eventType}${idempotencySuffix ? `:${idempotencySuffix}` : ''}`;

  // Prevent duplicate sends for the exact same idempotency key if already sent
  const existing = db
    .prepare('SELECT id, delivery_status, provider_message_id FROM whatsapp_logs WHERE idempotency_key = ?')
    .get(idempotencyKey) as
    | { id: string; delivery_status: string; provider_message_id: string | null }
    | undefined;

  if (existing && existing.delivery_status === 'sent') {
    return {
      eventType,
      recipientType,
      configured: isWhatsAppConfigured(),
      deliveryStatus: 'duplicate_skipped',
      providerMessageId: existing.provider_message_id,
      errorMessage: null,
      fallbackUrl,
      previewText,
    };
  }

  // Respect customer consent for customer-facing automated WhatsApp messages
  if (recipientType === 'customer' && !ctx.whatsappConsent) {
    const logId = crypto.randomUUID();
    db.prepare(
      `INSERT OR REPLACE INTO whatsapp_logs
       (id, booking_id, recipient_type, recipient_number, event_type, idempotency_key, delivery_status, provider_message_id, error_message, payload_preview)
       VALUES (?, ?, ?, ?, ?, ?, 'skipped_no_consent', NULL, ?, ?)`,
    ).run(
      logId,
      ctx.bookingId,
      recipientType,
      normalizedTarget || rawTarget,
      eventType,
      idempotencyKey,
      'Customer did not opt into automated WhatsApp notifications.',
      previewText,
    );

    return {
      eventType,
      recipientType,
      configured: isWhatsAppConfigured(),
      deliveryStatus: 'skipped_no_consent',
      providerMessageId: null,
      errorMessage: 'Customer did not opt into automated WhatsApp notifications.',
      fallbackUrl,
      previewText,
    };
  }

  // Honest handling when WhatsApp Business Cloud API credentials are not configured
  if (!isWhatsAppConfigured() || !normalizedTarget) {
    const reason = !isWhatsAppConfigured()
      ? 'WhatsApp Business Cloud API credentials (WHATSAPP_ACCESS_TOKEN / WHATSAPP_PHONE_NUMBER_ID) are not configured.'
      : 'Recipient WhatsApp number is not configured.';

    const logId = crypto.randomUUID();
    db.prepare(
      `INSERT OR REPLACE INTO whatsapp_logs
       (id, booking_id, recipient_type, recipient_number, event_type, idempotency_key, delivery_status, provider_message_id, error_message, payload_preview)
       VALUES (?, ?, ?, ?, ?, ?, 'not_configured', NULL, ?, ?)`,
    ).run(
      logId,
      ctx.bookingId,
      recipientType,
      normalizedTarget || 'UNCONFIGURED',
      eventType,
      idempotencyKey,
      reason,
      previewText,
    );

    return {
      eventType,
      recipientType,
      configured: false,
      deliveryStatus: 'not_configured',
      providerMessageId: null,
      errorMessage: reason,
      fallbackUrl,
      previewText,
    };
  }

  // Real Meta Graph API call
  const result = await sendMetaCloudMessage(normalizedTarget, previewText, eventType, ctx);
  const logId = crypto.randomUUID();

  db.prepare(
    `INSERT OR REPLACE INTO whatsapp_logs
     (id, booking_id, recipient_type, recipient_number, event_type, idempotency_key, delivery_status, provider_message_id, error_message, payload_preview)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    logId,
    ctx.bookingId,
    recipientType,
    normalizedTarget,
    eventType,
    idempotencyKey,
    result.ok ? 'sent' : 'failed',
    result.messageId,
    result.error,
    previewText,
  );

  return {
    eventType,
    recipientType,
    configured: true,
    deliveryStatus: result.ok ? 'sent' : 'failed',
    providerMessageId: result.messageId,
    errorMessage: result.error,
    fallbackUrl,
    previewText,
  };
}
