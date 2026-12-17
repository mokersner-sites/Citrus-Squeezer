import { useEffect, useState } from 'react';
import { DetailsSection } from '../components/DetailsSection.tsx';
import { FaqSection, SiteFooter } from '../components/FaqAndFooter.tsx';
import { Hero } from '../components/Hero.tsx';
import {
  LegalPolicyModal,
  type LegalPolicySection,
} from '../components/LegalPolicyModal.tsx';
import { OrderForm } from '../components/OrderForm.tsx';
import { QuietSection } from '../components/QuietSection.tsx';
import { ReviewsSection } from '../components/ReviewsSection.tsx';
import { SiteHeader } from '../components/SiteHeader.tsx';
import { VideoHeroSection } from '../components/VideoHeroSection.tsx';
import { VideoShowcaseSection } from '../components/VideoShowcaseSection.tsx';
import {
  ASSET_IMAGES,
  DEFAULT_HOME_PAGE_CONFIG,
  type ProductColor,
  type StorefrontPayload,
} from '../shared/types.ts';

const FALLBACK_STOREFRONT: StorefrontPayload = {
  settings: {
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
  },
  inventory: {
    orange: 14,
    green: 9,
    wood: 6,
    silver: 0,
  },
  shippingOptions: [
    {
      id: 'post_home',
      label: 'שליח עד הבית — חינם',
      eta: '2–4 ימי עסקים',
      price: 0,
    },
  ],
  gallery: [
    {
      id: 'initial-hero',
      url: ASSET_IMAGES.heroColors,
      mediaType: 'image',
      alt: 'מסחטת הדרים המקצועית Citrus Squeezer בארבעה צבעים — כתום, ירוק, עץ וכסף',
      caption: 'ארבעה גימורים מרהיבים בגוף אלומיניום יצוק',
      isHero: true,
      sortOrder: 0,
    },
    {
      id: 'initial-detail',
      url: ASSET_IMAGES.orangeDetail,
      mediaType: 'image',
      alt: 'מסחטת הדרים מלכֶּה בגימור כתום בפעולת סחיטה ישירה לכוס',
      caption: 'פיה מדויקת למזיגה נקייה ישירות לכוס',
      isHero: false,
      sortOrder: 1,
    },
    {
      id: 'initial-parts',
      url: ASSET_IMAGES.stainlessParts,
      mediaType: 'image',
      alt: 'חלקי נירוסטה נשלפים: קערה, מוט הנעה, שני קונוסים ומסנן',
      caption: 'חלקי נירוסטה מתפרקים לשטיפה מהירה בשניות',
      isHero: false,
      sortOrder: 2,
    },
    {
      id: 'initial-cafe',
      url: ASSET_IMAGES.cafeAction,
      mediaType: 'image',
      alt: 'מסחטת הדרים מקצועית בפעולה שקטה על דלפק בית קפה',
      caption: 'עבודה שקטה במיוחד לבתי קפה, מסעדות וברים',
      isHero: false,
      sortOrder: 3,
    },
  ],
};

interface StorefrontPageProps {
  onNavigate: (path: string) => void;
}

