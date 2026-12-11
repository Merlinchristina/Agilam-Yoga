import crypto from 'node:crypto';
import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import multer from 'multer';
import { z } from 'zod';
import { env, isSupabaseStorageConfigured, isWhatsAppConfigured } from '../config/env.js';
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
  ADMIN_COOKIE_NAME,
  getAdminCookieOptions,
  logAdminActivity,
  requireAdmin,
  requireRole,
  signAdminToken,
  verifyAllowedOrigin,
  verifyPassword,
  type AuthenticatedRequest,
} from '../middleware/auth.js';
import { createDatabaseBackup, getStorageAndDbHealth } from '../services/backup.js';
import { getApiLatencyMetrics } from '../services/logger.js';
import {
  deleteStoredImage,
  isAllowedImageMime,
  saveUploadedImage,
} from '../services/storage.js';
import {
  dispatchWhatsAppNotification,
  type WhatsAppEventType,
} from '../services/whatsapp.js';

export const authRouter = Router();
export const adminRouter = Router();

function paramId(value: string | string[] | undefined): string {
  return Array.isArray(value) ? value[0] || '' : value || '';
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 8 * 1024 * 1024, files: 12 },
  fileFilter: (_req, file, cb) => {
    if (!isAllowedImageMime(file.mimetype)) {
      cb(new Error('Only JPEG, PNG, WebP, and AVIF images up to 8MB are allowed.'));
      return;
    }
    cb(null, true);
  },
});

// ==================== AUTH ROUTES ====================

const loginRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many sign-in attempts. Please wait 15 minutes and try again.' },
});

const loginSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(4),
});

authRouter.post('/login', loginRateLimiter, verifyAllowedOrigin, (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please enter a valid email and password.' });
    return;
  }

  const db = getDb();
  const email = parsed.data.email.toLowerCase();
  const user = db
    .prepare('SELECT id, email, name, role, password_hash FROM admin_users WHERE email = ?')
    .get(email) as
    | {
        id: string;
        email: string;
        name: string;
        role: 'super_admin' | 'admin';
        password_hash: string;
      }
    | undefined;

  if (!user || !verifyPassword(parsed.data.password, user.password_hash)) {
    logAdminActivity(db, email, 'LOGIN_FAILED', 'auth', null, 'Failed administrator sign-in attempt');
    res.status(401).json({ error: 'Invalid administrator credentials.' });
    return;
  }

  db.prepare(`UPDATE admin_users SET last_login_at = datetime('now') WHERE id = ?`).run(user.id);

  const token = signAdminToken({
    sub: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
  });

  res.cookie(ADMIN_COOKIE_NAME, token, {
    ...getAdminCookieOptions(),
    maxAge: 12 * 60 * 60 * 1000,
  });

  logAdminActivity(db, user.email, 'LOGIN', 'auth', user.id, 'Administrator signed in');

  res.json({
    admin: {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
    },
  });
});

authRouter.post('/logout', (_req: AuthenticatedRequest, res) => {
  res.clearCookie(ADMIN_COOKIE_NAME, getAdminCookieOptions());
  res.json({ ok: true });
});

authRouter.get('/me', requireAdmin, (req: AuthenticatedRequest, res) => {
  res.json({ admin: req.admin });
});

// Protect all /api/admin routes and prevent stale browser caching of admin data
adminRouter.use(verifyAllowedOrigin);
adminRouter.use(requireAdmin);
adminRouter.use((_req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});

// ==================== OVERVIEW ====================

adminRouter.get('/overview', (_req, res) => {
  const db = getDb();

  const totalBookings = (db.prepare('SELECT COUNT(*) as c FROM bookings').get() as { c: number }).c;
  const pendingBookings = (
    db.prepare(`SELECT COUNT(*) as c FROM bookings WHERE status = 'Pending'`).get() as { c: number }
  ).c;
  const confirmedBookings = (
    db.prepare(`SELECT COUNT(*) as c FROM bookings WHERE status = 'Confirmed'`).get() as { c: number }
  ).c;
  const totalMedia = (db.prepare('SELECT COUNT(*) as c FROM media_assets').get() as { c: number }).c;

  const recentBookings = db
    .prepare('SELECT * FROM bookings ORDER BY created_at DESC LIMIT 6')
    .all();
  const recentEnquiries = db
    .prepare('SELECT * FROM contact_enquiries ORDER BY created_at DESC LIMIT 6')
    .all();
  const recentActivity = db
    .prepare('SELECT * FROM activity_logs ORDER BY created_at DESC LIMIT 12')
    .all();

  res.json({
    stats: {
      totalBookings,
      pendingBookings,
      confirmedBookings,
      totalMedia,
    },
    recentBookings,
    recentEnquiries,
    recentActivity,
    systemStatus: {
      storageProvider: isSupabaseStorageConfigured() ? 'supabase' : 'local',
      whatsappConfigured: isWhatsAppConfigured(),
    },
  });
});

// ==================== MEDIA / GALLERY MANAGEMENT ====================

const VALID_MEDIA_CATEGORIES = [
  ...PUBLIC_GALLERY_CATEGORIES,
  'Hero',
  'Programs',
  'Founder',
  'Certificates',
] as const;

