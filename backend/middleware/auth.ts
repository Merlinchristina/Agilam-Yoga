import crypto from 'node:crypto';
import type { CookieOptions, NextFunction, Request, Response } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import { env, isOriginAllowed } from '../config/env.js';
import { getDb } from '../db/database.js';

export const ADMIN_COOKIE_NAME = 'agilam_admin_token';

/** Shared cookie options for admin session cookies across separate domains/subdomains. */
export function getAdminCookieOptions(): CookieOptions {
  return {
    httpOnly: true,
    sameSite: env.cookieSameSite,
    secure: env.isProd || env.cookieSameSite === 'none',
    path: '/',
    ...(env.cookieDomain ? { domain: env.cookieDomain } : {}),
  };
}

export interface AdminTokenPayload {
  sub: string;
  email: string;
  name: string;
  role: 'super_admin' | 'admin';
  exp?: number;
}

export interface AuthenticatedRequest extends Request {
  admin?: AdminTokenPayload;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, originalHex] = parts;
  const derivedBuffer = crypto.scryptSync(password, salt, 64);
  const originalBuffer = Buffer.from(originalHex, 'hex');
  if (derivedBuffer.length !== originalBuffer.length) return false;
  return crypto.timingSafeEqual(derivedBuffer, originalBuffer);
}

function base64UrlEncode(input: Buffer | string): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

function base64UrlDecode(input: string): string {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(input.length / 4) * 4, '=');
  return Buffer.from(padded, 'base64').toString('utf8');
}

export function signAdminToken(payload: AdminTokenPayload): string {
  const header = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const exp = Math.floor(Date.now() / 1000) + 12 * 60 * 60;
  const body = base64UrlEncode(JSON.stringify({ ...payload, exp }));
  const sig = base64UrlEncode(
    crypto.createHmac('sha256', env.jwtSecret).update(`${header}.${body}`).digest(),
  );
  return `${header}.${body}.${sig}`;
}

export function verifyAdminToken(token: string): AdminTokenPayload | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const [header, body, sig] = parts;
    const expectedSig = base64UrlEncode(
      crypto.createHmac('sha256', env.jwtSecret).update(`${header}.${body}`).digest(),
    );
    const sigBuf = Buffer.from(sig);
    const expBuf = Buffer.from(expectedSig);
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      return null;
    }

    const decoded = JSON.parse(base64UrlDecode(body)) as AdminTokenPayload;
    if (!decoded || !decoded.sub || !['admin', 'super_admin'].includes(decoded.role)) {
      return null;
    }
    if (decoded.exp && decoded.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return decoded;
  } catch {
    return null;
  }
}

export function requireAdmin(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): void {
  const cookieToken = req.cookies?.[ADMIN_COOKIE_NAME] as string | undefined;
  const authHeader = req.headers.authorization;
  const bearerToken =
    authHeader && authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : undefined;

  const token = cookieToken || bearerToken;
  if (!token) {
    res.status(401).json({ error: 'Authentication required. Please sign in to the Admin Dashboard.' });
    return;
  }

  const payload = verifyAdminToken(token);
  if (!payload) {
    res.status(401).json({ error: 'Invalid or expired admin session. Please sign in again.' });
    return;
  }

  const db = getDb();
  const activeAdmin = db
    .prepare('SELECT id, email, name, role FROM admin_users WHERE id = ?')
    .get(payload.sub) as
    | { id: string; email: string; name: string; role: 'super_admin' | 'admin' }
    | undefined;

  if (!activeAdmin || !['admin', 'super_admin'].includes(activeAdmin.role)) {
    res.status(403).json({ error: 'Administrator permissions are required for this action.' });
    return;
  }

  req.admin = {
    sub: activeAdmin.id,
    email: activeAdmin.email,
    name: activeAdmin.name,
    role: activeAdmin.role,
  };
  next();
}

/** Role-based access control guard for sensitive administrative actions. */
export function requireRole(...allowedRoles: Array<'super_admin' | 'admin'>) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    if (!req.admin || !allowedRoles.includes(req.admin.role)) {
      res.status(403).json({ error: 'Insufficient role permissions for this operation.' });
      return;
    }
    next();
  };
}

/** CSRF / Origin check for state-changing authenticated requests when Origin header is present. */
export function verifyAllowedOrigin(req: Request, res: Response, next: NextFunction): void {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
    next();
    return;
  }
  const origin = req.headers.origin;
  if (origin) {
    const normalized = origin.replace(/\/$/, '');
    const hostHeader = req.get('host');
    const sameHostOrigin = hostHeader ? `${req.protocol}://${hostHeader}` : '';
    if (!isOriginAllowed(normalized) && normalized !== sameHostOrigin) {
      res.status(403).json({ error: 'Request origin is not permitted.' });
      return;
    }
  }
  next();
}

export function logAdminActivity(
  db: DatabaseSync,
  actorEmail: string,
  action: string,
  entityType: string,
  entityId: string | null,
  summary: string,
): void {
  db.prepare(
    `INSERT INTO activity_logs (id, actor_email, action, entity_type, entity_id, summary)
     VALUES (?, ?, ?, ?, ?, ?)`,
  ).run(crypto.randomUUID(), actorEmail, action, entityType, entityId, summary);
}
