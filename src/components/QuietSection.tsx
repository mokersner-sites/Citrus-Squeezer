import { ASSET_IMAGES, type StorePublicSettings } from '../shared/types.ts';
import { SafeImage } from './SafeImage.tsx';

interface QuietSectionProps {
  settings: StorePublicSettings;
  imageUrl?: string;
}

const METRICS = [
  {
    value: '1500 סל״ד',
    label: 'סיבוב יציב ומאוזן',
    detail: 'סחיטה מלאה של תפוזים, לימונים ואשכוליות בלי מרירות מהקליפה',
  },
  {
    value: '1/6 כ״ס',
    label: 'מנוע השראה עם הגנה תרמית',
    detail: 'עבודה שקטה וממושכת לשעות העומס של בית קפה או מסעדה',
  },
  {
    value: '6 ק״ג',
    label: 'משקל נטו יציב',
    detail: 'גוף אלומיניום מאסיבי שמונע תזוזה ורעידות על דלפק העבודה',
  },
];

export function QuietSection({ settings, imageUrl }: QuietSectionProps) {
  return (
    <section id="quiet" className="py-12 sm:py-16">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="overflow-hidden rounded-3xl border border-border/80 bg-[#EDE6D9]">
          <div className="grid grid-cols-1 lg:grid-cols-12">
            <div className="p-7 sm:p-10 lg:col-span-7 flex flex-col justify-center">
              <p className="text-xs sm:text-sm font-medium text-[#B95619] mb-2">
                {settings.quietBadge}
              </p>
              <h2 className="font-editorial text-3xl sm:text-4xl font-bold leading-tight text-foreground">
                {settings.quietTitle}
              </h2>
              <p className="mt-4 text-base leading-relaxed text-foreground/80 max-w-2xl">
                {settings.quietText}
              </p>

              {/* 3 Metric Cards */}
              <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-3">
                {METRICS.map((metric) => (
                  <div
                    key={metric.value}
                    className="rounded-xl border border-border/70 bg-card/90 p-4"
                  >
                    <div className="font-editorial text-2xl font-bold text-[#C85E1B] tabular-nums">
                      {metric.value}
                    </div>
                    <div className="mt-1 text-sm font-semibold text-foreground">
                      {metric.label}
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                      {metric.detail}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-5 min-h-[260px]">
              <SafeImage
                src={imageUrl?.trim() || ASSET_IMAGES.cafeAction}
                alt="עבודה שקטה על דלפק בית קפה עם מסחטת ההדרים של מלכֶּה"
                loading="lazy"
                className="h-full w-full object-cover"
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