adminRouter.get('/media', (_req, res) => {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT * FROM media_assets
       WHERE category NOT IN ('HeroSlider', 'Brand', 'SeasonalPrivate')
       ORDER BY display_order ASC, created_at DESC`,
    )
    .all() as unknown as MediaAssetRow[];
  const settings = getSettingsMap(db);
  res.json({
    items: rows.map(serializeMedia),
    hero_image_id: settings.hero_image_id || null,
    intro_image_id: settings.intro_image_id || null,
  });
});

adminRouter.post('/media/upload', upload.array('files', 30), async (req: AuthenticatedRequest, res) => {
  const files = req.files as Express.Multer.File[] | undefined;
  if (!files || files.length === 0) {
    res.status(400).json({ error: 'Please select one or more image files to upload.' });
    return;
  }

  const categoryRaw = typeof req.body.category === 'string' ? req.body.category.trim() : 'Gallery';
  const category = (VALID_MEDIA_CATEGORIES as readonly string[]).includes(categoryRaw)
    ? categoryRaw
    : 'Gallery';
  const baseTitle = typeof req.body.title === 'string' ? req.body.title.trim() : '';
  const baseCaption = typeof req.body.caption === 'string' ? req.body.caption.trim() : '';
  const isFeatured = req.body.is_featured !== 'false' && req.body.is_featured !== '0';
  const isVisible = req.body.is_visible !== 'false' && req.body.is_visible !== '0';

  const db = getDb();
  // Shift existing items down so newly uploaded photos appear first
  db.prepare(`UPDATE media_assets SET display_order = display_order + ?`).run(files.length);
  let nextOrder = 1;

  const created: ReturnType<typeof serializeMedia>[] = [];

  for (const file of files) {
    const stored = await saveUploadedImage(file);
    const id = crypto.randomUUID();
    const internalTitle =
      baseTitle ||
      file.originalname.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').trim() ||
      'Activity Photograph';
    const altText = baseTitle || 'Agilam Yoga Centre — Our Activities & Achievements';

    db.prepare(
      `INSERT INTO media_assets
       (id, title, caption, alt_text, category, storage_provider, storage_path, url, mime_type, file_size, display_order, is_featured, is_visible, is_placeholder)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`,
    ).run(
      id,
      internalTitle,
      baseCaption,
      altText,
      category,
      stored.storageProvider,
      stored.storagePath,
      stored.url,
      stored.mimeType,
      stored.fileSize,
      nextOrder++,
      isFeatured ? 1 : 0,
      isVisible ? 1 : 0,
    );

    const row = db.prepare('SELECT * FROM media_assets WHERE id = ?').get(id) as unknown as MediaAssetRow;
    created.push(serializeMedia(row));
  }

  logAdminActivity(
    db,
    req.admin!.email,
    'UPLOAD_MEDIA',
    'media',
    created[0]?.id || null,
    `Uploaded ${created.length} gallery photo(s)`,
  );

  res.status(201).json({ items: created });
});

const mediaUpdateSchema = z.object({
  title: z.string().trim().min(1).max(160).optional(),
  caption: z.string().trim().max(500).optional(),
  alt_text: z.string().trim().max(250).optional(),
  category: z.enum(VALID_MEDIA_CATEGORIES).optional(),
  is_featured: z.boolean().optional(),
  is_visible: z.boolean().optional(),
  display_order: z.number().int().min(0).optional(),
});

adminRouter.patch('/media/:id', (req: AuthenticatedRequest, res) => {
  const parsed = mediaUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid media metadata fields.' });
    return;
  }

  const db = getDb();
  const existing = db.prepare('SELECT * FROM media_assets WHERE id = ?').get(paramId(req.params.id)) as
    | MediaAssetRow
    | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Media item not found.' });
    return;
  }

  const data = parsed.data;
  db.prepare(
    `UPDATE media_assets
     SET title = ?, caption = ?, alt_text = ?, category = ?, is_featured = ?, is_visible = ?, display_order = ?, updated_at = datetime('now')
     WHERE id = ?`,
  ).run(
    data.title ?? existing.title,
    data.caption ?? existing.caption,
    data.alt_text ?? existing.alt_text,
    data.category ?? existing.category,
    data.is_featured !== undefined ? (data.is_featured ? 1 : 0) : existing.is_featured,
    data.is_visible !== undefined ? (data.is_visible ? 1 : 0) : existing.is_visible,
    data.display_order ?? existing.display_order,
    existing.id,
  );

  const updated = db.prepare('SELECT * FROM media_assets WHERE id = ?').get(existing.id) as unknown as MediaAssetRow;
  logAdminActivity(db, req.admin!.email, 'UPDATE_MEDIA', 'media', existing.id, `Updated media "${updated.title}"`);
  res.json({ item: serializeMedia(updated) });
});

adminRouter.post('/media/:id/replace', upload.single('file'), async (req: AuthenticatedRequest, res) => {
  const file = req.file;
  if (!file) {
    res.status(400).json({ error: 'Please upload a replacement image file.' });
    return;
  }

  const db = getDb();
  const existing = db.prepare('SELECT * FROM media_assets WHERE id = ?').get(paramId(req.params.id)) as
    | MediaAssetRow
    | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Media item not found.' });
    return;
  }

  const stored = await saveUploadedImage(file);
  await deleteStoredImage(existing.storage_provider, existing.storage_path);

  db.prepare(
    `UPDATE media_assets
     SET storage_provider = ?, storage_path = ?, url = ?, mime_type = ?, file_size = ?, is_placeholder = 0, updated_at = datetime('now')
     WHERE id = ?`,
  ).run(
    stored.storageProvider,
    stored.storagePath,
    stored.url,
    stored.mimeType,
    stored.fileSize,
    existing.id,
  );

  const updated = db.prepare('SELECT * FROM media_assets WHERE id = ?').get(existing.id) as unknown as MediaAssetRow;
  logAdminActivity(db, req.admin!.email, 'REPLACE_MEDIA', 'media', existing.id, `Replaced image for "${updated.title}"`);
  res.json({ item: serializeMedia(updated) });
});

const reorderSchema = z.object({
  orderedIds: z.array(z.string().min(1)).min(1),
});

adminRouter.put('/media/reorder', (req: AuthenticatedRequest, res) => {
  const parsed = reorderSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'orderedIds array is required.' });
    return;
  }

  const db = getDb();
  const stmt = db.prepare(`UPDATE media_assets SET display_order = ?, updated_at = datetime('now') WHERE id = ?`);
  parsed.data.orderedIds.forEach((id, index) => {
    stmt.run(index + 1, id);
  });

  logAdminActivity(db, req.admin!.email, 'REORDER_MEDIA', 'media', null, 'Updated gallery display order');
  res.json({ ok: true });
});

adminRouter.post('/media/:id/set-hero', (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const existing = db.prepare('SELECT * FROM media_assets WHERE id = ?').get(paramId(req.params.id)) as
    | MediaAssetRow
    | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Media item not found.' });
    return;
  }

  db.prepare(
    `INSERT INTO site_settings (key, value, updated_at)
     VALUES ('hero_image_id', ?, datetime('now'))
     ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')`,
  ).run(JSON.stringify(existing.id));

  logAdminActivity(db, req.admin!.email, 'SET_HERO_IMAGE', 'settings', existing.id, `Set homepage hero image to "${existing.title}"`);
  res.json({ hero_image_id: existing.id, hero_image: serializeMedia(existing) });
});

adminRouter.delete('/media/:id', async (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const existing = db.prepare('SELECT * FROM media_assets WHERE id = ?').get(paramId(req.params.id)) as
    | MediaAssetRow
    | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Media item not found.' });
    return;
  }

  await deleteStoredImage(existing.storage_provider, existing.storage_path);
  db.prepare('DELETE FROM media_assets WHERE id = ?').run(existing.id);

  logAdminActivity(db, req.admin!.email, 'DELETE_MEDIA', 'media', existing.id, `Deleted media "${existing.title}"`);
  res.json({ ok: true });
});

// ==================== BOOKING MANAGEMENT ====================

adminRouter.get('/bookings', (req, res) => {
  const db = getDb();
  const status = typeof req.query.status === 'string' ? req.query.status.trim() : '';
  const programId = typeof req.query.program_id === 'string' ? req.query.program_id.trim() : '';
  const date = typeof req.query.date === 'string' ? req.query.date.trim() : '';
  const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';

  const all = db
    .prepare('SELECT * FROM bookings ORDER BY created_at DESC')
    .all() as Array<Record<string, unknown>>;

  const logs = db
    .prepare('SELECT * FROM whatsapp_logs ORDER BY created_at DESC')
    .all() as Array<Record<string, unknown>>;

  const logsByBooking = new Map<string, Array<Record<string, unknown>>>();
  for (const log of logs) {
    const bid = log.booking_id as string;
    if (!logsByBooking.has(bid)) logsByBooking.set(bid, []);
    logsByBooking.get(bid)!.push(log);
  }

  const filtered = all
    .filter((b) => {
      if (status && status !== 'All' && b.status !== status) return false;
      if (programId && programId !== 'All' && b.program_id !== programId) return false;
      if (date && b.preferred_date !== date && b.rescheduled_date !== date) return false;
      if (search) {
        const hay = `${b.full_name} ${b.mobile_number} ${b.booking_ref} ${b.program_name} ${b.email}`.toLowerCase();
        if (!hay.includes(search)) return false;
      }
      return true;
    })
    .map((b) => ({
      ...b,
      whatsapp_consent: Boolean(b.whatsapp_consent),
      whatsapp_logs: logsByBooking.get(b.id as string) || [],
    }));

  res.json(paginateItems(filtered, req.query as Record<string, unknown>, 50, 200));
});

const bookingPatchSchema = z.object({
  status: z.enum(['Pending', 'Confirmed', 'Rescheduled', 'Cancelled', 'Completed']),
  rescheduled_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  rescheduled_time: z.string().max(60).nullable().optional(),
  admin_notes: z.string().max(1000).optional(),
  send_whatsapp: z.boolean().optional().default(true),
});

