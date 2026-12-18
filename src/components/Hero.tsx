import { useEffect, useMemo, useState } from 'react';
import { Award, Play, ShieldCheck, Truck } from 'lucide-react';
import {
  ASSET_IMAGES,
  PRODUCT_COLORS,
  formatILS,
  type GalleryImagePublic,
  type ProductColor,
  type StorePublicSettings,
} from '../shared/types.ts';
import { ChromelessVideo } from './ChromelessVideo.tsx';
import { SafeImage } from './SafeImage.tsx';

interface HeroProps {
  settings: StorePublicSettings;
  inventory: Record<ProductColor, number>;
  gallery: GalleryImagePublic[];
  selectedColor: ProductColor;
  onSelectColor: (color: ProductColor) => void;
}

export function Hero({
  settings,
  inventory,
  gallery,
  selectedColor,
  onSelectColor,
}: HeroProps) {
  const heroDefault = useMemo(() => {
    const heroImg = gallery.find((g) => g.isHero) ?? gallery[0];
    return (
      heroImg ?? {
        id: 'fallback-hero',
        url: ASSET_IMAGES.heroColors,
        mediaType: 'image' as const,
        alt: settings.productName,
        caption: 'ארבעה צבעים קלאסיים במלאי',
        isHero: true,
        sortOrder: 0,
      }
    );
  }, [gallery, settings.productName]);

  const [activeImageId, setActiveImageId] = useState<string>(heroDefault.id);

  useEffect(() => {
    if (!gallery.some((g) => g.id === activeImageId)) {
      setActiveImageId(heroDefault.id);
    }
  }, [gallery, activeImageId, heroDefault.id]);

  const activeImage =
    gallery.find((g) => g.id === activeImageId) ?? heroDefault;

  return (
    <section className="relative pt-8 pb-14 sm:pt-12 sm:pb-20">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 items-stretch gap-10 min-[820px]:grid-cols-12 lg:gap-12">
          {/* Start (Right in RTL): Editorial copy, CTAs, trust markers, live color controls */}
          <div className="flex flex-col justify-center min-[820px]:col-span-6">
            <p className="text-xs sm:text-sm font-medium tracking-wide text-[#b9530c] mb-3">
              {settings.heroEyebrow}
            </p>

            <h1 className="font-editorial text-4xl sm:text-5xl lg:text-[3.25rem] font-bold leading-[1.2] tracking-tight text-foreground">
              {settings.heroTitle}
            </h1>

            <p className="mt-5 text-base sm:text-lg leading-[1.6] text-muted-foreground max-w-xl">
              {settings.heroSubtitle}
            </p>

            {/* Primary & Secondary CTAs */}
            <div className="mt-7 flex flex-wrap items-center gap-3.5">
              <a
                href="#order"
                className="inline-flex min-h-[46px] items-center justify-center rounded-full bg-[#e06d1b] px-7 py-3 text-base font-semibold text-white shadow-sm transition-all duration-150 hover:bg-[#b9530c] active:scale-[0.98] whitespace-nowrap"
              >
                להזמנה · <span className="mr-1 tabular-nums">{formatILS(settings.price)}</span>
              </a>
              <a
                href="#features"
                className="inline-flex min-h-[46px] items-center justify-center rounded-full border border-foreground/20 bg-card px-6 py-3 text-base font-medium text-foreground transition-colors duration-150 hover:bg-secondary whitespace-nowrap"
              >
                מפרט מלא
              </a>
            </div>

            {/* 3 Trust Highlights */}
            <div className="mt-8 grid grid-cols-1 gap-3 border-t border-border/80 pt-6 sm:grid-cols-3">
              <div className="flex items-center gap-2.5 text-sm text-foreground/90">
                <Award className="h-4 w-4 shrink-0 text-[#E8742A]" aria-hidden="true" />
                <span>מלכֶּה — יבוא מקצועי ובלעדי מבית ARTEMIS יוון (Greece)</span>
              </div>
              <div className="flex items-center gap-2.5 text-sm text-foreground/90">
                <ShieldCheck className="h-4 w-4 shrink-0 text-[#E8742A]" aria-hidden="true" />
                <span>אחריות מלאה לשנה על המנוע</span>
              </div>
              <div className="flex items-center gap-2.5 text-sm text-foreground/90">
                <Truck className="h-4 w-4 shrink-0 text-[#E8742A]" aria-hidden="true" />
                <span>משלוח חינם עד הבית</span>
              </div>
            </div>

            {/* Live interactive color stock selector */}
            <div className="mt-7">
              <p className="text-xs font-medium text-muted-foreground mb-2.5">
                גימורים במלאי חי — לחצו לבחירת צבע להזמנה:
              </p>
              <div className="flex flex-wrap gap-2">
                {PRODUCT_COLORS.map((c) => {
                  const stock = inventory[c.id] ?? 0;
                  const outOfStock = stock <= 0;
                  const isSelected = selectedColor === c.id;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      disabled={outOfStock}
                      onClick={() => {
                        onSelectColor(c.id);
                        const el = document.getElementById('order');
                        if (el) el.scrollIntoView({ behavior: 'smooth' });
                      }}
                      className={`inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-xs sm:text-sm font-medium transition-all duration-150 whitespace-nowrap ${
                        outOfStock
                          ? 'cursor-not-allowed border-border/60 bg-muted/60 text-muted-foreground opacity-65'
                          : isSelected
                            ? 'border-[#E8742A] bg-card text-foreground shadow-xs ring-1 ring-[#E8742A]/30'
                            : 'border-border bg-card/80 text-foreground hover:border-foreground/35 hover:bg-card'
                      }`}
                    >
                      <span
                        className="h-3.5 w-3.5 rounded-full border border-black/15 shrink-0"
                        style={{ backgroundColor: c.hex }}
                        aria-hidden="true"
                      />
                      <span>{c.label}</span>
                      <span className="text-xs font-medium text-muted-foreground tabular-nums">
                        {outOfStock
                          ? 'אזל'
                          : stock <= 3
                            ? `נותרו ${stock}`
                            : 'במלאי'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* End (Left in RTL): Interactive Product Gallery */}
          <div className="flex flex-col justify-center min-[820px]:col-span-6">
            <div className="relative overflow-hidden rounded-2xl border border-border/80 bg-card shadow-sm">
              <div className="relative aspect-[4/3] w-full max-h-[85svh] md:max-h-[80dvh] overflow-hidden">
                {activeImage.mediaType === 'video' ? (
                  <ChromelessVideo
                    key={activeImage.id}
                    src={activeImage.url}
                    showControls={false}
                    objectFit="contain"
                    title={activeImage.alt || settings.productName}
                    fallbackImage={ASSET_IMAGES.heroColors}
                  />
                ) : (
                  <>
                    <SafeImage
                      src={activeImage.url}
                      alt={activeImage.alt}
                      fallbackTitle={settings.productName}
                      className="h-full w-full object-cover transition-opacity duration-200"
                    />
                    <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent px-5 pt-14 pb-4 text-[#F8FAFC]">
                      <div className="flex items-end justify-between gap-4">
                        <p className="text-sm font-medium leading-snug text-[#F8FAFC]">
                          {activeImage.caption || settings.productName}
                        </p>
                        <div className="shrink-0 text-left">
                          <div className="text-xl font-bold tracking-tight tabular-nums">
                            {formatILS(settings.price)}
                          </div>
                          <div className="text-xs font-medium text-[#CBD5E1]">כולל מע״מ</div>
                        </div>
                      </div>
                    </div>
                  </>
                )}
              </div>

              {gallery.length > 1 && (
                <div
                  className="flex items-center gap-2.5 overflow-x-auto border-t border-border/70 bg-card p-3"
                  role="tablist"
                  aria-label="תמונות וסרטוני המוצר"
                >
                  {gallery.map((img) => {
                    const active = img.id === activeImage.id;
                    const isVideo = img.mediaType === 'video';
                    return (
                      <button
                        key={img.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        aria-label={img.alt}
                        onClick={() => setActiveImageId(img.id)}
                        className={`relative h-16 w-20 shrink-0 overflow-hidden rounded-lg border-2 transition-all duration-150 ${
                          active
                            ? 'border-[#E8742A] opacity-100'
                            : 'border-transparent opacity-70 hover:opacity-100'
                        }`}
                      >
                        {isVideo ? (
                          <>
                            <video
                              src={img.url}
                              muted
                              playsInline
                              controls={false}
                              disablePictureInPicture
                              preload="metadata"
                              className="chromeless-video h-full w-full object-cover pointer-events-none"
                            />
                            <span
                              aria-hidden="true"
                              className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/30"
                            >
                              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-black/70 text-white">
                                <Play className="h-3 w-3 fill-current" />
                              </span>
                            </span>
                          </>
                        ) : (
                          <SafeImage
                            src={img.url}
                            alt={img.alt}
                            loading="lazy"
                            className="h-full w-full object-cover"
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
