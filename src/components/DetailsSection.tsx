import { useMemo, useState } from 'react';
import {
  Award,
  ChevronLeft,
  ChevronRight,
  Cog,
  Disc,
  ShieldCheck,
} from 'lucide-react';
import {
  ASSET_IMAGES,
  type GalleryImagePublic,
  type HomeFeatureCard,
} from '../shared/types.ts';
import { SafeImage } from './SafeImage.tsx';

const FALLBACK_GALLERY_IMAGES: GalleryImagePublic[] = [
  {
    id: 'details-hero',
    url: ASSET_IMAGES.heroColors,
    mediaType: 'image',
    alt: 'מסחטת הדרים המקצועית Citrus Squeezer בארבעה צבעים — כתום, ירוק, עץ וכסף',
    caption: 'ארבעה גימורים מרהיבים בגוף אלומיניום יצוק',
    isHero: true,
    sortOrder: 0,
  },
  {
    id: 'details-orange',
    url: ASSET_IMAGES.orangeDetail,
    mediaType: 'image',
    alt: 'מסחטת הדרים מלכֶּה בגימור כתום בפעולת סחיטה ישירה לכוס',
    caption: 'פיה מדויקת למזיגה נקייה ישירות לכוס',
    isHero: false,
    sortOrder: 1,
  },
  {
    id: 'details-parts',
    url: ASSET_IMAGES.stainlessParts,
    mediaType: 'image',
    alt: 'חלקי נירוסטה נשלפים: קערה, מוט הנעה, שני קונוסים ומסנן',
    caption: 'חלקי נירוסטה מתפרקים לשטיפה מהירה בשניות',
    isHero: false,
    sortOrder: 2,
  },
  {
    id: 'details-cafe',
    url: ASSET_IMAGES.cafeAction,
    mediaType: 'image',
    alt: 'מסחטת הדרים מקצועית בפעולה שקטה על דלפק בית קפה',
    caption: 'עבודה שקטה במיוחד לבתי קפה, מסעדות וברים',
    isHero: false,
    sortOrder: 3,
  },
];

const FEATURE_ITEMS = [
  {
    icon: Cog,
    title: 'מנוע 1/6 כ״ס שקט',
    description:
      'מהירות סיבוב 1500 סל״ד עם הגנה תרמית מובנית לעבודה רציפה, חזקה ובטוחה לאורך שעות.',
  },
  {
    icon: ShieldCheck,
    title: 'גוף אלומיניום עמיד',
    description:
      'יציקת אלומיניום כבדה ומאוזנת המעניקה יציבות מוחלטת על השיש ומראה מקצועי מרשים.',
  },
  {
    icon: Award,
    title: 'קערה ומוט נירוסטה',
    description:
      'חלקי מגע מנירוסטה איכותית השומרים על טעם טבעי ומתפרקים לשטיפה תחת הברז בשניות.',
  },
  {
    icon: Disc,
    title: 'שני קונוסים + מסנן פלסטיק',
    description:
      'קונוס גדול לתפוזים ואשכוליות וקונוס קטן ללימונים וקלמנטינות, יחד עם מסנן חרצנים וציפה.',
  },
];

const TECH_SPECS = [
  { label: 'מנוע', value: '1/6 HP עם הגנה תרמית · 220/230V · 50/60Hz' },
  { label: 'מהירות סיבוב', value: '1500 RPM' },
  { label: 'מתג הפעלה', value: 'מתג מוגן מים לניקוי בטוח' },
  { label: 'כבל חשמל', value: 'כבל מוארק (תואם EU, UK, AU, SA)' },
  { label: 'תקנים ואישורים', value: 'CE / EMC / LVD' },
  { label: 'אחריות', value: 'אחריות מלאה לשנה על המנוע' },
];

const MATERIALS_SPECS = [
  {
    label: 'מקור ויבוא',
    value: 'מלכֶּה — יבוא מקצועי ובלעדי מבית ARTEMIS יוון (Greece)',
  },
  { label: 'מבנה חיצוני', value: 'גוף אלומיניום יצוק עמיד במיוחד' },
  { label: 'קערה וציר', value: 'מוט וקערת נירוסטה נשלפים' },
  { label: 'אביזרים כלולים', value: 'מסנן ושני קונוסים מפלסטיק קשיח' },
  { label: 'מידות', value: '36 × 20 × 26 ס״מ' },
  { label: 'משקל נטו', value: '6 ק״ג' },
];