adminRouter.patch('/bookings/:id', async (req: AuthenticatedRequest, res) => {
  const parsed = bookingPatchSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid booking update payload.' });
    return;
  }

  const db = getDb();
  const booking = db.prepare('SELECT * FROM bookings WHERE id = ?').get(paramId(req.params.id)) as
    | Record<string, unknown>
    | undefined;

  if (!booking) {
    res.status(404).json({ error: 'Booking not found.' });
    return;
  }

  const data = parsed.data;
  if (data.status === 'Rescheduled' && (!data.rescheduled_date || !data.rescheduled_time)) {
    res.status(400).json({ error: 'Please specify a new date and time when rescheduling a booking.' });
    return;
  }

  db.prepare(
    `UPDATE bookings
     SET status = ?, rescheduled_date = ?, rescheduled_time = ?, admin_notes = ?, updated_at = datetime('now')
     WHERE id = ?`,
  ).run(
    data.status,
    data.rescheduled_date ?? (booking.rescheduled_date as string | null) ?? null,
    data.rescheduled_time ?? (booking.rescheduled_time as string | null) ?? null,
    data.admin_notes ?? (booking.admin_notes as string) ?? '',
    booking.id as string,
  );

  let whatsappResult = null;
  const eventMap: Record<string, WhatsAppEventType | undefined> = {
    Confirmed: 'booking_confirmed',
    Rescheduled: 'booking_rescheduled',
    Cancelled: 'booking_cancelled',
  };

  const eventType = eventMap[data.status];
  if (data.send_whatsapp && eventType) {
    whatsappResult = await dispatchWhatsAppNotification(db, {
      eventType,
      recipientType: 'customer',
      idempotencySuffix:
        data.status === 'Rescheduled'
          ? `${data.rescheduled_date}_${data.rescheduled_time}`
          : data.status,
      ctx: {
        bookingId: booking.id as string,
        bookingRef: booking.booking_ref as string,
        customerName: booking.full_name as string,
        customerMobile: booking.mobile_number as string,
        programName: booking.program_name as string,
        preferredDate: booking.preferred_date as string,
        preferredTime: booking.preferred_time as string,
        rescheduledDate: data.rescheduled_date ?? (booking.rescheduled_date as string | null),
        rescheduledTime: data.rescheduled_time ?? (booking.rescheduled_time as string | null),
        whatsappConsent: Boolean(booking.whatsapp_consent),
      },
    });
  }

  const updated = db.prepare('SELECT * FROM bookings WHERE id = ?').get(booking.id as string);
  logAdminActivity(
    db,
    req.admin!.email,
    'UPDATE_BOOKING_STATUS',
    'booking',
    booking.id as string,
    `Updated ${booking.booking_ref} status to ${data.status}`,
  );

  res.json({ booking: updated, whatsappResult });
});

adminRouter.post('/bookings/:id/notify', async (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const booking = db.prepare('SELECT * FROM bookings WHERE id = ?').get(paramId(req.params.id)) as
    | Record<string, unknown>
    | undefined;
  if (!booking) {
    res.status(404).json({ error: 'Booking not found.' });
    return;
  }

  const eventRaw = typeof req.body.eventType === 'string' ? req.body.eventType : 'booking_confirmed';
  const validEvents: WhatsAppEventType[] = [
    'booking_received',
    'booking_confirmed',
    'booking_rescheduled',
    'booking_cancelled',
  ];
  const eventType = validEvents.includes(eventRaw as WhatsAppEventType)
    ? (eventRaw as WhatsAppEventType)
    : 'booking_confirmed';

  const result = await dispatchWhatsAppNotification(db, {
    eventType,
    recipientType: 'customer',
    idempotencySuffix: `manual-${Date.now()}`,
    ctx: {
      bookingId: booking.id as string,
      bookingRef: booking.booking_ref as string,
      customerName: booking.full_name as string,
      customerMobile: booking.mobile_number as string,
      programName: booking.program_name as string,
      preferredDate: booking.preferred_date as string,
      preferredTime: booking.preferred_time as string,
      rescheduledDate: booking.rescheduled_date as string | null,
      rescheduledTime: booking.rescheduled_time as string | null,
      whatsappConsent: Boolean(booking.whatsapp_consent),
    },
  });

  logAdminActivity(
    db,
    req.admin!.email,
    'TRIGGER_WHATSAPP',
    'booking',
    booking.id as string,
    `Triggered WhatsApp (${eventType}) -> ${result.deliveryStatus}`,
  );

  res.json({ whatsappResult: result });
});

// ==================== PROGRAM MANAGEMENT ====================

adminRouter.get('/programs', (_req, res) => {
  const db = getDb();
  res.json({ items: getHydratedPrograms(db, false) });
});

const programSchema = z.object({
  name: z.string().trim().min(2).max(120),
  tamil_name: z.string().trim().max(160).optional().default(''),
  program_type: z.enum(['regular', 'seasonal']).optional().default('regular'),
  slug: z.string().trim().min(2).max(120).optional(),
  short_description: z.string().trim().min(5).max(500),
  full_description: z.string().trim().min(10).max(4000),
  learning_objectives: z.array(z.string().trim().min(1)).default([]),
  suitable_audience: z.string().trim().max(500).nullable().optional(),
  schedule: z.string().trim().max(500).nullable().optional(),
  fee: z.string().trim().max(300).nullable().optional(),
  start_date: z.string().trim().max(30).nullable().optional(),
  end_date: z.string().trim().max(30).nullable().optional(),
  booking_enabled: z.boolean().optional().default(true),
  is_active: z.boolean().optional().default(true),
  main_image_id: z.string().nullable().optional(),
  gallery_image_ids: z.array(z.string()).optional().default([]),
  slide_heading: z.string().trim().max(200).optional().default(''),
  slide_description: z.string().trim().max(600).optional().default(''),
  slide_desktop_image_id: z.string().nullable().optional(),
  slide_mobile_image_id: z.string().nullable().optional(),
  slide_image_position: z
    .enum(['center center', 'center top', 'center bottom', 'left center', 'right center'])
    .optional()
    .default('center center'),
  slide_primary_cta_text: z.string().trim().max(80).optional().default(''),
  slide_primary_cta_url: z.string().trim().max(300).optional().default(''),
  slide_secondary_cta_text: z.string().trim().max(80).optional().default(''),
  slide_secondary_cta_url: z.string().trim().max(300).optional().default(''),
  slide_duration_ms: z.number().int().min(2000).max(60000).optional().default(5500),
  display_order: z.number().int().min(0).optional(),
  is_published: z.boolean().optional().default(true),
});

function toSlug(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

// Private media upload for seasonal programs (never exposed in public gallery)
adminRouter.post('/programs/media', upload.single('file'), async (req: AuthenticatedRequest, res) => {
  const file = req.file;
  if (!file) {
    res.status(400).json({ error: 'Please select an image file to upload.' });
    return;
  }

  const db = getDb();
  const stored = await saveUploadedImage(file);
  const id = crypto.randomUUID();
  const title =
    (typeof req.body.title === 'string' && req.body.title.trim()) ||
    file.originalname.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').trim() ||
    'Seasonal Program Image';

  db.prepare(
    `INSERT INTO media_assets
     (id, title, caption, alt_text, category, storage_provider, storage_path, url, mime_type, file_size, display_order, is_featured, is_visible, is_placeholder)
     VALUES (?, ?, '', ?, 'SeasonalPrivate', ?, ?, ?, ?, ?, 0, 0, 0, 0)`,
  ).run(id, title, title, stored.storageProvider, stored.storagePath, stored.url, stored.mimeType, stored.fileSize);

  const row = db.prepare('SELECT * FROM media_assets WHERE id = ?').get(id) as unknown as MediaAssetRow;
  logAdminActivity(db, req.admin!.email, 'UPLOAD_SEASONAL_MEDIA', 'program', id, `Uploaded private seasonal image "${title}"`);
  res.status(201).json({ item: serializeMedia(row) });
});

adminRouter.put('/programs/reorder', (req: AuthenticatedRequest, res) => {
  const parsed = reorderSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'orderedIds array is required.' });
    return;
  }

  const db = getDb();
  const stmt = db.prepare(`UPDATE programs SET display_order = ?, updated_at = datetime('now') WHERE id = ?`);
  parsed.data.orderedIds.forEach((id, index) => {
    stmt.run(index + 1, id);
  });

  logAdminActivity(db, req.admin!.email, 'REORDER_PROGRAMS', 'program', null, 'Reordered programs display priority');
  res.json({ ok: true });
});

