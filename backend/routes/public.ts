import crypto from 'node:crypto';
import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { getDb } from '../db/database.js';
import {
  getHydratedAchievements,
  getHydratedFounder,
  getHydratedPrograms,
  getHydratedSlides,
  getMediaMap,
  getSettingsMap,
  paginateItems,
  PUBLIC_GALLERY_CATEGORIES,
  serializeMedia,
  type MediaAssetRow,
} from '../db/queries.js';
import {
  buildClickToWhatsAppUrl,
  buildWhatsAppMessageText,
  dispatchWhatsAppNotification,
} from '../services/whatsapp.js';
import { env, isWhatsAppConfigured } from '../config/env.js';

export const publicRouter = Router();

const publicFormLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 15,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many form submissions. Please wait a few minutes and try again.' },
});

const bookingSchema = z.object({
  full_name: z.string().trim().min(2, 'Please enter your full name').max(120),
  mobile_number: z
    .string()
    .trim()
    .regex(/^[0-9+\-\s()]{8,20}$/, 'Please enter a valid mobile number'),
  email: z
    .string()
    .trim()
    .email('Please enter a valid email address')
    .or(z.literal(''))
    .optional()
    .default(''),
  program_id: z.string().trim().min(1, 'Please select a program'),
  preferred_date: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Please choose a valid preferred date'),
  preferred_time: z.string().trim().min(1, 'Please select a preferred time window').max(60),
  message: z.string().trim().max(1000).optional().default(''),
  whatsapp_consent: z.boolean(),
});

const contactEnquirySchema = z.object({
  full_name: z.string().trim().min(2, 'Please enter your full name').max(120),
  mobile_number: z
    .string()
    .trim()
    .regex(/^[0-9+\-\s()]{8,20}$/, 'Please enter a valid mobile number'),
  email: z
    .string()
    .trim()
    .email('Please enter a valid email address')
    .or(z.literal(''))
    .optional()
    .default(''),
  subject: z.string().trim().max(150).optional().default('General Enquiry'),
  message: z.string().trim().min(5, 'Please enter your message').max(2000),
});

function generateBookingRef(): string {
  const year = new Date().getFullYear();
  const suffix = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `AGY-${year}-${suffix}`;
}

publicRouter.get('/bootstrap', (_req, res) => {
  res.set('Cache-Control', 'no-store');
  const db = getDb();
  const settings = getSettingsMap(db);
  const mediaMap = getMediaMap(db);

  const heroImageId = settings.hero_image_id as string | undefined;
  const introImageId = settings.intro_image_id as string | undefined;
  const academyLogoId = settings.academy_logo_id as string | undefined;
  const aboutImageIds = Array.isArray(settings.about_image_ids)
    ? (settings.about_image_ids as string[])
    : [];

  const categoryPlaceholders = PUBLIC_GALLERY_CATEGORIES.map(() => '?').join(', ');
  const visibleGallery = (
    db
      .prepare(
        `SELECT * FROM media_assets
         WHERE is_visible = 1 AND is_placeholder = 0 AND category IN (${categoryPlaceholders})
         ORDER BY display_order ASC, created_at DESC`,
      )
      .all(...PUBLIC_GALLERY_CATEGORIES) as unknown as MediaAssetRow[]
  ).map(serializeMedia);

  // Preserve admin-selected About Approach photos, and fill up to 3 cards from gallery/academy media if any slot was removed
  const aboutImages = aboutImageIds
    .map((id) => mediaMap.get(id))
    .filter((img): img is ReturnType<typeof serializeMedia> => Boolean(img));
  const aboutImageIdSet = new Set(aboutImages.map((img) => img.id));

  if (aboutImages.length < 3) {
    for (const galleryItem of visibleGallery) {
      if (aboutImages.length >= 3) break;
      if (!aboutImageIdSet.has(galleryItem.id)) {
        aboutImages.push(galleryItem);
        aboutImageIdSet.add(galleryItem.id);
      }
    }
  }

  if (aboutImages.length < 3) {
    const publicCategorySet = new Set<string>(PUBLIC_GALLERY_CATEGORIES);
    for (const candidate of mediaMap.values()) {
      if (aboutImages.length >= 3) break;
      if (
        !aboutImageIdSet.has(candidate.id) &&
        candidate.is_visible &&
        (publicCategorySet.has(candidate.category) || candidate.category === 'Hero')
      ) {
        aboutImages.push(candidate);
        aboutImageIdSet.add(candidate.id);
      }
    }
  }

  res.json({
    settings: {
      ...settings,
      hero_image: heroImageId ? mediaMap.get(heroImageId) || null : null,
      intro_image: introImageId ? mediaMap.get(introImageId) || null : null,
      academy_logo: academyLogoId ? mediaMap.get(academyLogoId) || null : null,
      about_images: aboutImages,
    },
    slides: getHydratedSlides(db, true),
    programs: getHydratedPrograms(db, true),
    founder: getHydratedFounder(db),
    achievements: getHydratedAchievements(db),
    featured_gallery: visibleGallery.slice(0, 8),
    gallery: visibleGallery,
    integrations: {
      whatsappConfigured: isWhatsAppConfigured(),
      hasAdminWhatsAppNumber: Boolean(
        env.adminWhatsappNumber || (settings.contact_whatsapp as string | undefined),
      ),
    },
  });
});

