import {
  boolean,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  role: text('role').notNull().default('customer'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const orders = pgTable('orders', {
  id: uuid('id').defaultRandom().primaryKey(),
  orderNumber: serial('order_number').notNull(),
  status: text('status').notNull().default('pending'), // pending | paid | shipped | cancelled
  fullName: text('full_name').notNull(),
  phone: text('phone').notNull(),
  email: text('email').notNull(),
  city: text('city').notNull(),
  street: text('street').notNull(),
  houseNumber: text('house_number').notNull(),
  apartment: text('apartment'),
  zip: text('zip'),
  notes: text('notes'),
  quantity: integer('quantity').notNull(),
  color: text('color').notNull(),
  unitPrice: integer('unit_price').notNull(),
  shippingMethod: text('shipping_method').notNull(),
  shippingPrice: integer('shipping_price').notNull(),
  total: integer('total').notNull(),
  growProcessId: text('grow_process_id'),
  growProcessToken: text('grow_process_token'),
  growTransactionId: text('grow_transaction_id'),
  growAsmachta: text('grow_asmachta'),
  invoiceNumber: text('invoice_number'),
  invoiceUrl: text('invoice_url'),
  trackingNumber: text('tracking_number'),
  paidAt: timestamp('paid_at'),
  shippedAt: timestamp('shipped_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const inventory = pgTable('inventory', {
  color: text('color').primaryKey(),
  stock: integer('stock').notNull().default(0),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const siteSettings = pgTable('site_settings', {
  id: text('id').primaryKey().default('default'),
  brandName: text('brand_name').notNull().default('מלכה'),
  heroEyebrow: text('hero_eyebrow')
    .notNull()
    .default('מנוע 1/6 כ״ס · 1500 סל״ד · תקן CE'),
  heroTitle: text('hero_title')
    .notNull()
    .default('מסחטת הדרים המקצועית Citrus Squeezer'),
  heroSubtitle: text('hero_subtitle')
    .notNull()
    .default(
      'עוצמה תעשייתית בגוף אלומיניום יצוק ובפעולה שקטה במיוחד — מותאמת למטבח הביתי, לבתי קפה ולמסעדות שמתעקשים על מיץ סחוט טרי בכל כוס.',
    ),
  productName: text('product_name')
    .notNull()
    .default('מסחטת הדרים המקצועית Citrus Squeezer'),
  invoiceName: text('invoice_name')
    .notNull()
    .default('מסחטת הדרים מקצועית מלכה Citrus Squeezer'),
  catalogNumber: text('catalog_number').notNull().default('MLK-CS-1500'),
  price: integer('price').notNull().default(1999),
  maxQuantity: integer('max_quantity').notNull().default(5),
  quietBadge: text('quiet_badge').notNull().default('עבודה שקטה לבר ולמטבח'),
  quietTitle: text('quiet_title')
    .notNull()
    .default('שקט מופתי גם בשעות העומס של בית הקפה'),
  quietText: text('quiet_text')
    .notNull()
    .default(
      'מנוע השראה אסינכרוני 1/6 כ״ס עם הגנה תרמית מובנית וגוף אלומיניום כבד במשקל 6 ק״ג מבטלים רעידות ורעש מיותר — כך שאפשר לסחוט מאות כוסות ביום ממש ליד האורחים בלי להפריע לשיחה.',
    ),
  footerText: text('footer_text')
    .notNull()
    .default(
      'יבוא ושיווק ציוד מקצועי למיצים ומטבח. אחריות מלאה, שירות לקוחות מהיר ומשלוחים לכל רחבי הארץ.',
    ),
  paymentEnabled: boolean('payment_enabled').notNull().default(true),
  growApiUrl: text('grow_api_url')
    .notNull()
    .default('https://sandbox.meshulam.co.il'),
  growUserId: text('grow_user_id').notNull().default(''),
  growPageCode: text('grow_page_code').notNull().default(''),
  growWebhookSecret: text('grow_webhook_secret').notNull().default(''),
  pickupEnabled: boolean('pickup_enabled').notNull().default(true),
  pickupLabel: text('pickup_label')
    .notNull()
    .default('נקודת חלוקה — דואר ישראל'),
  pickupEta: text('pickup_eta').notNull().default('3–6 ימי עסקים'),
  pickupPrice: integer('pickup_price').notNull().default(25),
  homeEnabled: boolean('home_enabled').notNull().default(true),
  homeLabel: text('home_label')
    .notNull()
    .default('שליח עד הבית — דואר ישראל'),
  homeEta: text('home_eta').notNull().default('2–4 ימי עסקים'),
  homePrice: integer('home_price').notNull().default(45),
  shippingProvider: text('shipping_provider').notNull().default('israel_post'),
  shippingApiUrl: text('shipping_api_url').notNull().default(''),
  shippingApiKey: text('shipping_api_key').notNull().default(''),
  shippingWebhookSecret: text('shipping_webhook_secret').notNull().default(''),
  shippingAutoDispatch: boolean('shipping_auto_dispatch')
    .notNull()
    .default(false),
  adminPasswordHash: text('admin_password_hash').notNull().default(''),
  homePageJson: text('home_page_json').notNull().default('{}'),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const galleryImages = pgTable('gallery_images', {
  id: uuid('id').defaultRandom().primaryKey(),
  url: text('url').notNull(),
  mediaType: text('media_type').notNull().default('image'), // 'image' | 'video'
  alt: text('alt').notNull(),
  caption: text('caption').notNull().default(''),
  isHero: boolean('is_hero').notNull().default(false),
  sortOrder: integer('sort_order').notNull().default(0),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const mediaUploads = pgTable('media_uploads', {
  id: uuid('id').defaultRandom().primaryKey(),
  mimeType: text('mime_type').notNull(),
  fileName: text('file_name').notNull().default('video.mp4'),
  sizeBytes: integer('size_bytes').notNull(),
  dataBase64: text('data_base64').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const catalogItems = pgTable('catalog_items', {
  id: uuid('id').defaultRandom().primaryKey(),
  title: text('title').notNull(),
  sku: text('sku').notNull().unique(),
  category: text('category').notNull().default('מסחטות הדרים'),
  tagsJson: text('tags_json').notNull().default('[]'),
  brand: text('brand').notNull().default('מלכה'),
  status: text('status').notNull().default('active'), // active | draft | archived
  description: text('description').notNull().default(''),
  mediaJson: text('media_json').notNull().default('[]'),
  price: integer('price').notNull().default(0),
  compareAtPrice: integer('compare_at_price'),
  costPerItem: integer('cost_per_item').notNull().default(0),
  taxable: boolean('taxable').notNull().default(true),
  stock: integer('stock').notNull().default(0),
  lowStockThreshold: integer('low_stock_threshold').notNull().default(3),
  trackQuantity: boolean('track_quantity').notNull().default(true),
  allowBackorders: boolean('allow_backorders').notNull().default(false),
  weightKg: text('weight_kg').notNull().default('6'),
  lengthCm: text('length_cm').notNull().default('36'),
  widthCm: text('width_cm').notNull().default('20'),
  heightCm: text('height_cm').notNull().default('26'),
  optionsJson: text('options_json').notNull().default('[]'),
  variantsJson: text('variants_json').notNull().default('[]'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const productPages = pgTable('product_pages', {
  id: uuid('id').defaultRandom().primaryKey(),
  itemId: uuid('item_id'),
  slug: text('slug').notNull().unique(),
  title: text('title').notNull(),
  seoTitle: text('seo_title').notNull().default(''),
  seoDescription: text('seo_description').notNull().default(''),
  themeLayout: text('theme_layout').notNull().default('editorial'), // editorial | classic | minimal | showcase
  blocksJson: text('blocks_json').notNull().default('[]'),
  status: text('status').notNull().default('published'), // draft | published
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const sellPages = pgTable('sell_pages', {
  id: uuid('id').defaultRandom().primaryKey(),
  slug: text('slug').notNull().unique(),
  template: text('template').notNull().default('spotlight'), // spotlight | flash_sale | bundle | preorder
  linkedItemIdsJson: text('linked_item_ids_json').notNull().default('[]'),
  headline: text('headline').notNull(),
  subheadline: text('subheadline').notNull().default(''),
  description: text('description').notNull().default(''),
  ctaText: text('cta_text').notNull().default('להזמנה מאובטחת עכשיו'),
  ctaColor: text('cta_color').notNull().default('#E8742A'),
  countdownEnabled: boolean('countdown_enabled').notNull().default(false),
  countdownTarget: text('countdown_target').notNull().default(''),
  scarcityEnabled: boolean('scarcity_enabled').notNull().default(true),
  promoCode: text('promo_code').notNull().default(''),
  promoDiscountPercent: integer('promo_discount_percent').notNull().default(0),
  testimonialsJson: text('testimonials_json').notNull().default('[]'),
  checkoutMode: text('checkout_mode').notNull().default('direct'), // direct | cart
  orderBumpItemId: uuid('order_bump_item_id'),
  videoUrl: text('video_url').notNull().default(''),
  videoShowControls: boolean('video_show_controls').notNull().default(false),
  videoHeroJson: text('video_hero_json').notNull().default('{}'),
  status: text('status').notNull().default('live'), // live | unlisted | scheduled
  scheduledAt: text('scheduled_at').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export type OrderRow = typeof orders.$inferSelect;
export type NewOrderRow = typeof orders.$inferInsert;
export type InventoryRow = typeof inventory.$inferSelect;
export type SiteSettingsRow = typeof siteSettings.$inferSelect;
export type GalleryImageRow = typeof galleryImages.$inferSelect;
export type MediaUploadRow = typeof mediaUploads.$inferSelect;
export type CatalogItemRow = typeof catalogItems.$inferSelect;
export type ProductPageRow = typeof productPages.$inferSelect;
export type SellPageRow = typeof sellPages.$inferSelect;
