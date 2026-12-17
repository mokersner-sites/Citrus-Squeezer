export type ProductColor = 'orange' | 'green' | 'wood' | 'silver';
export type ShippingMethodId = 'post_pickup' | 'post_home';
export type OrderStatus = 'pending' | 'paid' | 'shipped' | 'cancelled';

export interface ColorOptionMeta {
  id: ProductColor;
  label: string;
  hex: string;
  ringHex: string;
  description: string;
}

export const PRODUCT_COLORS: ColorOptionMeta[] = [
  {
    id: 'orange',
    label: 'כתום',
    hex: '#E8742A',
    ringHex: '#C85E1B',
    description: 'גימור הדרים קלאסי',
  },
  {
    id: 'green',
    label: 'ירוק',
    hex: '#3E9B4F',
    ringHex: '#2E7A3C',
    description: 'ירוק פרדס מט',
  },
  {
    id: 'wood',
    label: 'עץ',
    hex: '#7A4E2D',
    ringHex: '#5C391F',
    description: 'טקסטורת עץ אגוז חם',
  },
  {
    id: 'silver',
    label: 'כסף',
    hex: '#B8BCC0',
    ringHex: '#8E949A',
    description: 'אלומיניום מוברש טבעי',
  },
];

export const COLOR_MAP: Record<ProductColor, ColorOptionMeta> = {
  orange: PRODUCT_COLORS[0],
  green: PRODUCT_COLORS[1],
  wood: PRODUCT_COLORS[2],
  silver: PRODUCT_COLORS[3],
};

export const ASSET_IMAGES = {
  logo: '/assets/aistudio/IMG_0901_640dcc01.jpeg',
  heroColors: '/src/assets/images/juicers_colors_v2_1797418728580.jpg',
  orangeDetail: '/src/assets/images/juicer_orange_detail_v2_1797418732009.jpg',
  cafeAction: '/src/assets/images/juicer_cafe_action_v2_1797418730991.jpg',
  stainlessParts: '/src/assets/images/juicer_stainless_parts_1797416634707.jpg',
} as const;

export interface ShippingOptionPublic {
  id: ShippingMethodId;
  label: string;
  eta: string;
  price: number;
}

export type GalleryMediaType = 'image' | 'video';

export interface GalleryImagePublic {
  id: string;
  url: string;
  mediaType: GalleryMediaType;
  alt: string;
  caption: string;
  isHero: boolean;
  sortOrder: number;
}

export interface StorePublicSettings {
  brandName: string;
  heroEyebrow: string;
  heroTitle: string;
  heroSubtitle: string;
  productName: string;
  invoiceName: string;
  catalogNumber: string;
  price: number;
  maxQuantity: number;
  quietBadge: string;
  quietTitle: string;
  quietText: string;
  footerText: string;
  paymentEnabled: boolean;
}

export type HomeSectionId =
  | 'hero'
  | 'details'
  | 'video'
  | 'quiet'
  | 'reviews'
  | 'order'
  | 'faq';

export interface HomeSectionItem {
  id: HomeSectionId;
  label: string;
  visible: boolean;
}

export interface HomeFeatureCard {
  id: string;
  title: string;
  description: string;
}

export type HomeVideoAspectRatio = '16:9' | '9:16' | '4:3';

export interface HomeVideoItem {
  id: string;
  title: string;
  caption: string;
  url: string;
  posterUrl: string;
  aspectRatio: HomeVideoAspectRatio;
  autoplayLoop: boolean;
  showControls: boolean;
}

export type HomeReviewCategory = 'business' | 'home';

export interface HomeReviewItem {
  id: string;
  name: string;
  role: string;
  category: HomeReviewCategory;
  rating: number;
  quote: string;
  dateLabel: string;
  verified: boolean;
}

export interface HomeFaqItem {
  id: string;
  question: string;
  answer: string;
}