adminRouter.post('/programs', (req: AuthenticatedRequest, res) => {
  const parsed = programSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid program fields.', details: parsed.error.flatten() });
    return;
  }

  const db = getDb();
  const data = parsed.data;
  const isSeasonal = data.program_type === 'seasonal';
  const id = isSeasonal
    ? `seasonal-${crypto.randomBytes(4).toString('hex')}`
    : `prog-${crypto.randomBytes(4).toString('hex')}`;
  const slug = data.slug ? toSlug(data.slug) : `${toSlug(data.name)}-${crypto.randomBytes(2).toString('hex')}`;

  // CRITICAL LAUNCH GATE: Creating a seasonal program NEVER automatically publishes it
  const initialPublished = isSeasonal ? 0 : data.is_published ? 1 : 0;
  const initialActive = isSeasonal ? (data.is_active ? 1 : 0) : 1;

  const maxOrderRow = db
    .prepare('SELECT COALESCE(MAX(display_order), 0) as maxOrder FROM programs WHERE program_type = ?')
    .get(data.program_type) as { maxOrder: number };

  db.prepare(
    `INSERT INTO programs
     (id, slug, name, tamil_name, program_type, short_description, full_description, learning_objectives,
      suitable_audience, schedule, fee, start_date, end_date, booking_enabled, is_active, main_image_id, gallery_image_ids,
      slide_heading, slide_description, slide_desktop_image_id, slide_mobile_image_id, slide_image_position,
      slide_primary_cta_text, slide_primary_cta_url, slide_secondary_cta_text, slide_secondary_cta_url,
      slide_duration_ms, display_order, is_published)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    id,
    slug,
    data.name,
    data.tamil_name,
    data.program_type,
    data.short_description,
    data.full_description,
    JSON.stringify(data.learning_objectives),
    data.suitable_audience || null,
    data.schedule || null,
    data.fee || null,
    data.start_date || null,
    data.end_date || null,
    data.booking_enabled ? 1 : 0,
    initialActive,
    data.main_image_id || null,
    JSON.stringify(data.gallery_image_ids),
    data.slide_heading || data.name,
    data.slide_description || data.short_description,
    data.slide_desktop_image_id || data.main_image_id || null,
    data.slide_mobile_image_id || null,
    data.slide_image_position,
    data.slide_primary_cta_text || `Explore ${data.name}`,
    data.slide_primary_cta_url || `/programs#${slug}`,
    data.slide_secondary_cta_text || 'Book a Class',
    data.slide_secondary_cta_url || `/book?program=${encodeURIComponent(id)}`,
    data.slide_duration_ms ?? 5500,
    data.display_order ?? maxOrderRow.maxOrder + 1,
    initialPublished,
  );

  logAdminActivity(
    db,
    req.admin!.email,
    'CREATE_PROGRAM',
    'program',
    id,
    `Created ${data.program_type} program "${data.name}" (${initialPublished ? 'published' : 'private/unpublished'})`,
  );
  const items = getHydratedPrograms(db, false);
  res.status(201).json({ item: items.find((p) => p.id === id) });
});

adminRouter.patch('/programs/:id', (req: AuthenticatedRequest, res) => {
  const parsed = programSchema.partial().safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid program update fields.' });
    return;
  }

  const db = getDb();
  const existing = db.prepare('SELECT * FROM programs WHERE id = ?').get(paramId(req.params.id)) as
    | Record<string, unknown>
    | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Program not found.' });
    return;
  }

  const d = parsed.data;
  const isSeasonal = (existing.program_type as string) === 'seasonal';
  // CRITICAL LAUNCH GATE: General edits to a seasonal program NEVER auto-publish it;
  // use dedicated /publish and /unpublish endpoints for public visibility control.
  const nextPublished = isSeasonal
    ? (existing.is_published as number)
    : d.is_published !== undefined
      ? d.is_published
        ? 1
        : 0
      : (existing.is_published as number);

  db.prepare(
    `UPDATE programs
     SET name = ?, tamil_name = ?, short_description = ?, full_description = ?, learning_objectives = ?,
         suitable_audience = ?, schedule = ?, fee = ?, start_date = ?, end_date = ?, booking_enabled = ?,
         is_active = ?, main_image_id = ?, gallery_image_ids = ?,
         slide_heading = ?, slide_description = ?, slide_desktop_image_id = ?, slide_mobile_image_id = ?,
         slide_image_position = ?, slide_primary_cta_text = ?, slide_primary_cta_url = ?,
         slide_secondary_cta_text = ?, slide_secondary_cta_url = ?, slide_duration_ms = ?,
         display_order = ?, is_published = ?, updated_at = datetime('now')
     WHERE id = ?`,
  ).run(
    d.name ?? (existing.name as string),
    d.tamil_name ?? (existing.tamil_name as string) ?? '',
    d.short_description ?? (existing.short_description as string),
    d.full_description ?? (existing.full_description as string),
    d.learning_objectives ? JSON.stringify(d.learning_objectives) : (existing.learning_objectives as string),
    d.suitable_audience !== undefined ? d.suitable_audience || null : (existing.suitable_audience as string | null),
    d.schedule !== undefined ? d.schedule || null : (existing.schedule as string | null),
    d.fee !== undefined ? d.fee || null : (existing.fee as string | null),
    d.start_date !== undefined ? d.start_date || null : (existing.start_date as string | null),
    d.end_date !== undefined ? d.end_date || null : (existing.end_date as string | null),
    d.booking_enabled !== undefined
      ? d.booking_enabled
        ? 1
        : 0
      : (existing.booking_enabled as number) ?? 1,
    d.is_active !== undefined ? (d.is_active ? 1 : 0) : (existing.is_active as number) ?? 1,
    d.main_image_id !== undefined ? d.main_image_id || null : (existing.main_image_id as string | null),
    d.gallery_image_ids ? JSON.stringify(d.gallery_image_ids) : (existing.gallery_image_ids as string),
    d.slide_heading ?? (existing.slide_heading as string) ?? '',
    d.slide_description ?? (existing.slide_description as string) ?? '',
    d.slide_desktop_image_id !== undefined
      ? d.slide_desktop_image_id || null
      : (existing.slide_desktop_image_id as string | null),
    d.slide_mobile_image_id !== undefined
      ? d.slide_mobile_image_id || null
      : (existing.slide_mobile_image_id as string | null),
    d.slide_image_position ?? (existing.slide_image_position as string) ?? 'center center',
    d.slide_primary_cta_text ?? (existing.slide_primary_cta_text as string) ?? '',
    d.slide_primary_cta_url ?? (existing.slide_primary_cta_url as string) ?? '',
    d.slide_secondary_cta_text ?? (existing.slide_secondary_cta_text as string) ?? '',
    d.slide_secondary_cta_url ?? (existing.slide_secondary_cta_url as string) ?? '',
    d.slide_duration_ms ?? (existing.slide_duration_ms as number) ?? 5500,
    d.display_order ?? (existing.display_order as number),
    nextPublished,
    existing.id as string,
  );

  logAdminActivity(db, req.admin!.email, 'UPDATE_PROGRAM', 'program', existing.id as string, `Updated program "${d.name || existing.name}"`);
  const items = getHydratedPrograms(db, false);
  res.json({ item: items.find((p) => p.id === existing.id) });
});

