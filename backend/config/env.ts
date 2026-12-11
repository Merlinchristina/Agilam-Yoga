import dotenv from 'dotenv';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const backendRootDir = path.resolve(__dirname, '..');
const repoRootDir = path.resolve(backendRootDir, '..');

// Load backend/.env first, falling back to root .env if present
const backendEnvPath = path.join(backendRootDir, '.env');
const rootEnvPath = path.join(repoRootDir, '.env');
if (fs.existsSync(backendEnvPath)) {
  dotenv.config({ path: backendEnvPath });
} else if (fs.existsSync(rootEnvPath)) {
  dotenv.config({ path: rootEnvPath });
} else {
  dotenv.config();
}

const isProd = process.env.NODE_ENV === 'production';
const rawJwtSecret = process.env.JWT_SECRET?.trim();

if (isProd && (!rawJwtSecret || rawJwtSecret.includes('replace-with'))) {
  throw new Error('JWT_SECRET must be set to a strong random secret in production.');
}

// In local development, derive a process-stable fallback if JWT_SECRET is not configured yet.
const devFallbackSecret = crypto
  .createHash('sha256')
  .update(`agilam-local-dev-${process.cwd()}`)
  .digest('hex');

function parseOriginList(...values: Array<string | undefined>): string[] {
  const result = new Set<string>();
  for (const val of values) {
    if (!val) continue;
    for (const part of val.split(',')) {
      const normalized = part.trim().replace(/\/$/, '');
      if (normalized) result.add(normalized);
    }
  }
  return Array.from(result);
}

const rawCookieSameSite = (process.env.COOKIE_SAME_SITE || 'lax').trim().toLowerCase();
const cookieSameSite: 'lax' | 'strict' | 'none' =
  rawCookieSameSite === 'strict' || rawCookieSameSite === 'none' ? rawCookieSameSite : 'lax';

const publicOrigin = (process.env.PUBLIC_SITE_ORIGIN || process.env.CLIENT_ORIGIN || 'http://localhost:5173')
  .trim()
  .replace(/\/$/, '');
const adminOrigin = (process.env.ADMIN_SITE_ORIGIN || 'http://localhost:5174')
  .trim()
  .replace(/\/$/, '');

export const env = {
  port: Number(process.env.PORT || 4000),
  nodeEnv: process.env.NODE_ENV || 'development',
  isProd,
  clientOrigin: publicOrigin,
  publicSiteOrigin: publicOrigin,
  adminSiteOrigin: adminOrigin,
  allowedOrigins: parseOriginList(
    publicOrigin,
    adminOrigin,
    process.env.CLIENT_ORIGIN,
    process.env.ALLOWED_ORIGINS,
  ),
  cookieDomain: (process.env.COOKIE_DOMAIN || '').trim() || undefined,
  cookieSameSite,
  servePublicApp: (process.env.SERVE_PUBLIC_APP || 'true').trim().toLowerCase() !== 'false',
  forceHttps: (process.env.FORCE_HTTPS || 'false').trim().toLowerCase() === 'true',
  backupIntervalHours: Math.max(1, Number(process.env.BACKUP_INTERVAL_HOURS || 24)),
  backupRetentionCount: Math.max(3, Number(process.env.BACKUP_RETENTION_COUNT || 14)),
  alertWebhookUrl: (process.env.ALERT_WEBHOOK_URL || '').trim(),
  jwtSecret: rawJwtSecret || devFallbackSecret,
  adminSeedEmail: (process.env.ADMIN_EMAIL || 'admin@agilamyoga.in').trim().toLowerCase(),
  adminSeedPassword: process.env.ADMIN_PASSWORD || 'AgilamAdmin@2026!',
  adminSeedName: process.env.ADMIN_NAME || 'Hariprasath (Admin)',
  storageProvider: (process.env.STORAGE_PROVIDER || 'local').toLowerCase() === 'supabase' ? 'supabase' : 'local',
  supabaseUrl: (process.env.SUPABASE_URL || '').trim(),
  supabaseServiceRoleKey: (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim(),
  supabaseStorageBucket: (process.env.SUPABASE_STORAGE_BUCKET || 'agilam-media').trim(),
  whatsappAccessToken: (process.env.WHATSAPP_ACCESS_TOKEN || '').trim(),
  whatsappPhoneNumberId: (process.env.WHATSAPP_PHONE_NUMBER_ID || '').trim(),
  whatsappBusinessAccountId: (process.env.WHATSAPP_BUSINESS_ACCOUNT_ID || '').trim(),
  whatsappTemplateName: (process.env.WHATSAPP_TEMPLATE_NAME || 'agilam_booking_ack').trim(),
  adminWhatsappNumber: (process.env.ADMIN_WHATSAPP_NUMBER || '').trim(),
  rootDir: repoRootDir,
  backendDir: backendRootDir,
  uploadsDir: path.join(backendRootDir, 'uploads'),
  dataDir: path.join(backendRootDir, 'data'),
} as const;

export function isOriginAllowed(origin: string | undefined): boolean {
  if (!origin) return true;
  const normalized = origin.replace(/\/$/, '');
  if (env.allowedOrigins.includes(normalized)) {
    return true;
  }
  if (!env.isProd) {
    try {
      const parsed = new URL(normalized);
      if (['localhost', '127.0.0.1', '[::1]'].includes(parsed.hostname)) {
        return true;
      }
    } catch {
      return false;
    }
  }
  return false;
}

export function isWhatsAppConfigured(): boolean {
  return Boolean(env.whatsappAccessToken && env.whatsappPhoneNumberId);
}

export function isSupabaseStorageConfigured(): boolean {
  return Boolean(
    env.storageProvider === 'supabase' &&
      env.supabaseUrl &&
      env.supabaseServiceRoleKey &&
      env.supabaseStorageBucket,
  );
}
