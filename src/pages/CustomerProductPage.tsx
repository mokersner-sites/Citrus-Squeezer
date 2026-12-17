import { useEffect, useState } from 'react';
import {
  ArrowRight,
  Check,
  ChevronDown,
  Loader2,
  ShieldCheck,
  Star,
  Truck,
} from 'lucide-react';
import { ChromelessVideo } from '../components/ChromelessVideo.tsx';
import { SafeImage } from '../components/SafeImage.tsx';
import {
  VideoHeroSection,
  resolveVideoHeroConfig,
} from '../components/VideoHeroSection.tsx';
import {
  ASSET_IMAGES,
  formatILS,
  type CatalogItem,
  type ProductPageConfig,
  type ShippingOptionPublic,
  type StorePublicSettings,
} from '../shared/types.ts';

interface ProductPageResponse {
  page: ProductPageConfig;
  item: CatalogItem | null;
  related: CatalogItem[];
  storefront: {
    settings: StorePublicSettings;
    shippingOptions: ShippingOptionPublic[];
  };
}

const CUSTOMER_REVIEWS = [
  {
    name: 'יואב לוי',
    role: 'בעלים, קפה רוטשילד',
    quote:
      'מכונה שקטה בצורה מפתיעה. סוחטת עשרות כוסות בבוקר בלי להתחמם ובלי להפריע לשיחה בדלפק.',
  },
  {
    name: 'מיכל אברהם',
    role: 'מטבח ביתי, רעננה',
    quote:
      'הניקוי לוקח דקה בזכות הקערה והקונוסים הנשלפים. איכות בנייה שמרגישים מיד ביד.',
  },
  {
    name: 'עומר שפירא',
    role: 'מסעדת השוק, ירושלים',
    quote:
      'שירות מהיר, חשבונית מסודרת ומשלוח מדויק. עובדת ללא הפסקה כבר חודשים.',
  },
];

const PRODUCT_FAQS = [
  {
    q: 'כמה זמן לוקח המשלוח?',
    a: 'משלוח לנקודת איסוף אורך 3–5 ימי עסקים, ושליח עד הבית 2–4 ימי עסקים עם מספר מעקב מלא.',
  },
  {
    q: 'האם מקבלים חשבונית מס אוטומטית?',
    a: 'כן, מיד עם השלמת התשלום מופקת חשבונית מס/קבלה דיגיטלית ונשלחת לכתובת המייל.',
  },
  {
    q: 'איך מנקים את המוצר לאחר השימוש?',
    a: 'הקערה, המסנן והקונוסים נשלפים בשנייה ללא כלים וניתנים לשטיפה מהירה תחת מים זורמים.',
  },
];

interface CustomerProductPageProps {
  slug: string;
  onNavigate: (path: string) => void;
}