publicRouter.get('/gallery', (req, res) => {
  res.set('Cache-Control', 'no-store');
  const db = getDb();
  const categoryPlaceholders = PUBLIC_GALLERY_CATEGORIES.map(() => '?').join(', ');
  const allVisible = (
    db
      .prepare(
        `SELECT * FROM media_assets
         WHERE is_visible = 1 AND is_placeholder = 0 AND category IN (${categoryPlaceholders})
         ORDER BY display_order ASC, created_at DESC`,
      )
      .all(...PUBLIC_GALLERY_CATEGORIES) as unknown as MediaAssetRow[]
  ).map(serializeMedia);

  res.json(paginateItems(allVisible, req.query as Record<string, unknown>, 18, 100));
});

publicRouter.get('/programs', (_req, res) => {
  res.set('Cache-Control', 'public, max-age=60, s-maxage=300');
  const db = getDb();
  res.json({ items: getHydratedPrograms(db, true) });
});

publicRouter.get('/programs/:slug', (req, res) => {
  res.set('Cache-Control', 'public, max-age=60, s-maxage=300');
  const db = getDb();
  const slug = String(req.params.slug || '').trim();
  const match = getHydratedPrograms(db, true).find((p) => p.slug === slug);
  if (!match) {
    res.status(404).json({ error: 'Program not found.' });
    return;
  }
  res.json({ item: match });
});

publicRouter.get('/founder', (_req, res) => {
  res.set('Cache-Control', 'public, max-age=60, s-maxage=300');
  const db = getDb();
  res.json({
    founder: getHydratedFounder(db),
    achievements: getHydratedAchievements(db),
  });
});

publicRouter.get('/achievements', (_req, res) => {
  res.set('Cache-Control', 'public, max-age=60, s-maxage=300');
  const db = getDb();
  res.json({ items: getHydratedAchievements(db) });
});

