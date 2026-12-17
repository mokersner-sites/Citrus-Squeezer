import { desc, eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../db/index.ts';
import {
  catalogItems,
  inventory,
  productPages,
  sellPages,
  type CatalogItemRow,
  type ProductPageRow,
  type SellPageRow,
} from '../db/schema.ts';
import {
  ASSET_IMAGES,
  DEFAULT_PAGE_BLOCKS,
  DEFAULT_VIDEO_HERO_CONFIG,
  ORIGINAL_TEMPLATE_PRODUCT_SLUG,
  ORIGINAL_TEMPLATE_SELL_SLUG,
  type AdminCatalogPayload,
  type CatalogItem,
  type CatalogItemStatus,
  type CatalogMediaItem,
  type CatalogVariant,
  type PageBlockConfig,
  type PageThemeLayout,
  type ProductPageConfig,
  type SellPageConfig,
  type SellPageStatus,
  type SellPageTemplateId,
  type SellPageTestimonial,
  type VariantOptionGroup,
  type VideoHeroConfig,
} from '../shared/types.ts';
import {
  UUID_REGEX,
  validateGalleryMediaUrl,
  validateSafeHttpsUrl,
} from './security.ts';

const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const HEX_COLOR_REGEX = /^#[0-9a-fA-F]{6}$/;

function safeJsonParse<T>(raw: string, fallback: T): T {
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function mapCatalogItemRow(row: CatalogItemRow): CatalogItem {
  return {
    id: row.id,
    title: row.title,
    sku: row.sku,
    category: row.category,
    tags: safeJsonParse<string[]>(row.tagsJson, []),
    brand: row.brand,
    status: (row.status as CatalogItemStatus) || 'active',
    description: row.description,
    media: safeJsonParse<CatalogMediaItem[]>(row.mediaJson, []),
    price: row.price,
    compareAtPrice: row.compareAtPrice ?? null,
    costPerItem: row.costPerItem,
    taxable: row.taxable,
    stock: row.stock,
    lowStockThreshold: row.lowStockThreshold,
    trackQuantity: row.trackQuantity,
    allowBackorders: row.allowBackorders,
    weightKg: row.weightKg,
    lengthCm: row.lengthCm,
    widthCm: row.widthCm,
    heightCm: row.heightCm,
    options: safeJsonParse<VariantOptionGroup[]>(row.optionsJson, []),
    variants: safeJsonParse<CatalogVariant[]>(row.variantsJson, []),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function mapProductPageRow(row: ProductPageRow): ProductPageConfig {
  return {
    id: row.id,
    itemId: row.itemId ?? null,
    slug: row.slug,
    title: row.title,
    seoTitle: row.seoTitle,
    seoDescription: row.seoDescription,
    themeLayout: (row.themeLayout as PageThemeLayout) || 'editorial',
    blocks: safeJsonParse<PageBlockConfig[]>(row.blocksJson, DEFAULT_PAGE_BLOCKS),
    status: row.status === 'draft' ? 'draft' : 'published',
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function mergeVideoHeroConfig(
  raw: Partial<VideoHeroConfig> | null | undefined,
  fallbackShowControls = false,
): VideoHeroConfig {
  const base = DEFAULT_VIDEO_HERO_CONFIG;
  return {
    heroBackgroundMode:
      typeof raw?.heroBackgroundMode === 'boolean'
        ? raw.heroBackgroundMode
        : base.heroBackgroundMode,
    autoplayChromeless:
      typeof raw?.autoplayChromeless === 'boolean'
        ? raw.autoplayChromeless
        : base.autoplayChromeless,
    showControls:
      typeof raw?.showControls === 'boolean'
        ? raw.showControls
        : fallbackShowControls,
    showOverlayText:
      typeof raw?.showOverlayText === 'boolean'
        ? raw.showOverlayText
        : base.showOverlayText,
    posterUrl: typeof raw?.posterUrl === 'string' ? raw.posterUrl : '',
    headline: typeof raw?.headline === 'string' ? raw.headline : base.headline,
    subheadline:
      typeof raw?.subheadline === 'string' ? raw.subheadline : base.subheadline,
    ctaLabel: typeof raw?.ctaLabel === 'string' ? raw.ctaLabel : base.ctaLabel,
    ctaHref: typeof raw?.ctaHref === 'string' && raw.ctaHref ? raw.ctaHref : '#sell-checkout',
    ctaColor:
      typeof raw?.ctaColor === 'string' && HEX_COLOR_REGEX.test(raw.ctaColor)
        ? raw.ctaColor
        : base.ctaColor,
    overlayDarkness:
      typeof raw?.overlayDarkness === 'number' && Number.isFinite(raw.overlayDarkness)
        ? Math.max(0, Math.min(80, Math.round(raw.overlayDarkness)))
        : base.overlayDarkness,
    alignment:
      raw?.alignment === 'center' || raw?.alignment === 'end'
        ? raw.alignment
        : 'start',
    height:
      raw?.height === 'large' || raw?.height === 'compact'
        ? raw.height
        : 'full',
  };
}

export function mapSellPageRow(row: SellPageRow): SellPageConfig {
  const parsedHero = safeJsonParse<Partial<VideoHeroConfig>>(
    row.videoHeroJson || '{}',
    {},
  );
  return {
    id: row.id,
    slug: row.slug,
    template: (row.template as SellPageTemplateId) || 'spotlight',
    linkedItemIds: safeJsonParse<string[]>(row.linkedItemIdsJson, []),
    headline: row.headline,
    subheadline: row.subheadline,
    description: row.description,
    ctaText: row.ctaText,
    ctaColor: row.ctaColor,
    countdownEnabled: row.countdownEnabled,
    countdownTarget: row.countdownTarget,
    scarcityEnabled: row.scarcityEnabled,
    promoCode: row.promoCode,
    promoDiscountPercent: row.promoDiscountPercent,
    testimonials: safeJsonParse<SellPageTestimonial[]>(row.testimonialsJson, []),
    checkoutMode: row.checkoutMode === 'cart' ? 'cart' : 'direct',
    orderBumpItemId: row.orderBumpItemId ?? null,
    videoUrl: row.videoUrl ?? '',
    videoShowControls: Boolean(row.videoShowControls),
    videoHero: mergeVideoHeroConfig(parsedHero, Boolean(row.videoShowControls)),
    status: (row.status as SellPageStatus) || 'live',
    scheduledAt: row.scheduledAt,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

let catalogSeeded = false;

export async function ensureInitialCatalogRows(): Promise<void> {
  if (catalogSeeded) return;
  try {
    const existing = await db
      .select({ id: catalogItems.id })
      .from(catalogItems)
      .limit(1);

    if (existing.length === 0) {
      const invRows = await db.select().from(inventory);
      const stockMap: Record<string, number> = {
        orange: 14,
        green: 9,
        wood: 6,
        silver: 11,
      };
      for (const r of invRows) {
        stockMap[r.color] = r.stock;
      }
      const totalCitrusStock =
        stockMap.orange + stockMap.green + stockMap.wood + stockMap.silver;

      const flagshipVariants: CatalogVariant[] = [
        {
          id: 'var-orange',
          title: 'כתום',
          combination: { צבע: 'כתום' },
          price: 1999,
          sku: 'MLK-CS-1500-ORG',
          stock: stockMap.orange,
        },
        {
          id: 'var-green',
          title: 'ירוק',
          combination: { צבע: 'ירוק' },
          price: 1999,
          sku: 'MLK-CS-1500-GRN',
          stock: stockMap.green,
        },
        {
          id: 'var-wood',
          title: 'עץ',
          combination: { צבע: 'עץ' },
          price: 1999,
          sku: 'MLK-CS-1500-WOD',
          stock: stockMap.wood,
        },
        {
          id: 'var-silver',
          title: 'כסף',
          combination: { צבע: 'כסף' },
          price: 1999,
          sku: 'MLK-CS-1500-SLV',
          stock: stockMap.silver,
        },
      ];

      const flagshipMedia: CatalogMediaItem[] = [
        {
          id: 'm-1',
          url: ASSET_IMAGES.heroColors,
          mediaType: 'image',
          alt: 'מסחטת הדרים המקצועית Citrus Squeezer בארבעה צבעים',
          isPrimary: true,
        },
        {
          id: 'm-2',
          url: ASSET_IMAGES.orangeDetail,
          mediaType: 'image',
          alt: 'מסחטת הדרים מלכה בגימור כתום בפעולת סחיטה',
          isPrimary: false,
        },
        {
          id: 'm-3',
          url: ASSET_IMAGES.cafeAction,
          mediaType: 'image',
          alt: 'מסחטת הדרים מקצועית על דלפק בית קפה',
          isPrimary: false,
        },
      ];

      const insertedFlagship = await db
        .insert(catalogItems)
        .values({
          title: 'מסחטת הדרים המקצועית Citrus Squeezer',
          sku: 'MLK-CS-1500',
          category: 'מסחטות הדרים',
          tagsJson: JSON.stringify(['מקצועי', 'בתי קפה', 'תקן CE', 'רב-מכר']),
          brand: 'מלכה',
          status: 'active',
          description:
            'מסחטת הדרים חשמלית תעשייתית בגוף אלומיניום יצוק עם מנוע השראה שקט 1/6 כ״ס (1500 סל״ד), קערה ומוט נירוסטה ושני קונוסים נשלפים.',
          mediaJson: JSON.stringify(flagshipMedia),
          price: 1999,
          compareAtPrice: 2290,
          costPerItem: 1120,
          taxable: true,
          stock: totalCitrusStock,
          lowStockThreshold: 5,
          trackQuantity: true,
          allowBackorders: false,
          weightKg: '6',
          lengthCm: '36',
          widthCm: '20',
          heightCm: '26',
          optionsJson: JSON.stringify([
            { name: 'צבע', values: ['כתום', 'ירוק', 'עץ', 'כסף'] },
          ]),
          variantsJson: JSON.stringify(flagshipVariants),
        })
        .onConflictDoNothing({ target: catalogItems.sku })
        .returning();

      await db
        .insert(catalogItems)
        .values({
          title: 'סט קונוסים, קערה ומסנן נירוסטה מקורי',
          sku: 'MLK-KIT-200',
          category: 'חלקי חילוף ואביזרים',
          tagsJson: JSON.stringify(['נירוסטה', 'חלקי חילוף', 'תוספת מומלצת']),
          brand: 'מלכה',
          status: 'active',
          description:
            'ערכת חילוף מקורית הכוללת קערת נירוסטה מוברשת, שני קונוסים (לימונים ותפוזים/אשכוליות) ומסנן פלסטיק קשיח להחלפה מהירה בעומסי עבודה.',
          mediaJson: JSON.stringify([
            {
              id: 'm-kit-1',
              url: ASSET_IMAGES.stainlessParts,
              mediaType: 'image',
              alt: 'סט חלקי נירוסטה וקונוסים מקורי למסחטת הדרים מלכה',
              isPrimary: true,
            },
          ]),
          price: 249,
          compareAtPrice: 299,
          costPerItem: 95,
          taxable: true,
          stock: 28,
          lowStockThreshold: 5,
          trackQuantity: true,
          allowBackorders: false,
          weightKg: '1.1',
          lengthCm: '24',
          widthCm: '24',
          heightCm: '18',
          optionsJson: JSON.stringify([]),
          variantsJson: JSON.stringify([]),
        })
        .onConflictDoNothing({ target: catalogItems.sku });

      if (insertedFlagship[0]) {
        await db
          .insert(productPages)
          .values({
            itemId: insertedFlagship[0].id,
            slug: 'citrus-squeezer',
            title: 'מסחטת הדרים המקצועית Citrus Squeezer',
            seoTitle: 'מסחטת הדרים מקצועית Citrus Squeezer | מלכה',
            seoDescription:
              'מסחטת הדרים מקצועית 1/6 כ״ס שקטה במיוחד בגוף אלומיניום יצוק עם קערת נירוסטה. זמינה בארבעה צבעים עם משלוח מהיר לכל הארץ.',
            themeLayout: 'original_storefront',
            blocksJson: JSON.stringify(DEFAULT_PAGE_BLOCKS),
            status: 'published',
          })
          .onConflictDoNothing({ target: productPages.slug });
      }
    }

    // Always ensure the Original Storefront Template is saved and preserved
    // in both Admin Product Pages and Admin Sell Pages.
    const allCatalogRows = await db.select().from(catalogItems);
    const flagshipItem =
      allCatalogRows.find((r) => r.sku === 'MLK-CS-1500') ??
      allCatalogRows[0] ??
      null;
    const kitItem =
      allCatalogRows.find((r) => r.sku === 'MLK-KIT-200') ?? null;

    if (flagshipItem) {
      await db
        .insert(productPages)
        .values({
          itemId: flagshipItem.id,
          slug: ORIGINAL_TEMPLATE_PRODUCT_SLUG,
          title: 'תבנית החנות המקורית — מסחטת הדרים מלכה',
          seoTitle: 'מלכה — מסחטת הדרים המקצועית Citrus Squeezer',
          seoDescription:
            'תבנית החנות המקורית של מסחטת ההדרים המקצועית Citrus Squeezer מבית מלכה — מנוע 1/6 כ״ס שקט (1500 סל״ד), גוף אלומיניום יצוק, קערה ומוט נירוסטה ותקן CE.',
          themeLayout: 'original_storefront',
          blocksJson: JSON.stringify(DEFAULT_PAGE_BLOCKS),
          status: 'published',
        })
        .onConflictDoNothing({ target: productPages.slug });

      await db
        .insert(sellPages)
        .values({
          slug: ORIGINAL_TEMPLATE_SELL_SLUG,
          template: 'original_storefront',
          linkedItemIdsJson: JSON.stringify([flagshipItem.id]),
          headline: 'מסחטת הדרים המקצועית Citrus Squeezer',
          subheadline:
            'עוצמה תעשייתית בגוף אלומיניום יצוק ובפעולה שקטה במיוחד — מנוע 1/6 כ״ס (1500 סל״ד), קערה ומוט נירוסטה, תקן CE ומשלוח מהיר לכל הארץ.',
          description:
            '## בנויה לעבוד קשה — מתוכננת להישאר שקטה ונקייה\n- **מנוע 1/6 כ״ס שקט (1500 סל״ד)** עם הגנה תרמית מובנית לעבודה רציפה ובטוחה\n- **גוף אלומיניום יצוק עמיד במיוחד** במשקל נטו 6 ק״ג ליציבות מלאה על הדלפק\n- **קערה ומוט נירוסטה נשלפים** לניקוי מהיר תחת הברז בשניות ללא כלים\n- **שני קונוסים בגדלים שונים + מסנן** ללימונים, תפוזים, רימונים ואשכוליות\n## מפרט טכני מלא\n- מתח 220/230V · 50/60Hz, מתג הפעלה מוגן מים, כבל מוארק ותקני CE / EMC / LVD\n- מידות: 36×20×26 ס״מ · זמינה בארבעה גימורים: כתום, ירוק, עץ וכסף',
          ctaText: `להזמנה · ₪${flagshipItem.price.toLocaleString('he-IL')}`,
          ctaColor: '#E8742A',
          countdownEnabled: false,
          countdownTarget: '',
          scarcityEnabled: true,
          promoCode: '',
          promoDiscountPercent: 0,
          testimonialsJson: JSON.stringify([
            {
              id: 'orig-t-1',
              name: 'יואב לוי',
              role: 'בעלים, קפה רוטשילד',
              quote:
                'מכונה שקטה בצורה מפתיעה. סוחטת עשרות כוסות בבוקר בלי להתחמם ובלי להפריע לשיחה בדלפק.',
              rating: 5,
            },
            {
              id: 'orig-t-2',
              name: 'מיכל אברהם',
              role: 'מטבח ביתי, רעננה',
              quote:
                'הניקוי לוקח דקה בזכות הקערה והקונוסים הנשלפים. איכות בנייה שמרגישים מיד ביד.',
              rating: 5,
            },
            {
              id: 'orig-t-3',
              name: 'עומר שפירא',
              role: 'מסעדת השוק, ירושלים',
              quote:
                'שירות מהיר, חשבונית מסודרת ומשלוח מדויק. עובדת ללא הפסקה כבר חודשים.',
              rating: 5,
            },
          ]),
          checkoutMode: 'direct',
          orderBumpItemId: kitItem?.id ?? null,
          status: 'live',
          scheduledAt: '',
        })
        .onConflictDoNothing({ target: sellPages.slug });
    }

    catalogSeeded = true;
  } catch (error) {
    console.error('Could not seed initial catalog rows:', error);
  }
}

export async function getAdminCatalogPayload(): Promise<AdminCatalogPayload> {
  await ensureInitialCatalogRows();
  const [itemRows, pageRows, sellRows] = await Promise.all([
    db.select().from(catalogItems).orderBy(desc(catalogItems.createdAt)),
    db.select().from(productPages).orderBy(desc(productPages.updatedAt)),
    db.select().from(sellPages).orderBy(desc(sellPages.updatedAt)),
  ]);

  return {
    items: itemRows.map(mapCatalogItemRow),
    productPages: pageRows.map(mapProductPageRow),
    sellPages: sellRows.map(mapSellPageRow),
  };
}

export const catalogItemSchema = z.object({
  title: z.string().trim().min(2, 'יש להזין שם מוצר').max(160),
  sku: z.string().trim().min(2, 'יש להזין מק״ט (SKU)').max(60),
  category: z.string().trim().min(1).max(80).default('מסחטות הדרים'),
  tags: z.array(z.string().trim().min(1).max(40)).max(20).default([]),
  brand: z.string().trim().min(1).max(80).default('מלכה'),
  status: z.enum(['active', 'draft', 'archived']).default('active'),
  description: z.string().trim().max(3000).default(''),
  media: z
    .array(
      z.object({
        id: z.string().min(1).max(80),
        url: z.string().trim().min(1),
        mediaType: z.enum(['image', 'video']).default('image'),
        alt: z.string().trim().max(200).default(''),
        isPrimary: z.boolean().default(false),
      }),
    )
    .max(20)
    .default([]),
  price: z.coerce.number().int().min(1, 'מחיר רגיל חייב להיות גדול מ-0').max(999999),
  compareAtPrice: z
    .union([z.coerce.number().int().min(0).max(999999), z.null()])
    .optional()
    .default(null),
  costPerItem: z.coerce.number().int().min(0).max(999999).default(0),
  taxable: z.boolean().default(true),
  stock: z.coerce.number().int().min(0).max(99999).default(0),
  lowStockThreshold: z.coerce.number().int().min(0).max(9999).default(3),
  trackQuantity: z.boolean().default(true),
  allowBackorders: z.boolean().default(false),
  weightKg: z.string().trim().max(20).default(''),
  lengthCm: z.string().trim().max(20).default(''),
  widthCm: z.string().trim().max(20).default(''),
  heightCm: z.string().trim().max(20).default(''),
  options: z
    .array(
      z.object({
        name: z.string().trim().min(1).max(50),
        values: z.array(z.string().trim().min(1).max(50)).max(20),
      }),
    )
    .max(5)
    .default([]),
  variants: z
    .array(
      z.object({
        id: z.string().min(1).max(80),
        title: z.string().trim().min(1).max(120),
        combination: z.record(z.string(), z.string()),
        price: z.coerce.number().int().min(0).max(999999),
        sku: z.string().trim().min(1).max(80),
        stock: z.coerce.number().int().min(0).max(99999),
      }),
    )
    .max(100)
    .default([]),
});

export function sanitizeCatalogMedia(
  media: z.infer<typeof catalogItemSchema>['media'],
): CatalogMediaItem[] | null {
  const clean: CatalogMediaItem[] = [];
  for (const item of media) {
    const safeUrl = validateGalleryMediaUrl(item.url, item.mediaType);
    if (!safeUrl) return null;
    clean.push({
      id: item.id,
      url: safeUrl,
      mediaType: item.mediaType,
      alt: item.alt,
      isPrimary: item.isPrimary,
    });
  }
  if (clean.length > 0 && !clean.some((m) => m.isPrimary)) {
    clean[0].isPrimary = true;
  }
  return clean;
}

function sanitizeCtaHref(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '#order';
  if (/^#[A-Za-z0-9_-]{1,80}$/.test(trimmed)) return trimmed;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//') && !/[\s<>'"]/.test(trimmed)) {
    return trimmed;
  }
  const safeHttps = validateSafeHttpsUrl(trimmed);
  return safeHttps ? safeHttps.toString() : '#order';
}

const videoHeroSchema = z.object({
  heroBackgroundMode: z.boolean().default(true),
  autoplayChromeless: z.boolean().default(true),
  showControls: z.boolean().default(false),
  showOverlayText: z.boolean().default(true),
  posterUrl: z
    .string()
    .trim()
    .max(1_300_000)
    .optional()
    .default('')
    .transform((val) => {
      if (!val) return '';
      return validateGalleryMediaUrl(val, 'image') ?? '';
    }),
  headline: z.string().trim().max(200).default(DEFAULT_VIDEO_HERO_CONFIG.headline),
  subheadline: z.string().trim().max(400).default(DEFAULT_VIDEO_HERO_CONFIG.subheadline),
  ctaLabel: z.string().trim().max(80).default(DEFAULT_VIDEO_HERO_CONFIG.ctaLabel),
  ctaHref: z
    .string()
    .trim()
    .max(300)
    .default('#order')
    .transform(sanitizeCtaHref),
  ctaColor: z
    .string()
    .trim()
    .refine((c) => HEX_COLOR_REGEX.test(c), 'צבע כפתור לא תקין')
    .default('#E8742A'),
  overlayDarkness: z.coerce.number().int().min(0).max(80).default(50),
  alignment: z.enum(['start', 'center', 'end']).default('start'),
  height: z.enum(['full', 'large', 'compact']).default('full'),
});

export const productPageSchema = z.object({
  itemId: z.string().uuid().nullable().optional().default(null),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .min(2, 'יש להזין כתובת URL (Slug)')
    .max(80)
    .refine(
      (s) => SLUG_REGEX.test(s),
      'כתובת Slug יכולה להכיל אותיות באנגלית קטנות, מספרים ומקפים בלבד',
    ),
  title: z.string().trim().min(2, 'יש להזין כותרת דף').max(160),
  seoTitle: z.string().trim().max(120).default(''),
  seoDescription: z.string().trim().max(320).default(''),
  themeLayout: z
    .enum([
      'original_storefront',
      'editorial',
      'classic',
      'minimal',
      'showcase',
    ])
    .default('original_storefront'),
  blocks: z
    .array(
      z.object({
        id: z.string().min(1).max(60),
        type: z.enum([
          'hero',
          'video',
          'details',
          'gallery',
          'reviews',
          'faq',
          'related',
        ]),
        label: z.string().trim().min(1).max(100),
        visible: z.boolean(),
        videoUrl: z
          .string()
          .trim()
          .max(1000)
          .optional()
          .transform((val) => {
            if (!val) return '';
            return validateGalleryMediaUrl(val, 'video') ?? '';
          }),
        showControls: z.boolean().optional().default(false),
        videoHero: videoHeroSchema.optional(),
      }),
    )
    .min(1)
    .max(12),
  status: z.enum(['draft', 'published']).default('published'),
});

export const sellPageSchema = z.object({
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .min(2, 'יש להזין כתובת URL (Slug)')
    .max(80)
    .refine(
      (s) => SLUG_REGEX.test(s),
      'כתובת Slug יכולה להכיל אותיות באנגלית קטנות, מספרים ומקפים בלבד',
    ),
  template: z
    .enum([
      'original_storefront',
      'spotlight',
      'flash_sale',
      'bundle',
      'preorder',
    ])
    .default('original_storefront'),
  linkedItemIds: z
    .array(z.string().uuid())
    .min(1, 'יש לקשר לפחות מוצר אחד מהמלאי')
    .max(10),
  headline: z.string().trim().min(2, 'יש להזין כותרת ראשית').max(200),
  subheadline: z.string().trim().max(400).default(''),
  description: z.string().trim().max(5000).default(''),
  ctaText: z.string().trim().min(2, 'יש להזין טקסט לכפתור הפעולה').max(80),
  ctaColor: z
    .string()
    .trim()
    .refine((c) => HEX_COLOR_REGEX.test(c), 'צבע כפתור לא תקין')
    .default('#E8742A'),
  countdownEnabled: z.boolean().default(false),
  countdownTarget: z.string().trim().max(40).default(''),
  scarcityEnabled: z.boolean().default(true),
  promoCode: z.string().trim().toUpperCase().max(30).default(''),
  promoDiscountPercent: z.coerce.number().int().min(0).max(90).default(0),
  testimonials: z
    .array(
      z.object({
        id: z.string().min(1).max(60),
        name: z.string().trim().min(1).max(80),
        role: z.string().trim().max(80).default(''),
        quote: z.string().trim().min(2).max(500),
        rating: z.coerce.number().int().min(1).max(5).default(5),
      }),
    )
    .max(12)
    .default([]),
  checkoutMode: z.enum(['direct', 'cart']).default('direct'),
  orderBumpItemId: z
    .string()
    .nullable()
    .optional()
    .transform((v) => (v && UUID_REGEX.test(v) ? v : null)),
  videoUrl: z
    .string()
    .trim()
    .max(1000)
    .optional()
    .default('')
    .transform((val) => {
      if (!val) return '';
      return validateGalleryMediaUrl(val, 'video') ?? '';
    }),
  videoShowControls: z.boolean().optional().default(false),
  videoHero: videoHeroSchema.optional(),
  status: z.enum(['live', 'unlisted', 'scheduled']).default('live'),
  scheduledAt: z.string().trim().max(40).default(''),
});

export async function getPublicProductPageBySlug(
  slug: string,
  allowDraft: boolean,
) {
  await ensureInitialCatalogRows();
  const normalizedSlug = slug.trim().toLowerCase();
  if (!SLUG_REGEX.test(normalizedSlug)) return null;

  const pageRows = await db
    .select()
    .from(productPages)
    .where(eq(productPages.slug, normalizedSlug))
    .limit(1);

  const pageRow = pageRows[0];
  if (!pageRow) return null;
  if (pageRow.status !== 'published' && !allowDraft) return null;

  const page = mapProductPageRow(pageRow);
  const allItems = (
    await db.select().from(catalogItems).orderBy(desc(catalogItems.createdAt))
  ).map(mapCatalogItemRow);

  const item =
    (page.itemId ? allItems.find((i) => i.id === page.itemId) : allItems[0]) ??
    null;
  const related = allItems
    .filter((i) => i.status === 'active' && i.id !== item?.id)
    .slice(0, 4);

  return { page, item, related };
}

export async function getPublicSellPageBySlug(
  slug: string,
  allowScheduled: boolean,
) {
  await ensureInitialCatalogRows();
  const normalizedSlug = slug.trim().toLowerCase();
  if (!SLUG_REGEX.test(normalizedSlug)) return null;

  const rows = await db
    .select()
    .from(sellPages)
    .where(eq(sellPages.slug, normalizedSlug))
    .limit(1);

  const row = rows[0];
  if (!row) return null;

  const page = mapSellPageRow(row);
  if (page.status === 'scheduled' && !allowScheduled) {
    const targetMs = page.scheduledAt ? Date.parse(page.scheduledAt) : NaN;
    if (Number.isNaN(targetMs) || targetMs > Date.now()) {
      return null;
    }
  }

  const allItems = (await db.select().from(catalogItems)).map(mapCatalogItemRow);
  const itemById = new Map(allItems.map((i) => [i.id, i]));
  const items = page.linkedItemIds
    .map((id) => itemById.get(id))
    .filter((i): i is CatalogItem => Boolean(i));

  const orderBumpItem = page.orderBumpItemId
    ? (itemById.get(page.orderBumpItemId) ?? null)
    : null;

  return { page, items, orderBumpItem };
}
