import crypto from 'node:crypto';
import net from 'node:net';

export const TRACKING_NUMBER_REGEX = /^[A-Z0-9]{8,20}$/;
export const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Constant-time string comparison via SHA-256 digests so length differences
 * never throw or leak timing information.
 */
export function timingSafeCompare(a: string, b: string): boolean {
  if (!a || !b) return false;
  const hashA = crypto.createHash('sha256').update(a, 'utf8').digest();
  const hashB = crypto.createHash('sha256').update(b, 'utf8').digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

/**
 * Hash a password with random salt using scrypt.
 */
export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt:${salt}:${derived}`;
}

/**
 * Verify password against stored scrypt hash in constant time.
 */
export function verifyPasswordHash(password: string, stored: string): boolean {
  const parts = stored.split(':');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;
  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const expected = Buffer.from(expectedHex, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

function isPrivateOrBlockedHost(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (
    host === 'localhost' ||
    host === '0.0.0.0' ||
    host === '::1' ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host.endsWith('.localhost')
  ) {
    return true;
  }

  const ipVersion = net.isIP(host);
  if (ipVersion === 4) {
    const octets = host.split('.').map(Number);
    if (octets.length !== 4 || octets.some((n) => Number.isNaN(n))) return true;
    const [a, b] = octets;
    if (a === 10 || a === 127 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
  } else if (ipVersion === 6) {
    if (
      host === '::1' ||
      host === '::' ||
      host.startsWith('fc') ||
      host.startsWith('fd') ||
      host.startsWith('fe80') ||
      host.startsWith('::ffff:127.') ||
      host.startsWith('::ffff:10.') ||
      host.startsWith('::ffff:192.168.') ||
      host.startsWith('::ffff:169.254.')
    ) {
      return true;
    }
  }
  return false;
}

/**
 * Validates outbound server-side URLs (Grow API, Shipping API, Invoice URLs).
 * Strictly enforces https:// and rejects loopback/private/link-local targets.
 */
export function validateSafeHttpsUrl(rawUrl: string): URL | null {
  try {
    const trimmed = rawUrl.trim();
    if (!trimmed) return null;
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return null;
    if (!parsed.hostname || isPrivateOrBlockedHost(parsed.hostname)) return null;
    if (parsed.username || parsed.password) return null;
    return parsed;
  } catch {
    return null;
  }
}

const SAFE_DATA_IMAGE_PREFIXES = [
  'data:image/webp;base64,',
  'data:image/jpeg;base64,',
  'data:image/png;base64,',
];

/**
 * Validates gallery image URLs:
 * - Relative local asset paths (/images/... or /src/assets/images/...)
 * - Public https:// URLs
 * - Compressed raster WebP/JPEG/PNG data URLs (< 1.25 MB encoded)
 * Explicitly rejects javascript:, data:image/svg+xml, and unsafe schemes.
 */
export function validateGalleryImageUrl(rawUrl: string): string | null {
  return validateGalleryMediaUrl(rawUrl, 'image');
}

export function validateGalleryMediaUrl(
  rawUrl: string,
  mediaType: 'image' | 'video' = 'image',
): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  const lower = trimmed.toLowerCase();
  if (
    lower.startsWith('javascript:') ||
    lower.startsWith('vbscript:') ||
    lower.startsWith('data:image/svg+xml') ||
    lower.startsWith('data:text/')
  ) {
    return null;
  }

  // Internal uploaded media endpoint (/api/media/<uuid>)
  if (trimmed.startsWith('/api/media/')) {
    const idPart = trimmed.slice('/api/media/'.length);
    if (UUID_REGEX.test(idPart)) {
      return trimmed;
    }
    return null;
  }

  if (
    mediaType === 'video' &&
    trimmed.startsWith('/videos/') &&
    !trimmed.includes('..') &&
    !/[\s<>'"]/.test(trimmed)
  ) {
    return trimmed;
  }

  if (
    mediaType === 'image' &&
    (trimmed.startsWith('/images/') || trimmed.startsWith('/src/assets/images/')) &&
    !trimmed.includes('..') &&
    !/[\s<>'"]/.test(trimmed)
  ) {
    return trimmed;
  }

  if (mediaType === 'image') {
    for (const prefix of SAFE_DATA_IMAGE_PREFIXES) {
      if (lower.startsWith(prefix)) {
        // Base64 of ~900KB WebP is ~1.2MB characters
        if (trimmed.length > 1_300_000) return null;
        return trimmed;
      }
    }
  }

  const httpsUrl = validateSafeHttpsUrl(trimmed);
  if (httpsUrl) {
    return httpsUrl.toString();
  }

  return null;
}

export const ALLOWED_VIDEO_MIME_TYPES = new Set([
  'video/mp4',
  'video/webm',
  'video/quicktime',
]);

/**
 * Verifies binary header signatures so non-video files cannot be disguised as video.
 * - MP4 / MOV (ISO Base Media): "ftyp" at bytes 4..7
 * - WebM (EBML/Matroska): 0x1A 0x45 0xDF 0xA3 at bytes 0..3
 */
export function validateVideoMagicBytes(
  buf: Buffer,
  mimeType: string,
): boolean {
  if (!buf || buf.length < 12) return false;
  if (mimeType === 'video/webm') {
    return (
      buf[0] === 0x1a &&
      buf[1] === 0x45 &&
      buf[2] === 0xdf &&
      buf[3] === 0xa3
    );
  }
  if (mimeType === 'video/mp4' || mimeType === 'video/quicktime') {
    const boxType = buf.subarray(4, 8).toString('ascii');
    return boxType === 'ftyp' || boxType === 'moov' || boxType === 'wide' || boxType === 'mdat';
  }
  return false;
}

export function maskSecret(secret: string): string {
  const trimmed = secret.trim();
  if (!trimmed) return '';
  if (trimmed.length <= 4) return '••••';
  return `••••••${trimmed.slice(-4)}`;
}

export function normalizeIsraeliPhone(input: string): string {
  const digits = input.replace(/[\s\-()]/g, '');
  if (digits.startsWith('+972')) {
    return `0${digits.slice(4)}`;
  }
  if (digits.startsWith('972') && digits.length === 12) {
    return `0${digits.slice(3)}`;
  }
  return digits;
}
