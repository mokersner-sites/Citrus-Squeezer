import { useMemo, useState } from 'react';
import { ArrowDownLeft, ShieldCheck, Star } from 'lucide-react';
import {
  DEFAULT_HOME_PAGE_CONFIG,
  type HomeReviewCategory,
  type HomeReviewItem,
} from '../shared/types.ts';

type ReviewFilter = 'all' | HomeReviewCategory;

interface ReviewsSectionProps {
  eyebrow?: string;
  title?: string;
  subtitle?: string;
  reviews?: HomeReviewItem[];
}

export function ReviewsSection({
  eyebrow = DEFAULT_HOME_PAGE_CONFIG.reviewsEyebrow,
  title = DEFAULT_HOME_PAGE_CONFIG.reviewsTitle,
  subtitle = DEFAULT_HOME_PAGE_CONFIG.reviewsSubtitle,
  reviews,
}: ReviewsSectionProps) {
  const [filter, setFilter] = useState<ReviewFilter>('all');

  const reviewList = useMemo(
    () =>
      reviews && reviews.length > 0
        ? reviews
        : DEFAULT_HOME_PAGE_CONFIG.reviews,
    [reviews],
  );

  const counts = useMemo(() => {
    let business = 0;
    let home = 0;
    let totalRating = 0;
    let verifiedCount = 0;
    for (const r of reviewList) {
      if (r.category === 'business') business += 1;
      else home += 1;
      totalRating += Math.max(1, Math.min(5, r.rating));
      if (r.verified) verifiedCount += 1;
    }
    const average =
      reviewList.length > 0
        ? (totalRating / reviewList.length).toFixed(1)
        : '5.0';
    return {
      all: reviewList.length,
      business,
      home,
      average,
      verifiedCount,
    };
  }, [reviewList]);

  const filteredReviews = useMemo(() => {
    if (filter === 'all') return reviewList;
    return reviewList.filter((r) => r.category === filter);
  }, [reviewList, filter]);

  const filterOptions: { id: ReviewFilter; label: string; count: number }[] = [
    { id: 'all', label: 'כל הביקורות', count: counts.all },
    { id: 'business', label: 'בתי קפה ועסקים', count: counts.business },
    { id: 'home', label: 'מטבח ביתי', count: counts.home },
  ];

  const roundedAverage = Math.round(Number(counts.average));

  return (
    <section id="reviews" className="border-t border-border/70 py-16 sm:py-22">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        {/* Editorial Header + Unboxed Aggregate Rating Summary */}
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl text-start">
            <p className="text-xs sm:text-sm font-medium text-[#B95619] mb-2">
              {eyebrow}
            </p>
            <h2
              className="font-editorial text-3xl sm:text-4xl font-bold tracking-tight text-foreground"
              style={{ textWrap: 'balance' }}
            >
              {title}
            </h2>
            {subtitle && (
              <p className="mt-3 text-sm sm:text-base leading-relaxed text-muted-foreground">
                {subtitle}
              </p>
            )}
          </div>

          <div className="flex flex-col items-start lg:items-end gap-1.5 shrink-0 border-t border-border/60 pt-4 lg:border-t-0 lg:pt-0">
            <div className="flex items-baseline gap-2.5">
              <span className="font-editorial text-4xl font-bold tracking-tight text-foreground tabular-nums">
                {counts.average}
              </span>
              <span className="text-sm text-muted-foreground tabular-nums">
                מתוך 5
              </span>
              <div
                className="flex items-center gap-0.5 ms-1"
                aria-label={`דירוג ממוצע ${counts.average} מתוך 5 כוכבים`}
              >
                {[1, 2, 3, 4, 5].map((star) => (
                  <Star
                    key={star}
                    className={`h-4 w-4 ${
                      star <= roundedAverage
                        ? 'fill-[#E8742A] text-[#E8742A]'
                        : 'text-border'
                    }`}
                    aria-hidden="true"
                  />
                ))}
              </div>
            </div>
            <p className="text-xs text-muted-foreground tabular-nums">
              מבוסס על {counts.all} חוות דעת · {counts.verifiedCount} רכישות
              מאומתות
            </p>
          </div>
        </div>

        {/* Interactive Audience Filter Bar */}
        {counts.business > 0 && counts.home > 0 && (
          <div
            role="tablist"
            aria-label="סינון ביקורות לפי סוג שימוש"
            className="mt-8 flex flex-wrap items-center gap-2 border-b border-border/70 pb-4"
          >
            {filterOptions.map((opt) => {
              const active = filter === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setFilter(opt.id)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap tabular-nums ${
                    active
                      ? 'bg-[#231d19] text-[#F8FAFC]'
                      : 'bg-transparent text-muted-foreground hover:bg-secondary/80 hover:text-foreground'
                  }`}
                >
                  <span>{opt.label}</span>
                  <span
                    className={`text-xs ${
                      active ? 'text-[#F8FAFC]/75' : 'text-muted-foreground/75'
                    }`}
                  >
                    ({opt.count})
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {/* Reviews Grid */}
        <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {filteredReviews.map((review) => {
            const safeRating = Math.max(1, Math.min(5, Math.round(review.rating)));
            return (
              <article
                key={review.id}
                className="flex flex-col justify-between rounded-2xl border border-border/80 bg-card p-6 text-start transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md"
              >
                <div>
                  {/* Rating Stars & Quiet Unboxed Metadata */}
                  <div className="flex items-center justify-between gap-3">
                    <div
                      className="flex items-center gap-0.5"
                      aria-label={`דירוג ${safeRating} מתוך 5 כוכבים`}
                    >
                      {[1, 2, 3, 4, 5].map((star) => (
                        <Star
                          key={star}
                          className={`h-3.5 w-3.5 ${
                            star <= safeRating
                              ? 'fill-[#E8742A] text-[#E8742A]'
                              : 'text-border'
                          }`}
                          aria-hidden="true"
                        />
                      ))}
                    </div>

                    <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                      {review.verified && (
                        <span className="inline-flex items-center gap-1 font-medium text-foreground/80">
                          <ShieldCheck
                            className="h-3.5 w-3.5 text-[#3E9B4F]"
                            aria-hidden="true"
                          />
                          <span>רכישה מאומתת</span>
                        </span>
                      )}
                      {review.verified && review.dateLabel && (
                        <span aria-hidden="true">·</span>
                      )}
                      {review.dateLabel && <span>{review.dateLabel}</span>}
                    </div>
                  </div>

                  {/* Customer Quote */}
                  <blockquote className="mt-4 text-[15px] leading-[1.68] text-foreground/90">
                    ״{review.quote}״
                  </blockquote>
                </div>

                {/* Attribution Footer */}
                <footer className="mt-6 border-t border-border/60 pt-4">
                  <div className="text-sm font-semibold text-foreground">
                    {review.name}
                  </div>
                  {review.role && (
                    <div className="mt-0.5 text-xs text-muted-foreground">
                      {review.role}
                    </div>
                  )}
                </footer>
              </article>
            );
          })}
        </div>

        {/* Clean Claim-to-Conversion Footer Strip */}
        <div className="mt-10 flex flex-col gap-4 border-t border-border/70 pt-6 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs sm:text-sm text-muted-foreground text-start">
            מלכֶּה — יבוא מקצועי ובלעדי מבית ARTEMIS יוון (Greece) · אחריות
            מלאה לשנה על המנוע · משלוח חינם עד הבית · תשלום מאובטח ב-Grow
            וחשבונית מס אוטומטית
          </p>
          <a
            href="#order"
            className="inline-flex items-center justify-center gap-1.5 rounded-full bg-[#E8742A] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-all duration-150 hover:bg-[#d5651e] active:scale-[0.98] whitespace-nowrap shrink-0 self-start sm:self-auto"
          >
            <span>להזמנה ישירה</span>
            <ArrowDownLeft className="h-4 w-4" aria-hidden="true" />
          </a>
        </div>
      </div>
    </section>
  );
}