adminRouter.post('/programs/:id/publish', (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const id = paramId(req.params.id);
  const existing = db.prepare('SELECT id, name FROM programs WHERE id = ?').get(id) as
    | { id: string; name: string }
    | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Program not found.' });
    return;
  }

  db.prepare(
    `UPDATE programs SET is_published = 1, is_active = 1, updated_at = datetime('now') WHERE id = ?`,
  ).run(id);
  logAdminActivity(db, req.admin!.email, 'PUBLISH_PROGRAM', 'program', id, `Published "${existing.name}" to public website`);
  const items = getHydratedPrograms(db, false);
  res.json({ item: items.find((p) => p.id === id) });
});

adminRouter.post('/programs/:id/unpublish', (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const id = paramId(req.params.id);
  const existing = db.prepare('SELECT id, name FROM programs WHERE id = ?').get(id) as
    | { id: string; name: string }
    | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Program not found.' });
    return;
  }

  db.prepare(
    `UPDATE programs SET is_published = 0, updated_at = datetime('now') WHERE id = ?`,
  ).run(id);
  logAdminActivity(db, req.admin!.email, 'UNPUBLISH_PROGRAM', 'program', id, `Unpublished "${existing.name}" from public website`);
  const items = getHydratedPrograms(db, false);
  res.json({ item: items.find((p) => p.id === id) });
});

adminRouter.delete('/programs/:id', (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const existing = db.prepare('SELECT id, name FROM programs WHERE id = ?').get(paramId(req.params.id)) as
    | { id: string; name: string }
    | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Program not found.' });
    return;
  }

  db.prepare('DELETE FROM programs WHERE id = ?').run(existing.id);
  logAdminActivity(db, req.admin!.email, 'DELETE_PROGRAM', 'program', existing.id, `Deleted program "${existing.name}"`);
  res.json({ ok: true });
});

// ==================== FOUNDER MANAGEMENT ====================

adminRouter.get('/founder', (_req, res) => {
  const db = getDb();
  res.json({ founder: getHydratedFounder(db) });
});

const founderPatchSchema = z.object({
  full_name: z.string().trim().min(2).max(120).optional(),
  credentials: z.string().trim().max(160).optional(),
  short_bio: z.string().trim().min(5).max(800).optional(),
  full_bio: z.string().trim().min(10).max(4000).optional(),
  photo_id: z.string().nullable().optional(),
  experience_items: z
    .array(
      z.object({
        discipline: z.string().trim().min(1),
        years_label: z.string().trim().min(1),
        numeric_years: z.number().int().min(0),
        suffix: z.string().default('+'),
        detail: z.string().trim().min(1),
      }),
    )
    .optional(),
  phone: z.string().trim().max(100).optional(),
  email: z.string().trim().email('Please enter a valid email address.').max(160).or(z.literal('')).optional(),
  instagram_url: z.string().trim().max(300).optional(),
  whatsapp_number: z.string().trim().max(100).optional(),
});

adminRouter.patch('/founder', (req: AuthenticatedRequest, res) => {
  const parsed = founderPatchSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid founder profile data.' });
    return;
  }

  const db = getDb();
  const existing = db.prepare('SELECT * FROM founder_profile WHERE id = ?').get('primary') as Record<
    string,
    unknown
  >;
  const d = parsed.data;

  db.prepare(
    `UPDATE founder_profile
     SET full_name = ?, credentials = ?, short_bio = ?, full_bio = ?, photo_id = ?,
         experience_items = ?, phone = ?, email = ?, instagram_url = ?, whatsapp_number = ?, updated_at = datetime('now')
     WHERE id = 'primary'`,
  ).run(
    d.full_name ?? (existing.full_name as string),
    d.credentials ?? (existing.credentials as string),
    d.short_bio ?? (existing.short_bio as string),
    d.full_bio ?? (existing.full_bio as string),
    d.photo_id !== undefined ? d.photo_id : (existing.photo_id as string | null),
    d.experience_items ? JSON.stringify(d.experience_items) : (existing.experience_items as string),
    d.phone ?? (existing.phone as string),
    d.email !== undefined ? d.email : ((existing.email as string) ?? ''),
    d.instagram_url ?? (existing.instagram_url as string),
    d.whatsapp_number ?? (existing.whatsapp_number as string),
  );

  logAdminActivity(db, req.admin!.email, 'UPDATE_FOUNDER', 'founder', 'primary', 'Updated founder profile');
  res.json({ founder: getHydratedFounder(db) });
});

adminRouter.post('/founder/photo', upload.single('file'), async (req: AuthenticatedRequest, res) => {
  const file = req.file;
  if (!file) {
    res.status(400).json({ error: 'Please select a founder photograph to upload.' });
    return;
  }

  const db = getDb();
  const existingFounder = db
    .prepare('SELECT full_name, credentials, photo_id FROM founder_profile WHERE id = ?')
    .get('primary') as { full_name?: string; credentials?: string; photo_id?: string | null } | undefined;

  const stored = await saveUploadedImage(file);
  const newPhotoId = crypto.randomUUID();
  const altText = existingFounder?.full_name
    ? `${existingFounder.full_name} ${existingFounder.credentials || ''}`.trim()
    : 'Founder Portrait — Agilam Yoga Centre';

  db.prepare(
    `INSERT INTO media_assets
     (id, title, caption, alt_text, category, storage_provider, storage_path, url, mime_type, file_size, display_order, is_featured, is_visible, is_placeholder)
     VALUES (?, 'Founder Portrait', '', ?, 'Founder', ?, ?, ?, ?, ?, 0, 0, 0, 0)`,
  ).run(
    newPhotoId,
    altText,
    stored.storageProvider,
    stored.storagePath,
    stored.url,
    stored.mimeType,
    stored.fileSize,
  );

  db.prepare(
    `UPDATE founder_profile SET photo_id = ?, updated_at = datetime('now') WHERE id = 'primary'`,
  ).run(newPhotoId);

  const prevPhotoId = existingFounder?.photo_id;
  if (prevPhotoId && prevPhotoId !== newPhotoId) {
    const prevMedia = db.prepare('SELECT * FROM media_assets WHERE id = ?').get(prevPhotoId) as
      | MediaAssetRow
      | undefined;
    if (prevMedia && prevMedia.category === 'Founder' && !prevMedia.is_placeholder) {
      await deleteStoredImage(prevMedia.storage_provider, prevMedia.storage_path);
      db.prepare('DELETE FROM media_assets WHERE id = ?').run(prevMedia.id);
    }
  }

  logAdminActivity(db, req.admin!.email, 'UPLOAD_FOUNDER_PHOTO', 'founder', 'primary', 'Uploaded founder portrait');
  res.json({ founder: getHydratedFounder(db) });
});

adminRouter.delete('/founder/photo', async (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const existingFounder = db
    .prepare('SELECT photo_id FROM founder_profile WHERE id = ?')
    .get('primary') as { photo_id?: string | null } | undefined;

  db.prepare(
    `UPDATE founder_profile SET photo_id = NULL, updated_at = datetime('now') WHERE id = 'primary'`,
  ).run();

  const prevPhotoId = existingFounder?.photo_id;
  if (prevPhotoId) {
    const prevMedia = db.prepare('SELECT * FROM media_assets WHERE id = ?').get(prevPhotoId) as
      | MediaAssetRow
      | undefined;
    if (prevMedia && prevMedia.category === 'Founder' && !prevMedia.is_placeholder) {
      await deleteStoredImage(prevMedia.storage_provider, prevMedia.storage_path);
      db.prepare('DELETE FROM media_assets WHERE id = ?').run(prevMedia.id);
    }
  }

  logAdminActivity(db, req.admin!.email, 'REMOVE_FOUNDER_PHOTO', 'founder', 'primary', 'Removed founder portrait');
  res.json({ founder: getHydratedFounder(db) });
});

