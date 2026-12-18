import { useMemo, useRef, useState, type ChangeEvent } from 'react';
import {
  AlertCircle,
  Bold,
  CalendarClock,
  Check,
  Clock,
  Copy,
  ExternalLink,
  Eye,
  Film,
  Flame,
  Gift,
  Heading2,
  List,
  Loader2,
  Pencil,
  Plus,
  Rocket,
  ShoppingBag,
  Sparkles,
  Star,
  Store,
  Tag,
  Trash2,
  X,
  Zap,
} from 'lucide-react';
import {
  adminFetch,
  generatePromoCode,
  slugifyAscii,
} from '../../lib/admin-client.ts';
import {
  ASSET_IMAGES,
  formatILS,
  type CatalogItem,
  type SellPageConfig,
  type SellPageStatus,
  type SellPageTemplateId,
  type SellPageTestimonial,
  type VideoHeroConfig,
} from '../../shared/types.ts';
import { SafeImage } from '../SafeImage.tsx';
import {
  VideoHeroSection,
  resolveVideoHeroConfig,
} from '../VideoHeroSection.tsx';
import { VideoHeroSidebarControls } from './VideoHeroSidebarControls.tsx';

type BuilderStep = 1 | 2 | 3;

const TEMPLATES: {
  id: SellPageTemplateId;
  title: string;
  subtitle: string;
  icon: typeof Zap;
  defaultCta: string;
  defaultCtaColor: string;
  defaultCountdown: boolean;
  defaultScarcity: boolean;
  defaultDiscount: number;
}[] = [
  {
    id: 'original_storefront',
    title: 'תבנית החנות המקורית (Original Storefront /)',
    subtitle: 'שכפול נאמן של דף החנות הראשי של מלכה — כולל יתרונות, מפרט, פס עבודה שקטה והזמנה ישירה.',
    icon: Store,
    defaultCta: 'להזמנה עכשיו',
    defaultCtaColor: '#E8742A',
    defaultCountdown: false,
    defaultScarcity: true,
    defaultDiscount: 0,
  },
  {
    id: 'spotlight',
    title: 'זרקור למוצר יחיד (Single Product Spotlight)',
    subtitle: 'דף נחיתה ממוקד למוצר דגל עם הדגשת יתרונות, מפרט וביקורות.',
    icon: Sparkles,
    defaultCta: 'להזמנה מהירה עכשיו',
    defaultCtaColor: '#E8742A',
    defaultCountdown: false,
    defaultScarcity: true,
    defaultDiscount: 0,
  },
  {
    id: 'flash_sale',
    title: 'מבצע בזק (Flash Sale / Promo)',
    subtitle: 'טיימר ספירה לאחור, קוד קופון והדגשת מלאי מוגבל להמרה מהירה.',
    icon: Flame,
    defaultCta: 'לממש את המבצע לפני שיסתיים',
    defaultCtaColor: '#C84B1B',
    defaultCountdown: true,
    defaultScarcity: true,
    defaultDiscount: 12,
  },
  {
    id: 'bundle',
    title: 'עסקת חבילה (Bundle Deal)',
    subtitle: 'שילוב של מספר מוצרים יחד עם תוספת חכמה (Order Bump) בקופה.',
    icon: Gift,
    defaultCta: 'להזמנת המארז המלא',
    defaultCtaColor: '#2E7A3C',
    defaultCountdown: false,
    defaultScarcity: true,
    defaultDiscount: 10,
  },
  {
    id: 'preorder',
    title: 'השקה והזמנה מוקדמת (Pre-Order Launch)',
    subtitle: 'שריון יחידה מהמשלוח הקרוב עם הטבת משיקים מיוחדת.',
    icon: Rocket,
    defaultCta: 'שריינו עכשיו מהמשלוח הקרוב',
    defaultCtaColor: '#2B241E',
    defaultCountdown: true,
    defaultScarcity: true,
    defaultDiscount: 8,
  },
];

const CTA_COLOR_PRESETS = ['#E8742A', '#C84B1B', '#2E7A3C', '#2B241E', '#7A4E2D'];

