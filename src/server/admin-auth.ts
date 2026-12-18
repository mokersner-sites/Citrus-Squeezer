import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { eq } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { siteSettings, users } from '../db/schema.ts';
import { adminAuth } from '../lib/firebase-admin.ts';
import {
  hashPassword,
  timingSafeCompare,
  verifyPasswordHash,
} from './security.ts';
import { getServerStoreConfig } from './store-config.ts';

export const ADMIN_COOKIE_NAME = 'admin_session';
const SESSION_TTL_SECONDS = 12 * 60 * 60; // 12 hours

// Owner email provisioned for Firebase Google Sign-In admin convenience
const OWNER_ADMIN_EMAIL = 'mo.kersner@gmail.com';

// Ephemeral in-memory fallback signing key if neither SESSION_SECRET nor ADMIN_PASSWORD is set
const EPHEMERAL_SIGNING_KEY = crypto.randomBytes(32).toString('hex');

function getSigningSecret(): string {
  const configured =
    process.env['SESSION_SECRET']?.trim() ||
    process.env['ADMIN_PASSWORD']?.trim();
  if (configured) {
    return crypto
      .createHash('sha256')
      .update(`malka-admin-hmac-v1:${configured}`)
      .digest('hex');
  }
  return EPHEMERAL_SIGNING_KEY;
}

export function createSignedAdminToken(subject: string): string {
  const exp = Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS;
  const payload = Buffer.from(JSON.stringify({ sub: subject, exp })).toString(
    'base64url',
  );
  const sig = crypto
    .createHmac('sha256', getSigningSecret())
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

export function verifySignedAdminToken(token: string | undefined): {
  valid: boolean;
  subject?: string;
} {
  if (!token) return { valid: false };
  const parts = token.split('.');
  if (parts.length !== 2) return { valid: false };
  const [payload, sig] = parts;
  if (!payload || !sig) return { valid: false };

  const expectedSig = crypto
    .createHmac('sha256', getSigningSecret())
    .update(payload)
    .digest('base64url');

  if (!timingSafeCompare(sig, expectedSig)) return { valid: false };

  try {
    const decoded = JSON.parse(
      Buffer.from(payload, 'base64url').toString('utf8'),
    ) as { sub?: string; exp?: number };
    if (
      typeof decoded.exp !== 'number' ||
      decoded.exp < Math.floor(Date.now() / 1000)
    ) {
      return { valid: false };
    }
    return { valid: true, subject: decoded.sub || 'admin' };
  } catch {
    return { valid: false };
  }
}

export function setAdminSessionCookie(res: Response, subject: string): void {
  const token = createSignedAdminToken(subject);
  const isProd = process.env['NODE_ENV'] === 'production';
  const securePart = isProd || process.env['APP_URL']?.startsWith('https://')
    ? '; Secure; SameSite=None; Partitioned'
    : '; SameSite=Lax';
  res.setHeader(
    'Set-Cookie',
    `${ADMIN_COOKIE_NAME}=${token}; HttpOnly; Path=/; Max-Age=${SESSION_TTL_SECONDS}${securePart}`,
  );
}

export function clearAdminSessionCookie(res: Response): void {
  const isProd = process.env['NODE_ENV'] === 'production';
  const securePart = isProd || process.env['APP_URL']?.startsWith('https://')
    ? '; Secure; SameSite=None; Partitioned'
    : '; SameSite=Lax';
  res.setHeader(
    'Set-Cookie',
    `${ADMIN_COOKIE_NAME}=; HttpOnly; Path=/; Max-Age=0${securePart}`,
  );
}

export async function getAdminAuthMode(): Promise<{
  needsFirstRunClaim: boolean;
  envPasswordConfigured: boolean;
}> {
  const envPass = process.env['ADMIN_PASSWORD']?.trim();
  if (envPass) {
    return { needsFirstRunClaim: false, envPasswordConfigured: true };
  }
  const config = await getServerStoreConfig();
  return {
    needsFirstRunClaim: !config.adminPasswordHash,
    envPasswordConfigured: false,
  };
}

export async function claimInitialAdminPassword(password: string): Promise<boolean> {
  if (process.env['ADMIN_PASSWORD']?.trim()) {
    return false;
  }
  const config = await getServerStoreConfig();
  if (config.adminPasswordHash) {
    return false;
  }
  const hashed = hashPassword(password);
  await db
    .update(siteSettings)
    .set({ adminPasswordHash: hashed, updatedAt: new Date() })
    .where(eq(siteSettings.id, 'default'));
  return true;
}

export async function verifyAdminPassword(password: string): Promise<boolean> {
  const envPass = process.env['ADMIN_PASSWORD']?.trim();
  if (envPass) {
    return timingSafeCompare(password, envPass);
  }
  const config = await getServerStoreConfig();
  if (!config.adminPasswordHash) return false;
  return verifyPasswordHash(password, config.adminPasswordHash);
}

export async function verifyFirebaseAdminBearer(
  authHeader: string | undefined,
): Promise<{ valid: boolean; email?: string; uid?: string }> {
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return { valid: false };
  }
  const idToken = authHeader.slice('Bearer '.length).trim();
  if (!idToken) return { valid: false };

  try {
    const decoded = await adminAuth.verifyIdToken(idToken);
    const email = (decoded.email ?? '').toLowerCase();
    const isOwner = email === OWNER_ADMIN_EMAIL.toLowerCase();

    // Sync Firebase user into users table via atomic upsert
    const synced = await db
      .insert(users)
      .values({
        uid: decoded.uid,
        email,
        role: isOwner ? 'admin' : 'customer',
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: { email },
      })
      .returning();

    const role = synced[0]?.role ?? (isOwner ? 'admin' : 'customer');
    if (role !== 'admin' && !isOwner) {
      return { valid: false };
    }
    return { valid: true, email, uid: decoded.uid };
  } catch (error) {
    console.error('Firebase admin token verification failed:', error);
    return { valid: false };
  }
}

