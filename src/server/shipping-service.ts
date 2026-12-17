import { eq } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { orders } from '../db/schema.ts';
import { COLOR_MAP, type ProductColor } from '../shared/types.ts';
import { TRACKING_NUMBER_REGEX, validateSafeHttpsUrl } from './security.ts';
import { getServerStoreConfig } from './store-config.ts';

export interface DispatchResult {
  ok: boolean;
  trackingNumber?: string | null;
  error?: string;
}

export async function dispatchOrderToShippingApi(
  orderId: string,
): Promise<DispatchResult> {
  const config = await getServerStoreConfig();
  const apiUrlRaw = config.shipping.apiUrl;
  if (!apiUrlRaw) {
    return {
      ok: false,
      error: 'כתובת API משלוחים לא מוגדרת בהגדרות החנות.',
    };
  }

  const parsedUrl = validateSafeHttpsUrl(apiUrlRaw);
  if (!parsedUrl) {
    return {
      ok: false,
      error: 'כתובת API משלוחים אינה תקינה (נדרשת כתובת HTTPS ציבורית).',
    };
  }

  const found = await db
    .select()
    .from(orders)
    .where(eq(orders.id, orderId))
    .limit(1);

  const order = found[0];
  if (!order) {
    return { ok: false, error: 'הזמנה לא נמצאה.' };
  }

  const colorLabel =
    COLOR_MAP[order.color as ProductColor]?.label ?? order.color;

  const payload = {
    provider: config.shipping.provider,
    orderId: order.id,
    orderNumber: order.orderNumber,
    shippingMethod: order.shippingMethod,
    recipient: {
      fullName: order.fullName,
      phone: order.phone,
      email: order.email,
      city: order.city,
      street: order.street,
      houseNumber: order.houseNumber,
      apartment: order.apartment || undefined,
      zip: order.zip || undefined,
      notes: order.notes || undefined,
    },
    item: {
      name: config.settings.productName,
      catalogNumber: config.settings.catalogNumber,
      color: order.color,
      colorLabel,
      quantity: order.quantity,
      unitPrice: order.unitPrice,
    },
  };

  try {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (config.shipping.apiKey) {
      headers['Authorization'] = `Bearer ${config.shipping.apiKey}`;
    }

    const response = await fetch(parsedUrl.toString(), {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(15000),
    });

    if (!response.ok) {
      const errText = await response.text().catch(() => '');
      console.error('Shipping API returned non-OK:', response.status, errText);
      return {
        ok: false,
        error: `שגיאה משרת המשלוחים (קוד ${response.status}).`,
      };
    }

    let trackingNumber: string | null = null;
    try {
      const json = (await response.json()) as Record<string, unknown>;
      const rawTracking =
        (typeof json.trackingNumber === 'string' && json.trackingNumber) ||
        (typeof json.tracking_number === 'string' && json.tracking_number) ||
        (typeof json.barcode === 'string' && json.barcode) ||
        '';
      const normalized = rawTracking.trim().toUpperCase();
      if (TRACKING_NUMBER_REGEX.test(normalized)) {
        trackingNumber = normalized;
      }
    } catch {
      // Non-JSON response is acceptable when provider sends tracking later via webhook
    }

    if (trackingNumber) {
      await db
        .update(orders)
        .set({
          trackingNumber,
          status: 'shipped',
          shippedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(orders.id, order.id));
    }

    return { ok: true, trackingNumber };
  } catch (error) {
    console.error('Failed to call Shipping API:', error);
    return {
      ok: false,
      error: 'לא ניתן להתחבר ל-API המשלוחים כרגע. נסה שוב מאוחר יותר.',
    };
  }
}
