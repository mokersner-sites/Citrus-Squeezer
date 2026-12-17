import { asc, eq } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  catalogItems,
  galleryImages,
  inventory,
  siteSettings,
  type SiteSettingsRow,
} from '../db/schema.ts';
import {
  ASSET_IMAGES,
  DEFAULT_HOME_PAGE_CONFIG,
  DEFAULT_VIDEO_HERO_CONFIG,
  PRODUCT_COLORS,
  type GalleryImagePublic,
  type HomeFaqItem,
  type HomeFeatureCard,
  type HomePageConfig,
  type HomeReviewItem,
  type HomeSectionId,
  type HomeSectionItem,
  type HomeVideoItem,
  type ProductColor,
  type ShippingOptionPublic,
  type StorePublicSettings,
  type StorefrontPayload,
  type VideoHeroConfig,
} from '../shared/types.ts';

export interface ServerStoreConfig {
  settings: StorePublicSettings;
  homePage: HomePageConfig;
  grow: {
    apiUrl: string;
    userId: string;
    pageCode: string;
    webhookSecret: string;
    envWebhookSecret: string;
  };
  shipping: {
    pickupEnabled: boolean;
    pickupLabel: string;
    pickupEta: string;
    pickupPrice: number;
    homeEnabled: boolean;
    homeLabel: string;
    homeEta: string;
    homePrice: number;
    provider: string;
    apiUrl: string;
    apiKey: string;
    webhookSecret: string;
    envWebhookSecret: string;
    autoDispatch: boolean;
  };
  siteUrl: string;
  adminPasswordHash: string;
}

export const DEFAULT_PUBLIC_SETTINGS: StorePublicSettings = {
  brandName: 'מלכֶּה',
  heroEyebrow: 'מלכֶּה — יבוא מקצועי ובלעדי מבית ARTEMIS יוון (Greece)',
  heroTitle: 'מסחטת הדרים המקצועית Citrus Squeezer',
  heroSubtitle:
    'עוצמה תעשייתית בגוף אלומיניום יצוק ובפעולה שקטה במיוחד — מותאמת למטבח הביתי, לבתי קפה ולמסעדות שמתעקשים על מיץ סחוט טרי בכל כוס.',
  productName: 'מסחטת הדרים המקצועית Citrus Squeezer',
  invoiceName: 'מסחטת הדרים מקצועית מלכֶּה Citrus Squeezer',
  catalogNumber: 'MLK-CS-1500',
  price: 1999,
  maxQuantity: 5,
  quietBadge: 'עבודה שקטה לבר ולמטבח',
  quietTitle: 'שקט מופתי גם בשעות העומס של בית הקפה',
  quietText:
    'מנוע השראה אסינכרוני 1/6 כ״ס עם הגנה תרמית מובנית וגוף אלומיניום כבד במשקל 6 ק״ג מבטלים רעידות ורעש מיותר — כך שאפשר לסחוט מאות כוסות ביום ממש ליד האורחים בלי להפריע לשיחה.',
  footerText:
    'מלכֶּה — יבוא מקצועי ובלעדי מבית ARTEMIS יוון (Greece). מסחטות הדרים מקצועיות למטבח הביתי ולבתי עסק, אחריות מלאה לשנה על המנוע, שירות לקוחות מהיר ומשלוח חינם עד הבית לכל הארץ.',
  paymentEnabled: true,
};

export const DEFAULT_INVENTORY: Record<ProductColor, number> = {
  orange: 14,
  green: 9,
  wood: 6,
  silver: 0,
};