export interface HomePageConfig {
  sections: HomeSectionItem[];
  announcementEnabled: boolean;
  announcementText: string;
  announcementBg: string;
  headerCtaLabel: string;
  showShareButton: boolean;
  heroMode: 'auto' | 'video' | 'gallery';
  heroVideoUrl: string;
  heroVideoConfig: VideoHeroConfig;
  detailsEyebrow: string;
  detailsTitle: string;
  features: HomeFeatureCard[];
  videoEyebrow: string;
  videoTitle: string;
  videoSubtitle: string;
  videos: HomeVideoItem[];
  quietImageUrl: string;
  reviewsEyebrow: string;
  reviewsTitle: string;
  reviewsSubtitle: string;
  reviews: HomeReviewItem[];
  faqEyebrow: string;
  faqTitle: string;
  faqs: HomeFaqItem[];
}

export interface StorefrontPayload {
  settings: StorePublicSettings;
  inventory: Record<ProductColor, number>;
  shippingOptions: ShippingOptionPublic[];
  gallery: GalleryImagePublic[];
  demoVideoUrl?: string;
  homePage?: HomePageConfig;
}

export interface ThankYouOrderSummary {
  orderNumber: number;
  status: OrderStatus;
  firstName: string;
  color: ProductColor;
  quantity: number;
  total: number;
  shippingMethod: ShippingMethodId;
  shippingLabel: string;
  trackingNumber: string | null;
  invoiceUrl: string | null;
  paidAt: string | null;
  shippedAt: string | null;
}

export interface AdminOrderItem {
  id: string;
  orderNumber: number;
  status: OrderStatus;
  fullName: string;
  phone: string;
  email: string;
  city: string;
  street: string;
  houseNumber: string;
  apartment: string | null;
  zip: string | null;
  notes: string | null;
  quantity: number;
  color: ProductColor;
  unitPrice: number;
  shippingMethod: ShippingMethodId;
  shippingPrice: number;
  total: number;
  growTransactionId: string | null;
  growAsmachta: string | null;
  invoiceNumber: string | null;
  invoiceUrl: string | null;
  trackingNumber: string | null;
  paidAt: string | null;
  shippedAt: string | null;
  createdAt: string;
}

export interface AdminInventoryItem {
  color: ProductColor;
  stock: number;
  reserved: number;
  updatedAt: string;
}

export interface AdminApiSettingsPublic {
  paymentEnabled: boolean;
  growApiUrl: string;
  growUserId: string;
  hasGrowPageCode: boolean;
  growPageCodePreview: string;
  hasGrowWebhookSecret: boolean;
  growWebhookSecretPreview: string;
  pickupEnabled: boolean;
  pickupLabel: string;
  pickupEta: string;
  pickupPrice: number;
  homeEnabled: boolean;
  homeLabel: string;
  homeEta: string;
  homePrice: number;
  shippingProvider: string;
  shippingApiUrl: string;
  hasShippingApiKey: boolean;
  shippingApiKeyPreview: string;
  hasShippingWebhookSecret: boolean;
  shippingWebhookSecretPreview: string;
  shippingAutoDispatch: boolean;
  siteUrl: string;
}

export type CatalogItemStatus = 'active' | 'draft' | 'archived';

export interface CatalogMediaItem {
  id: string;
  url: string;
  mediaType: GalleryMediaType;
  alt: string;
  isPrimary: boolean;
}

export interface VariantOptionGroup {
  name: string;
  values: string[];
}

export interface CatalogVariant {
  id: string;
  title: string;
  combination: Record<string, string>;
  price: number;
  sku: string;
  stock: number;
}

export interface CatalogItem {
  id: string;
  title: string;
  sku: string;
  category: string;
  tags: string[];
  brand: string;
  status: CatalogItemStatus;
  description: string;
  media: CatalogMediaItem[];
  price: number;
  compareAtPrice: number | null;
  costPerItem: number;
  taxable: boolean;
  stock: number;
  lowStockThreshold: number;
  trackQuantity: boolean;
  allowBackorders: boolean;
  weightKg: string;
  lengthCm: string;
  widthCm: string;
  heightCm: string;
  options: VariantOptionGroup[];
  variants: CatalogVariant[];
  createdAt: string;
  updatedAt: string;
}