// ==================== ACHIEVEMENTS MANAGEMENT ====================

adminRouter.get('/achievements', (_req, res) => {
  const db = getDb();
  res.json({ items: getHydratedAchievements(db) });
});

const achievementSchema = z.object({
  year: z.number().int().min(1950).max(2100),
  title: z.string().trim().min(2).max(200),
  description: z.string().trim().min(5).max(1500),
  category: z.string().trim().max(100).default('Recognition'),
  location: z.string().trim().max(120).default(''),
  awarding_body: z.string().trim().max(200).default(''),
  certificate_image_id: z.string().nullable().optional(),
  is_featured: z.boolean().optional().default(true),
  display_order: z.number().int().min(0).optional(),
});

adminRouter.post('/achievements', (req: AuthenticatedRequest, res) => {
  const parsed = achievementSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid achievement details.' });
    return;
  }

  const db = getDb();
  const d = parsed.data;
  const id = crypto.randomUUID();
  db.prepare(
    `INSERT INTO achievements
     (id, year, title, description, category, location, awarding_body, certificate_image_id, is_featured, display_order)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    id,
    d.year,
    d.title,
    d.description,
    d.category,
    d.location,
    d.awarding_body,
    d.certificate_image_id || null,
    d.is_featured ? 1 : 0,
    d.display_order ?? 100,
  );

  logAdminActivity(db, req.admin!.email, 'CREATE_ACHIEVEMENT', 'achievement', id, `Added achievement "${d.title}" (${d.year})`);
  const items = getHydratedAchievements(db);
  res.status(201).json({ item: items.find((a) => a.id === id) });
});

adminRouter.patch('/achievements/:id', (req: AuthenticatedRequest, res) => {
  const parsed = achievementSchema.partial().safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid achievement update fields.' });
    return;
  }

  const db = getDb();
  const existing = db.prepare('SELECT * FROM achievements WHERE id = ?').get(paramId(req.params.id)) as
    | Record<string, unknown>
    | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Achievement not found.' });
    return;
  }

  const d = parsed.data;
  db.prepare(
    `UPDATE achievements
     SET year = ?, title = ?, description = ?, category = ?, location = ?, awarding_body = ?,
         certificate_image_id = ?, is_featured = ?, display_order = ?, updated_at = datetime('now')
     WHERE id = ?`,
  ).run(
    d.year ?? (existing.year as number),
    d.title ?? (existing.title as string),
    d.description ?? (existing.description as string),
    d.category ?? (existing.category as string),
    d.location ?? (existing.location as string),
    d.awarding_body ?? (existing.awarding_body as string),
    d.certificate_image_id !== undefined
      ? d.certificate_image_id || null
      : (existing.certificate_image_id as string | null),
    d.is_featured !== undefined ? (d.is_featured ? 1 : 0) : (existing.is_featured as number),
    d.display_order ?? (existing.display_order as number),
    existing.id as string,
  );

  logAdminActivity(db, req.admin!.email, 'UPDATE_ACHIEVEMENT', 'achievement', existing.id as string, `Updated achievement "${d.title || existing.title}"`);
  const items = getHydratedAchievements(db);
  res.json({ item: items.find((a) => a.id === existing.id) });
});

adminRouter.delete('/achievements/:id', (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const existing = db.prepare('SELECT id, title FROM achievements WHERE id = ?').get(paramId(req.params.id)) as
    | { id: string; title: string }
    | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Achievement not found.' });
    return;
  }

  db.prepare('DELETE FROM achievements WHERE id = ?').run(existing.id);
  logAdminActivity(db, req.admin!.email, 'DELETE_ACHIEVEMENT', 'achievement', existing.id, `Deleted achievement "${existing.title}"`);
  res.json({ ok: true });
});

// ==================== WEBSITE CONTENT SETTINGS ====================

adminRouter.get('/settings', (_req, res) => {
  const db = getDb();
  const settings = getSettingsMap(db);
  const mediaMap = getMediaMap(db);
  res.json({
    settings,
    hero_image: settings.hero_image_id ? mediaMap.get(settings.hero_image_id as string) || null : null,
    academy_logo: settings.academy_logo_id
      ? mediaMap.get(settings.academy_logo_id as string) || null
      : null,
  });
});

adminRouter.post('/logo', upload.single('file'), async (req: AuthenticatedRequest, res) => {
  const file = req.file;
  if (!file) {
    res.status(400).json({ error: 'Please select an official logo image file.' });
    return;
  }

  const db = getDb();
  const stored = await saveUploadedImage(file);
  const id = crypto.randomUUID();

  db.prepare(
    `INSERT INTO media_assets
     (id, title, caption, alt_text, category, storage_provider, storage_path, url, mime_type, file_size, display_order, is_featured, is_visible, is_placeholder)
     VALUES (?, 'Official Academy Logo', '', 'Agilam Yoga Centre Official Logo', 'Brand', ?, ?, ?, ?, ?, 0, 0, 0, 0)`,
  ).run(id, stored.storageProvider, stored.storagePath, stored.url, stored.mimeType, stored.fileSize);

  const settings = getSettingsMap(db);
  const previousLogoId = settings.academy_logo_id as string | undefined;

  db.prepare(
    `INSERT INTO site_settings (key, value, updated_at)
     VALUES ('academy_logo_id', ?, datetime('now'))
     ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')`,
  ).run(JSON.stringify(id));

  if (previousLogoId) {
    const prev = db.prepare('SELECT * FROM media_assets WHERE id = ?').get(previousLogoId) as
      | MediaAssetRow
      | undefined;
    if (prev && prev.category === 'Brand') {
      await deleteStoredImage(prev.storage_provider, prev.storage_path);
      db.prepare('DELETE FROM media_assets WHERE id = ?').run(prev.id);
    }
  }

  const row = db.prepare('SELECT * FROM media_assets WHERE id = ?').get(id) as unknown as MediaAssetRow;
  logAdminActivity(db, req.admin!.email, 'UPLOAD_LOGO', 'settings', id, 'Updated official academy logo');
  res.status(201).json({ academy_logo: serializeMedia(row) });
});

adminRouter.delete('/logo', async (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const settings = getSettingsMap(db);
  const previousLogoId = settings.academy_logo_id as string | undefined;

  db.prepare(
    `INSERT INTO site_settings (key, value, updated_at)
     VALUES ('academy_logo_id', 'null', datetime('now'))
     ON CONFLICT(key) DO UPDATE SET value = 'null', updated_at = datetime('now')`,
  ).run();

  if (previousLogoId) {
    const prev = db.prepare('SELECT * FROM media_assets WHERE id = ?').get(previousLogoId) as
      | MediaAssetRow
      | undefined;
    if (prev && prev.category === 'Brand') {
      await deleteStoredImage(prev.storage_provider, prev.storage_path);
      db.prepare('DELETE FROM media_assets WHERE id = ?').run(prev.id);
    }
  }

  logAdminActivity(db, req.admin!.email, 'RESET_LOGO', 'settings', null, 'Cleared custom academy logo');
  res.json({ ok: true });
});

// ==================== HOMEPAGE SLIDER MANAGEMENT ====================

