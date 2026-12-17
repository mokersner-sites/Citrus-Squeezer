import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../db/index.ts';
import { inventory, orders } from '../db/schema.ts';
import { COLOR_MAP, type ProductColor } from '../shared/types.ts';
import { normalizeIsraeliPhone, validateSafeHttpsUrl } from './security.ts';
import {
  buildActiveShippingOptions,
  getServerStoreConfig,
} from './store-config.ts';

export const checkoutSchema = z.object({
  color: z.enum(['orange', 'green', 'wood', 'silver'], {
    error: 'יש לבחור צבע תקין',
  }),
  quantity: z.coerce
    .number()
    .int('הכמות חייבת להיות מספר שלם')
    .min(1, 'יש להזמין לפחות יחידה אחת'),
  fullName: z
    .string()
    .trim()
    .min(3, 'יש להזין שם מלא')
    .refine(
      (val) => val.split(/\s+/).filter(Boolean).length >= 2,
      'יש להזין שם פרטי ושם משפחה (לפחות שתי מילים)',
    ),
  phone: z
    .string()
    .trim()
    .transform(normalizeIsraeliPhone)
    .refine(
      (val) => /^05\d{8}$/.test(val),
      'יש להזין מספר נייד ישראלי תקין (לדוגמה: 0501234567)',
    ),
  email: z.string().trim().email('יש להזין כתובת אימייל תקינה'),
  city: z.string().trim().min(2, 'יש להזין שם עיר / יישוב'),
  street: z.string().trim().min(2, 'יש להזין שם רחוב'),
  houseNumber: z.string().trim().min(1, 'יש להזין מספר בית'),
  apartment: z.string().trim().max(30).optional().default(''),
  zip: z
    .string()
    .trim()
    .optional()
    .default('')
    .refine(
      (val) => val === '' || /^\d{7}$/.test(val),
      'מיקוד חייב להכיל 7 ספרות בדיוק (או להשאיר ריק)',
    ),
  notes: z.string().trim().max(300, 'הערות לשליח עד 300 תווים').optional().default(''),
  shippingMethod: z.enum(['post_pickup', 'post_home'], {
    error: 'יש לבחור שיטת משלוח תקינה',
  }),
});

export type CheckoutInput = z.infer<typeof checkoutSchema>;

export interface CheckoutServiceResult {
  ok: boolean;
  orderId?: string;
  orderNumber?: number;
  redirectUrl?: string;
  error?: string;
  fieldErrors?: Record<string, string>;
}

/**
 * Shared checkout service used by POST /api/payments/create.
 * Validates input, verifies live inventory, computes total server-side,
 * creates a pending order, and initiates a Grow payment process.
 */