export type PageBlockType =
  | 'hero'
  | 'video'
  | 'details'
  | 'gallery'
  | 'reviews'
  | 'faq'
  | 'related';

export type PageThemeLayout =
  | 'original_storefront'
  | 'editorial'
  | 'classic'
  | 'minimal'
  | 'showcase';

export type VideoHeroAlignment = 'start' | 'center' | 'end';
export type VideoHeroHeight = 'full' | 'large' | 'compact';

export interface VideoHeroConfig {
  heroBackgroundMode: boolean;
  autoplayChromeless: boolean;
  showControls: boolean;
  showOverlayText: boolean;
  posterUrl: string;
  headline: string;
  subheadline: string;
  ctaLabel: string;
  ctaHref: string;
  ctaColor: string;
  overlayDarkness: number; // 0 - 80
  alignment: VideoHeroAlignment;
  height: VideoHeroHeight;
}

export const DEFAULT_VIDEO_HERO_CONFIG: VideoHeroConfig = {
  heroBackgroundMode: true,
  autoplayChromeless: true,
  showControls: false,
  showOverlayText: true,
  posterUrl: '',
  headline: 'מסחטת הדרים המקצועית Citrus Squeezer',
  subheadline:
    'עוצמה תעשייתית בגוף אלומיניום יצוק ובפעולה שקטה במיוחד — מנוע 1/6 כ״ס (1500 סל״ד) ותקן CE.',
  ctaLabel: 'להזמנה עכשיו',
  ctaHref: '#order',
  ctaColor: '#E8742A',
  overlayDarkness: 50,
  alignment: 'start',
  height: 'full',
};

export interface PageBlockConfig {
  id: string;
  type: PageBlockType;
  label: string;
  visible: boolean;
  videoUrl?: string;
  showControls?: boolean;
  videoHero?: VideoHeroConfig;
}

export interface ProductPageConfig {
  id: string;
  itemId: string | null;
  slug: string;
  title: string;
  seoTitle: string;
  seoDescription: string;
  themeLayout: PageThemeLayout;
  blocks: PageBlockConfig[];
  status: 'draft' | 'published';
  createdAt: string;
  updatedAt: string;
}

export type SellPageTemplateId =
  | 'original_storefront'
  | 'spotlight'
  | 'flash_sale'
  | 'bundle'
  | 'preorder';

export const ORIGINAL_TEMPLATE_PRODUCT_SLUG = 'original-template';
export const ORIGINAL_TEMPLATE_SELL_SLUG = 'original-storefront';

export type SellPageStatus = 'live' | 'unlisted' | 'scheduled';

export interface SellPageTestimonial {
  id: string;
  name: string;
  role: string;
  quote: string;
  rating: number;
}