const slideSchema = z.object({
  intro_label: z.string().trim().max(120).optional().default(''),
  tamil_name: z.string().trim().max(160).optional().default(''),
  heading: z.string().trim().min(2, 'Slide heading is required').max(200),
  description: z.string().trim().max(600).optional().default(''),
  desktop_image_id: z.string().nullable().optional(),
  mobile_image_id: z.string().nullable().optional(),
  image_position: z
    .enum(['center center', 'center top', 'center bottom', 'left center', 'right center'])
    .optional()
    .default('center center'),
  primary_cta_text: z.string().trim().max(80).optional().default(''),
  primary_cta_url: z.string().trim().max(300).optional().default(''),
  secondary_cta_text: z.string().trim().max(80).optional().default(''),
  secondary_cta_url: z.string().trim().max(300).optional().default(''),
  display_order: z.number().int().min(0).optional(),
  duration_ms: z.number().int().min(0).max(60000).nullable().optional().default(null),
  is_active: z.boolean().optional().default(true),
  status: z.enum(['draft', 'published']).optional().default('published'),
});

adminRouter.get('/slides', (_req, res) => {
  const db = getDb();
  const settings = getSettingsMap(db);
  res.json({
    items: getHydratedSlides(db, false),
    autoplay_ms: Number(settings.hero_slider_autoplay_ms ?? 5500),
  });
});

adminRouter.post('/slides/media', upload.single('file'), async (req: AuthenticatedRequest, res) => {
  const file = req.file;
  if (!file) {
    res.status(400).json({ error: 'Please select a slide image file to upload.' });
    return;
  }

  const db = getDb();
  const stored = await saveUploadedImage(file);
  const id = crypto.randomUUID();
  const title =
    (typeof req.body.title === 'string' && req.body.title.trim()) ||
    file.originalname.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').trim() ||
    'Hero Slide Image';

  db.prepare(
    `INSERT INTO media_assets
     (id, title, caption, alt_text, category, storage_provider, storage_path, url, mime_type, file_size, display_order, is_featured, is_visible, is_placeholder)
     VALUES (?, ?, '', ?, 'HeroSlider', ?, ?, ?, ?, ?, 0, 0, 0, 0)`,
  ).run(id, title, title, stored.storageProvider, stored.storagePath, stored.url, stored.mimeType, stored.fileSize);

  const row = db.prepare('SELECT * FROM media_assets WHERE id = ?').get(id) as unknown as MediaAssetRow;
  logAdminActivity(db, req.admin!.email, 'UPLOAD_SLIDE_IMAGE', 'hero_slide', id, `Uploaded slider image "${title}"`);
  res.status(201).json({ item: serializeMedia(row) });
});

adminRouter.post('/slides', (req: AuthenticatedRequest, res) => {
  const parsed = slideSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid slide fields.', details: parsed.error.flatten() });
    return;
  }

  const db = getDb();
  const d = parsed.data;
  const maxOrderRow = db.prepare('SELECT COALESCE(MAX(display_order), 0) as maxOrder FROM hero_slides').get() as {
    maxOrder: number;
  };
  const id = `slide-${crypto.randomBytes(4).toString('hex')}`;

  db.prepare(
    `INSERT INTO hero_slides
     (id, intro_label, tamil_name, heading, description, desktop_image_id, mobile_image_id, image_position, primary_cta_text, primary_cta_url, secondary_cta_text, secondary_cta_url, display_order, duration_ms, is_active, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    id,
    d.intro_label,
    d.tamil_name,
    d.heading,
    d.description,
    d.desktop_image_id || null,
    d.mobile_image_id || null,
    d.image_position,
    d.primary_cta_text,
    d.primary_cta_url,
    d.secondary_cta_text,
    d.secondary_cta_url,
    d.display_order ?? maxOrderRow.maxOrder + 1,
    d.duration_ms ?? 0,
    d.is_active ? 1 : 0,
    d.status,
  );

  logAdminActivity(db, req.admin!.email, 'CREATE_SLIDE', 'hero_slide', id, `Created hero slide "${d.heading}" (${d.status})`);
  const items = getHydratedSlides(db, false);
  res.status(201).json({ item: items.find((s) => s.id === id) });
});

adminRouter.put('/slides/reorder', (req: AuthenticatedRequest, res) => {
  const parsed = reorderSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'orderedIds array is required.' });
    return;
  }

  const db = getDb();
  const stmt = db.prepare(`UPDATE hero_slides SET display_order = ?, updated_at = datetime('now') WHERE id = ?`);
  parsed.data.orderedIds.forEach((id, index) => {
    stmt.run(index + 1, id);
  });

  logAdminActivity(db, req.admin!.email, 'REORDER_SLIDES', 'hero_slide', null, 'Reordered homepage hero slides');
  res.json({ ok: true });
});

adminRouter.patch('/slides/:id', async (req: AuthenticatedRequest, res) => {
  const parsed = slideSchema.partial().safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid slide update fields.' });
    return;
  }

  const db = getDb();
  const slideId = paramId(req.params.id);
  const existing = db.prepare('SELECT * FROM hero_slides WHERE id = ?').get(slideId) as
    | Record<string, unknown>
    | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Slide not found.' });
    return;
  }

  const d = parsed.data;
  const nextDesktopId =
    d.desktop_image_id !== undefined ? d.desktop_image_id || null : (existing.desktop_image_id as string | null);
  const nextMobileId =
    d.mobile_image_id !== undefined ? d.mobile_image_id || null : (existing.mobile_image_id as string | null);

  db.prepare(
    `UPDATE hero_slides
     SET intro_label = ?, tamil_name = ?, heading = ?, description = ?, desktop_image_id = ?, mobile_image_id = ?,
         image_position = ?, primary_cta_text = ?, primary_cta_url = ?, secondary_cta_text = ?, secondary_cta_url = ?,
         display_order = ?, duration_ms = ?, is_active = ?, status = ?, updated_at = datetime('now')
     WHERE id = ?`,
  ).run(
    d.intro_label ?? (existing.intro_label as string),
    d.tamil_name ?? (existing.tamil_name as string) ?? '',
    d.heading ?? (existing.heading as string),
    d.description ?? (existing.description as string),
    nextDesktopId,
    nextMobileId,
    d.image_position ?? (existing.image_position as string),
    d.primary_cta_text ?? (existing.primary_cta_text as string),
    d.primary_cta_url ?? (existing.primary_cta_url as string),
    d.secondary_cta_text ?? (existing.secondary_cta_text as string),
    d.secondary_cta_url ?? (existing.secondary_cta_url as string),
    d.display_order ?? (existing.display_order as number),
    d.duration_ms !== undefined ? (d.duration_ms ?? 0) : ((existing.duration_ms as number) ?? 0),
    d.is_active !== undefined ? (d.is_active ? 1 : 0) : (existing.is_active as number),
    d.status ?? (existing.status as string),
    slideId,
  );

  // Clean up replaced custom HeroSlider files if unreferenced elsewhere
  for (const prevImgId of [existing.desktop_image_id, existing.mobile_image_id]) {
    if (
      typeof prevImgId === 'string' &&
      prevImgId &&
      prevImgId !== nextDesktopId &&
      prevImgId !== nextMobileId
    ) {
      const stillUsed = db
        .prepare('SELECT COUNT(*) as c FROM hero_slides WHERE desktop_image_id = ? OR mobile_image_id = ?')
        .get(prevImgId, prevImgId) as { c: number };
      if (stillUsed.c === 0) {
        const mediaRow = db.prepare('SELECT * FROM media_assets WHERE id = ?').get(prevImgId) as
          | MediaAssetRow
          | undefined;
        if (mediaRow && mediaRow.category === 'HeroSlider' && !mediaRow.is_placeholder) {
          await deleteStoredImage(mediaRow.storage_provider, mediaRow.storage_path);
          db.prepare('DELETE FROM media_assets WHERE id = ?').run(mediaRow.id);
        }
      }
    }
  }

  logAdminActivity(db, req.admin!.email, 'UPDATE_SLIDE', 'hero_slide', slideId, `Updated hero slide "${d.heading || existing.heading}"`);
  const items = getHydratedSlides(db, false);
  res.json({ item: items.find((s) => s.id === slideId) });
});

adminRouter.delete('/slides/:id', async (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const slideId = paramId(req.params.id);
  const existing = db.prepare('SELECT * FROM hero_slides WHERE id = ?').get(slideId) as
    | Record<string, unknown>
    | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Slide not found.' });
    return;
  }

  db.prepare('DELETE FROM hero_slides WHERE id = ?').run(slideId);

  // Clean up unreferenced HeroSlider custom images
  for (const imgId of [existing.desktop_image_id, existing.mobile_image_id]) {
    if (typeof imgId === 'string' && imgId) {
      const stillUsed = db
        .prepare('SELECT COUNT(*) as c FROM hero_slides WHERE desktop_image_id = ? OR mobile_image_id = ?')
        .get(imgId, imgId) as { c: number };
      if (stillUsed.c === 0) {
        const mediaRow = db.prepare('SELECT * FROM media_assets WHERE id = ?').get(imgId) as
          | MediaAssetRow
          | undefined;
        if (mediaRow && mediaRow.category === 'HeroSlider') {
          await deleteStoredImage(mediaRow.storage_provider, mediaRow.storage_path);
          db.prepare('DELETE FROM media_assets WHERE id = ?').run(mediaRow.id);
        }
      }
    }
  }

  logAdminActivity(db, req.admin!.email, 'DELETE_SLIDE', 'hero_slide', slideId, `Deleted hero slide "${existing.heading}"`);
  res.json({ ok: true });
});

adminRouter.patch('/settings', (req: AuthenticatedRequest, res) => {
  const body = req.body as Record<string, unknown>;
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    res.status(400).json({ error: 'Expected a JSON object of settings keys and values.' });
    return;
  }

  const allowedKeys = new Set([
    'hero_headline',
    'hero_subheadline',
    'hero_cta_primary',
    'hero_cta_secondary',
    'hero_image_id',
    'hero_slider_autoplay_ms',
    'academy_logo_id',
    'intro_heading',
    'intro_description',
    'intro_cta_text',
    'intro_image_id',
    'cta_heading',
    'cta_description',
    'cta_primary_text',
    'cta_whatsapp_text',
    'about_story',
    'about_vision',
    'about_mission',
    'about_philosophy',
    'about_approach',
    'about_image_ids',
    'homepage_youtube_url_1',
    'homepage_youtube_url_2',
    'contact_address',
    'contact_phone',
    'contact_whatsapp',
    'contact_instagram',
    'contact_email',
    'google_maps_embed_url',
    'google_maps_directions_url',
    'footer_intro',
  ]);

  const db = getDb();
  for (const ytKey of ['homepage_youtube_url_1', 'homepage_youtube_url_2'] as const) {
    if (ytKey in body) {
      const rawVal = typeof body[ytKey] === 'string' ? body[ytKey].trim() : '';
      if (rawVal) {
        let validId: string | null = null;
        if (!rawVal.includes('<') && !rawVal.includes('>')) {
          try {
            const parsed = new URL(rawVal);
            const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
            let id: string | null = null;
            if (host === 'youtu.be') {
              id = parsed.pathname.split('/').filter(Boolean)[0] || null;
            } else if (
              ['youtube.com', 'm.youtube.com', 'music.youtube.com', 'youtube-nocookie.com'].includes(host)
            ) {
              if (parsed.pathname === '/watch') {
                id = parsed.searchParams.get('v');
              } else {
                const parts = parsed.pathname.split('/').filter(Boolean);
                if (parts.length >= 2 && ['embed', 'shorts', 'live', 'v'].includes(parts[0])) {
                  id = parts[1];
                }
              }
            }
            if (id && /^[A-Za-z0-9_-]{11}$/.test(id)) {
              validId = id;
            }
          } catch {
            validId = null;
          }
        }
        if (!validId) {
          res.status(400).json({ error: 'Please enter a valid YouTube watch or youtu.be URL.' });
          return;
        }
      }
      body[ytKey] = rawVal;
    }
  }

  const upsert = db.prepare(
    `INSERT INTO site_settings (key, value, updated_at)
     VALUES (?, ?, datetime('now'))
     ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')`,
  );

  const updatedKeys: string[] = [];
  for (const [k, v] of Object.entries(body)) {
    if (allowedKeys.has(k)) {
      upsert.run(k, JSON.stringify(v));
      updatedKeys.push(k);
    }
  }

  logAdminActivity(
    db,
    req.admin!.email,
    'UPDATE_SETTINGS',
    'settings',
    null,
    `Updated site settings (${updatedKeys.join(', ')})`,
  );

  res.json({ settings: getSettingsMap(db) });
});