export const DEFAULT_GALLERY: GalleryImagePublic[] = [
  {
    id: 'default-hero',
    url: ASSET_IMAGES.heroColors,
    mediaType: 'image',
    alt: 'מסחטת הדרים המקצועית Citrus Squeezer בארבעה צבעים — כתום, ירוק, עץ וכסף',
    caption: 'ארבעה גימורים מרהיבים בגוף אלומיניום יצוק',
    isHero: true,
    sortOrder: 0,
  },
  {
    id: 'default-detail',
    url: ASSET_IMAGES.orangeDetail,
    mediaType: 'image',
    alt: 'מסחטת הדרים מלכֶּה בגימור כתום בפעולת סחיטה ישירה לכוס',
    caption: 'פיה מדויקת למזיגה נקייה ישירות לכוס',
    isHero: false,
    sortOrder: 1,
  },
  {
    id: 'default-parts',
    url: ASSET_IMAGES.stainlessParts,
    mediaType: 'image',
    alt: 'חלקי נירוסטה נשלפים: קערה, מוט הנעה, שני קונוסים ומסנן',
    caption: 'חלקי נירוסטה מתפרקים לשטיפה מהירה בשניות',
    isHero: false,
    sortOrder: 2,
  },
  {
    id: 'default-cafe',
    url: ASSET_IMAGES.cafeAction,
    mediaType: 'image',
    alt: 'מסחטת הדרים מקצועית בפעולה שקטה על דלפק בית קפה',
    caption: 'עבודה שקטה במיוחד לבתי קפה, מסעדות וברים',
    isHero: false,
    sortOrder: 3,
  },
];

let defaultsEnsured = false;

/**
 * Lazily ensures initial rows exist in site_settings, inventory, and gallery_images.
 * Safe under concurrent calls (uses onConflictDoNothing). Never called on module load.
 */
export async function ensureInitialStoreRows(): Promise<void> {
  if (defaultsEnsured) return;
  try {
    await db
      .insert(siteSettings)
      .values({ id: 'default' })
      .onConflictDoNothing({ target: siteSettings.id });

    for (const c of PRODUCT_COLORS) {
      await db
        .insert(inventory)
        .values({ color: c.id, stock: DEFAULT_INVENTORY[c.id] })
        .onConflictDoNothing({ target: inventory.color });
    }

    const existingGallery = await db
      .select({ id: galleryImages.id })
      .from(galleryImages)
      .limit(1);

    if (existingGallery.length === 0) {
      await db.insert(galleryImages).values(
        DEFAULT_GALLERY.map((item) => ({
          url: item.url,
          mediaType: item.mediaType,
          alt: item.alt,
          caption: item.caption,
          isHero: item.isHero,
          sortOrder: item.sortOrder,
        })),
      );
    }

    defaultsEnsured = true;
  } catch (error) {
    console.error('Could not seed initial store rows (will fall back gracefully):', error);
  }
}

function getSiteUrl(): string {
  return (
    process.env['SITE_URL']?.trim() ||
    process.env['APP_URL']?.trim() ||
    'http://localhost:3000'
  ).replace(/\/$/, '');
}

const VALID_HOME_SECTIONS: HomeSectionId[] = [
  'hero',
  'details',
  'video',
  'quiet',
  'reviews',
  'order',
  'faq',
];