export function CustomerProductPage({
  slug,
  onNavigate,
}: CustomerProductPageProps) {
  const [data, setData] = useState<ProductPageResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [activeMediaIdx, setActiveMediaIdx] = useState(0);
  const [selectedVariantId, setSelectedVariantId] = useState<string | null>(null);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setNotFound(false);
    fetch(`/api/pages/product/${encodeURIComponent(slug)}`, {
      credentials: 'include',
      cache: 'no-store',
    })
      .then(async (res) => {
        if (!res.ok) {
          if (active) setNotFound(true);
          return;
        }
        const json = (await res.json()) as ProductPageResponse;
        if (!active) return;
        setData(json);
        setActiveMediaIdx(0);
        setSelectedVariantId(json.item?.variants[0]?.id ?? null);
        if (json.page.seoTitle || json.page.title) {
          document.title = json.page.seoTitle || json.page.title;
        }
      })
      .catch(() => {
        if (active) setNotFound(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [slug]);

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-[#E8742A]" />
      </div>
    );
  }

  if (notFound || !data) {
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center px-4 text-center space-y-4">
        <h1 className="font-editorial text-3xl font-bold text-foreground">
          דף המוצר לא נמצא
        </h1>
        <p className="text-sm text-muted-foreground max-w-md">
          ייתכן שהדף נמצא בטיוטה או שכתובת ה-URL השתנתה.
        </p>
        <button
          type="button"
          onClick={() => onNavigate('/')}
          className="inline-flex items-center gap-2 rounded-full bg-[#E8742A] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#d5651e]"
        >
          <ArrowRight className="h-4 w-4" />
          <span>חזרה לחנות הראשית</span>
        </button>
      </div>
    );
  }

  const { page, item, related, storefront } = data;
  const activeVariant =
    item?.variants.find((v) => v.id === selectedVariantId) ?? null;
  const displayPrice = activeVariant?.price ?? item?.price ?? storefront.settings.price;
  const displayStock = activeVariant?.stock ?? item?.stock ?? 0;
  const displaySku = activeVariant?.sku ?? item?.sku ?? storefront.settings.catalogNumber;
  const mediaList =
    item && item.media.length > 0
      ? item.media
      : [
          {
            id: 'default',
            url: ASSET_IMAGES.heroColors,
            mediaType: 'image' as const,
            alt: page.title,
            isPrimary: true,
          },
        ];
  const currentMedia = mediaList[activeMediaIdx] ?? mediaList[0];

  const shellClass =
    page.themeLayout === 'showcase'
      ? 'dark bg-[#1d1815] text-[#F8FAFC]'
      : page.themeLayout === 'minimal'
        ? 'bg-white text-foreground'
        : page.themeLayout === 'classic'
          ? 'bg-[#faf8f4] text-foreground'
          : 'bg-background text-foreground';

  const cardClass =
    page.themeLayout === 'showcase'
      ? 'bg-[#2a231e] border-white/12 text-[#F8FAFC]'
      : 'bg-card border-border/80 text-foreground';

  return (
    <div className={`min-h-screen ${shellClass}`}>
      {/* Sticky Header */}
      <header className="sticky top-0 z-30 border-b border-current/10 backdrop-blur-md bg-inherit/90">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <button
            type="button"
            onClick={() => onNavigate('/')}
            className="flex items-center gap-3 text-right"
          >
            <SafeImage
              src={ASSET_IMAGES.logo}
              alt={storefront.settings.brandName}
              className="h-9 w-9 rounded-full object-cover border border-current/15"
            />
            <span className="font-editorial text-xl font-bold">
              {storefront.settings.brandName}
            </span>
          </button>

          <div className="flex items-center gap-3">
            {page.status === 'draft' && (
              <span className="rounded-md bg-amber-500/20 px-2.5 py-1 text-xs font-semibold text-amber-600">
                תצוגת טיוטה (מנהל)
              </span>
            )}
            <button
              type="button"
              onClick={() => onNavigate('/#order')}
              className="rounded-full bg-[#E8742A] px-5 py-2 text-xs font-semibold text-white hover:bg-[#d5651e] tabular-nums whitespace-nowrap"
            >
              להזמנה · {formatILS(displayPrice)}
            </button>
          </div>
        </div>
      </header>

      <main className="pb-16">
        {page.blocks
          .filter((b) => b.visible)
          .map((block) => {
            if (block.type === 'hero') {
              return (
                <section
                  key={block.id}
                  className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8 grid grid-cols-1 gap-10 lg:grid-cols-2 items-center"
                >
                  <div className="space-y-5">
                    <div className="text-xs sm:text-sm font-medium text-[#B95619]">
                      {page.themeLayout === 'original_storefront'
                        ? storefront.settings.heroEyebrow
                        : `${item?.category || 'ציוד מקצועי'} · ${item?.brand || storefront.settings.brandName}`}
                    </div>
                    <h1 className="font-editorial text-4xl sm:text-5xl font-bold leading-tight">
                      {page.title}
                    </h1>
                    {item?.description && (
                      <p className="text-base opacity-80 leading-relaxed">
                        {item.description}
                      </p>
                    )}

                    <div className="flex flex-wrap items-baseline gap-3">
                      <span className="font-editorial text-4xl font-bold tabular-nums">
                        {formatILS(displayPrice)}
                      </span>
                      {item?.compareAtPrice && item.compareAtPrice > displayPrice && (
                        <span className="text-lg line-through opacity-50 tabular-nums">
                          {formatILS(item.compareAtPrice)}
                        </span>
                      )}
                      <span className="text-xs opacity-70">כולל מע״מ</span>
                    </div>

                    {item && item.variants.length > 0 && (
                      <div className="space-y-2">
                        <div className="text-xs font-semibold opacity-75">
                          בחרו וריאנט:
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {item.variants.map((v) => {
                            const selected = v.id === activeVariant?.id;
                            return (
                              <button
                                key={v.id}
                                type="button"
                                onClick={() => setSelectedVariantId(v.id)}
                                className={`rounded-xl border px-4 py-2 text-xs font-semibold transition-colors ${
                                  selected
                                    ? 'border-[#E8742A] bg-[#E8742A] text-white'
                                    : 'border-current/20 hover:border-[#E8742A]'
                                }`}
                              >
                                {v.title} · {formatILS(v.price)}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-3 pt-2">
                      <button
                        type="button"
                        onClick={() => onNavigate('/#order')}
                        className="rounded-full bg-[#E8742A] px-8 py-3.5 text-sm font-bold text-white shadow-sm hover:bg-[#d5651e]"
                      >
                        להזמנה מיידית · {formatILS(displayPrice)}
                      </button>
                      <span className="text-xs font-medium opacity-75 tabular-nums">
                        {displayStock > 0
                          ? `זמין במלאי (${displayStock} יחידות)`
                          : item?.allowBackorders
                            ? 'זמין להזמנה מוקדמת'
                            : 'אזל זמנית מהמלאי'}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-5 pt-2 text-xs opacity-75">
                      <span className="inline-flex items-center gap-1.5">
                        <Truck className="h-4 w-4 text-[#E8742A]" />
                        <span>משלוח מהיר לכל הארץ</span>
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <ShieldCheck className="h-4 w-4 text-[#E8742A]" />
                        <span>תשלום מאובטח וחשבונית אוטומטית</span>
                      </span>
                    </div>
                  </div>

                  {/* Interactive Media Showcase */}
                  <div className="space-y-3">
                    <div
                      className={`aspect-[4/3] overflow-hidden rounded-3xl ${
                        currentMedia.mediaType === 'video'
                          ? ''
                          : 'border border-current/10 bg-black/5'
                      }`}
                    >
                      {currentMedia.mediaType === 'video' ? (
                        <ChromelessVideo
                          key={currentMedia.url}
                          src={currentMedia.url}
                          showControls={false}
                          title={currentMedia.alt || page.title}
                          fallbackImage={ASSET_IMAGES.heroColors}
                          className="rounded-3xl"
                        />
                      ) : (
                        <SafeImage
                          src={currentMedia.url}
                          alt={currentMedia.alt || page.title}
                          className="h-full w-full object-cover"
                        />
                      )}
                    </div>
                    {mediaList.length > 1 && (
                      <div className="flex items-center gap-2 overflow-x-auto pb-1">
                        {mediaList.map((m, idx) => (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => setActiveMediaIdx(idx)}
                            className={`h-16 w-20 shrink-0 overflow-hidden rounded-xl border-2 transition-all ${
                              idx === activeMediaIdx
                                ? 'border-[#E8742A]'
                                : 'border-transparent opacity-70 hover:opacity-100'
                            }`}
                          >
                            {m.mediaType === 'video' ? (
                              <video
                                src={m.url}
                                muted
                                playsInline
                                controls={false}
                                disablePictureInPicture
                                preload="metadata"
                                className="chromeless-video h-full w-full object-cover pointer-events-none"
                              />
                            ) : (
                              <SafeImage
                                src={m.url}
                                alt={m.alt}
                                className="h-full w-full object-cover"
                              />
                            )}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </section>
              );
            }

            if (block.type === 'video') {
              const resolvedVideoUrl =
                block.videoUrl?.trim() ||
                item?.media.find((m) => m.mediaType === 'video')?.url ||
                '';
              const heroCfg = resolveVideoHeroConfig(
                block.videoHero,
                Boolean(block.showControls),
              );
              if (!resolvedVideoUrl && !heroCfg.posterUrl) return null;
              if (heroCfg.heroBackgroundMode) {
                return (
                  <VideoHeroSection
                    key={block.id}
                    videoUrl={resolvedVideoUrl}
                    config={heroCfg}
                    fallbackPoster={ASSET_IMAGES.orangeDetail}
                    onNavigate={onNavigate}
                  />
                );
              }
              return (
                <section
                  key={block.id}
                  className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8"
                >
                  <VideoHeroSection
                    videoUrl={resolvedVideoUrl}
                    config={heroCfg}
                    fallbackPoster={ASSET_IMAGES.orangeDetail}
                    onNavigate={onNavigate}
                  />
                </section>
              );
            }

            if (block.type === 'details') {
              return (
                <section
                  key={block.id}
                  id="details"
                  className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8 space-y-8"
                >
                  <h2 className="font-editorial text-3xl font-bold">
                    {page.themeLayout === 'original_storefront'
                      ? 'בנויה לעבוד קשה — מתוכננת להישאר שקטה ונקייה'
                      : 'פרטי מוצר ומפרט'}
                  </h2>

                  {page.themeLayout === 'original_storefront' && (
                    <div className="overflow-hidden rounded-3xl border border-border/80 bg-[#EDE6D9] p-6 sm:p-8 space-y-5">
                      <div>
                        <p className="text-xs sm:text-sm font-medium text-[#B95619]">
                          {storefront.settings.quietBadge}
                        </p>
                        <h3 className="font-editorial mt-1 text-2xl sm:text-3xl font-bold text-foreground">
                          {storefront.settings.quietTitle}
                        </h3>
                        <p className="mt-2 text-sm sm:text-base text-foreground/80 max-w-3xl leading-[1.6]">
                          {storefront.settings.quietText}
                        </p>
                      </div>
                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                        <div className="rounded-xl border border-border/70 bg-card/90 p-4">
                          <div className="font-editorial text-2xl font-bold text-[#C85E1B] tabular-nums">
                            1500 סל״ד
                          </div>
                          <div className="mt-1 text-sm font-semibold text-foreground">
                            סיבוב יציב ומאוזן
                          </div>
                        </div>
                        <div className="rounded-xl border border-border/70 bg-card/90 p-4">
                          <div className="font-editorial text-2xl font-bold text-[#C85E1B] tabular-nums">
                            1/6 כ״ס
                          </div>
                          <div className="mt-1 text-sm font-semibold text-foreground">
                            מנוע השראה עם הגנה תרמית
                          </div>
                        </div>
                        <div className="rounded-xl border border-border/70 bg-card/90 p-4">
                          <div className="font-editorial text-2xl font-bold text-[#C85E1B] tabular-nums">
                            6 ק״ג
                          </div>
                          <div className="mt-1 text-sm font-semibold text-foreground">
                            משקל נטו יציב
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <div className={`rounded-2xl border p-5 ${cardClass}`}>
                      <div className="text-xs opacity-65">מק״ט</div>
                      <div className="mt-1 font-mono text-base font-bold">
                        {displaySku}
                      </div>
                    </div>
                    <div className={`rounded-2xl border p-5 ${cardClass}`}>
                      <div className="text-xs opacity-65">מותג</div>
                      <div className="mt-1 text-base font-bold">
                        {item?.brand || storefront.settings.brandName}
                      </div>
                    </div>
                    <div className={`rounded-2xl border p-5 ${cardClass}`}>
                      <div className="text-xs opacity-65">משקל</div>
                      <div className="mt-1 text-base font-bold tabular-nums">
                        {item?.weightKg ? `${item.weightKg} ק״ג` : '6 ק״ג'}
                      </div>
                    </div>
                    <div className={`rounded-2xl border p-5 ${cardClass}`}>
                      <div className="text-xs opacity-65">מידות (ס״מ)</div>
                      <div className="mt-1 text-base font-bold tabular-nums">
                        {item?.lengthCm && item.widthCm && item.heightCm
                          ? `${item.lengthCm}×${item.widthCm}×${item.heightCm}`
                          : '36×20×26'}
                      </div>
                    </div>
                  </div>
                  {item && item.tags.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {item.tags.map((t) => (
                        <span
                          key={t}
                          className="inline-flex items-center gap-1 rounded-lg border border-current/15 px-3 py-1 text-xs font-medium"
                        >
                          <Check className="h-3.5 w-3.5 text-[#E8742A]" />
                          <span>{t}</span>
                        </span>
                      ))}
                    </div>
                  )}
                </section>
              );
            }

            if (block.type === 'gallery') {
              return (
                <section
                  key={block.id}
                  className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8 space-y-5"
                >
                  <h2 className="font-editorial text-3xl font-bold">
                    גלריית תמונות
                  </h2>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {mediaList.map((m) => (
                      <div
                        key={m.id}
                        className={`aspect-[4/3] overflow-hidden rounded-2xl ${
                          m.mediaType === 'video'
                            ? ''
                            : 'border border-current/10'
                        }`}
                      >
                        {m.mediaType === 'video' ? (
                          <ChromelessVideo
                            src={m.url}
                            showControls={false}
                            title={m.alt || page.title}
                            fallbackImage={ASSET_IMAGES.orangeDetail}
                            className="rounded-2xl"
                          />
                        ) : (
                          <SafeImage
                            src={m.url}
                            alt={m.alt || page.title}
                            className="h-full w-full object-cover"
                          />
                        )}
                      </div>
                    ))}
                  </div>
                </section>
              );
            }

            if (block.type === 'reviews') {
              return (
                <section
                  key={block.id}
                  className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8 space-y-5"
                >
                  <h2 className="font-editorial text-3xl font-bold">
                    ביקורות לקוחות
                  </h2>
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                    {CUSTOMER_REVIEWS.map((rev) => (
                      <article
                        key={rev.name}
                        className={`rounded-2xl border p-5 space-y-3 ${cardClass}`}
                      >
                        <div className="flex items-center gap-0.5 text-[#E8742A]">
                          {[1, 2, 3, 4, 5].map((n) => (
                            <Star key={n} className="h-4 w-4 fill-current" />
                          ))}
                        </div>
                        <p className="text-sm leading-relaxed opacity-85">
                          &ldquo;{rev.quote}&rdquo;
                        </p>
                        <div className="text-xs font-bold">
                          {rev.name}{' '}
                          <span className="font-normal opacity-65">
                            · {rev.role}
                          </span>
                        </div>
                      </article>
                    ))}
                  </div>
                </section>
              );
            }

            if (block.type === 'faq') {
              return (
                <section
                  key={block.id}
                  className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8 space-y-5"
                >
                  <div className="max-w-3xl space-y-5">
                    <h2 className="font-editorial text-3xl font-bold">
                      שאלות נפוצות
                    </h2>
                    <div className="space-y-3">
                      {PRODUCT_FAQS.map((faq, idx) => {
                        const isOpen = openFaq === idx;
                        return (
                          <div
                            key={faq.q}
                            className={`rounded-2xl border ${cardClass}`}
                          >
                            <button
                              type="button"
                              onClick={() => setOpenFaq(isOpen ? null : idx)}
                              className="flex w-full items-center justify-between gap-4 px-5 py-4 text-start text-sm font-bold"
                            >
                              <span>{faq.q}</span>
                              <ChevronDown
                                className={`h-4 w-4 shrink-0 transition-transform ${
                                  isOpen ? 'rotate-180' : ''
                                }`}
                              />
                            </button>
                            {isOpen && (
                              <div className="border-t border-current/10 px-5 py-4 text-sm opacity-80 leading-relaxed">
                                {faq.a}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </section>
              );
            }

            // Related products
            if (related.length === 0) return null;
            return (
              <section
                key={block.id}
                className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8 space-y-5"
              >
                <h2 className="font-editorial text-3xl font-bold">
                  מוצרים קשורים
                </h2>
                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                  {related.map((rel) => {
                    const thumb =
                      rel.media.find((m) => m.isPrimary)?.url ??
                      rel.media[0]?.url ??
                      ASSET_IMAGES.stainlessParts;
                    return (
                      <div
                        key={rel.id}
                        className={`overflow-hidden rounded-2xl border ${cardClass}`}
                      >
                        <div className="aspect-[4/3] overflow-hidden">
                          <SafeImage
                            src={thumb}
                            alt={rel.title}
                            className="h-full w-full object-cover"
                          />
                        </div>
                        <div className="p-4 space-y-2">
                          <h3 className="font-bold text-base">{rel.title}</h3>
                          <div className="font-editorial text-xl font-bold text-[#E8742A] tabular-nums">
                            {formatILS(rel.price)}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })}
      </main>
    </div>
  );
}