export async function startCheckoutService(
  rawInput: unknown,
): Promise<CheckoutServiceResult> {
  const parsed = checkoutSchema.safeParse(rawInput);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path[0]?.toString() ?? 'form';
      if (!fieldErrors[key]) {
        fieldErrors[key] = issue.message;
      }
    }
    return {
      ok: false,
      error: 'יש לתקן את השדות המסומנים לפני המשך לתשלום.',
      fieldErrors,
    };
  }

  const input = parsed.data;
  const config = await getServerStoreConfig();

  if (!config.settings.paymentEnabled) {
    return {
      ok: false,
      error: 'הזמנות אונליין מושהות כרגע זמנית. ניתן לנסות שוב בקרוב.',
    };
  }

  if (input.quantity > config.settings.maxQuantity) {
    return {
      ok: false,
      error: `ניתן להזמין עד ${config.settings.maxQuantity} יחידות בהזמנה אחת.`,
      fieldErrors: { quantity: `כמות מרבית להזמנה: ${config.settings.maxQuantity}` },
    };
  }

  const activeShipping = buildActiveShippingOptions(config);
  const selectedShipping = activeShipping.find(
    (s) => s.id === input.shippingMethod,
  );
  if (!selectedShipping) {
    return {
      ok: false,
      error: 'שיטת המשלוח שנבחרה אינה זמינה כרגע.',
      fieldErrors: { shippingMethod: 'שיטת המשלוח אינה זמינה' },
    };
  }

  // Verify live inventory in PostgreSQL
  const invRows = await db
    .select()
    .from(inventory)
    .where(eq(inventory.color, input.color))
    .limit(1);

  const availableStock = invRows[0]?.stock ?? 0;
  if (availableStock < input.quantity) {
    return {
      ok: false,
      error:
        availableStock === 0
          ? `הצבע ${COLOR_MAP[input.color as ProductColor].label} אזל מהמלאי.`
          : `נותרו רק ${availableStock} יחידות במלאי בצבע ${COLOR_MAP[input.color as ProductColor].label}.`,
      fieldErrors: {
        color:
          availableStock === 0
            ? 'צבע זה אזל מהמלאי'
            : `נותרו ${availableStock} יחידות במלאי`,
      },
    };
  }

  // Compute totals strictly server-side
  const unitPrice = config.settings.price;
  const shippingPrice = selectedShipping.price;
  const total = unitPrice * input.quantity + shippingPrice;

  // Insert pending order
  const inserted = await db
    .insert(orders)
    .values({
      status: 'pending',
      fullName: input.fullName,
      phone: input.phone,
      email: input.email,
      city: input.city,
      street: input.street,
      houseNumber: input.houseNumber,
      apartment: input.apartment || null,
      zip: input.zip || null,
      notes: input.notes || null,
      quantity: input.quantity,
      color: input.color,
      unitPrice,
      shippingMethod: input.shippingMethod,
      shippingPrice,
      total,
    })
    .returning();

  const order = inserted[0];
  if (!order) {
    return { ok: false, error: 'שגיאה ביצירת ההזמנה. נסה שוב.' };
  }

  // Verify Grow credentials
  if (!config.grow.userId || !config.grow.pageCode) {
    await db
      .update(orders)
      .set({ status: 'cancelled', updatedAt: new Date() })
      .where(eq(orders.id, order.id));
    return {
      ok: false,
      error:
        'סליקת Grow עדיין לא הוגדרה בחנות. יש להזין User ID ו-Page Code בלשונית "API תשלום ומשלוח" בלוח הניהול (/admin).',
    };
  }

  const growBaseUrl = validateSafeHttpsUrl(config.grow.apiUrl);
  if (!growBaseUrl) {
    await db
      .update(orders)
      .set({ status: 'cancelled', updatedAt: new Date() })
      .where(eq(orders.id, order.id));
    return {
      ok: false,
      error: 'כתובת שרת Grow אינה תקינה. יש לבדוק את ההגדרות בלוח הניהול.',
    };
  }

  const colorLabel = COLOR_MAP[input.color as ProductColor].label;
  const successUrl = `${config.siteUrl}/thank-you?order=${order.id}`;
  const cancelUrl = `${config.siteUrl}/#order`;
  const notifySecret = config.grow.webhookSecret;
  const notifyUrl = notifySecret
    ? `${config.siteUrl}/api/grow/notify/${encodeURIComponent(notifySecret)}`
    : '';
  const invoiceUrl = notifySecret
    ? `${config.siteUrl}/api/grow/invoice/${encodeURIComponent(notifySecret)}`
    : '';

  const formData = new FormData();
  formData.append('pageCode', config.grow.pageCode);
  formData.append('userId', config.grow.userId);
  formData.append('sum', String(total));
  formData.append('paymentNum', '1');
  formData.append(
    'description',
    `${config.settings.invoiceName} (${colorLabel}) × ${input.quantity} — הזמנה #${order.orderNumber}`,
  );
  formData.append('pageField[fullName]', input.fullName);
  formData.append('pageField[phone]', input.phone);
  formData.append('pageField[email]', input.email);
  formData.append('cField1', order.id);
  formData.append('cField2', String(order.orderNumber));
  formData.append('successUrl', successUrl);
  formData.append('cancelUrl', cancelUrl);
  if (notifyUrl) {
    formData.append('notifyUrl', notifyUrl);
  }
  if (invoiceUrl) {
    formData.append('invoiceNotifyUrl', invoiceUrl);
  }

  // Itemized lines for Grow automatic invoice
  formData.append('product_data[0][catalog_number]', config.settings.catalogNumber);
  formData.append('product_data[0][quantity]', String(input.quantity));
  formData.append('product_data[0][price]', String(unitPrice));
  formData.append(
    'product_data[0][item_description]',
    `${config.settings.invoiceName} — צבע ${colorLabel}`,
  );
  if (shippingPrice > 0) {
    formData.append('product_data[1][catalog_number]', 'SHIPPING');
    formData.append('product_data[1][quantity]', '1');
    formData.append('product_data[1][price]', String(shippingPrice));
    formData.append('product_data[1][item_description]', selectedShipping.label);
  }

  try {
    const endpoint = `${growBaseUrl.toString().replace(/\/$/, '')}/api/light/server/1.0/createPaymentProcess`;
    const growRes = await fetch(endpoint, {
      method: 'POST',
      body: formData,
      signal: AbortSignal.timeout(15000),
    });

    const json = (await growRes.json().catch(() => null)) as {
      status?: number | string;
      err?: { message?: string };
      data?: {
        processId?: string | number;
        processToken?: string;
        url?: string;
      };
    } | null;

    const redirectUrl = json?.data?.url;
    const processId =
      json?.data?.processId !== undefined ? String(json.data.processId) : '';
    const processToken = json?.data?.processToken ?? '';

    if (
      !growRes.ok ||
      Number(json?.status) !== 1 ||
      !redirectUrl ||
      !processId ||
      !processToken
    ) {
      console.error('Grow createPaymentProcess failed:', growRes.status, json);
      await db
        .update(orders)
        .set({ status: 'cancelled', updatedAt: new Date() })
        .where(eq(orders.id, order.id));
      return {
        ok: false,
        error:
          json?.err?.message ||
          'לא ניתן היה לפתוח דף תשלום ב-Grow כרגע. אנא בדוק את הפרטים או נסה שוב.',
      };
    }

    const safeRedirect = validateSafeHttpsUrl(redirectUrl);
    if (!safeRedirect) {
      await db
        .update(orders)
        .set({ status: 'cancelled', updatedAt: new Date() })
        .where(eq(orders.id, order.id));
      return {
        ok: false,
        error: 'כתובת התשלום שהתקבלה מ-Grow אינה תקינה.',
      };
    }

    await db
      .update(orders)
      .set({
        growProcessId: processId,
        growProcessToken: processToken,
        updatedAt: new Date(),
      })
      .where(eq(orders.id, order.id));

    return {
      ok: true,
      orderId: order.id,
      orderNumber: order.orderNumber,
      redirectUrl: safeRedirect.toString(),
    };
  } catch (error) {
    console.error('Grow createPaymentProcess network error:', error);
    await db
      .update(orders)
      .set({ status: 'cancelled', updatedAt: new Date() })
      .where(eq(orders.id, order.id));
    return {
      ok: false,
      error: 'אירעה שגיאת תקשורת מול שרת התשלומים Grow. נסה שוב בעוד רגע.',
    };
  }
}