export function parseHomePageConfig(
  rawJson: string | undefined | null,
  settings: StorePublicSettings,
): HomePageConfig {
  let parsed: Partial<HomePageConfig> = {};
  if (rawJson && typeof rawJson === 'string') {
    try {
      const obj = JSON.parse(rawJson);
      if (obj && typeof obj === 'object') {
        parsed = obj as Partial<HomePageConfig>;
      }
    } catch {
      parsed = {};
    }
  }

  // Merge sections preserving order and guaranteeing all section IDs exist
  const rawSections = Array.isArray(parsed.sections) ? parsed.sections : [];
  const seen = new Set<HomeSectionId>();
  const mergedSections: HomeSectionItem[] = [];
  for (const s of rawSections) {
    if (
      s &&
      typeof s.id === 'string' &&
      VALID_HOME_SECTIONS.includes(s.id as HomeSectionId) &&
      !seen.has(s.id as HomeSectionId)
    ) {
      const def = DEFAULT_HOME_PAGE_CONFIG.sections.find((d) => d.id === s.id)!;
      seen.add(s.id as HomeSectionId);
      mergedSections.push({
        id: s.id as HomeSectionId,
        label: typeof s.label === 'string' && s.label.trim() ? s.label : def.label,
        visible: typeof s.visible === 'boolean' ? s.visible : def.visible,
      });
    }
  }
  for (const def of DEFAULT_HOME_PAGE_CONFIG.sections) {
    if (!seen.has(def.id)) {
      if (def.id === 'video') {
        const detailsIdx = mergedSections.findIndex((s) => s.id === 'details');
        if (detailsIdx !== -1) {
          mergedSections.splice(detailsIdx + 1, 0, { ...def });
        } else {
          mergedSections.push({ ...def });
        }
      } else if (def.id === 'reviews') {
        const orderIdx = mergedSections.findIndex((s) => s.id === 'order');
        if (orderIdx !== -1) {
          mergedSections.splice(orderIdx, 0, { ...def });
        } else {
          mergedSections.push({ ...def });
        }
      } else {
        mergedSections.push({ ...def });
      }
    }
  }

  const rawVh: Partial<VideoHeroConfig> =
    parsed.heroVideoConfig && typeof parsed.heroVideoConfig === 'object'
      ? parsed.heroVideoConfig
      : {};

  const heroVideoConfig = {
    ...DEFAULT_VIDEO_HERO_CONFIG,
    ...DEFAULT_HOME_PAGE_CONFIG.heroVideoConfig,
    headline: settings.heroTitle,
    subheadline: settings.heroSubtitle,
    ...rawVh,
    overlayDarkness:
      typeof rawVh.overlayDarkness === 'number'
        ? Math.max(0, Math.min(80, Math.round(rawVh.overlayDarkness)))
        : DEFAULT_HOME_PAGE_CONFIG.heroVideoConfig.overlayDarkness,
  };

  const features: HomeFeatureCard[] =
    Array.isArray(parsed.features) && parsed.features.length > 0
      ? parsed.features
          .filter(
            (f): f is HomeFeatureCard =>
              Boolean(f) &&
              typeof f.title === 'string' &&
              typeof f.description === 'string',
          )
          .slice(0, 8)
          .map((f, idx) => ({
            id: typeof f.id === 'string' && f.id.trim() ? f.id : `feat-${idx}`,
            title: f.title,
            description: f.description,
          }))
      : DEFAULT_HOME_PAGE_CONFIG.features.map((f) => ({ ...f }));

  const faqs: HomeFaqItem[] =
    Array.isArray(parsed.faqs) && parsed.faqs.length > 0
      ? parsed.faqs
          .filter(
            (f): f is HomeFaqItem =>
              Boolean(f) &&
              typeof f.question === 'string' &&
              typeof f.answer === 'string',
          )
          .slice(0, 16)
          .map((f, idx) => ({
            id: typeof f.id === 'string' && f.id.trim() ? f.id : `faq-${idx}`,
            question: f.question,
            answer: f.answer,
          }))
      : DEFAULT_HOME_PAGE_CONFIG.faqs.map((f) => ({ ...f }));

  const reviews: HomeReviewItem[] =
    Array.isArray(parsed.reviews) && parsed.reviews.length > 0
      ? parsed.reviews
          .filter(
            (r): r is HomeReviewItem =>
              Boolean(r) &&
              typeof r.name === 'string' &&
              typeof r.quote === 'string',
          )
          .slice(0, 16)
          .map((r, idx) => ({
            id: typeof r.id === 'string' && r.id.trim() ? r.id : `rev-${idx}`,
            name: r.name.trim() || 'לקוח מאומת',
            role: typeof r.role === 'string' ? r.role.trim() : '',
            category: r.category === 'business' ? 'business' : 'home',
            rating:
              typeof r.rating === 'number' && Number.isFinite(r.rating)
                ? Math.max(1, Math.min(5, Math.round(r.rating)))
                : 5,
            quote: r.quote.trim(),
            dateLabel:
              typeof r.dateLabel === 'string' && r.dateLabel.trim()
                ? r.dateLabel.trim()
                : 'לאחרונה',
            verified: typeof r.verified === 'boolean' ? r.verified : true,
          }))
      : DEFAULT_HOME_PAGE_CONFIG.reviews.map((r) => ({ ...r }));

  const videos: HomeVideoItem[] = Array.isArray(parsed.videos)
    ? parsed.videos
        .filter(
          (v): v is HomeVideoItem =>
            Boolean(v) && typeof v.url === 'string' && Boolean(v.url.trim()),
        )
        .slice(0, 12)
        .map((v, idx) => ({
          id: typeof v.id === 'string' && v.id.trim() ? v.id : `vid-${idx}`,
          title: typeof v.title === 'string' ? v.title.trim() : '',
          caption: typeof v.caption === 'string' ? v.caption.trim() : '',
          url: v.url.trim(),
          posterUrl: typeof v.posterUrl === 'string' ? v.posterUrl.trim() : '',
          aspectRatio:
            v.aspectRatio === '9:16' ||
            v.aspectRatio === '4:3' ||
            v.aspectRatio === '16:9'
              ? v.aspectRatio
              : '16:9',
          autoplayLoop:
            typeof v.autoplayLoop === 'boolean' ? v.autoplayLoop : true,
          showControls:
            typeof v.showControls === 'boolean' ? v.showControls : false,
        }))
    : DEFAULT_HOME_PAGE_CONFIG.videos.map((v) => ({ ...v }));

  return {
    sections: mergedSections,
    announcementEnabled:
      typeof parsed.announcementEnabled === 'boolean'
        ? parsed.announcementEnabled
        : DEFAULT_HOME_PAGE_CONFIG.announcementEnabled,
    announcementText:
      typeof parsed.announcementText === 'string'
        ? parsed.announcementText
        : DEFAULT_HOME_PAGE_CONFIG.announcementText,
    announcementBg:
      typeof parsed.announcementBg === 'string' &&
      /^#[0-9a-fA-F]{3,8}$/.test(parsed.announcementBg)
        ? parsed.announcementBg
        : DEFAULT_HOME_PAGE_CONFIG.announcementBg,
    headerCtaLabel:
      typeof parsed.headerCtaLabel === 'string' && parsed.headerCtaLabel.trim()
        ? parsed.headerCtaLabel
        : DEFAULT_HOME_PAGE_CONFIG.headerCtaLabel,
    showShareButton:
      typeof parsed.showShareButton === 'boolean'
        ? parsed.showShareButton
        : DEFAULT_HOME_PAGE_CONFIG.showShareButton,
    heroMode:
      parsed.heroMode === 'video' ||
      parsed.heroMode === 'gallery' ||
      parsed.heroMode === 'auto'
        ? parsed.heroMode
        : DEFAULT_HOME_PAGE_CONFIG.heroMode,
    heroVideoUrl:
      typeof parsed.heroVideoUrl === 'string'
        ? parsed.heroVideoUrl
        : DEFAULT_HOME_PAGE_CONFIG.heroVideoUrl,
    heroVideoConfig,
    detailsEyebrow:
      typeof parsed.detailsEyebrow === 'string' && parsed.detailsEyebrow.trim()
        ? parsed.detailsEyebrow
        : DEFAULT_HOME_PAGE_CONFIG.detailsEyebrow,
    detailsTitle:
      typeof parsed.detailsTitle === 'string' && parsed.detailsTitle.trim()
        ? parsed.detailsTitle
        : DEFAULT_HOME_PAGE_CONFIG.detailsTitle,
    features,
    videoEyebrow:
      typeof parsed.videoEyebrow === 'string'
        ? parsed.videoEyebrow.trim()
        : DEFAULT_HOME_PAGE_CONFIG.videoEyebrow,
    videoTitle:
      typeof parsed.videoTitle === 'string'
        ? parsed.videoTitle.trim()
        : DEFAULT_HOME_PAGE_CONFIG.videoTitle,
    videoSubtitle:
      typeof parsed.videoSubtitle === 'string'
        ? parsed.videoSubtitle.trim()
        : DEFAULT_HOME_PAGE_CONFIG.videoSubtitle,
    videos,
    quietImageUrl:
      typeof parsed.quietImageUrl === 'string' && parsed.quietImageUrl.trim()
        ? parsed.quietImageUrl
        : DEFAULT_HOME_PAGE_CONFIG.quietImageUrl,
    reviewsEyebrow:
      typeof parsed.reviewsEyebrow === 'string' && parsed.reviewsEyebrow.trim()
        ? parsed.reviewsEyebrow
        : DEFAULT_HOME_PAGE_CONFIG.reviewsEyebrow,
    reviewsTitle:
      typeof parsed.reviewsTitle === 'string' && parsed.reviewsTitle.trim()
        ? parsed.reviewsTitle
        : DEFAULT_HOME_PAGE_CONFIG.reviewsTitle,
    reviewsSubtitle:
      typeof parsed.reviewsSubtitle === 'string' && parsed.reviewsSubtitle.trim()
        ? parsed.reviewsSubtitle
        : DEFAULT_HOME_PAGE_CONFIG.reviewsSubtitle,
    reviews,
    faqEyebrow:
      typeof parsed.faqEyebrow === 'string' && parsed.faqEyebrow.trim()
        ? parsed.faqEyebrow
        : DEFAULT_HOME_PAGE_CONFIG.faqEyebrow,
    faqTitle:
      typeof parsed.faqTitle === 'string' && parsed.faqTitle.trim()
        ? parsed.faqTitle
        : DEFAULT_HOME_PAGE_CONFIG.faqTitle,
    faqs,
  };
}