export async function isAdminRequest(req: Request): Promise<boolean> {
  const cookieToken = req.cookies?.[ADMIN_COOKIE_NAME] as string | undefined;
  if (verifySignedAdminToken(cookieToken).valid) {
    return true;
  }
  const firebaseRes = await verifyFirebaseAdminBearer(req.headers.authorization);
  return firebaseRes.valid;
}

/**
 * Protects cookie-authenticated state-changing requests against cross-site request forgery
 * by checking Origin against Host/X-Forwarded-Host or requiring X-Requested-With.
 */
function passesCsrfCheck(req: Request): boolean {
  const method = req.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') {
    return true;
  }
  // Requests authenticated via Authorization: Bearer are inherently CSRF-safe
  if (req.headers.authorization?.startsWith('Bearer ')) {
    return true;
  }
  if (req.headers['x-requested-with'] === 'XMLHttpRequest') {
    return true;
  }
  const TRUSTED_PROXY_ORIGINS = new Set([
    'tafasta.co.il',
    'www.tafasta.co.il',
    'citrussqueezer.vercel.app',
  ]);
  const origin = req.headers.origin;
  const host = (req.headers['x-forwarded-host'] || req.headers.host || '')
    .toString()
    .split(',')[0]
    .trim();
  if (origin && host) {
    try {
      const originHost = new URL(origin).host;
      return originHost === host || TRUSTED_PROXY_ORIGINS.has(originHost);
    } catch {
      return false;
    }
  }
  return false;
}

export async function requireAdmin(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  if (!passesCsrfCheck(req)) {
    res.status(403).json({ error: 'בקשה נדחתה (אימות מקור נכשל)' });
    return;
  }
  const ok = await isAdminRequest(req);
  if (!ok) {
    res.status(401).json({ error: 'נדרשת התחברות מנהל' });
    return;
  }
  next();
}