// ==================== ENQUIRIES & WHATSAPP LOGS ====================

adminRouter.get('/enquiries', (req, res) => {
  const db = getDb();
  const items = db.prepare('SELECT * FROM contact_enquiries ORDER BY created_at DESC').all();
  res.json(paginateItems(items, req.query as Record<string, unknown>, 50, 200));
});

adminRouter.patch('/enquiries/:id', (req: AuthenticatedRequest, res) => {
  const statusSchema = z.object({ status: z.enum(['New', 'Reviewed', 'Replied']) });
  const parsed = statusSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid enquiry status.' });
    return;
  }

  const db = getDb();
  db.prepare('UPDATE contact_enquiries SET status = ? WHERE id = ?').run(
    parsed.data.status,
    paramId(req.params.id),
  );
  logAdminActivity(
    db,
    req.admin!.email,
    'UPDATE_ENQUIRY',
    'enquiry',
    paramId(req.params.id),
    `Marked enquiry as ${parsed.data.status}`,
  );
  res.json({ ok: true });
});

adminRouter.get('/whatsapp-logs', (req, res) => {
  const db = getDb();
  const items = db
    .prepare(
      `SELECT wl.*, b.booking_ref, b.full_name as customer_name
       FROM whatsapp_logs wl
       LEFT JOIN bookings b ON wl.booking_id = b.id
       ORDER BY wl.created_at DESC
       LIMIT 200`,
    )
    .all();
  res.json({
    ...paginateItems(items, req.query as Record<string, unknown>, 50, 200),
    configured: isWhatsAppConfigured(),
  });
});

// ==================== SYSTEM HEALTH & BACKUPS ====================

adminRouter.get('/system/status', (_req, res) => {
  res.json({
    uptimeSeconds: Math.round(process.uptime()),
    nodeEnv: env.nodeEnv,
    memoryMb: Math.round((process.memoryUsage().rss / (1024 * 1024)) * 10) / 10,
    storageProvider: isSupabaseStorageConfigured() ? 'supabase' : 'local',
    whatsappConfigured: isWhatsAppConfigured(),
    latency: getApiLatencyMetrics(),
    storage: getStorageAndDbHealth(),
  });
});

adminRouter.post(
  '/system/backup',
  requireRole('super_admin', 'admin'),
  (req: AuthenticatedRequest, res) => {
    try {
      const backup = createDatabaseBackup();
      const db = getDb();
      logAdminActivity(
        db,
        req.admin!.email,
        'CREATE_BACKUP',
        'system',
        backup.filename,
        `Created verified SQLite backup (${backup.filename})`,
      );
      res.status(201).json({ backup, storage: getStorageAndDbHealth() });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Unable to create database backup.',
      });
    }
  },
);