function defaultTomorrowIsoLocal(): string {
  const d = new Date(Date.now() + 48 * 60 * 60 * 1000);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

interface SellPageBuilderModalProps {
  items: CatalogItem[];
  existingPage?: SellPageConfig | null;
  duplicateFrom?: SellPageConfig | null;
  initialItemId?: string | null;
  siteUrl: string;
  onClose: () => void;
  onSaved: (page: SellPageConfig, isNew: boolean) => void;
}

export function SellPageBuilderModal({
  items,
  existingPage,
  duplicateFrom,
  initialItemId,
  siteUrl,
  onClose,
  onSaved,
}: SellPageBuilderModalProps) {
  const sourcePage = existingPage ?? duplicateFrom ?? null;
  const isEditing = Boolean(existingPage);
  const [step, setStep] = useState<BuilderStep>(1);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedPage, setSavedPage] = useState<SellPageConfig | null>(
    existingPage ?? null,
  );
  const [copiedUrl, setCopiedUrl] = useState(false);

  const initialSelectedIds = useMemo(() => {
    if (sourcePage?.linkedItemIds.length) return sourcePage.linkedItemIds;
    if (initialItemId) return [initialItemId];
    return items[0] ? [items[0].id] : [];
  }, [sourcePage, initialItemId, items]);

  // Step 1
  const [template, setTemplate] = useState<SellPageTemplateId>(
    sourcePage?.template ?? 'original_storefront',
  );
  const [linkedItemIds, setLinkedItemIds] = useState<string[]>(initialSelectedIds);

  // Step 2
  const firstItem =
    items.find((i) => i.id === linkedItemIds[0]) ?? items[0] ?? null;
  const [headline, setHeadline] = useState(
    sourcePage?.headline ??
      (firstItem
        ? `${firstItem.title} — סחיטה שקטה ועוצמתית`
        : 'מבצע מיוחד מבית מלכה'),
  );
  const [subheadline, setSubheadline] = useState(
    sourcePage?.subheadline ??
      'גוף אלומיניום יצוק, מנוע 1/6 כ״ס שקט במיוחד ואחריות מלאה במשלוח מהיר עד הבית.',
  );
  const [description, setDescription] = useState(
    sourcePage?.description ??
      '## למה לבחור במסחטת ההדרים של מלכה?\n- **מנוע השראה שקט 1500 סל״ד** המתאים לבתי קפה ולמטבח הביתי\n- **קערה ומוט נירוסטה** לניקוי מהיר תוך פחות מדקה\n- **שני קונוסים נשלפים** ללימונים, תפוזים, רימונים ואשכוליות',
  );
  const [ctaText, setCtaText] = useState(
    sourcePage?.ctaText ?? 'להזמנה מהירה עכשיו',
  );
  const [ctaColor, setCtaColor] = useState(sourcePage?.ctaColor ?? '#E8742A');
  const [countdownEnabled, setCountdownEnabled] = useState(
    sourcePage?.countdownEnabled ?? false,
  );
  const [countdownTarget, setCountdownTarget] = useState(
    sourcePage?.countdownTarget || defaultTomorrowIsoLocal(),
  );
  const [scarcityEnabled, setScarcityEnabled] = useState(
    sourcePage?.scarcityEnabled ?? true,
  );
  const [promoCode, setPromoCode] = useState(sourcePage?.promoCode ?? '');
  const [promoDiscountPercent, setPromoDiscountPercent] = useState(
    sourcePage?.promoDiscountPercent ?? 0,
  );
  const [testimonials, setTestimonials] = useState<SellPageTestimonial[]>(
    sourcePage?.testimonials.length
      ? sourcePage.testimonials
      : [
          {
            id: 't-1',
            name: 'דניאל כהן',
            role: 'בעל בית קפה, תל אביב',
            quote:
              'עובדת אצלנו כל בוקר ברצף. שקטה, יציבה ומוציאה כל טיפה מהפרי.',
            rating: 5,
          },
        ],
  );
  const [checkoutMode, setCheckoutMode] = useState<'direct' | 'cart'>(
    sourcePage?.checkoutMode ?? 'direct',
  );
  const [orderBumpItemId, setOrderBumpItemId] = useState<string>(
    sourcePage?.orderBumpItemId ?? '',
  );
  const [videoUrl, setVideoUrl] = useState<string>(sourcePage?.videoUrl ?? '');
  const [videoHero, setVideoHero] = useState<VideoHeroConfig>(() => {
    const base = resolveVideoHeroConfig(
      sourcePage?.videoHero,
      sourcePage?.videoShowControls ?? false,
    );
    return {
      ...base,
      headline:
        sourcePage?.videoHero?.headline ||
        sourcePage?.headline ||
        base.headline,
      subheadline:
        sourcePage?.videoHero?.subheadline ||
        sourcePage?.subheadline ||
        base.subheadline,
      ctaLabel:
        sourcePage?.videoHero?.ctaLabel ||
        sourcePage?.ctaText ||
        base.ctaLabel,
      ctaHref: sourcePage?.videoHero?.ctaHref || '#sell-checkout',
      ctaColor:
        sourcePage?.videoHero?.ctaColor ||
        sourcePage?.ctaColor ||
        base.ctaColor,
    };
  });
  const [uploadingVideo, setUploadingVideo] = useState(false);
  const [previewCanvasMode, setPreviewCanvasMode] = useState<'edit' | 'preview'>(
    'edit',
  );
  const videoFileInputRef = useRef<HTMLInputElement | null>(null);

  // Step 3
  const [slug, setSlug] = useState(() => {
    if (existingPage?.slug) return existingPage.slug;
    if (duplicateFrom?.slug) {
      return `${duplicateFrom.slug}-${Math.random().toString(36).slice(2, 6)}`;
    }
    return slugifyAscii(firstItem?.sku || 'special-offer', 'offer');
  });
  const [status, setStatus] = useState<SellPageStatus>(
    sourcePage?.status ?? 'live',
  );
  const [scheduledAt, setScheduledAt] = useState(
    sourcePage?.scheduledAt || defaultTomorrowIsoLocal(),
  );

  const selectedItems = useMemo(
    () =>
      linkedItemIds
        .map((id) => items.find((i) => i.id === id))
        .filter((i): i is CatalogItem => Boolean(i)),
    [linkedItemIds, items],
  );

  const totalLiveStock = useMemo(
    () => selectedItems.reduce((sum, i) => sum + i.stock, 0),
    [selectedItems],
  );

  const combinedPrice = useMemo(
    () => selectedItems.reduce((sum, i) => sum + i.price, 0),
    [selectedItems],
  );

  const discountedPrice =
    promoDiscountPercent > 0
      ? Math.round(combinedPrice * (1 - promoDiscountPercent / 100))
      : combinedPrice;

  const orderBumpItem =
    items.find((i) => i.id === orderBumpItemId) ?? null;

  const applyTemplate = (tplId: SellPageTemplateId) => {
    setTemplate(tplId);
    if (!isEditing) {
      const meta = TEMPLATES.find((t) => t.id === tplId);
      if (meta) {
        setCtaText(meta.defaultCta);
        setCtaColor(meta.defaultCtaColor);
        setCountdownEnabled(meta.defaultCountdown);
        setScarcityEnabled(meta.defaultScarcity);
        if (meta.defaultDiscount > 0) {
          setPromoDiscountPercent(meta.defaultDiscount);
          if (!promoCode) setPromoCode(generatePromoCode());
        }
      }
    }
  };

  const toggleLinkedItem = (id: string) => {
    setLinkedItemIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const appendFormatting = (snippet: string) => {
    setDescription((prev) => (prev ? `${prev}\n${snippet}` : snippet));
  };

  const addTestimonial = () => {
    setTestimonials((prev) => [
      ...prev,
      {
        id: `t-${Date.now()}`,
        name: 'לקוח מרוצה',
        role: 'רכישה מאומתת',
        quote: 'שירות מעולה ואיכות מוצר יוצאת דופן.',
        rating: 5,
      },
    ]);
  };

  const updateTestimonial = (
    id: string,
    patch: Partial<SellPageTestimonial>,
  ) => {
    setTestimonials((prev) =>
      prev.map((t) => (t.id === id ? { ...t, ...patch } : t)),
    );
  };

  const removeTestimonial = (id: string) => {
    setTestimonials((prev) => prev.filter((t) => t.id !== id));
  };

  const handleVideoFileUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!['video/mp4', 'video/webm', 'video/quicktime'].includes(file.type)) {
      setError('ניתן להעלות קבצי MP4, WebM או MOV בלבד.');
      return;
    }
    if (file.size > 25 * 1024 * 1024) {
      setError('גודל קובץ הווידאו המקסימלי הוא 25MB.');
      return;
    }
    setError(null);
    setUploadingVideo(true);
    try {
      const res = await adminFetch('/api/admin/gallery/upload-video', {
        method: 'POST',
        headers: {
          'Content-Type': file.type,
          'X-File-Name': encodeURIComponent(file.name),
        },
        body: file,
      });
      const json = (await res.json().catch(() => null)) as {
        ok?: boolean;
        url?: string;
        error?: string;
      } | null;
      if (!res.ok || !json?.ok || !json.url) {
        setError(json?.error || 'העלאת קובץ הווידאו נכשלה.');
        return;
      }
      setVideoUrl(json.url);
    } catch {
      setError('שגיאת תקשורת בעת העלאת קובץ הווידאו.');
    } finally {
      setUploadingVideo(false);
    }
  };

  const goToStep = (next: BuilderStep) => {
    setError(null);
    if (next > 1 && linkedItemIds.length === 0) {
      setError('יש לבחור לפחות מוצר אחד מהמלאי כדי להמשיך.');
      return;
    }
    if (next === 3 && headline.trim().length < 2) {
      setError('יש להזין כותרת ראשית לדף המכירה.');
      return;
    }
    setStep(next);
  };

  const handlePublish = async () => {
    setError(null);
    if (linkedItemIds.length === 0) {
      setStep(1);
      setError('יש לבחור לפחות מוצר אחד מהמלאי.');
      return;
    }
    if (headline.trim().length < 2) {
      setStep(2);
      setError('יש להזין כותרת ראשית לדף המכירה.');
      return;
    }
    const cleanSlug = slug.trim().toLowerCase();
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(cleanSlug)) {
      setStep(3);
      setError(
        'כתובת URL (Slug) יכולה להכיל אותיות אנגליות קטנות, מספרים ומקפים בלבד.',
      );
      return;
    }

    const payload = {
      slug: cleanSlug,
      template,
      linkedItemIds,
      headline: headline.trim(),
      subheadline: subheadline.trim(),
      description: description.trim(),
      ctaText: ctaText.trim() || 'להזמנה עכשיו',
      ctaColor,
      countdownEnabled,
      countdownTarget: countdownEnabled ? countdownTarget : '',
      scarcityEnabled,
      promoCode: promoCode.trim().toUpperCase(),
      promoDiscountPercent: Math.max(0, Math.min(90, Math.round(promoDiscountPercent))),
      testimonials: testimonials.filter(
        (t) => t.name.trim().length > 0 && t.quote.trim().length >= 2,
      ),
      checkoutMode,
      orderBumpItemId: orderBumpItemId || null,
      videoUrl: videoUrl.trim(),
      videoShowControls: videoHero.showControls,
      videoHero,
      status,
      scheduledAt: status === 'scheduled' ? scheduledAt : '',
    };

    setSaving(true);
    try {
      const targetId = savedPage?.id;
      const endpoint = targetId
        ? `/api/admin/sell-pages/${targetId}`
        : '/api/admin/sell-pages';
      const res = await adminFetch(endpoint, {
        method: targetId ? 'PUT' : 'POST',
        body: JSON.stringify(payload),
      });
      const json = (await res.json().catch(() => null)) as {
        ok?: boolean;
        page?: SellPageConfig;
        error?: string;
      } | null;

      if (!res.ok || !json?.ok || !json.page) {
        setError(json?.error || 'שמירת דף המכירה נכשלה.');
        return;
      }

      setSavedPage(json.page);
      onSaved(json.page, !targetId);
    } catch {
      setError('שגיאת תקשורת מול השרת.');
    } finally {
      setSaving(false);
    }
  };

  const cleanSiteUrl =
    siteUrl && !/\.vercel\.app(\/|$)/i.test(siteUrl) ? siteUrl : '';
  const fullShareUrl = `${(cleanSiteUrl || window.location.origin).replace(/\/$/, '')}/sell/${slug || 'offer'}`;

  const copyShareUrl = () => {
    navigator.clipboard?.writeText(fullShareUrl);
    setCopiedUrl(true);
    setTimeout(() => setCopiedUrl(false), 1800);
  };

  const primaryPreviewMedia =
    selectedItems[0]?.media.find((m) => m.isPrimary) ??
    selectedItems[0]?.media[0] ?? {
      id: 'fallback',
      url: ASSET_IMAGES.heroColors,
      mediaType: 'image' as const,
      alt: headline,
      isPrimary: true,
    };
  const effectivePreviewVideoUrl =
    videoUrl.trim() ||
    (primaryPreviewMedia.mediaType === 'video' ? primaryPreviewMedia.url : '');

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 sm:p-6 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="בונה דף מכירה עצמאי"
    >
      <div className="flex h-full max-h-[92vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-border bg-background shadow-2xl">
        {/* Top Header + Stepper */}
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-border bg-card px-5 py-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onClose}
              aria-label="סגירת בונה דפי המכירה"
              className="rounded-lg border border-border bg-background p-2 text-muted-foreground hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </button>
            <div>
              <h2 className="font-editorial text-xl font-bold text-foreground">
                {isEditing
                  ? `עריכת דף מכירה: /sell/${existingPage?.slug}`
                  : 'יצירת דף מכירה חדש (Sell Page Builder)'}
              </h2>
              <p className="text-xs text-muted-foreground">
                הקימו דף נחיתה ומכירה עצמאי המקושר ישירות למלאי ולסליקה
              </p>
            </div>
          </div>

          {/* 3-Step Indicator */}
          <nav aria-label="שלבי יצירת דף מכירה" className="flex items-center gap-1.5">
            {(
              [
                { id: 1, label: '1. תבנית ומוצרים' },
                { id: 2, label: '2. תוכן והמרה' },
                { id: 3, label: '3. פרסום ושיתוף' },
              ] as const
            ).map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => goToStep(s.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  step === s.id
                    ? 'bg-[#E8742A] text-white'
                    : step > s.id
                      ? 'bg-emerald-100 text-emerald-900'
                      : 'bg-secondary text-muted-foreground hover:text-foreground'
                }`}
              >
                {s.label}
              </button>
            ))}
          </nav>
        </header>

        {error && (
          <div className="mx-5 mt-4 flex items-center gap-2 rounded-xl border border-destructive/30 bg-destructive/8 px-4 py-2.5 text-xs font-medium text-destructive">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Main Split: Builder Form + Live Mini-Preview */}
        <div className="flex flex-1 min-h-0 flex-col lg:flex-row">
          <input
            ref={videoFileInputRef}
            type="file"
            accept="video/mp4,video/webm,video/quicktime"
            onChange={handleVideoFileUpload}
            className="hidden"
          />
          <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-6">
            {/* ======================================================= */}
            {/* STEP 1: TEMPLATE & PRODUCT LINKER                       */}
            {/* ======================================================= */}
            {step === 1 && (
              <div className="space-y-6">
                <div className="space-y-3">
                  <h3 className="font-editorial text-lg font-bold text-foreground">
                    בחרו תבנית פתיחה (Starter Template)
                  </h3>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {TEMPLATES.map((tpl) => {
                      const Icon = tpl.icon;
                      const active = template === tpl.id;
                      return (
                        <button
                          key={tpl.id}
                          type="button"
                          onClick={() => applyTemplate(tpl.id)}
                          className={`flex items-start gap-3 rounded-xl border p-4 text-right transition-all ${
                            active
                              ? 'border-[#E8742A] bg-[#E8742A]/10 ring-1 ring-[#E8742A]/30'
                              : 'border-border bg-card hover:bg-secondary/50'
                          }`}
                        >
                          <div
                            className={`rounded-lg p-2.5 shrink-0 ${
                              active
                                ? 'bg-[#E8742A] text-white'
                                : 'bg-secondary text-[#E8742A]'
                            }`}
                          >
                            <Icon className="h-4 w-4" />
                          </div>
                          <div>
                            <div className="text-sm font-bold text-foreground">
                              {tpl.title}
                            </div>
                            <p className="mt-1 text-xs text-muted-foreground leading-relaxed">
                              {tpl.subtitle}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-3 border-t border-border pt-5">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h3 className="font-editorial text-lg font-bold text-foreground">
                        קשרו מוצרים מהמלאי (Product Linker)
                      </h3>
                      <p className="text-xs text-muted-foreground">
                        התמונות, הווריאנטים, המחירים וכמויות המלאי יימשכו אוטומטית.
                      </p>
                    </div>
                    <span className="text-xs font-semibold text-[#C85E1B] tabular-nums">
                      נבחרו {linkedItemIds.length} פריטים
                    </span>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {items.map((item) => {
                      const checked = linkedItemIds.includes(item.id);
                      const thumb =
                        item.media.find((m) => m.isPrimary)?.url ??
                        item.media[0]?.url ??
                        ASSET_IMAGES.heroColors;
                      return (
                        <label
                          key={item.id}
                          className={`flex cursor-pointer items-center gap-3 rounded-xl border p-3.5 transition-colors ${
                            checked
                              ? 'border-[#E8742A] bg-[#E8742A]/8'
                              : 'border-border bg-card hover:bg-secondary/40'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleLinkedItem(item.id)}
                            className="h-4 w-4 accent-[#E8742A] shrink-0"
                          />
                          <SafeImage
                            src={thumb}
                            alt={item.title}
                            className="h-14 w-14 rounded-lg object-cover border border-border shrink-0"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="text-xs font-bold text-foreground truncate">
                              {item.title}
                            </div>
                            <div className="mt-0.5 text-[11px] text-muted-foreground font-mono">
                              {item.sku} · מלאי: {item.stock}
                            </div>
                            <div className="mt-0.5 flex items-center gap-2 text-xs font-bold text-[#C85E1B] tabular-nums">
                              <span>{formatILS(item.price)}</span>
                              {item.variants.length > 0 && (
                                <span className="font-normal text-muted-foreground">
                                  ({item.variants.length} וריאנטים)
                                </span>
                              )}
                            </div>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* ======================================================= */}
            {/* STEP 2: CONVERSION & SALES FEATURES                     */}
            {/* ======================================================= */}
            {step === 2 && (
              <div className="space-y-6">
                {/* Copy & CTA */}
                <div className="rounded-xl border border-border bg-card p-5 space-y-4">
                  <h3 className="text-sm font-bold text-foreground">
                    כותרות, תיאור עשיר וכפתור פעולה (CTA)
                  </h3>

                  <div>
                    <label className="block text-xs font-semibold mb-1">
                      כותרת ראשית (Headline) *
                    </label>
                    <input
                      type="text"
                      value={headline}
                      onChange={(e) => setHeadline(e.target.value)}
                      className="w-full rounded-lg border border-border bg-background px-3.5 py-2 text-sm font-semibold"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold mb-1">
                      כותרת משנה (Subheadline)
                    </label>
                    <input
                      type="text"
                      value={subheadline}
                      onChange={(e) => setSubheadline(e.target.value)}
                      className="w-full rounded-lg border border-border bg-background px-3.5 py-2 text-sm"
                    />
                  </div>

                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                      <label className="text-xs font-semibold">
                        תיאור מכירה עשיר (Rich-Text)
                      </label>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => appendFormatting('## כותרת משנה חדשה')}
                          className="inline-flex items-center gap-1 rounded border border-border bg-background px-2 py-1 text-[11px] hover:bg-secondary"
                        >
                          <Heading2 className="h-3 w-3" />
                          <span>כותרת</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => appendFormatting('**טקסט מודגש**')}
                          className="inline-flex items-center gap-1 rounded border border-border bg-background px-2 py-1 text-[11px] hover:bg-secondary"
                        >
                          <Bold className="h-3 w-3" />
                          <span>הדגשה</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => appendFormatting('- יתרון מרכזי נוסף')}
                          className="inline-flex items-center gap-1 rounded border border-border bg-background px-2 py-1 text-[11px] hover:bg-secondary"
                        >
                          <List className="h-3 w-3" />
                          <span>רשימה</span>
                        </button>
                      </div>
                    </div>
                    <textarea
                      rows={5}
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      className="w-full rounded-lg border border-border bg-background px-3.5 py-2.5 text-xs leading-relaxed font-sans"
                    />
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label className="block text-xs font-semibold mb-1">
                        טקסט כפתור CTA
                      </label>
                      <input
                        type="text"
                        value={ctaText}
                        onChange={(e) => setCtaText(e.target.value)}
                        className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1">
                        צבע כפתור CTA
                      </label>
                      <div className="flex items-center gap-2">
                        {CTA_COLOR_PRESETS.map((hex) => (
                          <button
                            key={hex}
                            type="button"
                            onClick={() => setCtaColor(hex)}
                            aria-label={`בחר צבע ${hex}`}
                            className={`h-8 w-8 rounded-full border-2 ${
                              ctaColor.toLowerCase() === hex.toLowerCase()
                                ? 'border-foreground scale-105'
                                : 'border-transparent'
                            }`}
                            style={{ backgroundColor: hex }}
                          />
                        ))}
                        <input
                          type="color"
                          aria-label="צבע כפתור מותאם אישית"
                          value={ctaColor}
                          onChange={(e) => setCtaColor(e.target.value)}
                          className="h-8 w-10 cursor-pointer rounded border border-border bg-background"
                        />
                      </div>
                    </div>
                  </div>
                </div>

                {/* Video Hero Background & Chromeless Settings */}
                <div className="rounded-xl border border-border bg-card p-5 space-y-4">
                  <div className="flex items-center gap-2">
                    <Film className="h-4 w-4 text-[#E8742A]" />
                    <h3 className="text-sm font-bold text-foreground">
                      וידאו הירו ורקע ראשי (Video Hero Block)
                    </h3>
                  </div>

                  <VideoHeroSidebarControls
                    videoUrl={videoUrl}
                    config={videoHero}
                    uploadingVideo={uploadingVideo}
                    onChangeVideoUrl={setVideoUrl}
                    onTriggerUpload={() => videoFileInputRef.current?.click()}
                    onChangeConfig={(patch) =>
                      setVideoHero((prev) => ({ ...prev, ...patch }))
                    }
                  />
                </div>

                {/* Conversion Boosters */}
                <div className="rounded-xl border border-border bg-card p-5 space-y-4">
                  <h3 className="text-sm font-bold text-foreground">
                    מאיצי המרה (Conversion Boosters)
                  </h3>

                  {/* Countdown Timer */}
                  <div className="rounded-lg border border-border bg-background p-3.5 space-y-2.5">
                    <label className="flex items-center justify-between gap-3 cursor-pointer">
                      <div className="flex items-center gap-2">
                        <Clock className="h-4 w-4 text-[#E8742A]" />
                        <span className="text-xs font-semibold">
                          טיימר ספירה לאחור (Countdown Timer)
                        </span>
                      </div>
                      <input
                        type="checkbox"
                        checked={countdownEnabled}
                        onChange={(e) => setCountdownEnabled(e.target.checked)}
                        className="h-4 w-4 accent-[#E8742A]"
                      />
                    </label>
                    {countdownEnabled && (
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <span className="text-[11px] text-muted-foreground">
                          תאריך ושעת סיום:
                        </span>
                        <input
                          type="datetime-local"
                          dir="ltr"
                          value={countdownTarget}
                          onChange={(e) => setCountdownTarget(e.target.value)}
                          className="rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs tabular-nums"
                        />
                      </div>
                    )}
                  </div>

                  {/* Stock Scarcity Bar */}
                  <label className="flex items-center justify-between gap-3 rounded-lg border border-border bg-background p-3.5 cursor-pointer">
                    <div>
                      <div className="text-xs font-semibold">
                        סרגל מלאי מוגבל (&ldquo;נותרו רק {totalLiveStock} יחידות במלאי&rdquo;)
                      </div>
                      <div className="text-[11px] text-muted-foreground">
                        מסונכרן בזמן אמת למלאי הנוכחי של הפריטים המקושרים.
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={scarcityEnabled}
                      onChange={(e) => setScarcityEnabled(e.target.checked)}
                      className="h-4 w-4 accent-[#E8742A]"
                    />
                  </label>

                  {/* Promo Code Generator */}
                  <div className="rounded-lg border border-border bg-background p-3.5 space-y-2.5">
                    <div className="flex items-center gap-2 text-xs font-semibold">
                      <Tag className="h-4 w-4 text-[#E8742A]" />
                      <span>קוד קופון והנחה (Discount / Promo Code)</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        dir="ltr"
                        value={promoCode}
                        onChange={(e) =>
                          setPromoCode(e.target.value.toUpperCase())
                        }
                        placeholder="MALKA15"
                        className="w-36 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-mono uppercase"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          setPromoCode(generatePromoCode());
                          if (promoDiscountPercent === 0) {
                            setPromoDiscountPercent(10);
                          }
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-border bg-secondary px-3 py-1.5 text-xs font-semibold hover:bg-secondary/80 whitespace-nowrap"
                      >
                        <Sparkles className="h-3.5 w-3.5 text-[#E8742A]" />
                        <span>חולל קוד</span>
                      </button>
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs text-muted-foreground">הנחה:</span>
                        <input
                          type="number"
                          min={0}
                          max={90}
                          value={promoDiscountPercent}
                          onChange={(e) =>
                            setPromoDiscountPercent(
                              Math.max(
                                0,
                                Math.min(90, Math.round(Number(e.target.value) || 0)),
                              ),
                            )
                          }
                          className="w-16 rounded-lg border border-border bg-card px-2 py-1.5 text-xs text-center tabular-nums"
                        />
                        <span className="text-xs font-semibold">%</span>
                      </div>
                    </div>
                  </div>

                  {/* Testimonials */}
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold">
                        המלצות לקוחות ({testimonials.length})
                      </span>
                      <button
                        type="button"
                        onClick={addTestimonial}
                        className="inline-flex items-center gap-1 rounded-lg border border-border bg-background px-2.5 py-1 text-xs font-semibold hover:bg-secondary"
                      >
                        <Plus className="h-3.5 w-3.5 text-[#E8742A]" />
                        <span>הוסף המלצה</span>
                      </button>
                    </div>
                    <div className="space-y-2.5">
                      {testimonials.map((t) => (
                        <div
                          key={t.id}
                          className="rounded-lg border border-border bg-background p-3 space-y-2"
                        >
                          <div className="flex flex-wrap items-center gap-2">
                            <input
                              type="text"
                              value={t.name}
                              onChange={(e) =>
                                updateTestimonial(t.id, { name: e.target.value })
                              }
                              placeholder="שם הלקוח"
                              className="w-36 rounded border border-border bg-card px-2.5 py-1 text-xs font-semibold"
                            />
                            <input
                              type="text"
                              value={t.role}
                              onChange={(e) =>
                                updateTestimonial(t.id, { role: e.target.value })
                              }
                              placeholder="עסק / עיר"
                              className="flex-1 min-w-[120px] rounded border border-border bg-card px-2.5 py-1 text-xs"
                            />
                            <button
                              type="button"
                              onClick={() => removeTestimonial(t.id)}
                              aria-label="הסר המלצה"
                              className="text-destructive hover:opacity-80 p-1"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                          <textarea
                            rows={2}
                            value={t.quote}
                            onChange={(e) =>
                              updateTestimonial(t.id, { quote: e.target.value })
                            }
                            placeholder="ציטוט ההמלצה..."
                            className="w-full rounded border border-border bg-card px-2.5 py-1.5 text-xs"
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Checkout Mode & Order Bump */}
                <div className="rounded-xl border border-border bg-card p-5 space-y-4">
                  <h3 className="text-sm font-bold text-foreground">
                    אפשרויות הזמנה וקופה (Checkout & Upsell)
                  </h3>

                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <button
                      type="button"
                      onClick={() => setCheckoutMode('direct')}
                      className={`flex items-start gap-2.5 rounded-xl border p-3.5 text-right ${
                        checkoutMode === 'direct'
                          ? 'border-[#E8742A] bg-[#E8742A]/10'
                          : 'border-border bg-background'
                      }`}
                    >
                      <Zap className="h-4 w-4 text-[#E8742A] mt-0.5 shrink-0" />
                      <div>
                        <div className="text-xs font-bold">
                          טופס הזמנה ישיר מוטמע (Direct Checkout)
                        </div>
                        <div className="text-[11px] text-muted-foreground">
                          הלקוח ממלא פרטים ומשלם ישירות בדף ללא מעבר לעגלה.
                        </div>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => setCheckoutMode('cart')}
                      className={`flex items-start gap-2.5 rounded-xl border p-3.5 text-right ${
                        checkoutMode === 'cart'
                          ? 'border-[#E8742A] bg-[#E8742A]/10'
                          : 'border-border bg-background'
                      }`}
                    >
                      <ShoppingBag className="h-4 w-4 text-[#E8742A] mt-0.5 shrink-0" />
                      <div>
                        <div className="text-xs font-bold">
                          הוספה לסל קניות (Add to Cart)
                        </div>
                        <div className="text-[11px] text-muted-foreground">
                          מגירת סל קניות אינטראקטיבית לאיסוף מספר פריטים.
                        </div>
                      </div>
                    </button>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold mb-1">
                      הצעת שדרוג בקופה (Order Bump / Upsell — אופציונלי)
                    </label>
                    <select
                      value={orderBumpItemId}
                      onChange={(e) => setOrderBumpItemId(e.target.value)}
                      className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs"
                    >
                      <option value="">ללא Order Bump</option>
                      {items
                        .filter((i) => !linkedItemIds.includes(i.id))
                        .map((it) => (
                          <option key={it.id} value={it.id}>
                            {it.title} — {formatILS(it.price)} (מלאי: {it.stock})
                          </option>
                        ))}
                    </select>
                  </div>
                </div>
              </div>
            )}

            {/* ======================================================= */}
            {/* STEP 3: PUBLISH & SHARE                                 */}
            {/* ======================================================= */}
            {step === 3 && (
              <div className="space-y-5">
                <div className="rounded-xl border border-border bg-card p-5 space-y-4">
                  <h3 className="font-editorial text-lg font-bold text-foreground">
                    כתובת הדף, סטטוס ושיתוף
                  </h3>

                  <div>
                    <label className="block text-xs font-semibold mb-1">
                      כתובת מותאמת (Custom URL Slug) *
                    </label>
                    <div className="flex items-center gap-1.5" dir="ltr">
                      <span className="rounded-lg border border-border bg-secondary px-3 py-2 text-xs font-mono text-muted-foreground">
                        /sell/
                      </span>
                      <input
                        type="text"
                        value={slug}
                        onChange={(e) =>
                          setSlug(
                            e.target.value
                              .toLowerCase()
                              .replace(/[^a-z0-9-]/g, ''),
                          )
                        }
                        placeholder="summer-flash-sale"
                        className="flex-1 rounded-lg border border-border bg-background px-3.5 py-2 text-sm font-mono"
                      />
                    </div>
                  </div>

                  <div className="rounded-lg border border-border bg-background p-3.5 flex flex-wrap items-center justify-between gap-2">
                    <span
                      dir="ltr"
                      className="text-xs font-mono text-foreground truncate"
                    >
                      {fullShareUrl}
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={copyShareUrl}
                        className="inline-flex items-center gap-1 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-semibold hover:bg-secondary whitespace-nowrap"
                      >
                        {copiedUrl ? (
                          <Check className="h-3.5 w-3.5 text-emerald-700" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                        <span>{copiedUrl ? 'הקישור הועתק' : 'העתקת קישור'}</span>
                      </button>

                      {savedPage && (
                        <a
                          href={`/sell/${savedPage.slug}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-lg bg-[#E8742A] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#d5651e] whitespace-nowrap"
                        >
                          <span>צפייה בדף החי</span>
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                      )}
                    </div>
                  </div>

                  {/* Status Selector */}
                  <div className="space-y-2">
                    <span className="block text-xs font-semibold">
                      סטטוס פרסום הדף
                    </span>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                      {(
                        [
                          {
                            id: 'live',
                            label: 'פעיל (Live)',
                            desc: 'זמין מיד לכל הלקוחות.',
                          },
                          {
                            id: 'unlisted',
                            label: 'קישור בלבד (Unlisted)',
                            desc: 'נגיש רק למי שמקבל את הקישור.',
                          },
                          {
                            id: 'scheduled',
                            label: 'מתוזמן (Scheduled)',
                            desc: 'ייפתח אוטומטית בתאריך שנבחר.',
                          },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setStatus(opt.id)}
                          className={`rounded-xl border p-3 text-right transition-colors ${
                            status === opt.id
                              ? 'border-[#E8742A] bg-[#E8742A]/10'
                              : 'border-border bg-background hover:bg-secondary/50'
                          }`}
                        >
                          <div className="text-xs font-bold text-foreground">
                            {opt.label}
                          </div>
                          <div className="mt-0.5 text-[11px] text-muted-foreground">
                            {opt.desc}
                          </div>
                        </button>
                      ))}
                    </div>

                    {status === 'scheduled' && (
                      <div className="flex flex-wrap items-center gap-2 pt-2">
                        <CalendarClock className="h-4 w-4 text-[#E8742A]" />
                        <span className="text-xs font-medium">
                          תאריך ושעת פתיחה:
                        </span>
                        <input
                          type="datetime-local"
                          dir="ltr"
                          value={scheduledAt}
                          onChange={(e) => setScheduledAt(e.target.value)}
                          className="rounded-lg border border-border bg-background px-3 py-1.5 text-xs tabular-nums"
                        />
                      </div>
                    )}
                  </div>
                </div>

                {savedPage && (
                  <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-700/25 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-900">
                    <div className="flex items-center gap-2">
                      <Check className="h-4 w-4 shrink-0" />
                      <span>
                        דף המכירה נשמר בהצלחה וזמין בכתובת /sell/{savedPage.slug}
                      </span>
                    </div>
                    <a
                      href={`/sell/${savedPage.slug}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-bold underline"
                    >
                      <span>פתח דף לקוח</span>
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Live Compact Preview Sidebar */}
          <aside className="hidden lg:flex w-[340px] shrink-0 flex-col border-r border-border bg-secondary/45 p-5 overflow-y-auto">
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
                תצוגה מקדימה של דף המכירה
              </div>
              <div className="inline-flex items-center gap-0.5 rounded-md border border-border bg-background p-0.5">
                <button
                  type="button"
                  onClick={() => setPreviewCanvasMode('edit')}
                  className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[10px] font-semibold ${
                    previewCanvasMode === 'edit'
                      ? 'bg-[#E8742A] text-white'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  <Pencil className="h-2.5 w-2.5" />
                  <span>עריכה</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewCanvasMode('preview')}
                  className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[10px] font-semibold ${
                    previewCanvasMode === 'preview'
                      ? 'bg-[#E8742A] text-white'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  <Eye className="h-2.5 w-2.5" />
                  <span>תצוגה</span>
                </button>
              </div>
            </div>

            <div className="rounded-2xl border border-border bg-[#f6f2ea] overflow-hidden shadow-md">
              {countdownEnabled && (
                <div className="bg-[#231d19] px-3 py-2 text-center text-xs font-semibold text-[#F8FAFC] tabular-nums">
                  המבצע מסתיים בקרוב · 01 יום : 14 שע׳ : 28 דק׳
                </div>
              )}

              {effectivePreviewVideoUrl ? (
                <div className={videoHero.heroBackgroundMode ? 'relative' : 'relative p-3'}>
                  <VideoHeroSection
                    videoUrl={effectivePreviewVideoUrl}
                    config={videoHero}
                    fallbackPoster={
                      primaryPreviewMedia.mediaType === 'image'
                        ? primaryPreviewMedia.url
                        : ASSET_IMAGES.heroColors
                    }
                    compactPreview={true}
                    editorMode={previewCanvasMode === 'edit'}
                    onReplaceVideo={() => videoFileInputRef.current?.click()}
                    onDeleteVideo={videoUrl ? () => setVideoUrl('') : undefined}
                    onInlineChange={(patch) =>
                      setVideoHero((prev) => ({ ...prev, ...patch }))
                    }
                  />
                  {promoCode && promoDiscountPercent > 0 && (
                    <span className="absolute top-2.5 start-2.5 z-20 rounded-md bg-[#231d19]/90 px-2 py-0.5 text-xs font-bold text-[#F8FAFC] font-mono tabular-nums">
                      קופון {promoCode} · {promoDiscountPercent}%-
                    </span>
                  )}
                </div>
              ) : (
                <div className="aspect-[16/10] relative overflow-hidden">
                  <SafeImage
                    src={primaryPreviewMedia.url}
                    alt={headline}
                    className="h-full w-full object-cover"
                  />
                  {promoCode && promoDiscountPercent > 0 && (
                    <span className="absolute top-2.5 start-2.5 z-10 rounded-md bg-[#231d19] px-2 py-0.5 text-xs font-bold text-[#F8FAFC] font-mono tabular-nums">
                      קופון {promoCode} · {promoDiscountPercent}%-
                    </span>
                  )}
                </div>
              )}

              <div className="p-4 space-y-3">
                <h4 className="font-editorial text-lg font-bold leading-snug text-foreground">
                  {headline || 'כותרת דף המכירה'}
                </h4>
                {subheadline && (
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    {subheadline}
                  </p>
                )}

                {scarcityEnabled && (
                  <div className="rounded-lg border border-[#E8742A]/30 bg-[#E8742A]/10 px-3 py-2 space-y-1.5">
                    <div className="text-[11px] font-bold text-[#A94A11] tabular-nums">
                      נותרו רק {totalLiveStock} יחידות במלאי
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/70">
                      <div
                        className="h-full rounded-full bg-[#E8742A]"
                        style={{
                          width: `${Math.min(100, Math.max(12, totalLiveStock * 2))}%`,
                        }}
                      />
                    </div>
                  </div>
                )}

                <div className="flex items-baseline justify-between border-t border-border/70 pt-3">
                  <div>
                    <div className="font-editorial text-2xl font-bold text-foreground tabular-nums">
                      {formatILS(discountedPrice)}
                    </div>
                    {promoDiscountPercent > 0 && (
                      <div className="text-[11px] text-muted-foreground line-through tabular-nums">
                        {formatILS(combinedPrice)}
                      </div>
                    )}
                  </div>
                  <span className="text-[11px] text-muted-foreground">
                    {checkoutMode === 'direct' ? 'תשלום ישיר בדף' : 'הוספה לסל'}
                  </span>
                </div>

                {orderBumpItem && (
                  <div className="rounded-lg border border-dashed border-[#E8742A] bg-card p-2.5 text-[11px]">
                    <span className="font-bold text-[#C85E1B]">+ תוספת מומלצת: </span>
                    <span className="font-medium text-foreground">
                      {orderBumpItem.title} ({formatILS(orderBumpItem.price)})
                    </span>
                  </div>
                )}

                <div
                  className="w-full rounded-full py-2.5 text-center text-xs font-bold text-white shadow-xs"
                  style={{ backgroundColor: ctaColor }}
                >
                  {ctaText || 'להזמנה עכשיו'}
                </div>

                {testimonials[0] && (
                  <div className="rounded-lg border border-border bg-card p-2.5 space-y-1">
                    <div className="flex items-center gap-0.5 text-[#E8742A]">
                      {[1, 2, 3, 4, 5].map((n) => (
                        <Star key={n} className="h-3 w-3 fill-current" />
                      ))}
                    </div>
                    <p className="text-[11px] text-foreground/85 line-clamp-2">
                      &ldquo;{testimonials[0].quote}&rdquo;
                    </p>
                    <div className="text-[10px] font-semibold text-muted-foreground">
                      {testimonials[0].name}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </aside>
        </div>

        {/* Footer Navigation */}
        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-card px-5 py-4">
          <div className="flex items-center gap-2">
            {step > 1 && (
              <button
                type="button"
                onClick={() => setStep((s) => (s - 1) as BuilderStep)}
                className="rounded-lg border border-border bg-background px-4 py-2 text-xs font-semibold text-foreground hover:bg-secondary whitespace-nowrap"
              >
                חזרה לשלב הקודם
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-border bg-background px-4 py-2 text-xs font-semibold text-muted-foreground hover:text-foreground whitespace-nowrap"
            >
              סגירה
            </button>

            {step < 3 ? (
              <button
                type="button"
                onClick={() => goToStep((step + 1) as BuilderStep)}
                className="rounded-lg bg-foreground px-5 py-2 text-xs font-semibold text-background hover:opacity-90 whitespace-nowrap"
              >
                המשך לשלב הבא
              </button>
            ) : (
              <button
                type="button"
                disabled={saving}
                onClick={handlePublish}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#E8742A] px-5 py-2 text-xs font-semibold text-white hover:bg-[#d5651e] disabled:opacity-50 whitespace-nowrap"
              >
                {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>
                  {savedPage ? 'שמירת עדכונים בדף המכירה' : 'שמירה ופרסום דף המכירה'}
                </span>
              </button>
            )}
          </div>
        </footer>
      </div>
    </div>
  );
}
