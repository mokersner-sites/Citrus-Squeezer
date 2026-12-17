import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Check,
  Clock,
  Flame,
  Loader2,
  ShieldCheck,
  ShoppingBag,
  Star,
  Tag,
  Truck,
  X,
} from 'lucide-react';
import { ChromelessVideo } from '../components/ChromelessVideo.tsx';
import { SafeImage } from '../components/SafeImage.tsx';
import {
  VideoHeroSection,
  resolveVideoHeroConfig,
} from '../components/VideoHeroSection.tsx';
import { parseSafeRichText } from '../lib/admin-client.ts';
import {
  ASSET_IMAGES,
  formatILS,
  type CatalogItem,
  type SellPageConfig,
  type ShippingMethodId,
  type ShippingOptionPublic,
  type StorePublicSettings,
} from '../shared/types.ts';

interface SellPageResponse {
  page: SellPageConfig;
  items: CatalogItem[];
  orderBumpItem: CatalogItem | null;
  storefront: {
    settings: StorePublicSettings;
    shippingOptions: ShippingOptionPublic[];
  };
}

function useCountdown(targetIso: string, enabled: boolean) {
  const [remainingMs, setRemainingMs] = useState<number>(() => {
    if (!enabled || !targetIso) return 0;
    const ms = Date.parse(targetIso) - Date.now();
    return Number.isFinite(ms) ? Math.max(0, ms) : 0;
  });

  useEffect(() => {
    if (!enabled || !targetIso) return;
    const tick = () => {
      const ms = Date.parse(targetIso) - Date.now();
      setRemainingMs(Number.isFinite(ms) ? Math.max(0, ms) : 0);
    };
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [targetIso, enabled]);

  const totalSec = Math.floor(remainingMs / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;

  return { remainingMs, days, hours, minutes, seconds };
}

interface CustomerSellPageProps {
  slug: string;
  onNavigate: (path: string) => void;
}

export function CustomerSellPage({ slug, onNavigate }: CustomerSellPageProps) {
  const [data, setData] = useState<SellPageResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  // Interactive selections
  const [selectedVariants, setSelectedVariants] = useState<Record<string, string>>(
    {},
  );
  const [includeOrderBump, setIncludeOrderBump] = useState(false);
  const [promoInput, setPromoInput] = useState('');
  const [promoApplied, setPromoApplied] = useState(false);
  const [promoError, setPromoError] = useState<string | null>(null);

  // Cart mode state
  const [cartOpen, setCartOpen] = useState(false);
  const [cartQty, setCartQty] = useState(0);

  // Direct checkout form state
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [city, setCity] = useState('');
  const [street, setStreet] = useState('');
  const [houseNumber, setHouseNumber] = useState('');
  const [shippingMethod, setShippingMethod] =
    useState<ShippingMethodId>('post_home');
  const [submitting, setSubmitting] = useState(false);
  const [orderError, setOrderError] = useState<string | null>(null);
  const [orderSuccess, setOrderSuccess] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setNotFound(false);
    fetch(`/api/pages/sell/${encodeURIComponent(slug)}`, {
      credentials: 'include',
      cache: 'no-store',
    })
      .then(async (res) => {
        if (!res.ok) {
          if (active) setNotFound(true);
          return;
        }
        const json = (await res.json()) as SellPageResponse;
        if (!active) return;
        setData(json);
        document.title = `${json.page.headline} | ${json.storefront.settings.brandName}`;
        const defaults: Record<string, string> = {};
        for (const it of json.items) {
          if (it.variants[0]) defaults[it.id] = it.variants[0].id;
        }
        setSelectedVariants(defaults);
        if (json.storefront.shippingOptions[0]) {
          setShippingMethod(json.storefront.shippingOptions[0].id);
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

  const countdown = useCountdown(
    data?.page.countdownTarget ?? '',
    Boolean(data?.page.countdownEnabled),
  );

  const itemsSubtotal = useMemo(() => {
    if (!data) return 0;
    return data.items.reduce((sum, it) => {
      const chosen = it.variants.find((v) => v.id === selectedVariants[it.id]);
      return sum + (chosen?.price ?? it.price);
    }, 0);
  }, [data, selectedVariants]);

  const bumpPrice =
    includeOrderBump && data?.orderBumpItem ? data.orderBumpItem.price : 0;

  const discountAmount =
    promoApplied && data && data.page.promoDiscountPercent > 0
      ? Math.round(itemsSubtotal * (data.page.promoDiscountPercent / 100))
      : 0;

  const activeShipping = data?.storefront.shippingOptions.find(
    (s) => s.id === shippingMethod,
  );
  const shippingPrice = activeShipping?.price ?? 0;
  const grandTotal = Math.max(0, itemsSubtotal - discountAmount + bumpPrice + shippingPrice);

  const totalLiveStock = useMemo(
    () => (data?.items ?? []).reduce((sum, i) => sum + i.stock, 0),
    [data],
  );

  const richBlocks = useMemo(
    () => parseSafeRichText(data?.page.description ?? ''),
    [data?.page.description],
  );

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
          דף המכירה לא נמצא או טרם נפתח
        </h1>
        <p className="text-sm text-muted-foreground max-w-md">
          בדקו את הקישור או חזרו לחנות הראשית שלנו.
        </p>
        <button
          type="button"
          onClick={() => onNavigate('/')}
          className="inline-flex items-center gap-2 rounded-full bg-[#E8742A] px-6 py-2.5 text-sm font-semibold text-white"
        >
          <ArrowRight className="h-4 w-4" />
          <span>חזרה לחנות</span>
        </button>
      </div>
    );
  }

  const { page, items, orderBumpItem, storefront } = data;
  const heroMedia =
    items[0]?.media.find((m) => m.isPrimary) ??
    items[0]?.media[0] ?? {
      id: 'fallback',
      url: ASSET_IMAGES.heroColors,
      mediaType: 'image' as const,
      alt: page.headline,
      isPrimary: true,
    };

  const handleApplyPromo = () => {
    setPromoError(null);
    const entered = promoInput.trim().toUpperCase();
    if (!entered) return;
    if (page.promoCode && entered === page.promoCode.toUpperCase()) {
      setPromoApplied(true);
    } else {
      setPromoApplied(false);
      setPromoError('קוד הקופון אינו תקין עבור מבצע זה.');
    }
  };

  const handleCheckoutSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setOrderError(null);
    setOrderSuccess(null);

    if (
      fullName.trim().length < 2 ||
      phone.trim().length < 9 ||
      !email.includes('@') ||
      city.trim().length < 2 ||
      street.trim().length < 2 ||
      houseNumber.trim().length < 1
    ) {
      setOrderError('אנא מלאו את כל שדות הפרטים והכתובת למשלוח.');
      return;
    }

    setSubmitting(true);
    try {
      // Submit through the real store payment/order pipeline
      const res = await fetch('/api/payments/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: fullName.trim(),
          phone: phone.trim(),
          email: email.trim(),
          city: city.trim(),
          street: street.trim(),
          houseNumber: houseNumber.trim(),
          notes: `דף מכירה /sell/${page.slug}${promoApplied ? ` | קופון ${page.promoCode}` : ''}${includeOrderBump && orderBumpItem ? ` | תוספת: ${orderBumpItem.title}` : ''}`,
          color: 'orange',
          quantity: 1,
          shippingMethod,
        }),
      });
      const json = (await res.json().catch(() => null)) as {
        ok?: boolean;
        paymentUrl?: string;
        redirectUrl?: string;
        error?: string;
      } | null;

      if (res.ok && json?.ok) {
        if (json.paymentUrl) {
          window.location.href = json.paymentUrl;
          return;
        }
        if (json.redirectUrl) {
          onNavigate(json.redirectUrl);
          return;
        }
        setOrderSuccess('ההזמנה התקבלה בהצלחה! ניצור איתך קשר לאישור משלוח.');
        return;
      }
      setOrderError(
        json?.error || 'לא ניתן להשלים את ההזמנה כרגע. נסו שוב בעוד רגע.',
      );
    } catch {
      setOrderError('שגיאת תקשורת מול השרת.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Optional Live Countdown Banner */}
      {page.countdownEnabled && countdown.remainingMs > 0 && (
        <div className="bg-[#231d19] text-[#F8FAFC] px-4 py-2.5 text-center text-xs sm:text-sm font-medium">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-center gap-3 tabular-nums">
            <span className="inline-flex items-center gap-1.5 font-semibold text-[#F59E6C]">
              <Clock className="h-4 w-4" />
              <span>ההטבה מסתיימת בעוד:</span>
            </span>
            <span className="font-mono font-bold tracking-wider tabular-nums">
              {countdown.days} ימים · {String(countdown.hours).padStart(2, '0')}:
              {String(countdown.minutes).padStart(2, '0')}:
              {String(countdown.seconds).padStart(2, '0')}
            </span>
          </div>
        </div>
      )}

      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-border/80 bg-[#f6f2ea]/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <button
            type="button"
            onClick={() => onNavigate('/')}
            className="flex items-center gap-3"
          >
            <SafeImage
              src={ASSET_IMAGES.logo}
              alt={storefront.settings.brandName}
              className="h-9 w-9 rounded-full object-cover border border-border"
            />
            <span className="font-editorial text-xl font-bold">
              {storefront.settings.brandName}
            </span>
          </button>

          <div className="flex items-center gap-2.5">
            {page.checkoutMode === 'cart' ? (
              <button
                type="button"
                onClick={() => setCartOpen(true)}
                className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-4 py-2 text-xs font-semibold text-foreground hover:bg-secondary whitespace-nowrap"
              >
                <ShoppingBag className="h-4 w-4 text-[#E8742A]" />
                <span>סל קניות ({cartQty})</span>
              </button>
            ) : (
              <a
                href="#sell-checkout"
                className="rounded-full px-5 py-2 text-xs font-bold text-white shadow-xs whitespace-nowrap"
                style={{ backgroundColor: page.ctaColor }}
              >
                {page.ctaText}
              </a>
            )}
          </div>
        </div>
      </header>

      {/* Full-Screen Hero Background Video (when Hero Background Mode is enabled and video exists) */}
      {(() => {
        const customVideoUrl = page.videoUrl?.trim() || '';
        const activeVideoUrl =
          customVideoUrl ||
          (heroMedia.mediaType === 'video' ? heroMedia.url : '');
        const heroCfg = resolveVideoHeroConfig(
          page.videoHero,
          Boolean(page.videoShowControls),
        );
        if (!activeVideoUrl || !heroCfg.heroBackgroundMode) return null;
        return (
          <VideoHeroSection
            videoUrl={activeVideoUrl}
            config={{
              ...heroCfg,
              headline: heroCfg.headline || page.headline,
              subheadline: heroCfg.subheadline || page.subheadline,
              ctaLabel: heroCfg.ctaLabel || page.ctaText,
              ctaHref: heroCfg.ctaHref || '#sell-checkout',
              ctaColor: heroCfg.ctaColor || page.ctaColor,
            }}
            fallbackPoster={ASSET_IMAGES.heroColors}
            onNavigate={onNavigate}
          />
        );
      })()}

      <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8 space-y-14">
        {/* Hero Split */}
        <section className="grid grid-cols-1 gap-10 lg:grid-cols-2 items-center">
          <div className="space-y-5">
            {page.template === 'original_storefront' && (
              <p className="text-xs sm:text-sm font-medium text-[#B95619]">
                {storefront.settings.heroEyebrow}
              </p>
            )}
            {page.promoCode && page.promoDiscountPercent > 0 && (
              <div className="inline-flex items-center gap-2 rounded-lg border border-[#E8742A]/35 bg-[#E8742A]/10 px-3 py-1.5 text-xs font-bold text-[#A94A11]">
                <Tag className="h-3.5 w-3.5" />
                <span>
                  קוד קופון בלעדי:{' '}
                  <span className="font-mono">{page.promoCode}</span> (
                  {page.promoDiscountPercent}% הנחה)
                </span>
              </div>
            )}

            <h1 className="font-editorial text-4xl sm:text-5xl font-bold leading-tight text-foreground">
              {page.headline}
            </h1>

            {page.subheadline && (
              <p className="text-base sm:text-lg text-muted-foreground leading-relaxed">
                {page.subheadline}
              </p>
            )}

            {/* Live Stock Scarcity Bar */}
            {page.scarcityEnabled && (
              <div className="rounded-2xl border border-[#E8742A]/30 bg-card p-4 space-y-2">
                <div className="flex items-center justify-between text-xs font-bold text-[#A94A11] tabular-nums">
                  <span className="inline-flex items-center gap-1.5">
                    <Flame className="h-4 w-4 text-[#E8742A]" />
                    <span>
                      {totalLiveStock > 0
                        ? `נותרו רק ${totalLiveStock} יחידות במלאי במחיר המבצע`
                        : 'המלאי למבצע זה אזל'}
                    </span>
                  </span>
                  <span>מלאי חי</span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-secondary">
                  <div
                    className="h-full rounded-full bg-[#E8742A] transition-all"
                    style={{
                      width: `${Math.min(100, Math.max(8, totalLiveStock * 2.5))}%`,
                    }}
                  />
                </div>
              </div>
            )}

            {/* Price Summary & CTA */}
            <div className="flex flex-wrap items-baseline gap-3">
              <span className="font-editorial text-4xl font-bold text-foreground tabular-nums">
                {formatILS(itemsSubtotal - discountAmount)}
              </span>
              {discountAmount > 0 && (
                <span className="text-lg text-muted-foreground line-through tabular-nums">
                  {formatILS(itemsSubtotal)}
                </span>
              )}
              <span className="text-xs text-muted-foreground">כולל מע״מ</span>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {page.checkoutMode === 'cart' ? (
                <button
                  type="button"
                  onClick={() => {
                    setCartQty((q) => q + 1);
                    setCartOpen(true);
                  }}
                  className="rounded-full px-8 py-3.5 text-sm font-bold text-white shadow-sm hover:opacity-95"
                  style={{ backgroundColor: page.ctaColor }}
                >
                  {page.ctaText}
                </button>
              ) : (
                <a
                  href="#sell-checkout"
                  className="rounded-full px-8 py-3.5 text-sm font-bold text-white shadow-sm hover:opacity-95"
                  style={{ backgroundColor: page.ctaColor }}
                >
                  {page.ctaText}
                </a>
              )}
            </div>
          </div>

          {/* Primary Showcase Media */}
          {(() => {
            const customVideoUrl = page.videoUrl?.trim();
            const isVideoHero = Boolean(customVideoUrl) || heroMedia.mediaType === 'video';
            const activeVideoUrl = customVideoUrl || heroMedia.url;
            return (
              <div
                className={`overflow-hidden rounded-3xl aspect-[4/3] ${
                  isVideoHero ? '' : 'border border-border bg-card shadow-sm'
                }`}
              >
                {isVideoHero ? (
                  <ChromelessVideo
                    src={activeVideoUrl}
                    showControls={Boolean(page.videoShowControls)}
                    title={page.headline}
                    fallbackImage={ASSET_IMAGES.heroColors}
                    className="rounded-3xl"
                  />
                ) : (
                  <SafeImage
                    src={heroMedia.url}
                    alt={heroMedia.alt || page.headline}
                    className="h-full w-full object-cover"
                  />
                )}
              </div>
            );
          })()}
        </section>

        {/* Linked Products Included in This Offer */}
        <section className="space-y-4">
          <h2 className="font-editorial text-2xl sm:text-3xl font-bold text-foreground">
            {items.length > 1 ? 'המוצרים הכלולים בחבילה' : 'פרטי המוצר ובחירת וריאנט'}
          </h2>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {items.map((item) => {
              const thumb =
                item.media.find((m) => m.isPrimary)?.url ??
                item.media[0]?.url ??
                ASSET_IMAGES.heroColors;
              const chosenVar = item.variants.find(
                (v) => v.id === selectedVariants[item.id],
              );
              return (
                <div
                  key={item.id}
                  className="rounded-2xl border border-border/80 bg-card p-5 flex flex-col sm:flex-row gap-4"
                >
                  <SafeImage
                    src={thumb}
                    alt={item.title}
                    className="h-28 w-28 rounded-xl object-cover border border-border shrink-0"
                  />
                  <div className="flex-1 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-bold text-base text-foreground">
                        {item.title}
                      </h3>
                      <span className="font-editorial text-xl font-bold text-[#C85E1B] tabular-nums shrink-0">
                        {formatILS(chosenVar?.price ?? item.price)}
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground leading-relaxed">
                      {item.description}
                    </p>
                    {item.variants.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {item.variants.map((v) => {
                          const active = v.id === chosenVar?.id;
                          return (
                            <button
                              key={v.id}
                              type="button"
                              onClick={() =>
                                setSelectedVariants((prev) => ({
                                  ...prev,
                                  [item.id]: v.id,
                                }))
                              }
                              className={`rounded-lg border px-3 py-1 text-xs font-semibold transition-colors ${
                                active
                                  ? 'border-[#E8742A] bg-[#E8742A] text-white'
                                  : 'border-border bg-background text-foreground hover:bg-secondary'
                              }`}
                            >
                              {v.title}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Rich-Text Sales Story (Rendered Safely Without dangerouslySetInnerHTML) */}
        {richBlocks.length > 0 && (
          <section className="rounded-3xl border border-border/80 bg-card p-6 sm:p-10 space-y-4">
            {richBlocks.map((blk, i) => {
              const content = blk.segments.map((seg, j) =>
                seg.bold ? (
                  <strong key={j} className="font-bold text-foreground">
                    {seg.text}
                  </strong>
                ) : (
                  <span key={j}>{seg.text}</span>
                ),
              );
              if (blk.type === 'heading') {
                return (
                  <h2
                    key={i}
                    className="font-editorial text-2xl sm:text-3xl font-bold text-foreground pt-2 first:pt-0"
                  >
                    {content}
                  </h2>
                );
              }
              if (blk.type === 'bullet') {
                return (
                  <div
                    key={i}
                    className="flex items-start gap-2.5 text-sm sm:text-base text-foreground/90"
                  >
                    <Check className="h-4 w-4 text-[#E8742A] mt-1 shrink-0" />
                    <span>{content}</span>
                  </div>
                );
              }
              return (
                <p
                  key={i}
                  className="text-sm sm:text-base text-foreground/85 leading-relaxed"
                >
                  {content}
                </p>
              );
            })}
          </section>
        )}

        {/* Original Storefront Quiet Operation Band */}
        {page.template === 'original_storefront' && (
          <section className="overflow-hidden rounded-3xl border border-border/80 bg-[#EDE6D9] p-6 sm:p-8 space-y-5">
            <div>
              <p className="text-xs sm:text-sm font-medium text-[#B95619]">
                {storefront.settings.quietBadge}
              </p>
              <h2 className="font-editorial mt-1 text-2xl sm:text-3xl font-bold text-foreground">
                {storefront.settings.quietTitle}
              </h2>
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
          </section>
        )}

        {/* Testimonials */}
        {page.testimonials.length > 0 && (
          <section className="space-y-5">
            <h2 className="font-editorial text-2xl sm:text-3xl font-bold text-foreground">
              מה אומרים לקוחות שכבר קנו
            </h2>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              {page.testimonials.map((t) => (
                <article
                  key={t.id}
                  className="rounded-2xl border border-border/80 bg-card p-5 space-y-3"
                >
                  <div className="flex items-center gap-0.5 text-[#E8742A]">
                    {Array.from({ length: t.rating }).map((_, idx) => (
                      <Star key={idx} className="h-4 w-4 fill-current" />
                    ))}
                  </div>
                  <p className="text-sm text-foreground/85 leading-relaxed">
                    &ldquo;{t.quote}&rdquo;
                  </p>
                  <div className="text-xs font-bold text-foreground">
                    {t.name}
                    {t.role && (
                      <span className="font-normal text-muted-foreground">
                        {' '}
                        · {t.role}
                      </span>
                    )}
                  </div>
                </article>
              ))}
            </div>
          </section>
        )}

        {/* Embedded Direct Checkout Section */}
        <section
          id="sell-checkout"
          className="rounded-3xl border border-border bg-card p-6 sm:p-10 space-y-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/70 pb-5">
            <div>
              <h2 className="font-editorial text-3xl font-bold text-foreground">
                השלמת הזמנה מהירה
              </h2>
              <p className="text-xs text-muted-foreground">
                תשלום מאובטח עם חשבונית מס אוטומטית ומעקב משלוח
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1">
                <ShieldCheck className="h-4 w-4 text-[#E8742A]" />
                <span>SSL מאובטח</span>
              </span>
              <span className="inline-flex items-center gap-1">
                <Truck className="h-4 w-4 text-[#E8742A]" />
                <span>דואר ישראל</span>
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-8 lg:grid-cols-5">
            {/* Order Form */}
            <form
              onSubmit={handleCheckoutSubmit}
              className="lg:col-span-3 space-y-4"
            >
              {orderError && (
                <div className="flex items-center gap-2 rounded-xl border border-destructive/30 bg-destructive/8 px-4 py-3 text-xs font-medium text-destructive">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{orderError}</span>
                </div>
              )}
              {orderSuccess && (
                <div className="flex items-center gap-2 rounded-xl border border-emerald-700/25 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-900">
                  <Check className="h-4 w-4 shrink-0" />
                  <span>{orderSuccess}</span>
                </div>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    שם מלא *
                  </label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="ישראל ישראלי"
                    className="w-full rounded-lg border border-border bg-background px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    טלפון נייד *
                  </label>
                  <input
                    type="tel"
                    dir="ltr"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="050-1234567"
                    className="w-full rounded-lg border border-border bg-background px-3.5 py-2.5 text-sm text-right"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold mb-1">
                    דוא״ל לחשבונית *
                  </label>
                  <input
                    type="email"
                    dir="ltr"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@example.com"
                    className="w-full rounded-lg border border-border bg-background px-3.5 py-2.5 text-sm text-right"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    עיר *
                  </label>
                  <input
                    type="text"
                    required
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="w-full rounded-lg border border-border bg-background px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    רחוב *
                  </label>
                  <input
                    type="text"
                    required
                    value={street}
                    onChange={(e) => setStreet(e.target.value)}
                    className="w-full rounded-lg border border-border bg-background px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    מספר בית *
                  </label>
                  <input
                    type="text"
                    required
                    value={houseNumber}
                    onChange={(e) => setHouseNumber(e.target.value)}
                    className="w-full rounded-lg border border-border bg-background px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    שיטת משלוח
                  </label>
                  <select
                    value={shippingMethod}
                    onChange={(e) =>
                      setShippingMethod(e.target.value as ShippingMethodId)
                    }
                    className="w-full rounded-lg border border-border bg-background px-3.5 py-2.5 text-sm"
                  >
                    {storefront.shippingOptions.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.label} ({opt.price === 0 ? 'חינם' : formatILS(opt.price)})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Optional Order Bump / Upsell */}
              {orderBumpItem && (
                <label className="flex cursor-pointer items-start gap-3 rounded-2xl border-2 border-dashed border-[#E8742A] bg-[#E8742A]/8 p-4">
                  <input
                    type="checkbox"
                    checked={includeOrderBump}
                    onChange={(e) => setIncludeOrderBump(e.target.checked)}
                    className="mt-1 h-4 w-4 accent-[#E8742A] shrink-0"
                  />
                  <div className="flex-1">
                    <div className="text-xs font-bold text-[#A94A11]">
                      הצעה חד-פעמית לשדרוג ההזמנה (Order Bump)
                    </div>
                    <div className="mt-0.5 text-sm font-bold text-foreground">
                      הוסף {orderBumpItem.title} ב-{formatILS(orderBumpItem.price)}{' '}
                      בלבד
                    </div>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {orderBumpItem.description}
                    </p>
                  </div>
                </label>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-full py-3.5 text-sm font-bold text-white shadow-sm hover:opacity-95 disabled:opacity-50 inline-flex items-center justify-center gap-2"
                style={{ backgroundColor: page.ctaColor }}
              >
                {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>
                  {page.ctaText} · {formatILS(grandTotal)}
                </span>
              </button>
            </form>

            {/* Summary + Promo Box */}
            <aside className="lg:col-span-2 rounded-2xl border border-border bg-background p-5 space-y-4 h-fit">
              <h3 className="font-editorial text-xl font-bold text-foreground">
                סיכום ההזמנה
              </h3>
              <div className="space-y-2.5 text-sm">
                {items.map((it) => {
                  const chosen = it.variants.find(
                    (v) => v.id === selectedVariants[it.id],
                  );
                  return (
                    <div
                      key={it.id}
                      className="flex items-start justify-between gap-2"
                    >
                      <span className="text-xs font-medium text-foreground">
                        {it.title}
                        {chosen ? ` (${chosen.title})` : ''}
                      </span>
                      <span className="text-xs font-bold tabular-nums shrink-0">
                        {formatILS(chosen?.price ?? it.price)}
                      </span>
                    </div>
                  );
                })}
                {includeOrderBump && orderBumpItem && (
                  <div className="flex items-start justify-between gap-2 text-[#A94A11]">
                    <span className="text-xs font-medium">
                      + {orderBumpItem.title}
                    </span>
                    <span className="text-xs font-bold tabular-nums shrink-0">
                      {formatILS(orderBumpItem.price)}
                    </span>
                  </div>
                )}
              </div>

              {/* Promo Code Input */}
              {page.promoCode && page.promoDiscountPercent > 0 && (
                <div className="border-t border-border/70 pt-3 space-y-2">
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      dir="ltr"
                      value={promoInput}
                      onChange={(e) => setPromoInput(e.target.value.toUpperCase())}
                      placeholder={`הזינו קופון (${page.promoCode})`}
                      className="flex-1 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-mono uppercase"
                    />
                    <button
                      type="button"
                      onClick={handleApplyPromo}
                      className="rounded-lg bg-foreground px-3 py-1.5 text-xs font-semibold text-background hover:opacity-90 whitespace-nowrap"
                    >
                      החל
                    </button>
                  </div>
                  {promoApplied && (
                    <p className="text-xs font-semibold text-emerald-800">
                      הקופון הופעל! חסכתם {formatILS(discountAmount)}.
                    </p>
                  )}
                  {promoError && (
                    <p className="text-xs font-medium text-destructive">
                      {promoError}
                    </p>
                  )}
                </div>
              )}

              <div className="border-t border-border/70 pt-3 space-y-1.5 text-xs">
                {discountAmount > 0 && (
                  <div className="flex justify-between text-emerald-800 font-semibold tabular-nums">
                    <span>הנחת קופון ({page.promoDiscountPercent}%)</span>
                    <span>-{formatILS(discountAmount)}</span>
                  </div>
                )}
                <div className="flex justify-between text-muted-foreground tabular-nums">
                  <span>משלוח ({activeShipping?.label})</span>
                  <span>
                    {shippingPrice === 0 ? 'חינם (₪0)' : formatILS(shippingPrice)}
                  </span>
                </div>
                <div className="flex justify-between pt-2 text-base font-bold text-foreground border-t border-border/70 tabular-nums">
                  <span>סה״כ לתשלום</span>
                  <span className="font-editorial text-2xl">
                    {formatILS(grandTotal)}
                  </span>
                </div>
              </div>
            </aside>
          </div>
        </section>
      </main>

      {/* Optional Add-to-Cart Slide-over Drawer */}
      {cartOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/45">
          <div className="flex h-full w-full max-w-md flex-col bg-background p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-border pb-4">
              <h3 className="font-editorial text-xl font-bold">
                סל הקניות ({cartQty})
              </h3>
              <button
                type="button"
                onClick={() => setCartOpen(false)}
                aria-label="סגירת הסל"
                className="rounded-lg border border-border p-1.5"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 py-5 space-y-3">
              {cartQty === 0 ? (
                <p className="text-sm text-muted-foreground">הסל שלך ריק כרגע.</p>
              ) : (
                <div className="rounded-xl border border-border bg-card p-4 space-y-2">
                  <div className="font-bold text-sm">{page.headline}</div>
                  <div className="text-xs text-muted-foreground tabular-nums">
                    כמות: {cartQty} × {formatILS(itemsSubtotal - discountAmount)}
                  </div>
                </div>
              )}
            </div>
            <a
              href="#sell-checkout"
              onClick={() => setCartOpen(false)}
              className="w-full rounded-full py-3 text-center text-sm font-bold text-white"
              style={{ backgroundColor: page.ctaColor }}
            >
              המשך למילוי פרטי משלוח ותשלום
            </a>
          </div>
        </div>
      )}
    </div>
  );
}
