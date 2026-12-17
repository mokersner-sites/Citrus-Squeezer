import express, { type Request, type Response, type Router } from 'express';
import { and, asc, desc, eq, or, sql } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../db/index.ts';
import {
  catalogItems,
  galleryImages,
  inventory,
  mediaUploads,
  orders,
  productPages,
  sellPages,
  siteSettings,
} from '../db/schema.ts';
import {
  PRODUCT_COLORS,
  type AdminDashboardPayload,
  type OrderStatus,
  type ProductColor,
  type ShippingMethodId,
} from '../shared/types.ts';
import {
  claimInitialAdminPassword,
  clearAdminSessionCookie,
  getAdminAuthMode,
  isAdminRequest,
  requireAdmin,
  setAdminSessionCookie,
  verifyAdminPassword,
  verifyFirebaseAdminBearer,
} from './admin-auth.ts';
import {
  catalogItemSchema,
  getAdminCatalogPayload,
  getPublicProductPageBySlug,
  getPublicSellPageBySlug,
  mapCatalogItemRow,
  mapProductPageRow,
  mapSellPageRow,
  productPageSchema,
  sanitizeCatalogMedia,
  sellPageSchema,
} from './catalog-service.ts';
import { startCheckoutService } from './checkout-service.ts';
import {
  ALLOWED_VIDEO_MIME_TYPES,
  maskSecret,
  timingSafeCompare,
  TRACKING_NUMBER_REGEX,
  UUID_REGEX,
  validateGalleryMediaUrl,
  validateSafeHttpsUrl,
  validateVideoMagicBytes,
} from './security.ts';
import { dispatchOrderToShippingApi } from './shipping-service.ts';
import {
  buildActiveShippingOptions,
  ensureInitialStoreRows,
  getPublicStorefrontData,
  getServerStoreConfig,
} from './store-config.ts';

function matchesAnySecret(
  candidate: string,
  ...configuredSecrets: string[]
): boolean {
  const validSecrets = configuredSecrets.map((s) => s.trim()).filter(Boolean);
  if (validSecrets.length === 0) return false;
  return validSecrets.some((sec) => timingSafeCompare(candidate, sec));
}

/**
 * Extracts Grow webhook payload fields regardless of whether Grow sent JSON,
 * application/x-www-form-urlencoded (`data[processId]`), or flat fields.
 */
function extractGrowPayload(body: unknown): Record<string, string> {
  const out: Record<string, string> = {};
  if (!body || typeof body !== 'object') return out;
  const record = body as Record<string, unknown>;

  const nestedData =
    record.data && typeof record.data === 'object'
      ? (record.data as Record<string, unknown>)
      : record;

  const pick = (keys: string[]): string => {
    for (const k of keys) {
      const fromNested = nestedData[k];
      if (fromNested !== undefined && fromNested !== null && fromNested !== '') {
        return String(fromNested);
      }
      const fromFlatBracket = record[`data[${k}]`];
      if (
        fromFlatBracket !== undefined &&
        fromFlatBracket !== null &&
        fromFlatBracket !== ''
      ) {
        return String(fromFlatBracket);
      }
      const fromRoot = record[k];
      if (fromRoot !== undefined && fromRoot !== null && fromRoot !== '') {
        return String(fromRoot);
      }
    }
    return '';
  };

  out.processId = pick(['processId', 'process_id']);
  out.processToken = pick(['processToken', 'process_token']);
  out.transactionId = pick(['transactionId', 'transaction_id']);
  out.transactionToken = pick(['transactionToken', 'transaction_token']);
  out.asmachta = pick(['asmachta', 'referenceNumber']);
  out.sum = pick(['sum', 'paymentSum', 'paidSum']);
  out.statusCode = pick(['statusCode', 'status_code', 'status']);
  out.invoiceNumber = pick(['invoiceNumber', 'invoice_number', 'documentNumber']);
  out.invoiceUrl = pick(['invoiceUrl', 'invoice_url', 'documentUrl', 'link']);

  const customFields =
    nestedData.customFields && typeof nestedData.customFields === 'object'
      ? (nestedData.customFields as Record<string, unknown>)
      : null;
  out.cField1 =
    (customFields?.cField1 ? String(customFields.cField1) : '') ||
    pick(['cField1', 'customFields[cField1]', 'data[customFields][cField1]']);

  return out;
}

/**
 * Parses simple multipart/form-data webhook fields (e.g. Grow FormData callbacks)
 * when Express json/urlencoded middleware did not consume the request body.
 */
function parseMultipartWebhookBody(
  req: Request,
  _res: Response,
  next: express.NextFunction,
): void {
  const ct = String(req.headers['content-type'] ?? '');
  if (!ct.toLowerCase().startsWith('multipart/form-data')) {
    next();
    return;
  }
  const match = /boundary=(?:"([^"]+)"|([^;\s]+))/i.exec(ct);
  const boundary = match?.[1] || match?.[2];
  if (!boundary) {
    next();
    return;
  }

  const chunks: Buffer[] = [];
  let totalBytes = 0;
  const maxBytes = 512 * 1024;

  req.on('data', (chunk: Buffer) => {
    totalBytes += chunk.length;
    if (totalBytes <= maxBytes) chunks.push(chunk);
  });
  req.on('end', () => {
    const raw = Buffer.concat(chunks).toString('utf8');
    const parts = raw.split(`--${boundary}`);
    const parsed: Record<string, string> = {};
    for (const part of parts) {
      const sepIdx = part.indexOf('\r\n\r\n');
      if (sepIdx === -1) continue;
      const headerSection = part.slice(0, sepIdx);
      const nameMatch = /name="([^"]+)"/.exec(headerSection);
      if (!nameMatch?.[1]) continue;
      const value = part.slice(sepIdx + 4).replace(/\r\n$/, '');
      parsed[nameMatch[1]] = value;
    }
    req.body = parsed;
    next();
  });
  req.on('error', () => next());
}