function mapRowToServerConfig(row?: SiteSettingsRow): ServerStoreConfig {
  const settings: StorePublicSettings = row
    ? {
        brandName: row.brandName,
        heroEyebrow: row.heroEyebrow,
        heroTitle: row.heroTitle,
        heroSubtitle: row.heroSubtitle,
        productName: row.productName,
        invoiceName: row.invoiceName,
        catalogNumber: row.catalogNumber,
        price: row.price,
        maxQuantity: row.maxQuantity,
        quietBadge: row.quietBadge,
        quietTitle: row.quietTitle,
        quietText: row.quietText,
        footerText: row.footerText,
        paymentEnabled: row.paymentEnabled,
      }
    : { ...DEFAULT_PUBLIC_SETTINGS };

  const growApiUrl =
    row?.growApiUrl?.trim() ||
    process.env['GROW_API_URL']?.trim() ||
    'https://sandbox.meshulam.co.il';
  const growUserId =
    row?.growUserId?.trim() || process.env['GROW_USER_ID']?.trim() || '';
  const growPageCode =
    row?.growPageCode?.trim() || process.env['GROW_PAGE_CODE']?.trim() || '';
  const growWebhookSecret =
    row?.growWebhookSecret?.trim() ||
    process.env['GROW_WEBHOOK_SECRET']?.trim() ||
    '';

  const shippingApiUrl =
    row?.shippingApiUrl?.trim() || process.env['SHIPPING_API_URL']?.trim() || '';
  const shippingApiKey =
    row?.shippingApiKey?.trim() || process.env['SHIPPING_API_KEY']?.trim() || '';
  const shippingWebhookSecret =
    row?.shippingWebhookSecret?.trim() ||
    process.env['SHIPPING_WEBHOOK_SECRET']?.trim() ||
    '';

  return {
    settings,
    homePage: parseHomePageConfig(row?.homePageJson, settings),
    grow: {
      apiUrl: growApiUrl.replace(/\/$/, ''),
      userId: growUserId,
      pageCode: growPageCode,
      webhookSecret: growWebhookSecret,
      envWebhookSecret: process.env['GROW_WEBHOOK_SECRET']?.trim() || '',
    },
    shipping: {
      pickupEnabled: row?.pickupEnabled ?? false,
      pickupLabel: row?.pickupLabel ?? 'נקודת חלוקה — דואר ישראל',
      pickupEta: row?.pickupEta ?? '3–6 ימי עסקים',
      pickupPrice: row?.pickupPrice ?? 25,
      homeEnabled: row?.homeEnabled ?? true,
      homeLabel: row?.homeLabel ?? 'שליח עד הבית — חינם',
      homeEta: row?.homeEta ?? '2–4 ימי עסקים',
      homePrice: row?.homePrice ?? 0,
      provider: row?.shippingProvider ?? 'israel_post',
      apiUrl: shippingApiUrl,
      apiKey: shippingApiKey,
      webhookSecret: shippingWebhookSecret,
      envWebhookSecret: process.env['SHIPPING_WEBHOOK_SECRET']?.trim() || '',
      autoDispatch: row?.shippingAutoDispatch ?? false,
    },
    siteUrl: getSiteUrl(),
    adminPasswordHash: row?.adminPasswordHash ?? '',
  };
}