function isRawFileIdentifier(text?: string | null): boolean {
  if (!text) return false;
  const trimmed = text.trim();
  if (!trimmed) return false;
  if (/[א-ת]/.test(trimmed)) return false;
  return /^[a-zA-Z0-9._-]{6,}$/.test(trimmed) && /[_.-]|\d{5,}/.test(trimmed);
}

function cleanMediaLabel(text: string | undefined | null, fallback = ''): string {
  if (!text || isRawFileIdentifier(text)) return fallback;
  return text.trim();
}

const FEATURE_ICONS = [Cog, ShieldCheck, Award, Disc];

interface DetailsSectionProps {
  gallery?: GalleryImagePublic[];
  eyebrow?: string;
  title?: string;
  features?: HomeFeatureCard[];
}

export function DetailsSection({
  gallery = [],
  eyebrow = 'מפרט ויתרונות',
  title = 'בנויה לעבוד קשה — מתוכננת להישאר שקטה ונקייה',
  features,
}: DetailsSectionProps) {
  const images = useMemo(() => {
    const onlyImages = gallery.filter((g) => g.mediaType === 'image');
    return onlyImages.length > 0 ? onlyImages : FALLBACK_GALLERY_IMAGES;
  }, [gallery]);

  const featureCards =
    features && features.length > 0
      ? features.map((f, idx) => ({
          key: f.id || `feat-${idx}`,
          icon: FEATURE_ICONS[idx % FEATURE_ICONS.length],
          title: f.title,
          description: f.description,
        }))
      : FEATURE_ITEMS.map((f, idx) => ({
          key: f.title || `default-${idx}`,
          icon: f.icon,
          title: f.title,
          description: f.description,
        }));

  const [activeIndex, setActiveIndex] = useState(0);
  const safeIndex = activeIndex < images.length ? activeIndex : 0;
  const activePhoto = images[safeIndex] ?? FALLBACK_GALLERY_IMAGES[0];

  const handlePrev = () => {
    setActiveIndex((prev) => (prev - 1 + images.length) % images.length);
  };

  const handleNext = () => {
    setActiveIndex((prev) => (prev + 1) % images.length);
  };

  return (
    <section
      id="features"
      className="relative border-t border-border py-16 sm:py-22 scroll-mt-16"
    >
      <span id="details" className="sr-only scroll-mt-16" aria-hidden="true" />
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <p className="text-xs sm:text-sm font-medium text-[#b9530c] mb-2">
            {eyebrow}
          </p>
          <h2 className="font-editorial text-3xl sm:text-4xl font-bold tracking-tight text-foreground">
            {title}
          </h2>
        </div>

        {/* 3-Column Responsive Features Grid */}
        <div className="mt-10 grid grid-cols-1 gap-5 sm:grid-cols-2 min-[820px]:grid-cols-3">
          {featureCards.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.key}
                className="rounded-xl border border-border bg-card p-6 transition-transform duration-200 hover:-translate-y-0.5"
              >
                <div className="mb-4 inline-flex h-10 w-10 items-center justify-center rounded-lg bg-[#e06d1b]/12 text-[#b9530c]">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </div>
                <h3 className="text-base font-semibold text-foreground">
                  {item.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  {item.description}
                </p>
              </div>
            );
          })}
        </div>

        {/* Split Layout: Interactive Product Image Gallery + 2 Spec Cards */}
        <div className="mt-12 grid grid-cols-1 items-stretch gap-6 lg:grid-cols-12">
          {/* Interactive Image Gallery */}
          <div className="lg:col-span-5 flex flex-col gap-3">
            <div className="group relative flex-1 overflow-hidden rounded-2xl border border-border/80 bg-card min-h-[290px]">
              <SafeImage
                src={activePhoto.url}
                alt={cleanMediaLabel(activePhoto.alt, 'מסחטת הדרים מקצועית מלכֶּה')}
                fallbackTitle="מסחטת הדרים מקצועית מלכֶּה"
                className="h-full w-full object-cover transition-opacity duration-200"
              />

              {images.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={handlePrev}
                    aria-label="תמונה קודמת"
                    className="absolute top-1/2 start-3 -translate-y-1/2 inline-flex h-9 w-9 items-center justify-center rounded-full bg-black/55 text-[#F8FAFC] backdrop-blur-xs transition-colors hover:bg-black/75"
                  >
                    <ChevronRight className="h-5 w-5" />
                  </button>
                  <button
                    type="button"
                    onClick={handleNext}
                    aria-label="תמונה הבאה"
                    className="absolute top-1/2 end-3 -translate-y-1/2 inline-flex h-9 w-9 items-center justify-center rounded-full bg-black/55 text-[#F8FAFC] backdrop-blur-xs transition-colors hover:bg-black/75"
                  >
                    <ChevronLeft className="h-5 w-5" />
                  </button>
                </>
              )}

              <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 via-black/35 to-transparent px-4 pt-8 pb-3.5 flex items-end justify-between gap-2">
                {cleanMediaLabel(activePhoto.caption) ? (
                  <p className="text-xs sm:text-sm font-medium text-[#F8FAFC] line-clamp-2">
                    {cleanMediaLabel(activePhoto.caption)}
                  </p>
                ) : (
                  <span />
                )}
                {images.length > 1 && (
                  <span className="shrink-0 rounded-full bg-black/50 px-2.5 py-0.5 text-xs font-medium text-[#F8FAFC] tabular-nums">
                    {safeIndex + 1} / {images.length}
                  </span>
                )}
              </div>
            </div>

            {images.length > 1 && (
              <div className="grid grid-cols-4 gap-2.5">
                {images.map((img, idx) => {
                  const isActive = idx === safeIndex;
                  const safeAlt = cleanMediaLabel(
                    img.alt,
                    `תמונת מוצר ${idx + 1} — מסחטת הדרים מלכֶּה`,
                  );
                  return (
                    <button
                      key={img.id}
                      type="button"
                      onClick={() => setActiveIndex(idx)}
                      aria-label={`הצג תמונה ${idx + 1}: ${safeAlt}`}
                      aria-current={isActive ? 'true' : undefined}
                      className={`relative aspect-[4/3] overflow-hidden rounded-xl border-2 bg-card transition-all ${
                        isActive
                          ? 'border-[#E8742A] ring-2 ring-[#E8742A]/25'
                          : 'border-border/70 opacity-75 hover:opacity-100'
                      }`}
                    >
                      <SafeImage
                        src={img.url}
                        alt={safeAlt}
                        fallbackTitle="מסחטת הדרים מלכֶּה"
                        className="h-full w-full object-cover"
                      />
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Two Spec Cards */}
          <div className="lg:col-span-7 grid grid-cols-1 gap-6 sm:grid-cols-2">
            <div className="rounded-2xl border border-border/80 bg-card p-6 flex flex-col">
              <h3 className="font-editorial text-2xl font-bold text-foreground pb-3 border-b border-border/70">
                מפרט טכני
              </h3>
              <dl className="mt-4 space-y-3.5 text-sm flex-1">
                {TECH_SPECS.map((spec) => (
                  <div
                    key={spec.label}
                    className="flex flex-col gap-0.5 pb-3 border-b border-border/40 last:border-b-0 last:pb-0"
                  >
                    <dt className="text-xs font-medium text-muted-foreground">
                      {spec.label}
                    </dt>
                    <dd className="font-medium text-foreground tabular-nums">
                      {spec.value}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>

            <div className="rounded-2xl border border-border/80 bg-card p-6 flex flex-col">
              <h3 className="font-editorial text-2xl font-bold text-foreground pb-3 border-b border-border/70">
                חומרים ומידות
              </h3>
              <dl className="mt-4 space-y-3.5 text-sm flex-1">
                {MATERIALS_SPECS.map((spec) => (
                  <div
                    key={spec.label}
                    className="flex flex-col gap-0.5 pb-3 border-b border-border/40 last:border-b-0 last:pb-0"
                  >
                    <dt className="text-xs font-medium text-muted-foreground">
                      {spec.label}
                    </dt>
                    <dd className="font-medium text-foreground tabular-nums">
                      {spec.value}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