export interface SellPageConfig {
  id: string;
  slug: string;
  template: SellPageTemplateId;
  linkedItemIds: string[];
  headline: string;
  subheadline: string;
  description: string;
  ctaText: string;
  ctaColor: string;
  countdownEnabled: boolean;
  countdownTarget: string;
  scarcityEnabled: boolean;
  promoCode: string;
  promoDiscountPercent: number;
  testimonials: SellPageTestimonial[];
  checkoutMode: 'direct' | 'cart';
  orderBumpItemId: string | null;
  videoUrl: string;
  videoShowControls: boolean;
  videoHero: VideoHeroConfig;
  status: SellPageStatus;
  scheduledAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface AdminCatalogPayload {
  items: CatalogItem[];
  productPages: ProductPageConfig[];
  sellPages: SellPageConfig[];
}

export interface AdminDashboardPayload {
  orders: AdminOrderItem[];
  inventory: AdminInventoryItem[];
  gallery: GalleryImagePublic[];
  content: StorePublicSettings;
  homePage: HomePageConfig;
  apiSettings: AdminApiSettingsPublic;
  catalog: AdminCatalogPayload;
}

export const DEFAULT_HOME_PAGE_CONFIG: HomePageConfig = {
  sections: [
    { id: 'hero', label: 'באנר ראשי / וידאו הירו (Hero)', visible: true },
    { id: 'details', label: 'מפרט, יתרונות וגלריית תמונות (Details)', visible: true },
    { id: 'video', label: 'אזור וידאו והדגמה (Video)', visible: false },
    { id: 'quiet', label: 'פס עבודה שקטה וביצועים (Quiet)', visible: true },
    { id: 'reviews', label: 'ביקורות והמלצות לקוחות (Reviews)', visible: true },
    { id: 'order', label: 'טופס הזמנה ותשלום ישיר (Order)', visible: true },
    { id: 'faq', label: 'שאלות נפוצות (FAQ)', visible: true },
  ],
  announcementEnabled: false,
  announcementText:
    'מלכֶּה — יבוא מקצועי ובלעדי מבית ARTEMIS יוון (Greece) · משלוח חינם עד הבית · אחריות מלאה לשנה על המנוע',
  announcementBg: '#231d19',
  headerCtaLabel: 'להזמנה מיידית',
  showShareButton: true,
  heroMode: 'auto',
  heroVideoUrl: '',
  heroVideoConfig: {
    ...DEFAULT_VIDEO_HERO_CONFIG,
    posterUrl: ASSET_IMAGES.heroColors,
    ctaLabel: 'להזמנה',
    ctaHref: '#order',
  },
  detailsEyebrow: 'מפרט ויתרונות',
  detailsTitle: 'בנויה לעבוד קשה — מתוכננת להישאר שקטה ונקייה',
  features: [
    {
      id: 'feat-motor',
      title: 'מנוע 1/6 כ״ס שקט',
      description:
        'מהירות סיבוב 1500 סל״ד עם הגנה תרמית מובנית ואחריות מלאה לשנה על המנוע לעבודה רציפה ובטוחה.',
    },
    {
      id: 'feat-body',
      title: 'גוף אלומיניום עמיד',
      description:
        'מלכֶּה — יבוא מקצועי ובלעדי מבית ARTEMIS יוון (Greece) ביציקת אלומיניום כבדה במשקל 6 ק״ג ליציבות מוחלטת על השיש ומראה מרשים.',
    },
    {
      id: 'feat-stainless',
      title: 'קערה ומוט נירוסטה',
      description:
        'חלקי מגע מנירוסטה איכותית השומרים על טעם טבעי ומתפרקים לשטיפה תחת הברז ב־30 שניות.',
    },
    {
      id: 'feat-cones',
      title: 'שני קונוסים + מסנן פלסטיק',
      description:
        'קונוס גדול לתפוזים ואשכוליות וקונוס קטן ללימונים וקלמנטינות, יחד עם מסנן חרצנים וציפה.',
    },
  ],
  videoEyebrow: 'סרטוני הדגמה',
  videoTitle: 'ראו את מלכֶּה בפעולה',
  videoSubtitle: 'סחיטה שקטה, מהירה ונקייה ישירות לכוס — בבית ובבית הקפה.',
  videos: [],
  quietImageUrl: ASSET_IMAGES.cafeAction,
  reviewsEyebrow: 'חוות דעת מאומתות',
  reviewsTitle: 'מה אומרים בתי הקפה והמטבחים שכבר סוחטים עם מלכֶּה',
  reviewsSubtitle:
    'מלכֶּה — יבוא מקצועי ובלעדי מבית ARTEMIS יוון (Greece). בשימוש יומיומי בבתי קפה, ברים למיצים ומטבחים פרטיים ברחבי הארץ.',
  reviews: [
    {
      id: 'rev-1',
      name: 'אביעד שטרן',
      role: 'בעלים, קפה "הפינה", תל אביב',
      category: 'business',
      rating: 5,
      quote:
        'רואים ומרגישים מיד את איכות הייצור היווני של מלכֶּה. מנוע ה־1/6 כ״ס עובד אצלנו כל בוקר בשקט מופתי ממש ליד הלקוחות על הבר, בלי התחממות ובלי רעידות. ההזמנה הגיעה עם משלוח חינם עד הבית תוך יומיים ויש לנו ראש שקט עם אחריות מלאה לשנה על המנוע.',
      dateLabel: 'לפני שבוע',
      verified: true,
    },
    {
      id: 'rev-2',
      name: 'שירה גולדשטיין',
      role: 'מטבח ביתי, כפר סבא',
      category: 'home',
      rating: 5,
      quote:
        'המסחטה של מלכֶּה הפכה את מיץ התפוזים בבוקר לחלק קבוע מהשגרה שלנו. גוף האלומיניום היצוק במשקל 6 ק״ג יושב יציב על השיש ולא זז מילימטר, והכי מפתיע זה הניקוי — שולפים את קערת הנירוסטה והקונוסים, שוטפים ב־30 שניות תחת הברז וזהו.',
      dateLabel: 'לפני שבועיים',
      verified: true,
    },
    {
      id: 'rev-3',
      name: 'ליאור חדד',
      role: 'מנהל בר מיצים "קטיף", חיפה',
      category: 'business',
      rating: 5,
      quote:
        'עברנו למלכֶּה אחרי שנים עם מסחטות פלסטיק שנשברו בעומס. כאן מדובר ביבוא מקצועי אמיתי מיוון — מנוע 1/6 כ״ס חזק ושקט שסוחט תפוזים, אשכוליות ולימונים בקצב גבוה לאורך כל המשמרת. קיבלנו שליח עד הבית בחינם וחשבונית מס אוטומטית למייל מיד בתשלום.',
      dateLabel: 'לפני 3 שבועות',
      verified: true,
    },
    {
      id: 'rev-4',
      name: 'תומר ברק',
      role: 'מטבח ביתי, גבעתיים',
      category: 'home',
      rating: 5,
      quote:
        'חיפשתי מסחטה ביתית ברמה של בית קפה שתחזיק שנים. איכות הבנייה היוונית והמשקל של ה־6 ק״ג נותנים תחושת עמידות אחרת לגמרי, המנוע שקט כך שאפשר לסחוט ב־7 בבוקר בלי להעיר את הבית, והמשלוח החינמי הגיע ארוז היטב עד פתח הדלת.',
      dateLabel: 'לפני חודש',
      verified: true,
    },
    {
      id: 'rev-5',
      name: 'נועה פלד',
      role: 'שפית ובעלים, מאפיית "בוקר טוב", ירושלים',
      category: 'business',
      rating: 5,
      quote:
        'המלכֶּה עומדת אצלנו על דלפק השירות כבר כמה חודשים וסוחטת עשרות כוסות ביום. הניקוי לוקח פחות מ־30 שניות בין סרוויסים, הקונוסים ממצים כל פרי עד הטיפה האחרונה, והידיעה שיש אחריות מלאה לשנה על המנוע נתנה לנו ביטחון מלא ברכישה.',
      dateLabel: 'לפני חודש',
      verified: true,
    },
    {
      id: 'rev-6',
      name: 'עדי נחמיאס',
      role: 'מטבח ביתי, ראשון לציון',
      category: 'home',
      rating: 4,
      quote:
        'מכשיר מסיבי ואיכותי ברמה אחרת ממה שמוכרים בחנויות החשמל הרגילות. גוף האלומיניום של ה־6 ק״ג כבד ומיועד להישאר קבוע על השיש — אז פינינו לה פינה קבועה בגימור הירוק והיא נראית נהדר. שקטה מאוד, קלה לשטיפה ב־30 שניות והגיעה במשלוח חינם מהיר עד הבית.',
      dateLabel: 'לפני חודשיים',
      verified: true,
    },
  ],
  faqEyebrow: 'שאלות נפוצות',
  faqTitle: 'כל מה שחשוב לדעת לפני ההזמנה',
  faqs: [
    {
      id: 'faq-shipping',
      question: 'איך מתבצע המשלוח וכמה זמן הוא לוקח?',
      answer:
        'המשלוח הוא שליח עד הבית בחינם (₪0) לכל רחבי הארץ תוך 2–4 ימי עסקים. ברגע שהחבילה יוצאת מהמחסן נשלח אליכם מספר מעקב לבדיקת סטטוס המשלוח.',
    },
    {
      id: 'faq-invoice',
      question: 'האם מקבלים חשבונית מס וקבלה אוטומטית?',
      answer:
        'כן. מיד עם השלמת התשלום ב-Grow מופקת חשבונית מס/קבלה דיגיטלית חתומה ונשלחת אוטומטית לכתובת האימייל שהזנתם בהזמנה, כולל פירוט מלא של הדגם והמע״מ לצורכי עסקים ובתי קפה.',
    },
    {
      id: 'faq-payment',
      question: 'באילו אמצעי תשלום אפשר לשלם?',
      answer:
        'התשלום מתבצע בדף מאובטח של Grow (משולם) בתקן PCI-DSS ותומך בכל כרטיסי האשראי הישראליים והבינלאומיים, Bit, Apple Pay ו-Google Pay.',
    },
    {
      id: 'faq-cleaning',
      question: 'איך מנקים את קערת הנירוסטה, המוט והקונוסים?',
      answer:
        'קערת הנירוסטה, שני הקונוסים והמסנן מתפרקים בשליפה פשוטה ללא כלים — שוטפים אותם תחת מים חמימים וסבון תוך 30 שניות. את גוף האלומיניום מנגבים במטלית לחה בלבד (מתג ההפעלה מוגן מים).',
    },
    {
      id: 'faq-power',
      question: 'האם המסחטה מתאימה לרשת החשמל בישראל?',
      answer:
        'בהחלט. מלכֶּה — יבוא מקצועי ובלעדי מבית ARTEMIS יוון (Greece). המסחטה עובדת במתח 220/230V ובתדר 50/60Hz, מגיעה עם כבל חשמל מוארק ועומדת בתקנים האירופיים המחמירים CE, EMC ו-LVD.',
    },
    {
      id: 'faq-returns',
      question: 'מהי האחריות ומדיניות ההחזרה?',
      answer:
        'כל מסחטת מלכֶּה מגיעה עם אחריות מלאה לשנה על המנוע ותמיכה טכנית זמינה בישראל. בנוסף, ניתן להחזיר מוצר חדש באריזתו המקורית שלא נעשה בו שימוש תוך 14 ימים ממועד הקבלה, בהתאם לחוק הגנת הצרכן.',
    },
  ],
};

export const DEFAULT_PAGE_BLOCKS: PageBlockConfig[] = [
  { id: 'blk-hero', type: 'hero', label: 'באנר ראשי (Hero Banner)', visible: true },
  {
    id: 'blk-video',
    type: 'video',
    label: 'סרטון וידאו ראשי (Video Hero)',
    visible: true,
    videoUrl: '',
    showControls: false,
    videoHero: { ...DEFAULT_VIDEO_HERO_CONFIG },
  },
  { id: 'blk-details', type: 'details', label: 'פרטי מוצר ומפרט (Product Details)', visible: true },
  { id: 'blk-gallery', type: 'gallery', label: 'גלריית תמונות (Image Gallery)', visible: true },
  { id: 'blk-reviews', type: 'reviews', label: 'ביקורות לקוחות (Customer Reviews)', visible: true },
  { id: 'blk-faq', type: 'faq', label: 'שאלות נפוצות (FAQ Accordion)', visible: true },
  { id: 'blk-related', type: 'related', label: 'מוצרים קשורים (Related Products)', visible: true },
];

export function formatILS(amount: number): string {
  return `₪${Math.round(amount).toLocaleString('he-IL')}`;
}