export function StorefrontPage({ onNavigate }: StorefrontPageProps) {
  const [data, setData] = useState<StorefrontPayload>(FALLBACK_STOREFRONT);
  const [selectedColor, setSelectedColor] = useState<ProductColor>('orange');
  const [legalModalSection, setLegalModalSection] =
    useState<LegalPolicySection | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/storefront', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((payload: StorefrontPayload | null) => {
        if (!cancelled && payload?.settings) {
          setData(payload);
        }
      })
      .catch(() => {
        // Keep graceful fallback defaults
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const homePage = data.homePage ?? DEFAULT_HOME_PAGE_CONFIG;
  const heroGalleryItem =
    data.gallery.find((g) => g.isHero) ?? data.gallery[0];
  const resolvedHeroVideoUrl =
    homePage.heroVideoUrl.trim() ||
    (heroGalleryItem?.mediaType === 'video' ? heroGalleryItem.url : '') ||
    data.demoVideoUrl ||
    data.gallery.find((g) => g.mediaType === 'video')?.url ||
    '';
  const shouldRenderVideoHero =
    homePage.heroMode === 'video'
      ? Boolean(resolvedHeroVideoUrl)
      : homePage.heroMode === 'gallery'
        ? false
        : heroGalleryItem?.mediaType === 'video';

  return (
    <div className="min-h-screen w-full max-w-full overflow-x-clip bg-background text-foreground flex flex-col">
      {homePage.announcementEnabled && homePage.announcementText.trim() && (
        <div
          className="px-4 py-2 text-center text-xs sm:text-sm font-medium text-[#F8FAFC]"
          style={{ backgroundColor: homePage.announcementBg || '#231d19' }}
        >
          {homePage.announcementText}
        </div>
      )}

      <SiteHeader
        brandName={data.settings.brandName}
        price={data.settings.price}
        ctaLabel={homePage.headerCtaLabel}
        showShareButton={homePage.showShareButton}
        onNavigate={onNavigate}
      />

      <main className="flex-1 w-full max-w-full overflow-x-clip">
        {homePage.sections
          .filter((sec) => sec.visible)
          .map((sec) => {
            if (sec.id === 'hero') {
              if (shouldRenderVideoHero && resolvedHeroVideoUrl) {
                return (
                  <VideoHeroSection
                    key={sec.id}
                    videoUrl={resolvedHeroVideoUrl}
                    config={{
                      ...homePage.heroVideoConfig,
                      headline:
                        homePage.heroVideoConfig.headline ||
                        data.settings.heroTitle,
                      subheadline:
                        homePage.heroVideoConfig.subheadline ||
                        data.settings.heroSubtitle,
                      posterUrl:
                        homePage.heroVideoConfig.posterUrl ||
                        ASSET_IMAGES.heroColors,
                    }}
                    ctaClassName="w-[208.391px] max-w-full font-bold text-2xl sm:text-[31px]"
                    highlights={[
                      'מלכֶּה — יבוא מקצועי ובלעדי מבית ARTEMIS יוון (Greece)',
                      'אחריות מלאה לשנה על המנוע',
                      'משלוח חינם עד הבית',
                    ]}
                    onNavigate={onNavigate}
                  />
                );
              }
              return (
                <Hero
                  key={sec.id}
                  settings={data.settings}
                  inventory={data.inventory}
                  gallery={data.gallery}
                  selectedColor={selectedColor}
                  onSelectColor={setSelectedColor}
                />
              );
            }

            if (sec.id === 'details') {
              return (
                <DetailsSection
                  key={sec.id}
                  gallery={data.gallery}
                  eyebrow={homePage.detailsEyebrow}
                  title={homePage.detailsTitle}
                  features={homePage.features}
                />
              );
            }

            if (sec.id === 'video') {
              return (
                <VideoShowcaseSection
                  key={sec.id}
                  eyebrow={homePage.videoEyebrow}
                  title={homePage.videoTitle}
                  subtitle={homePage.videoSubtitle}
                  videos={homePage.videos}
                />
              );
            }

            if (sec.id === 'quiet') {
              return (
                <QuietSection
                  key={sec.id}
                  settings={data.settings}
                  imageUrl={homePage.quietImageUrl}
                />
              );
            }

            if (sec.id === 'reviews') {
              return (
                <ReviewsSection
                  key={sec.id}
                  eyebrow={homePage.reviewsEyebrow}
                  title={homePage.reviewsTitle}
                  subtitle={homePage.reviewsSubtitle}
                  reviews={homePage.reviews}
                />
              );
            }

            if (sec.id === 'order') {
              return (
                <OrderForm
                  key={sec.id}
                  settings={data.settings}
                  inventory={data.inventory}
                  shippingOptions={data.shippingOptions}
                  selectedColor={selectedColor}
                  onSelectColor={setSelectedColor}
                  onOpenLegal={(section) => setLegalModalSection(section)}
                />
              );
            }

            if (sec.id === 'faq') {
              return (
                <FaqSection
                  key={sec.id}
                  eyebrow={homePage.faqEyebrow}
                  title={homePage.faqTitle}
                  items={homePage.faqs}
                />
              );
            }

            return null;
          })}
      </main>

      <SiteFooter
        settings={data.settings}
        onNavigate={onNavigate}
        onOpenLegal={(section) => setLegalModalSection(section)}
      />

      <LegalPolicyModal
        open={legalModalSection !== null}
        initialSection={legalModalSection ?? 'terms'}
        onClose={() => setLegalModalSection(null)}
      />
    </div>
  );
}