export function createApiRouter(): Router {
  const router = express.Router();

  // =========================================================================
  // 1. PUBLIC STOREFRONT & THANK-YOU ENDPOINTS
  // =========================================================================

  router.get('/storefront', async (_req: Request, res: Response) => {
    try {
      const payload = await getPublicStorefrontData();
      res.setHeader('Cache-Control', 'no-store');
      res.json(payload);
    } catch (error) {
      console.error('GET /api/storefront error:', error);
      res.status(500).json({ error: 'שגיאה בטעינת נתוני החנות.' });
    }
  });

  // Stream public Google Drive video files with HTTP Range (206) support for native <video autoPlay>
  router.get('/media/drive/:fileId', async (req: Request, res: Response) => {
    const fileId = String(req.params.fileId ?? '').trim();
    if (!/^[A-Za-z0-9_-]{10,120}$/.test(fileId)) {
      res.status(400).json({ error: 'Invalid Google Drive file ID' });
      return;
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);
    req.on('close', () => {
      clearTimeout(timeout);
      controller.abort();
    });

    try {
      const upstreamHeaders: Record<string, string> = {
        'User-Agent': 'Mozilla/5.0',
      };
      if (typeof req.headers.range === 'string' && /^bytes=\d*-\d*$/.test(req.headers.range.trim())) {
        upstreamHeaders['Range'] = req.headers.range.trim();
      }

      const upstreamUrl = `https://drive.usercontent.google.com/download?id=${encodeURIComponent(fileId)}&export=download&confirm=t`;
      const upstream = await fetch(upstreamUrl, {
        headers: upstreamHeaders,
        redirect: 'follow',
        signal: controller.signal,
      });
      clearTimeout(timeout);

      const finalHost = (() => {
        try {
          return new URL(upstream.url).hostname.toLowerCase();
        } catch {
          return '';
        }
      })();
      const contentType = (upstream.headers.get('content-type') || '').toLowerCase();

      if (
        !upstream.ok &&
        upstream.status !== 206
      ) {
        res.status(403).json({ error: 'drive_unavailable' });
        return;
      }

      if (
        finalHost === 'accounts.google.com' ||
        contentType.includes('text/html') ||
        (!contentType.startsWith('video/') &&
          !contentType.startsWith('application/octet-stream') &&
          !contentType.startsWith('binary/'))
      ) {
        res.status(403).json({ error: 'drive_restricted' });
        return;
      }

      const safeType = contentType.startsWith('video/')
        ? contentType.split(';')[0].trim()
        : 'video/mp4';

      res.status(upstream.status === 206 ? 206 : 200);
      res.setHeader('Content-Type', safeType);
      res.setHeader('Accept-Ranges', 'bytes');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'public, max-age=3600');

      const contentRange = upstream.headers.get('content-range');
      if (contentRange) res.setHeader('Content-Range', contentRange);
      const contentLength = upstream.headers.get('content-length');
      if (contentLength) res.setHeader('Content-Length', contentLength);

      if (!upstream.body) {
        res.end();
        return;
      }

      const reader = upstream.body.getReader();
      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          if (!res.writableEnded) {
            res.write(Buffer.from(value));
          }
        }
      } finally {
        reader.releaseLock();
      }
      if (!res.writableEnded) {
        res.end();
      }
    } catch (error) {
      clearTimeout(timeout);
      if (!res.headersSent) {
        console.error('GET /api/media/drive/:fileId error:', error);
        res.status(502).json({ error: 'Failed to stream Drive video' });
      }
    }
  });

  // Stream uploaded gallery videos with HTTP Range (206) support
  router.get('/media/:id', async (req: Request, res: Response) => {
    const mediaId = String(req.params.id ?? '').trim();
    if (!UUID_REGEX.test(mediaId)) {
      res.status(400).json({ error: 'Invalid media ID' });
      return;
    }

    try {
      const rows = await db
        .select()
        .from(mediaUploads)
        .where(eq(mediaUploads.id, mediaId))
        .limit(1);

      const media = rows[0];
      if (!media || !ALLOWED_VIDEO_MIME_TYPES.has(media.mimeType)) {
        res.status(404).json({ error: 'Media not found' });
        return;
      }

      const buffer = Buffer.from(media.dataBase64, 'base64');
      const totalLength = buffer.length;
      const range = req.headers.range;

      res.setHeader('Content-Type', media.mimeType);
      res.setHeader('Accept-Ranges', 'bytes');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');

      if (range) {
        const match = /^bytes=(\d*)-(\d*)$/.exec(range.trim());
        if (!match) {
          res.status(416).setHeader('Content-Range', `bytes */${totalLength}`).end();
          return;
        }
        const start = match[1] ? Number.parseInt(match[1], 10) : 0;
        const end = match[2]
          ? Math.min(Number.parseInt(match[2], 10), totalLength - 1)
          : totalLength - 1;

        if (
          Number.isNaN(start) ||
          Number.isNaN(end) ||
          start > end ||
          start >= totalLength
        ) {
          res.status(416).setHeader('Content-Range', `bytes */${totalLength}`).end();
          return;
        }

        const chunk = buffer.subarray(start, end + 1);
        res.status(206);
        res.setHeader('Content-Range', `bytes ${start}-${end}/${totalLength}`);
        res.setHeader('Content-Length', String(chunk.length));
        res.end(chunk);
        return;
      }

      res.setHeader('Content-Length', String(totalLength));
      res.end(buffer);
    } catch (error) {
      console.error('GET /api/media/:id error:', error);
      res.status(500).json({ error: 'Failed to serve media' });
    }
  });

  router.get('/orders/summary', async (req: Request, res: Response) => {
    const orderId = String(req.query.order ?? '').trim();
    if (!UUID_REGEX.test(orderId)) {
      res.status(400).json({ error: 'מזהה הזמנה אינו תקין.' });
      return;
    }

    try {
      const config = await getServerStoreConfig();
      const rows = await db
        .select({
          orderNumber: orders.orderNumber,
          status: orders.status,
          fullName: orders.fullName,
          color: orders.color,
          quantity: orders.quantity,
          total: orders.total,
          shippingMethod: orders.shippingMethod,
          trackingNumber: orders.trackingNumber,
          invoiceUrl: orders.invoiceUrl,
          paidAt: orders.paidAt,
          shippedAt: orders.shippedAt,
        })
        .from(orders)
        .where(eq(orders.id, orderId))
        .limit(1);

      const order = rows[0];
      if (!order) {
        res.status(404).json({ error: 'ההזמנה לא נמצאה.' });
        return;
      }

      const firstName = order.fullName.trim().split(/\s+/)[0] || '';
      const shippingLabel =
        order.shippingMethod === 'post_home'
          ? config.shipping.homeLabel
          : config.shipping.pickupLabel;

      res.setHeader('Cache-Control', 'no-store');
      res.json({
        orderNumber: order.orderNumber,
        status: order.status as OrderStatus,
        firstName,
        color: order.color as ProductColor,
        quantity: order.quantity,
        total: order.total,
        shippingMethod: order.shippingMethod as ShippingMethodId,
        shippingLabel,
        trackingNumber: order.trackingNumber,
        invoiceUrl: order.invoiceUrl,
        paidAt: order.paidAt ? order.paidAt.toISOString() : null,
        shippedAt: order.shippedAt ? order.shippedAt.toISOString() : null,
      });
    } catch (error) {
      console.error('GET /api/orders/summary error:', error);
      res.status(500).json({ error: 'שגיאה בטעינת פרטי ההזמנה.' });
    }
  });

  // =========================================================================
  // 2. PAYMENT & GROW WEBHOOK APIs
  // =========================================================================

  router.post('/payments/create', async (req: Request, res: Response) => {
    try {
      const result = await startCheckoutService(req.body);
      res.status(result.ok ? 200 : 400).json(result);
    } catch (error) {
      console.error('POST /api/payments/create error:', error);
      res.status(500).json({
        ok: false,
        error: 'אירעה שגיאה בלתי צפויה ביצירת ההזמנה. נסה שוב.',
      });
    }
  });

  router.get('/payments/status', async (req: Request, res: Response) => {
    const orderId = String(req.query.order ?? '').trim();
    if (!UUID_REGEX.test(orderId)) {
      res.status(400).json({ error: 'Invalid order UUID' });
      return;
    }

    try {
      const rows = await db
        .select({
          orderNumber: orders.orderNumber,
          status: orders.status,
          trackingNumber: orders.trackingNumber,
          invoiceUrl: orders.invoiceUrl,
          paidAt: orders.paidAt,
          shippedAt: orders.shippedAt,
        })
        .from(orders)
        .where(eq(orders.id, orderId))
        .limit(1);

      const order = rows[0];
      if (!order) {
        res.status(404).json({ error: 'Order not found' });
        return;
      }

      res.setHeader('Cache-Control', 'no-store');
      res.json({
        orderNumber: order.orderNumber,
        status: order.status,
        trackingNumber: order.trackingNumber,
        invoiceUrl: order.invoiceUrl,
        paidAt: order.paidAt ? order.paidAt.toISOString() : null,
        shippedAt: order.shippedAt ? order.shippedAt.toISOString() : null,
      });
    } catch (error) {
      console.error('GET /api/payments/status error:', error);
      res.status(500).json({ error: 'Failed to check payment status' });
    }
  });

  router.post(
    '/grow/notify/:secret',
    parseMultipartWebhookBody,
    async (req: Request, res: Response) => {
    try {
      const config = await getServerStoreConfig();
      const paramSecret = String(req.params.secret ?? '');

      if (
        !matchesAnySecret(
          paramSecret,
          config.grow.webhookSecret,
          config.grow.envWebhookSecret,
        )
      ) {
        res.status(403).json({ error: 'Forbidden' });
        return;
      }

      const payload = extractGrowPayload(req.body);
      const {
        processId,
        processToken,
        transactionId,
        transactionToken,
        asmachta,
        sum,
        statusCode,
        cField1,
      } = payload;

      if (!processId && !UUID_REGEX.test(cField1)) {
        res.status(400).json({ error: 'Missing processId or order reference' });
        return;
      }

      const foundRows = processId
        ? await db
            .select()
            .from(orders)
            .where(eq(orders.growProcessId, processId))
            .limit(1)
        : await db
            .select()
            .from(orders)
            .where(eq(orders.id, cField1))
            .limit(1);

      const order = foundRows[0];
      if (!order) {
        res.status(404).json({ error: 'Order not found' });
        return;
      }

      if (
        !order.growProcessToken ||
        !timingSafeCompare(processToken, order.growProcessToken)
      ) {
        res.status(403).json({ error: 'Invalid processToken' });
        return;
      }

      const paidSum = Number(sum);
      if (
        !Number.isFinite(paidSum) ||
        Math.round(paidSum) !== order.total ||
        statusCode !== '2'
      ) {
        res.status(400).json({ error: 'Amount or statusCode mismatch' });
        return;
      }

      // Idempotent guard if Grow retries webhook
      if (order.status === 'paid' || order.status === 'shipped') {
        res.json({ ok: true, alreadyProcessed: true });
        return;
      }

      // Call Grow approveTransaction
      const growBaseUrl = validateSafeHttpsUrl(config.grow.apiUrl);
      if (growBaseUrl && config.grow.pageCode) {
        try {
          const approveForm = new FormData();
          approveForm.append('pageCode', config.grow.pageCode);
          approveForm.append('transactionId', transactionId);
          approveForm.append('transactionToken', transactionToken);
          approveForm.append('transactionTypeId', '1');
          approveForm.append('paymentType', '2');
          approveForm.append('sum', String(order.total));
          approveForm.append('firstPaymentSum', '0');
          approveForm.append('periodicalPaymentSum', '0');
          approveForm.append('paymentsNum', '1');
          approveForm.append('allPaymentsNum', '1');
          approveForm.append('paymentDate', new Date().toLocaleDateString('en-GB'));
          approveForm.append('asmachta', asmachta);
          approveForm.append('fullName', order.fullName);
          approveForm.append('payerPhone', order.phone);
          approveForm.append('payerEmail', order.email);
          approveForm.append('cardSuffix', '');
          approveForm.append('cardType', '');
          approveForm.append('cardTypeCode', '');
          approveForm.append('cardBrand', '');
          approveForm.append('cardBrandCode', '');
          approveForm.append('cardExp', '');
          approveForm.append('processId', processId || order.growProcessId || '');
          approveForm.append('processToken', order.growProcessToken);

          const approveUrl = `${growBaseUrl.toString().replace(/\/$/, '')}/api/light/server/1.0/approveTransaction`;
          const approveRes = await fetch(approveUrl, {
            method: 'POST',
            body: approveForm,
            signal: AbortSignal.timeout(15000),
          });
          if (!approveRes.ok) {
            console.error(
              'Grow approveTransaction non-OK response:',
              approveRes.status,
            );
          }
        } catch (err) {
          console.error('Grow approveTransaction call failed:', err);
        }
      }

      // Atomically mark order paid and decrement inventory
      const transitioned = await db.transaction(async (tx) => {
        const updated = await tx
          .update(orders)
          .set({
            status: 'paid',
            growTransactionId: transactionId || order.growTransactionId,
            growAsmachta: asmachta || order.growAsmachta,
            paidAt: new Date(),
            updatedAt: new Date(),
          })
          .where(and(eq(orders.id, order.id), eq(orders.status, 'pending')))
          .returning({ id: orders.id });

        if (updated.length === 0) return false;

        await tx
          .update(inventory)
          .set({
            stock: sql`GREATEST(${inventory.stock} - ${order.quantity}, 0)`,
            updatedAt: new Date(),
          })
          .where(eq(inventory.color, order.color));

        return true;
      });

      // Optional automatic dispatch to external Shipping API
      if (
        transitioned &&
        config.shipping.autoDispatch &&
        config.shipping.apiUrl
      ) {
        try {
          await dispatchOrderToShippingApi(order.id);
        } catch (dispatchErr) {
          console.error(
            'Auto-dispatch to Shipping API failed after Grow payment:',
            dispatchErr,
          );
        }
      }

      res.json({ ok: true });
    } catch (error) {
      console.error('POST /api/grow/notify/:secret error:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  });

  router.post(
    '/grow/invoice/:secret',
    parseMultipartWebhookBody,
    async (req: Request, res: Response) => {
    try {
      const config = await getServerStoreConfig();
      const paramSecret = String(req.params.secret ?? '');

      if (
        !matchesAnySecret(
          paramSecret,
          config.grow.webhookSecret,
          config.grow.envWebhookSecret,
        )
      ) {
        res.status(403).json({ error: 'Forbidden' });
        return;
      }

      const payload = extractGrowPayload(req.body);
      const safeInvoiceUrl = payload.invoiceUrl
        ? validateSafeHttpsUrl(payload.invoiceUrl)
        : null;

      if (!safeInvoiceUrl) {
        res.status(400).json({ error: 'Invalid or non-HTTPS invoiceUrl' });
        return;
      }

      const conditions = [];
      if (payload.transactionId) {
        conditions.push(eq(orders.growTransactionId, payload.transactionId));
      }
      if (payload.asmachta) {
        conditions.push(eq(orders.growAsmachta, payload.asmachta));
      }
      if (UUID_REGEX.test(payload.cField1)) {
        conditions.push(eq(orders.id, payload.cField1));
      }

      if (conditions.length === 0) {
        res
          .status(400)
          .json({ error: 'Missing transactionId, asmachta, or order reference' });
        return;
      }

      const updated = await db
        .update(orders)
        .set({
          invoiceNumber: payload.invoiceNumber || null,
          invoiceUrl: safeInvoiceUrl.toString(),
          updatedAt: new Date(),
        })
        .where(conditions.length === 1 ? conditions[0] : or(...conditions))
        .returning({ id: orders.id });

      if (updated.length === 0) {
        res.status(404).json({ error: 'Matching order not found' });
        return;
      }

      res.json({ ok: true });
    } catch (error) {
      console.error('POST /api/grow/invoice/:secret error:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  });

  // =========================================================================
  // 3. SHIPPING APIs
  // =========================================================================

  router.get('/shipping/rates', async (_req: Request, res: Response) => {
    try {
      const config = await getServerStoreConfig();
      res.setHeader('Cache-Control', 'no-store');
      res.json({
        provider: config.shipping.provider,
        methods: buildActiveShippingOptions(config),
      });
    } catch (error) {
      console.error('GET /api/shipping/rates error:', error);
      res.status(500).json({ error: 'Failed to load shipping rates' });
    }
  });

  router.post('/shipping/dispatch', async (req: Request, res: Response) => {
    try {
      const config = await getServerStoreConfig();
      let authorized = await isAdminRequest(req);

      if (!authorized) {
        const authHeader = req.headers.authorization;
        if (authHeader?.startsWith('Bearer ')) {
          const bearer = authHeader.slice('Bearer '.length).trim();
          authorized = matchesAnySecret(
            bearer,
            config.shipping.webhookSecret,
            config.shipping.envWebhookSecret,
          );
        }
      }

      if (!authorized) {
        res.status(401).json({ error: 'Unauthorized' });
        return;
      }

      const orderId = String(req.body?.orderId ?? '').trim();
      if (!UUID_REGEX.test(orderId)) {
        res.status(400).json({ error: 'מזהה הזמנה לא תקין' });
        return;
      }

      const result = await dispatchOrderToShippingApi(orderId);
      res.status(result.ok ? 200 : 400).json(result);
    } catch (error) {
      console.error('POST /api/shipping/dispatch error:', error);
      res.status(500).json({ ok: false, error: 'Failed to dispatch order' });
    }
  });

  router.post('/shipping/webhook/:secret', async (req: Request, res: Response) => {
    try {
      const config = await getServerStoreConfig();
      const paramSecret = String(req.params.secret ?? '');

      if (
        !matchesAnySecret(
          paramSecret,
          config.shipping.webhookSecret,
          config.shipping.envWebhookSecret,
        )
      ) {
        res.status(403).json({ error: 'Forbidden' });
        return;
      }

      const webhookSchema = z
        .object({
          orderId: z.string().uuid().optional(),
          orderNumber: z.coerce.number().int().positive().optional(),
          trackingNumber: z
            .string()
            .trim()
            .transform((v) => v.toUpperCase())
            .refine(
              (v) => TRACKING_NUMBER_REGEX.test(v),
              'Invalid trackingNumber format',
            ),
        })
        .refine((data) => Boolean(data.orderId || data.orderNumber), {
          message: 'orderId or orderNumber is required',
        });

      const parsed = webhookSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          error: parsed.error.issues[0]?.message || 'Invalid payload',
        });
        return;
      }

      const { orderId, orderNumber, trackingNumber } = parsed.data;
      const whereClause = orderId
        ? eq(orders.id, orderId)
        : eq(orders.orderNumber, orderNumber!);

      const updated = await db
        .update(orders)
        .set({
          trackingNumber,
          status: 'shipped',
          shippedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(whereClause)
        .returning({ id: orders.id, orderNumber: orders.orderNumber });

      if (updated.length === 0) {
        res.status(404).json({ error: 'Order not found' });
        return;
      }

      res.json({ ok: true, orderNumber: updated[0].orderNumber, trackingNumber });
    } catch (error) {
      console.error('POST /api/shipping/webhook/:secret error:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  });

  // =========================================================================
  // 4. ADMIN AUTHENTICATION ROUTES
  // =========================================================================

  router.get('/admin/auth/status', async (req: Request, res: Response) => {
    try {
      const [authenticated, mode] = await Promise.all([
        isAdminRequest(req),
        getAdminAuthMode(),
      ]);
      res.setHeader('Cache-Control', 'no-store');
      res.json({
        authenticated,
        needsFirstRunClaim: mode.needsFirstRunClaim,
        envPasswordConfigured: mode.envPasswordConfigured,
      });
    } catch (error) {
      console.error('GET /api/admin/auth/status error:', error);
      res.status(500).json({ error: 'Failed to check auth status' });
    }
  });

  router.post('/admin/auth/claim', async (req: Request, res: Response) => {
    try {
      const password = String(req.body?.password ?? '');
      if (password.length < 8) {
        res.status(400).json({ error: 'הסיסמה חייבת להכיל לפחות 8 תווים.' });
        return;
      }
      const claimed = await claimInitialAdminPassword(password);
      if (!claimed) {
        res
          .status(409)
          .json({ error: 'סיסמת המנהל כבר הוגדרה במערכת. יש להתחבר כרגיל.' });
        return;
      }
      setAdminSessionCookie(res, 'admin-password');
      res.json({ ok: true });
    } catch (error) {
      console.error('POST /api/admin/auth/claim error:', error);
      res.status(500).json({ error: 'שגיאה בשמירת סיסמת המנהל.' });
    }
  });

  router.post('/admin/auth/login', async (req: Request, res: Response) => {
    try {
      const password = String(req.body?.password ?? '');
      if (!password) {
        res.status(400).json({ error: 'יש להזין סיסמה.' });
        return;
      }
      const valid = await verifyAdminPassword(password);
      if (!valid) {
        res.status(401).json({ error: 'סיסמה שגויה.' });
        return;
      }
      setAdminSessionCookie(res, 'admin-password');
      res.json({ ok: true });
    } catch (error) {
      console.error('POST /api/admin/auth/login error:', error);
      res.status(500).json({ error: 'שגיאה בהתחברות.' });
    }
  });

  router.post('/admin/auth/google', async (req: Request, res: Response) => {
    try {
      const verified = await verifyFirebaseAdminBearer(
        req.headers.authorization,
      );
      if (!verified.valid) {
        res.status(403).json({
          error: 'חשבון Google זה אינו מורשה לניהול החנות.',
        });
        return;
      }
      setAdminSessionCookie(res, verified.email || 'admin-google');
      res.json({ ok: true, email: verified.email });
    } catch (error) {
      console.error('POST /api/admin/auth/google error:', error);
      res.status(500).json({ error: 'שגיאה באימות Google.' });
    }
  });

  router.post('/admin/auth/logout', (_req: Request, res: Response) => {
    clearAdminSessionCookie(res);
    res.json({ ok: true });
  });

  // =========================================================================
  // 5. PROTECTED ADMIN DASHBOARD & MUTATION ROUTES
  // =========================================================================

  router.get(
    '/admin/dashboard',
    requireAdmin,
    async (_req: Request, res: Response) => {
      try {
        await ensureInitialStoreRows();
        const config = await getServerStoreConfig();

        const [orderRows, invRows, galleryRows, reservedRows, catalog] =
          await Promise.all([
            db.select().from(orders).orderBy(desc(orders.createdAt)).limit(200),
            db.select().from(inventory),
            db
              .select()
              .from(galleryImages)
              .orderBy(
                asc(galleryImages.sortOrder),
                asc(galleryImages.createdAt),
              ),
            db
              .select({
                color: orders.color,
                reserved: sql<number>`COALESCE(SUM(${orders.quantity}), 0)`,
              })
              .from(orders)
              .where(eq(orders.status, 'pending'))
              .groupBy(orders.color),
            getAdminCatalogPayload(),
          ]);

        const reservedByColor: Record<string, number> = {};
        for (const r of reservedRows) {
          reservedByColor[r.color] = Number(r.reserved) || 0;
        }

        const invByColor = new Map(invRows.map((i) => [i.color, i]));
        const inventoryList = PRODUCT_COLORS.map((c) => {
          const row = invByColor.get(c.id);
          return {
            color: c.id,
            stock: row?.stock ?? 0,
            reserved: reservedByColor[c.id] ?? 0,
            updatedAt: row?.updatedAt
              ? row.updatedAt.toISOString()
              : new Date().toISOString(),
          };
        });

        const payload: AdminDashboardPayload = {
          orders: orderRows.map((o) => ({
            id: o.id,
            orderNumber: o.orderNumber,
            status: o.status as OrderStatus,
            fullName: o.fullName,
            phone: o.phone,
            email: o.email,
            city: o.city,
            street: o.street,
            houseNumber: o.houseNumber,
            apartment: o.apartment,
            zip: o.zip,
            notes: o.notes,
            quantity: o.quantity,
            color: o.color as ProductColor,
            unitPrice: o.unitPrice,
            shippingMethod: o.shippingMethod as ShippingMethodId,
            shippingPrice: o.shippingPrice,
            total: o.total,
            growTransactionId: o.growTransactionId,
            growAsmachta: o.growAsmachta,
            invoiceNumber: o.invoiceNumber,
            invoiceUrl: o.invoiceUrl,
            trackingNumber: o.trackingNumber,
            paidAt: o.paidAt ? o.paidAt.toISOString() : null,
            shippedAt: o.shippedAt ? o.shippedAt.toISOString() : null,
            createdAt: o.createdAt.toISOString(),
          })),
          inventory: inventoryList,
          gallery: galleryRows.map((g) => ({
            id: g.id,
            url: g.url,
            mediaType: g.mediaType === 'video' ? 'video' : 'image',
            alt: g.alt,
            caption: g.caption,
            isHero: g.isHero,
            sortOrder: g.sortOrder,
          })),
          content: config.settings,
          homePage: config.homePage,
          apiSettings: {
            paymentEnabled: config.settings.paymentEnabled,
            growApiUrl: config.grow.apiUrl,
            growUserId: config.grow.userId,
            hasGrowPageCode: Boolean(config.grow.pageCode),
            growPageCodePreview: maskSecret(config.grow.pageCode),
            hasGrowWebhookSecret: Boolean(config.grow.webhookSecret),
            growWebhookSecretPreview: maskSecret(config.grow.webhookSecret),
            pickupEnabled: config.shipping.pickupEnabled,
            pickupLabel: config.shipping.pickupLabel,
            pickupEta: config.shipping.pickupEta,
            pickupPrice: config.shipping.pickupPrice,
            homeEnabled: config.shipping.homeEnabled,
            homeLabel: config.shipping.homeLabel,
            homeEta: config.shipping.homeEta,
            homePrice: config.shipping.homePrice,
            shippingProvider: config.shipping.provider,
            shippingApiUrl: config.shipping.apiUrl,
            hasShippingApiKey: Boolean(config.shipping.apiKey),
            shippingApiKeyPreview: maskSecret(config.shipping.apiKey),
            hasShippingWebhookSecret: Boolean(config.shipping.webhookSecret),
            shippingWebhookSecretPreview: maskSecret(
              config.shipping.webhookSecret,
            ),
            shippingAutoDispatch: config.shipping.autoDispatch,
            siteUrl: config.siteUrl,
          },
          catalog,
        };

        res.setHeader('Cache-Control', 'no-store');
        res.json(payload);
      } catch (error) {
        console.error('GET /api/admin/dashboard error:', error);
        res.status(500).json({ error: 'שגיאה בטעינת נתוני לוח הניהול.' });
      }
    },
  );

  // Tab 1: Save Israel Post tracking number manually
  router.patch(
    '/admin/orders/:id/tracking',
    requireAdmin,
    async (req: Request, res: Response) => {
      const orderId = String(req.params.id ?? '');
      if (!UUID_REGEX.test(orderId)) {
        res.status(400).json({ error: 'מזהה הזמנה אינו תקין.' });
        return;
      }

      const trackingNumber = String(req.body?.trackingNumber ?? '')
        .trim()
        .toUpperCase();
      if (!TRACKING_NUMBER_REGEX.test(trackingNumber)) {
        res.status(400).json({
          error:
            'מספר מעקב חייב להכיל 8 עד 20 אותיות באנגלית (גדולות) ומספרים בלבד.',
        });
        return;
      }

      try {
        const updated = await db
          .update(orders)
          .set({
            trackingNumber,
            status: 'shipped',
            shippedAt: new Date(),
            updatedAt: new Date(),
          })
          .where(eq(orders.id, orderId))
          .returning({ id: orders.id });

        if (updated.length === 0) {
          res.status(404).json({ error: 'ההזמנה לא נמצאה.' });
          return;
        }
        res.json({ ok: true, trackingNumber });
      } catch (error) {
        console.error('PATCH /api/admin/orders/:id/tracking error:', error);
        res.status(500).json({ error: 'שגיאה בשמירת מספר המעקב.' });
      }
    },
  );

  // Tab 2: Atomic Stock Control
  router.patch(
    '/admin/inventory/:color',
    requireAdmin,
    async (req: Request, res: Response) => {
      const color = String(req.params.color ?? '');
      if (
        color !== 'orange' &&
        color !== 'green' &&
        color !== 'wood' &&
        color !== 'silver'
      ) {
        res.status(400).json({ error: 'צבע אינו תקין.' });
        return;
      }

      const bodySchema = z.object({
        action: z.enum(['increment', 'decrement', 'zero', 'set']),
        value: z.coerce.number().int().min(0).max(9999).optional(),
      });

      const parsed = bodySchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'ערכי מלאי אינם תקינים.' });
        return;
      }

      const { action, value } = parsed.data;
      try {
        await ensureInitialStoreRows();
        let nextStockExpr;
        if (action === 'increment') {
          nextStockExpr = sql`${inventory.stock} + 1`;
        } else if (action === 'decrement') {
          nextStockExpr = sql`GREATEST(${inventory.stock} - 1, 0)`;
        } else if (action === 'zero') {
          nextStockExpr = sql`0`;
        } else {
          if (value === undefined) {
            res.status(400).json({ error: 'יש להזין כמות מלאי.' });
            return;
          }
          nextStockExpr = sql`${value}`;
        }

        const updated = await db
          .update(inventory)
          .set({
            stock: nextStockExpr,
            updatedAt: new Date(),
          })
          .where(eq(inventory.color, color))
          .returning();

        res.json({ ok: true, item: updated[0] });
      } catch (error) {
        console.error('PATCH /api/admin/inventory/:color error:', error);
        res.status(500).json({ error: 'שגיאה בעדכון המלאי.' });
      }
    },
  );

  // Tab 3: Gallery Manager — Binary Video Upload (MP4 / WebM / MOV up to 25MB)
  router.post(
    '/admin/gallery/upload-video',
    requireAdmin,
    express.raw({
      type: ['video/mp4', 'video/webm', 'video/quicktime'],
      limit: '25mb',
    }),
    async (req: Request, res: Response) => {
      try {
        const rawContentType = String(req.headers['content-type'] ?? '')
          .split(';')[0]
          .trim()
          .toLowerCase();

        if (!ALLOWED_VIDEO_MIME_TYPES.has(rawContentType)) {
          res.status(400).json({
            error: 'פורמט וידאו לא נתמך. ניתן להעלות קבצי MP4, WebM או MOV בלבד.',
          });
          return;
        }

        const bodyBuf = Buffer.isBuffer(req.body) ? req.body : null;
        if (!bodyBuf || bodyBuf.length === 0) {
          res.status(400).json({ error: 'קובץ הווידאו ריק או שלא התקבל.' });
          return;
        }

        if (bodyBuf.length > 25 * 1024 * 1024) {
          res.status(413).json({
            error: 'קובץ הווידאו גדול מדי (מקסימום 25MB).',
          });
          return;
        }

        if (!validateVideoMagicBytes(bodyBuf, rawContentType)) {
          res.status(400).json({
            error: 'הקובץ שהועלה אינו קובץ וידאו תקין.',
          });
          return;
        }

        const rawNameHeader = String(req.headers['x-file-name'] ?? '').trim();
        const safeFileName = (rawNameHeader || 'video.mp4')
          .replace(/[^a-zA-Z0-9._-]/g, '_')
          .slice(0, 120);

        const inserted = await db
          .insert(mediaUploads)
          .values({
            mimeType: rawContentType,
            fileName: safeFileName,
            sizeBytes: bodyBuf.length,
            dataBase64: bodyBuf.toString('base64'),
          })
          .returning({ id: mediaUploads.id });

        const uploaded = inserted[0];
        if (!uploaded) {
          res.status(500).json({ error: 'שמירת קובץ הווידאו נכשלה.' });
          return;
        }

        res.json({
          ok: true,
          url: `/api/media/${uploaded.id}`,
          mimeType: rawContentType,
          sizeBytes: bodyBuf.length,
        });
      } catch (error) {
        console.error('POST /api/admin/gallery/upload-video error:', error);
        res.status(500).json({ error: 'שגיאה בהעלאת קובץ הווידאו.' });
      }
    },
  );

  // Tab 3: Gallery Manager — Add Image or Video Entry
  router.post(
    '/admin/gallery',
    requireAdmin,
    async (req: Request, res: Response) => {
      const schema = z.object({
        url: z.string().trim().min(1, 'יש להזין כתובת מדיה או להעלות קובץ'),
        mediaType: z.enum(['image', 'video']).optional().default('image'),
        alt: z.string().trim().min(1, 'יש להזין תיאור נגישות (Alt)').max(200),
        caption: z.string().trim().max(200).optional().default(''),
        isHero: z.boolean().optional().default(false),
      });

      const parsed = schema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          error: parsed.error.issues[0]?.message || 'נתוני המדיה אינם תקינים',
        });
        return;
      }

      const safeUrl = validateGalleryMediaUrl(
        parsed.data.url,
        parsed.data.mediaType,
      );
      if (!safeUrl) {
        res.status(400).json({
          error:
            parsed.data.mediaType === 'video'
              ? 'כתובת וידאו לא חוקית. ניתן להעלות קובץ MP4/WebM/MOV או להזין כתובת HTTPS או /videos/.'
              : 'כתובת תמונה לא חוקית. מותרות רק כתובות HTTPS, נתיבי /images/ או תמונות WebP/JPEG/PNG דחוסות (עד 900KB).',
        });
        return;
      }

      try {
        const existing = await db
          .select({ sortOrder: galleryImages.sortOrder })
          .from(galleryImages)
          .orderBy(desc(galleryImages.sortOrder))
          .limit(1);

        const nextSort =
          existing.length > 0 ? existing[0].sortOrder + 1 : 0;

        const created = await db.transaction(async (tx) => {
          if (parsed.data.isHero) {
            await tx.update(galleryImages).set({ isHero: false });
          }
          const rows = await tx
            .insert(galleryImages)
            .values({
              url: safeUrl,
              mediaType: parsed.data.mediaType,
              alt: parsed.data.alt,
              caption: parsed.data.caption,
              isHero: parsed.data.isHero || existing.length === 0,
              sortOrder: nextSort,
            })
            .returning();
          return rows[0];
        });

        res.json({ ok: true, image: created });
      } catch (error) {
        console.error('POST /api/admin/gallery error:', error);
        res.status(500).json({ error: 'שגיאה בהוספת הפריט לגלריה.' });
      }
    },
  );

  router.patch(
    '/admin/gallery/:id',
    requireAdmin,
    async (req: Request, res: Response) => {
      const imageId = String(req.params.id ?? '');
      if (!UUID_REGEX.test(imageId)) {
        res.status(400).json({ error: 'מזהה תמונה לא תקין.' });
        return;
      }

      const schema = z.object({
        alt: z.string().trim().min(1).max(200).optional(),
        caption: z.string().trim().max(200).optional(),
        setHero: z.boolean().optional(),
        move: z.enum(['up', 'down']).optional(),
      });

      const parsed = schema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'נתוני עדכון לא תקינים.' });
        return;
      }

      try {
        const { alt, caption, setHero, move } = parsed.data;

        if (move) {
          const all = await db
            .select()
            .from(galleryImages)
            .orderBy(asc(galleryImages.sortOrder), asc(galleryImages.createdAt));

          const idx = all.findIndex((img) => img.id === imageId);
          if (idx === -1) {
            res.status(404).json({ error: 'התמונה לא נמצאה.' });
            return;
          }
          const swapIdx = move === 'up' ? idx - 1 : idx + 1;
          if (swapIdx >= 0 && swapIdx < all.length) {
            const reordered = [...all];
            const tmp = reordered[idx];
            reordered[idx] = reordered[swapIdx];
            reordered[swapIdx] = tmp;

            await db.transaction(async (tx) => {
              for (let i = 0; i < reordered.length; i++) {
                await tx
                  .update(galleryImages)
                  .set({ sortOrder: i })
                  .where(eq(galleryImages.id, reordered[i].id));
              }
            });
          }
          res.json({ ok: true });
          return;
        }

        await db.transaction(async (tx) => {
          if (setHero) {
            await tx.update(galleryImages).set({ isHero: false });
          }
          const patch: Partial<typeof galleryImages.$inferInsert> = {};
          if (alt !== undefined) patch.alt = alt;
          if (caption !== undefined) patch.caption = caption;
          if (setHero) patch.isHero = true;

          if (Object.keys(patch).length > 0) {
            await tx
              .update(galleryImages)
              .set(patch)
              .where(eq(galleryImages.id, imageId));
          }
        });

        res.json({ ok: true });
      } catch (error) {
        console.error('PATCH /api/admin/gallery/:id error:', error);
        res.status(500).json({ error: 'שגיאה בעדכון התמונה.' });
      }
    },
  );

  router.delete(
    '/admin/gallery/:id',
    requireAdmin,
    async (req: Request, res: Response) => {
      const imageId = String(req.params.id ?? '');
      if (!UUID_REGEX.test(imageId)) {
        res.status(400).json({ error: 'מזהה תמונה לא תקין.' });
        return;
      }

      try {
        await db.transaction(async (tx) => {
          const deleted = await tx
            .delete(galleryImages)
            .where(eq(galleryImages.id, imageId))
            .returning();

          const deletedUrl = deleted[0]?.url ?? '';
          if (deletedUrl.startsWith('/api/media/')) {
            const mediaId = deletedUrl.slice('/api/media/'.length);
            if (UUID_REGEX.test(mediaId)) {
              await tx.delete(mediaUploads).where(eq(mediaUploads.id, mediaId));
            }
          }

          if (deleted[0]?.isHero) {
            const next = await tx
              .select({ id: galleryImages.id })
              .from(galleryImages)
              .orderBy(
                asc(galleryImages.sortOrder),
                asc(galleryImages.createdAt),
              )
              .limit(1);
            if (next[0]) {
              await tx
                .update(galleryImages)
                .set({ isHero: true })
                .where(eq(galleryImages.id, next[0].id));
            }
          }
        });

        res.json({ ok: true });
      } catch (error) {
        console.error('DELETE /api/admin/gallery/:id error:', error);
        res.status(500).json({ error: 'שגיאה במחיקת התמונה.' });
      }
    },
  );

  // Tab 4: Content & Price Editor
  router.put(
    '/admin/content',
    requireAdmin,
    async (req: Request, res: Response) => {
      const schema = z.object({
        brandName: z.string().trim().min(1, 'יש להזין שם מותג').max(80),
        heroEyebrow: z.string().trim().min(1).max(160),
        heroTitle: z.string().trim().min(2, 'יש להזין כותרת ראשית').max(200),
        heroSubtitle: z.string().trim().min(2).max(500),
        productName: z.string().trim().min(2).max(200),
        invoiceName: z.string().trim().min(2).max(200),
        catalogNumber: z.string().trim().min(1).max(80),
        price: z.coerce.number().int().min(1, 'מחיר חייב להיות חיובי').max(999999),
        maxQuantity: z.coerce.number().int().min(1).max(50),
        quietBadge: z.string().trim().min(1).max(120),
        quietTitle: z.string().trim().min(2).max(200),
        quietText: z.string().trim().min(2).max(800),
        footerText: z.string().trim().min(1).max(500),
      });

      const parsed = schema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          error: parsed.error.issues[0]?.message || 'שגיאה בנתוני התוכן',
        });
        return;
      }

      try {
        await ensureInitialStoreRows();
        await db
          .update(siteSettings)
          .set({
            ...parsed.data,
            updatedAt: new Date(),
          })
          .where(eq(siteSettings.id, 'default'));

        res.json({ ok: true });
      } catch (error) {
        console.error('PUT /api/admin/content error:', error);
        res.status(500).json({ error: 'שגיאה בשמירת התוכן והמחיר.' });
      }
    },
  );

  // Visual Home Page Editor: saves both home_page_json and core storefront copy atomically
  router.put(
    '/admin/home-page',
    requireAdmin,
    async (req: Request, res: Response) => {
      const safeHref = (val: string) => {
        const t = val.trim();
        if (!t) return '#order';
        if (t.startsWith('#') || t.startsWith('/')) return t;
        if (/^https?:\/\//i.test(t)) return t;
        return '#order';
      };

      const safeMediaUrl = (val: string) => {
        const t = val.trim();
        if (!t) return '';
        const validated = validateGalleryMediaUrl(t);
        if (validated) return validated;
        if (t.startsWith('/') && !t.startsWith('//')) return t;
        return '';
      };

      const homePageSchema = z.object({
        sections: z
          .array(
            z.object({
              id: z.enum([
                'hero',
                'details',
                'video',
                'quiet',
                'reviews',
                'order',
                'faq',
              ]),
              label: z.string().trim().min(1).max(120),
              visible: z.boolean(),
            }),
          )
          .min(1)
          .max(10),
        announcementEnabled: z.boolean(),
        announcementText: z.string().trim().max(240),
        announcementBg: z
          .string()
          .trim()
          .regex(/^#[0-9a-fA-F]{3,8}$/)
          .default('#231d19'),
        headerCtaLabel: z.string().trim().min(1).max(60),
        showShareButton: z.boolean(),
        heroMode: z.enum(['auto', 'video', 'gallery']),
        heroVideoUrl: z.string().trim().max(1000).default(''),
        heroVideoConfig: z.object({
          heroBackgroundMode: z.boolean(),
          autoplayChromeless: z.boolean(),
          showControls: z.boolean(),
          showOverlayText: z.boolean(),
          posterUrl: z.string().trim().max(1000).default(''),
          headline: z.string().trim().max(200).default(''),
          subheadline: z.string().trim().max(500).default(''),
          ctaLabel: z.string().trim().max(80).default('להזמנה'),
          ctaHref: z.string().trim().max(300).default('#order'),
          ctaColor: z
            .string()
            .trim()
            .regex(/^#[0-9a-fA-F]{3,8}$/)
            .default('#E8742A'),
          overlayDarkness: z.coerce.number().int().min(0).max(80).default(50),
          alignment: z.enum(['start', 'center', 'end']).default('start'),
          height: z.enum(['full', 'large', 'compact']).default('full'),
        }),
        detailsEyebrow: z.string().trim().min(1).max(120),
        detailsTitle: z.string().trim().min(2).max(200),
        features: z
          .array(
            z.object({
              id: z.string().trim().min(1).max(60),
              title: z.string().trim().min(1).max(120),
              description: z.string().trim().min(1).max(400),
            }),
          )
          .min(1)
          .max(8),
        videoEyebrow: z.string().trim().max(120).default('סרטוני הדגמה'),
        videoTitle: z.string().trim().max(200).default('ראו את מלכֶּה בפעולה'),
        videoSubtitle: z.string().trim().max(400).default(''),
        videos: z
          .array(
            z.object({
              id: z.string().trim().min(1).max(60),
              title: z.string().trim().max(160).default(''),
              caption: z.string().trim().max(400).default(''),
              url: z.string().trim().max(1000).default(''),
              posterUrl: z.string().trim().max(1000).default(''),
              aspectRatio: z.enum(['16:9', '9:16', '4:3']).default('16:9'),
              autoplayLoop: z.boolean().default(true),
              showControls: z.boolean().default(false),
            }),
          )
          .max(12)
          .default([]),
        quietImageUrl: z.string().trim().max(1000).default(''),
        reviewsEyebrow: z.string().trim().min(1).max(120),
        reviewsTitle: z.string().trim().min(2).max(200),
        reviewsSubtitle: z.string().trim().max(400).default(''),
        reviews: z
          .array(
            z.object({
              id: z.string().trim().min(1).max(60),
              name: z.string().trim().min(1).max(120),
              role: z.string().trim().max(160).default(''),
              category: z.enum(['business', 'home']).default('home'),
              rating: z.coerce.number().int().min(1).max(5).default(5),
              quote: z.string().trim().min(4).max(1000),
              dateLabel: z.string().trim().max(60).default('לאחרונה'),
              verified: z.boolean().default(true),
            }),
          )
          .min(1)
          .max(16),
        faqEyebrow: z.string().trim().min(1).max(120),
        faqTitle: z.string().trim().min(2).max(200),
        faqs: z
          .array(
            z.object({
              id: z.string().trim().min(1).max(60),
              question: z.string().trim().min(2).max(240),
              answer: z.string().trim().min(2).max(1000),
            }),
          )
          .min(1)
          .max(16),
      });

      const bodySchema = z.object({
        homePage: homePageSchema,
        settings: z
          .object({
            brandName: z.string().trim().min(1).max(80),
            heroEyebrow: z.string().trim().min(1).max(160),
            heroTitle: z.string().trim().min(2).max(200),
            heroSubtitle: z.string().trim().min(2).max(500),
            price: z.coerce.number().int().min(1).max(999999),
            quietBadge: z.string().trim().min(1).max(120),
            quietTitle: z.string().trim().min(2).max(200),
            quietText: z.string().trim().min(2).max(800),
            footerText: z.string().trim().min(1).max(500),
          })
          .optional(),
      });

      const parsed = bodySchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          error: parsed.error.issues[0]?.message || 'שגיאה בנתוני עורך דף הבית',
        });
        return;
      }

      const cleanHomePage = {
        ...parsed.data.homePage,
        heroVideoUrl: safeMediaUrl(parsed.data.homePage.heroVideoUrl),
        quietImageUrl: safeMediaUrl(parsed.data.homePage.quietImageUrl),
        videos: parsed.data.homePage.videos
          .map((v) => ({
            ...v,
            url: safeMediaUrl(v.url),
            posterUrl: safeMediaUrl(v.posterUrl),
          }))
          .filter((v) => Boolean(v.url)),
        heroVideoConfig: {
          ...parsed.data.homePage.heroVideoConfig,
          posterUrl: safeMediaUrl(parsed.data.homePage.heroVideoConfig.posterUrl),
          ctaHref: safeHref(parsed.data.homePage.heroVideoConfig.ctaHref),
        },
      };

      try {
        await ensureInitialStoreRows();
        await db
          .update(siteSettings)
          .set({
            ...(parsed.data.settings ?? {}),
            homePageJson: JSON.stringify(cleanHomePage),
            updatedAt: new Date(),
          })
          .where(eq(siteSettings.id, 'default'));

        res.json({ ok: true, homePage: cleanHomePage });
      } catch (error) {
        console.error('PUT /api/admin/home-page error:', error);
        res.status(500).json({ error: 'שגיאה בשמירת הגדרות דף הבית.' });
      }
    },
  );

  // Tab 5: Payment & Shipping API Editor
  router.put(
    '/admin/api-settings',
    requireAdmin,
    async (req: Request, res: Response) => {
      const schema = z
        .object({
          paymentEnabled: z.boolean(),
          growApiUrl: z.string().trim().min(1),
          growUserId: z.string().trim().max(160),
          growPageCode: z.string().trim().max(200).optional(),
          growWebhookSecret: z.string().trim().max(200).optional(),
          pickupEnabled: z.boolean(),
          pickupLabel: z.string().trim().min(1).max(120),
          pickupEta: z.string().trim().min(1).max(80),
          pickupPrice: z.coerce.number().int().min(0).max(5000),
          homeEnabled: z.boolean(),
          homeLabel: z.string().trim().min(1).max(120),
          homeEta: z.string().trim().min(1).max(80),
          homePrice: z.coerce.number().int().min(0).max(5000),
          shippingProvider: z.string().trim().min(1).max(80),
          shippingApiUrl: z.string().trim().max(400),
          shippingApiKey: z.string().trim().max(300).optional(),
          shippingWebhookSecret: z.string().trim().max(200).optional(),
          shippingAutoDispatch: z.boolean(),
        })
        .refine((data) => data.pickupEnabled || data.homeEnabled, {
          message: 'יש להפעיל לפחות שיטת משלוח אחת פעילה.',
        });

      const parsed = schema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          error: parsed.error.issues[0]?.message || 'שגיאה בהגדרות ה-API',
        });
        return;
      }

      const d = parsed.data;
      if (!validateSafeHttpsUrl(d.growApiUrl)) {
        res
          .status(400)
          .json({ error: 'כתובת Grow API חייבת להיות כתובת HTTPS תקינה.' });
        return;
      }
      if (d.shippingApiUrl && !validateSafeHttpsUrl(d.shippingApiUrl)) {
        res.status(400).json({
          error: 'כתובת Shipping API חייבת להיות כתובת HTTPS ציבורית תקינה.',
        });
        return;
      }

      try {
        await ensureInitialStoreRows();
        const patch: Partial<typeof siteSettings.$inferInsert> = {
          paymentEnabled: d.paymentEnabled,
          growApiUrl: d.growApiUrl.replace(/\/$/, ''),
          growUserId: d.growUserId,
          pickupEnabled: d.pickupEnabled,
          pickupLabel: d.pickupLabel,
          pickupEta: d.pickupEta,
          pickupPrice: d.pickupPrice,
          homeEnabled: d.homeEnabled,
          homeLabel: d.homeLabel,
          homeEta: d.homeEta,
          homePrice: d.homePrice,
          shippingProvider: d.shippingProvider,
          shippingApiUrl: d.shippingApiUrl,
          shippingAutoDispatch: d.shippingAutoDispatch,
          updatedAt: new Date(),
        };

        // Leaving password inputs blank preserves existing saved secrets
        if (d.growPageCode) patch.growPageCode = d.growPageCode;
        if (d.growWebhookSecret) patch.growWebhookSecret = d.growWebhookSecret;
        if (d.shippingApiKey) patch.shippingApiKey = d.shippingApiKey;
        if (d.shippingWebhookSecret) {
          patch.shippingWebhookSecret = d.shippingWebhookSecret;
        }

        await db
          .update(siteSettings)
          .set(patch)
          .where(eq(siteSettings.id, 'default'));

        res.json({ ok: true });
      } catch (error) {
        console.error('PUT /api/admin/api-settings error:', error);
        res.status(500).json({ error: 'שגיאה בשמירת הגדרות התשלום והמשלוח.' });
      }
    },
  );

  // =========================================================================
  // 6. CATALOG ITEMS, PRODUCT PAGES & SELL PAGES (ADMIN CRUD + PUBLIC PAGES)
  // =========================================================================

  router.get(
    '/admin/catalog',
    requireAdmin,
    async (_req: Request, res: Response) => {
      try {
        const catalog = await getAdminCatalogPayload();
        res.setHeader('Cache-Control', 'no-store');
        res.json(catalog);
      } catch (error) {
        console.error('GET /api/admin/catalog error:', error);
        res.status(500).json({ error: 'שגיאה בטעינת קטלוג המוצרים.' });
      }
    },
  );

  router.post(
    '/admin/catalog/items',
    requireAdmin,
    async (req: Request, res: Response) => {
      const parsed = catalogItemSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          error: parsed.error.issues[0]?.message || 'נתוני הפריט אינם תקינים.',
        });
        return;
      }

      const d = parsed.data;
      const cleanMedia = sanitizeCatalogMedia(d.media);
      if (cleanMedia === null) {
        res.status(400).json({
          error: 'נמצאה כתובת מדיה לא חוקית בגלריית המוצר.',
        });
        return;
      }

      try {
        const inserted = await db
          .insert(catalogItems)
          .values({
            title: d.title,
            sku: d.sku.toUpperCase(),
            category: d.category,
            tagsJson: JSON.stringify(d.tags),
            brand: d.brand,
            status: d.status,
            description: d.description,
            mediaJson: JSON.stringify(cleanMedia),
            price: d.price,
            compareAtPrice: d.compareAtPrice,
            costPerItem: d.costPerItem,
            taxable: d.taxable,
            stock: d.stock,
            lowStockThreshold: d.lowStockThreshold,
            trackQuantity: d.trackQuantity,
            allowBackorders: d.allowBackorders,
            weightKg: d.weightKg,
            lengthCm: d.lengthCm,
            widthCm: d.widthCm,
            heightCm: d.heightCm,
            optionsJson: JSON.stringify(d.options),
            variantsJson: JSON.stringify(d.variants),
          })
          .returning();

        res.json({ ok: true, item: mapCatalogItemRow(inserted[0]) });
      } catch (error: unknown) {
        const pgCode =
          typeof error === 'object' && error !== null && 'code' in error
            ? String((error as { code?: unknown }).code)
            : '';
        if (pgCode === '23505') {
          res.status(409).json({
            error: 'מק״ט (SKU) זה כבר קיים במלאי. יש להזין מק״ט ייחודי.',
          });
          return;
        }
        console.error('POST /api/admin/catalog/items error:', error);
        res.status(500).json({ error: 'שגיאה ביצירת הפריט החדש.' });
      }
    },
  );

  router.put(
    '/admin/catalog/items/:id',
    requireAdmin,
    async (req: Request, res: Response) => {
      const itemId = String(req.params.id ?? '');
      if (!UUID_REGEX.test(itemId)) {
        res.status(400).json({ error: 'מזהה פריט אינו תקין.' });
        return;
      }

      const parsed = catalogItemSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          error: parsed.error.issues[0]?.message || 'נתוני הפריט אינם תקינים.',
        });
        return;
      }

      const d = parsed.data;
      const cleanMedia = sanitizeCatalogMedia(d.media);
      if (cleanMedia === null) {
        res.status(400).json({
          error: 'נמצאה כתובת מדיה לא חוקית בגלריית המוצר.',
        });
        return;
      }

      try {
        const updated = await db
          .update(catalogItems)
          .set({
            title: d.title,
            sku: d.sku.toUpperCase(),
            category: d.category,
            tagsJson: JSON.stringify(d.tags),
            brand: d.brand,
            status: d.status,
            description: d.description,
            mediaJson: JSON.stringify(cleanMedia),
            price: d.price,
            compareAtPrice: d.compareAtPrice,
            costPerItem: d.costPerItem,
            taxable: d.taxable,
            stock: d.stock,
            lowStockThreshold: d.lowStockThreshold,
            trackQuantity: d.trackQuantity,
            allowBackorders: d.allowBackorders,
            weightKg: d.weightKg,
            lengthCm: d.lengthCm,
            widthCm: d.widthCm,
            heightCm: d.heightCm,
            optionsJson: JSON.stringify(d.options),
            variantsJson: JSON.stringify(d.variants),
            updatedAt: new Date(),
          })
          .where(eq(catalogItems.id, itemId))
          .returning();

        if (updated.length === 0) {
          res.status(404).json({ error: 'הפריט לא נמצא במלאי.' });
          return;
        }

        res.json({ ok: true, item: mapCatalogItemRow(updated[0]) });
      } catch (error: unknown) {
        const pgCode =
          typeof error === 'object' && error !== null && 'code' in error
            ? String((error as { code?: unknown }).code)
            : '';
        if (pgCode === '23505') {
          res.status(409).json({
            error: 'מק״ט (SKU) זה כבר משויך לפריט אחר.',
          });
          return;
        }
        console.error('PUT /api/admin/catalog/items/:id error:', error);
        res.status(500).json({ error: 'שגיאה בעדכון הפריט.' });
      }
    },
  );

  router.delete(
    '/admin/catalog/items/:id',
    requireAdmin,
    async (req: Request, res: Response) => {
      const itemId = String(req.params.id ?? '');
      if (!UUID_REGEX.test(itemId)) {
        res.status(400).json({ error: 'מזהה פריט אינו תקין.' });
        return;
      }

      try {
        const deleted = await db
          .delete(catalogItems)
          .where(eq(catalogItems.id, itemId))
          .returning({ id: catalogItems.id });

        if (deleted.length === 0) {
          res.status(404).json({ error: 'הפריט לא נמצא.' });
          return;
        }
        res.json({ ok: true });
      } catch (error) {
        console.error('DELETE /api/admin/catalog/items/:id error:', error);
        res.status(500).json({ error: 'שגיאה במחיקת הפריט.' });
      }
    },
  );

  // Product Pages CRUD
  router.post(
    '/admin/product-pages',
    requireAdmin,
    async (req: Request, res: Response) => {
      const parsed = productPageSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          error: parsed.error.issues[0]?.message || 'נתוני דף המוצר אינם תקינים.',
        });
        return;
      }

      const d = parsed.data;
      try {
        const inserted = await db
          .insert(productPages)
          .values({
            itemId: d.itemId,
            slug: d.slug,
            title: d.title,
            seoTitle: d.seoTitle,
            seoDescription: d.seoDescription,
            themeLayout: d.themeLayout,
            blocksJson: JSON.stringify(d.blocks),
            status: d.status,
          })
          .returning();

        res.json({ ok: true, page: mapProductPageRow(inserted[0]) });
      } catch (error: unknown) {
        const pgCode =
          typeof error === 'object' && error !== null && 'code' in error
            ? String((error as { code?: unknown }).code)
            : '';
        if (pgCode === '23505') {
          res.status(409).json({
            error: 'כתובת URL (Slug) זו כבר בשימוש בדף מוצר אחר.',
          });
          return;
        }
        console.error('POST /api/admin/product-pages error:', error);
        res.status(500).json({ error: 'שגיאה ביצירת דף המוצר.' });
      }
    },
  );

  router.put(
    '/admin/product-pages/:id',
    requireAdmin,
    async (req: Request, res: Response) => {
      const pageId = String(req.params.id ?? '');
      if (!UUID_REGEX.test(pageId)) {
        res.status(400).json({ error: 'מזהה דף מוצר אינו תקין.' });
        return;
      }

      const parsed = productPageSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          error: parsed.error.issues[0]?.message || 'נתוני דף המוצר אינם תקינים.',
        });
        return;
      }

      const d = parsed.data;
      try {
        const updated = await db
          .update(productPages)
          .set({
            itemId: d.itemId,
            slug: d.slug,
            title: d.title,
            seoTitle: d.seoTitle,
            seoDescription: d.seoDescription,
            themeLayout: d.themeLayout,
            blocksJson: JSON.stringify(d.blocks),
            status: d.status,
            updatedAt: new Date(),
          })
          .where(eq(productPages.id, pageId))
          .returning();

        if (updated.length === 0) {
          res.status(404).json({ error: 'דף המוצר לא נמצא.' });
          return;
        }

        res.json({ ok: true, page: mapProductPageRow(updated[0]) });
      } catch (error: unknown) {
        const pgCode =
          typeof error === 'object' && error !== null && 'code' in error
            ? String((error as { code?: unknown }).code)
            : '';
        if (pgCode === '23505') {
          res.status(409).json({
            error: 'כתובת URL (Slug) זו כבר בשימוש בדף מוצר אחר.',
          });
          return;
        }
        console.error('PUT /api/admin/product-pages/:id error:', error);
        res.status(500).json({ error: 'שגיאה בעדכון דף המוצר.' });
      }
    },
  );

  // Sell Pages CRUD
  router.post(
    '/admin/sell-pages',
    requireAdmin,
    async (req: Request, res: Response) => {
      const parsed = sellPageSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          error: parsed.error.issues[0]?.message || 'נתוני דף המכירה אינם תקינים.',
        });
        return;
      }

      const d = parsed.data;
      try {
        const inserted = await db
          .insert(sellPages)
          .values({
            slug: d.slug,
            template: d.template,
            linkedItemIdsJson: JSON.stringify(d.linkedItemIds),
            headline: d.headline,
            subheadline: d.subheadline,
            description: d.description,
            ctaText: d.ctaText,
            ctaColor: d.ctaColor,
            countdownEnabled: d.countdownEnabled,
            countdownTarget: d.countdownTarget,
            scarcityEnabled: d.scarcityEnabled,
            promoCode: d.promoCode,
            promoDiscountPercent: d.promoDiscountPercent,
            testimonialsJson: JSON.stringify(d.testimonials),
            checkoutMode: d.checkoutMode,
            orderBumpItemId: d.orderBumpItemId,
            videoUrl: d.videoUrl,
            videoShowControls: d.videoShowControls,
            videoHeroJson: JSON.stringify(d.videoHero ?? {}),
            status: d.status,
            scheduledAt: d.scheduledAt,
          })
          .returning();

        res.json({ ok: true, page: mapSellPageRow(inserted[0]) });
      } catch (error: unknown) {
        const pgCode =
          typeof error === 'object' && error !== null && 'code' in error
            ? String((error as { code?: unknown }).code)
            : '';
        if (pgCode === '23505') {
          res.status(409).json({
            error: 'כתובת URL (Slug) זו כבר בשימוש בדף מכירה אחר.',
          });
          return;
        }
        console.error('POST /api/admin/sell-pages error:', error);
        res.status(500).json({ error: 'שגיאה ביצירת דף המכירה.' });
      }
    },
  );

  router.put(
    '/admin/sell-pages/:id',
    requireAdmin,
    async (req: Request, res: Response) => {
      const pageId = String(req.params.id ?? '');
      if (!UUID_REGEX.test(pageId)) {
        res.status(400).json({ error: 'מזהה דף מכירה אינו תקין.' });
        return;
      }

      const parsed = sellPageSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          error: parsed.error.issues[0]?.message || 'נתוני דף המכירה אינם תקינים.',
        });
        return;
      }

      const d = parsed.data;
      try {
        const updated = await db
          .update(sellPages)
          .set({
            slug: d.slug,
            template: d.template,
            linkedItemIdsJson: JSON.stringify(d.linkedItemIds),
            headline: d.headline,
            subheadline: d.subheadline,
            description: d.description,
            ctaText: d.ctaText,
            ctaColor: d.ctaColor,
            countdownEnabled: d.countdownEnabled,
            countdownTarget: d.countdownTarget,
            scarcityEnabled: d.scarcityEnabled,
            promoCode: d.promoCode,
            promoDiscountPercent: d.promoDiscountPercent,
            testimonialsJson: JSON.stringify(d.testimonials),
            checkoutMode: d.checkoutMode,
            orderBumpItemId: d.orderBumpItemId,
            videoUrl: d.videoUrl,
            videoShowControls: d.videoShowControls,
            videoHeroJson: JSON.stringify(d.videoHero ?? {}),
            status: d.status,
            scheduledAt: d.scheduledAt,
            updatedAt: new Date(),
          })
          .where(eq(sellPages.id, pageId))
          .returning();

        if (updated.length === 0) {
          res.status(404).json({ error: 'דף המכירה לא נמצא.' });
          return;
        }

        res.json({ ok: true, page: mapSellPageRow(updated[0]) });
      } catch (error: unknown) {
        const pgCode =
          typeof error === 'object' && error !== null && 'code' in error
            ? String((error as { code?: unknown }).code)
            : '';
        if (pgCode === '23505') {
          res.status(409).json({
            error: 'כתובת URL (Slug) זו כבר בשימוש בדף מכירה אחר.',
          });
          return;
        }
        console.error('PUT /api/admin/sell-pages/:id error:', error);
        res.status(500).json({ error: 'שגיאה בעדכון דף המכירה.' });
      }
    },
  );

  router.delete(
    '/admin/sell-pages/:id',
    requireAdmin,
    async (req: Request, res: Response) => {
      const pageId = String(req.params.id ?? '');
      if (!UUID_REGEX.test(pageId)) {
        res.status(400).json({ error: 'מזהה דף מכירה אינו תקין.' });
        return;
      }

      try {
        const deleted = await db
          .delete(sellPages)
          .where(eq(sellPages.id, pageId))
          .returning({ id: sellPages.id });

        if (deleted.length === 0) {
          res.status(404).json({ error: 'דף המכירה לא נמצא.' });
          return;
        }
        res.json({ ok: true });
      } catch (error) {
        console.error('DELETE /api/admin/sell-pages/:id error:', error);
        res.status(500).json({ error: 'שגיאה במחיקת דף המכירה.' });
      }
    },
  );

  // Public customer-facing product & sell pages
  router.get('/pages/product/:slug', async (req: Request, res: Response) => {
    try {
      const slug = String(req.params.slug ?? '');
      const allowDraft = await isAdminRequest(req);
      const [result, storefront] = await Promise.all([
        getPublicProductPageBySlug(slug, allowDraft),
        getPublicStorefrontData(),
      ]);

      if (!result) {
        res.status(404).json({ error: 'דף המוצר לא נמצא.' });
        return;
      }

      res.setHeader('Cache-Control', 'no-store');
      res.json({
        ...result,
        storefront: {
          settings: storefront.settings,
          shippingOptions: storefront.shippingOptions,
        },
      });
    } catch (error) {
      console.error('GET /api/pages/product/:slug error:', error);
      res.status(500).json({ error: 'שגיאה בטעינת דף המוצר.' });
    }
  });

  router.get('/pages/sell/:slug', async (req: Request, res: Response) => {
    try {
      const slug = String(req.params.slug ?? '');
      const allowScheduled = await isAdminRequest(req);
      const [result, storefront] = await Promise.all([
        getPublicSellPageBySlug(slug, allowScheduled),
        getPublicStorefrontData(),
      ]);

      if (!result) {
        res.status(404).json({ error: 'דף המכירה לא נמצא או שטרם פורסם.' });
        return;
      }

      res.setHeader('Cache-Control', 'no-store');
      res.json({
        ...result,
        storefront: {
          settings: storefront.settings,
          shippingOptions: storefront.shippingOptions,
        },
      });
    } catch (error) {
      console.error('GET /api/pages/sell/:slug error:', error);
      res.status(500).json({ error: 'שגיאה בטעינת דף המכירה.' });
    }
  });

  return router;
}