/**
 * Server-only configuration loader merging site_settings with process.env fallbacks.
 * Never expose this return object directly to public clients.
 */
export async function getServerStoreConfig(): Promise<ServerStoreConfig> {
  try {
    await ensureInitialStoreRows();
    const rows = await db
      .select()
      .from(siteSettings)
      .where(eq(siteSettings.id, 'default'))
      .limit(1);
    return mapRowToServerConfig(rows[0]);
  } catch (error) {
    console.error('Failed loading site_settings from DB, using defaults:', error);
    return mapRowToServerConfig(undefined);
  }
}

export function buildActiveShippingOptions(
  config: ServerStoreConfig,
): ShippingOptionPublic[] {
  const list: ShippingOptionPublic[] = [];
  if (config.shipping.homeEnabled) {
    list.push({
      id: 'post_home',
      label: config.shipping.homeLabel,
      eta: config.shipping.homeEta,
      price: config.shipping.homePrice,
    });
  }
  if (config.shipping.pickupEnabled) {
    list.push({
      id: 'post_pickup',
      label: config.shipping.pickupLabel,
      eta: config.shipping.pickupEta,
      price: config.shipping.pickupPrice,
    });
  }
  if (list.length === 0) {
    list.push({
      id: 'post_home',
      label: config.shipping.homeLabel,
      eta: config.shipping.homeEta,
      price: config.shipping.homePrice,
    });
  }
  return list;
}