publicRouter.post('/bookings', publicFormLimiter, async (req, res) => {
  const parsed = bookingSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: 'Please check the booking form fields.',
      details: parsed.error.flatten().fieldErrors,
    });
    return;
  }

  const db = getDb();
  const data = parsed.data;

  // Verify chosen program exists, is published, active, and open for booking
  const program = db
    .prepare(
      'SELECT id, name, booking_enabled FROM programs WHERE id = ? AND is_published = 1 AND is_active = 1',
    )
    .get(data.program_id) as { id: string; name: string; booking_enabled: number } | undefined;

  if (!program || !program.booking_enabled) {
    res.status(400).json({ error: 'Selected program is currently unavailable for booking.' });
    return;
  }

  const bookingId = crypto.randomUUID();
  const bookingRef = generateBookingRef();

  db.prepare(
    `INSERT INTO bookings
     (id, booking_ref, full_name, mobile_number, email, program_id, program_name, preferred_date, preferred_time, message, whatsapp_consent, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Pending')`,
  ).run(
    bookingId,
    bookingRef,
    data.full_name,
    data.mobile_number,
    data.email || '',
    program.id,
    program.name,
    data.preferred_date,
    data.preferred_time,
    data.message || '',
    data.whatsapp_consent ? 1 : 0,
  );

  const settings = getSettingsMap(db);
  const founder = getHydratedFounder(db);
  const adminWhatsapp =
    env.adminWhatsappNumber ||
    (settings.contact_whatsapp as string) ||
    founder?.whatsapp_number ||
    (settings.contact_phone as string) ||
    '';

  const ctx = {
    bookingId,
    bookingRef,
    customerName: data.full_name,
    customerMobile: data.mobile_number,
    programName: program.name,
    preferredDate: data.preferred_date,
    preferredTime: data.preferred_time,
    whatsappConsent: data.whatsapp_consent,
  };

  // Trigger automated WhatsApp notifications (honestly reports configured/sent/failed/skipped)
  const customerDispatch = await dispatchWhatsAppNotification(db, {
    eventType: 'booking_received',
    recipientType: 'customer',
    ctx,
  });

  const adminDispatch = await dispatchWhatsAppNotification(db, {
    eventType: 'admin_alert',
    recipientType: 'admin',
    ctx,
    adminPhoneOverride: adminWhatsapp,
  });

  const customerSummaryMessage = buildWhatsAppMessageText('booking_received', ctx);
  const clickToWhatsAppMessage = [
    'Hello Agilam Yoga Centre!',
    '',
    'I would like to book a class.',
    '',
    `Name: ${data.full_name}`,
    `Phone: ${data.mobile_number}`,
    `Program: ${program.name}`,
    `Preferred Date: ${data.preferred_date}`,
    `Preferred Time: ${data.preferred_time}`,
    '',
    'Please contact me regarding availability.',
    '',
    'Thank you!',
  ].join('\n');
  const clickToWhatsAppAcademyUrl = buildClickToWhatsAppUrl(
    adminWhatsapp,
    clickToWhatsAppMessage,
  );

  res.status(201).json({
    booking: {
      id: bookingId,
      booking_ref: bookingRef,
      full_name: data.full_name,
      mobile_number: data.mobile_number,
      program_name: program.name,
      preferred_date: data.preferred_date,
      preferred_time: data.preferred_time,
      status: 'Pending',
      whatsapp_consent: data.whatsapp_consent,
    },
    acknowledgement_note:
      'Your booking request has been saved with status Pending. An administrator will review and confirm your session.',
    whatsapp: {
      automated_configured: isWhatsAppConfigured(),
      customer_notification: customerDispatch,
      admin_notification: adminDispatch,
      manual_whatsapp_fallback_url: clickToWhatsAppAcademyUrl,
      acknowledgement_text: customerSummaryMessage,
    },
  });
});

publicRouter.post('/enquiries', publicFormLimiter, (req, res) => {
  const parsed = contactEnquirySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: 'Please check your contact form details.',
      details: parsed.error.flatten().fieldErrors,
    });
    return;
  }

  const db = getDb();
  const data = parsed.data;
  const id = crypto.randomUUID();

  db.prepare(
    `INSERT INTO contact_enquiries (id, full_name, mobile_number, email, subject, message, status)
     VALUES (?, ?, ?, ?, ?, ?, 'New')`,
  ).run(id, data.full_name, data.mobile_number, data.email || '', data.subject, data.message);

  res.status(201).json({
    id,
    message: 'Thank you for reaching out. Your enquiry has been received by Agilam Yoga Centre.',
  });
});