/**
 * Loads live public storefront data (settings, inventory, shipping rates, gallery)
 * from PostgreSQL with graceful fallback defaults. Strips all secrets.
 */
export async function getPublicStorefrontData(): Promise<StorefrontPayload> {
  const config = await getServerStoreConfig();
  const inv: Record<ProductColor, number> = { ...DEFAULT_INVENTORY };
  let gallery: GalleryImagePublic[] = [...DEFAULT_GALLERY];

  let demoVideoUrl: string | undefined;

  try {
    const invRows = await db.select().from(inventory);
    if (invRows.length > 0) {
      for (const row of invRows) {
        if (
          row.color === 'orange' ||
          row.color === 'green' ||
          row.color === 'wood' ||
          row.color === 'silver'
        ) {
          inv[row.color] = Math.max(0, row.stock);
        }
      }
    }

    const galleryRows = await db
      .select()
      .from(galleryImages)
      .orderBy(asc(galleryImages.sortOrder), asc(galleryImages.createdAt));

    if (galleryRows.length > 0) {
      gallery = galleryRows.map((g) => ({
        id: g.id,
        url: g.url,
        mediaType: g.mediaType === 'video' ? 'video' : 'image',
        alt: g.alt,
        caption: g.caption,
        isHero: g.isHero,
        sortOrder: g.sortOrder,
      }));
    }

    demoVideoUrl = gallery.find((g) => g.mediaType === 'video')?.url;

    if (!demoVideoUrl) {
      const itemRows = await db
        .select({ mediaJson: catalogItems.mediaJson })
        .from(catalogItems)
        .orderBy(asc(catalogItems.createdAt));

      for (const item of itemRows) {
        try {
          const parsed = JSON.parse(item.mediaJson) as Array<{
            url?: string;
            mediaType?: string;
            isPrimary?: boolean;
          }>;
          if (!Array.isArray(parsed)) continue;
          const primaryVideo = parsed.find(
            (m) => m?.mediaType === 'video' && m.isPrimary && typeof m.url === 'string' && m.url.trim(),
          );
          const anyVideo = parsed.find(
            (m) => m?.mediaType === 'video' && typeof m.url === 'string' && m.url.trim(),
          );
          const match = primaryVideo ?? anyVideo;
          if (match?.url) {
            demoVideoUrl = match.url.trim();
            break;
          }
        } catch {
          // Ignore malformed mediaJson rows
        }
      }
    }
  } catch (error) {
    console.error('Failed loading live storefront tables, serving fallback defaults:', error);
  }

  return {
    settings: config.settings,
    inventory: inv,
    shippingOptions: buildActiveShippingOptions(config),
    gallery,
    ...(demoVideoUrl ? { demoVideoUrl } : {}),
    homePage: config.homePage,
  };
}
