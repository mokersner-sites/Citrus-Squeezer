import { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileText,
  Loader2,
  Package,
} from 'lucide-react';
import { SiteHeader } from '../components/SiteHeader.tsx';
import {
  COLOR_MAP,
  formatILS,
  type OrderStatus,
  type ThankYouOrderSummary,
} from '../shared/types.ts';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const STATUS_META: Record<
  OrderStatus,
  { title: string; subtitle: string; label: string }
> = {
  pending: {
    title: 'ההזמנה התקבלה וממתינה לאישור סליקה',
    subtitle: 'ברגע שאישור התשלום מ-Grow יתקבל, ההזמנה תעבור להכנה למשלוח.',
    label: 'ממתין לאישור תשלום',
  },
  paid: {
    title: 'תודה על ההזמנה! התשלום אושר בהצלחה',
    subtitle:
      'חשבונית מס/קבלה נשלחה אליכם במייל, וההזמנה הועברה לאריזה ומשלוח.',
    label: 'שולם — בהכנה למשלוח',
  },
  shipped: {
    title: 'ההזמנה שלך כבר בדרך אליך!',
    subtitle: 'ניתן לעקוב אחר החבילה באתר דואר ישראל באמצעות מספר המעקב למטה.',
    label: 'נשלח',
  },
  cancelled: {
    title: 'ההזמנה בוטלה',
    subtitle: 'לא בוצע חיוב עבור הזמנה זו. ניתן לחזור לחנות ולהזמין מחדש בכל עת.',
    label: 'בוטל',
  },
};

interface ThankYouPageProps {
  onNavigate: (path: string) => void;
}

export function ThankYouPage({ onNavigate }: ThankYouPageProps) {
  const [summary, setSummary] = useState<ThankYouOrderSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const orderId = (params.get('order') ?? '').trim();

    if (!UUID_REGEX.test(orderId)) {
      setError('קישור ההזמנה אינו תקין או שחסר מזהה הזמנה.');
      setLoading(false);
      return;
    }

    let cancelled = false;
    fetch(`/api/orders/summary?order=${encodeURIComponent(orderId)}`, {
      cache: 'no-store',
    })
      .then(async (res) => {
        const json = await res.json().catch(() => null);
        if (!res.ok) {
          throw new Error(json?.error || 'לא ניתן היה למצוא את ההזמנה.');
        }
        return json as ThankYouOrderSummary;
      })
      .then((data) => {
        if (!cancelled) {
          setSummary(data);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : 'שגיאה בטעינת פרטי ההזמנה.',
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const meta = summary ? STATUS_META[summary.status] : null;
  const colorMeta = summary ? COLOR_MAP[summary.color] : null;

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      <SiteHeader brandName="מלכֶּה" price={1999} onNavigate={onNavigate} />

      <main className="flex-1 py-14 sm:py-20">
        <div className="mx-auto max-w-2xl px-4 sm:px-6">
          {loading ? (
            <div className="rounded-2xl border border-border/80 bg-card p-10 text-center">
              <Loader2 className="mx-auto h-8 w-8 animate-spin text-[#E8742A]" />
              <p className="mt-4 text-sm text-muted-foreground">
                טוען את פרטי ההזמנה שלך...
              </p>
            </div>
          ) : error || !summary || !meta ? (
            <div className="rounded-2xl border border-border/80 bg-card p-8 text-center">
              <AlertCircle className="mx-auto h-10 w-10 text-destructive" />
              <h1 className="font-editorial mt-4 text-2xl font-bold text-foreground">
                לא נמצאו פרטי הזמנה
              </h1>
              <p className="mt-2 text-sm text-muted-foreground">
                {error || 'לא ניתן להציג את סיכום ההזמנה.'}
              </p>
              <button
                type="button"
                onClick={() => onNavigate('/')}
                className="mt-6 inline-flex items-center gap-2 rounded-full bg-[#E8742A] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#d5651e]"
              >
                <ArrowRight className="h-4 w-4" />
                <span>חזרה לדף החנות</span>
              </button>
            </div>
          ) : (
            <div className="rounded-3xl border border-border/80 bg-card p-7 sm:p-10 shadow-xs">
              <div className="flex items-start gap-4">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#E8742A]/12 text-[#C85E1B]">
                  {summary.status === 'shipped' ? (
                    <Package className="h-6 w-6" />
                  ) : summary.status === 'pending' ? (
                    <Clock className="h-6 w-6" />
                  ) : (
                    <CheckCircle2 className="h-6 w-6" />
                  )}
                </div>
                <div>
                  <p className="text-xs font-medium text-[#B95619] tabular-nums">
                    הזמנה #{summary.orderNumber} · {meta.label}
                  </p>
                  <h1 className="font-editorial mt-1 text-3xl font-bold text-foreground">
                    {summary.firstName ? `תודה ${summary.firstName}! ` : ''}
                    {meta.title}
                  </h1>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                    {meta.subtitle}
                  </p>
                </div>
              </div>

              <dl className="mt-8 divide-y divide-border/70 border-y border-border/70 text-sm">
                <div className="flex items-center justify-between py-3.5">
                  <dt className="text-muted-foreground">מספר הזמנה</dt>
                  <dd className="font-semibold text-foreground tabular-nums">
                    #{summary.orderNumber}
                  </dd>
                </div>
                <div className="flex items-center justify-between py-3.5">
                  <dt className="text-muted-foreground">צבע שנבחר</dt>
                  <dd className="flex items-center gap-2 font-semibold text-foreground">
                    {colorMeta && (
                      <span
                        className="h-3.5 w-3.5 rounded-full border border-black/15"
                        style={{ backgroundColor: colorMeta.hex }}
                        aria-hidden="true"
                      />
                    )}
                    <span>{colorMeta?.label ?? summary.color}</span>
                  </dd>
                </div>
                <div className="flex items-center justify-between py-3.5">
                  <dt className="text-muted-foreground">כמות</dt>
                  <dd className="font-semibold text-foreground tabular-nums">
                    {summary.quantity}
                  </dd>
                </div>
                <div className="flex items-center justify-between py-3.5">
                  <dt className="text-muted-foreground">שיטת משלוח</dt>
                  <dd className="font-semibold text-foreground">
                    {summary.shippingLabel}
                  </dd>
                </div>
                <div className="flex items-center justify-between py-3.5">
                  <dt className="text-muted-foreground">סה״כ ששולם (כולל מע״מ)</dt>
                  <dd className="font-editorial text-xl font-bold text-foreground tabular-nums">
                    {formatILS(summary.total)}
                  </dd>
                </div>
              </dl>

              <div className="mt-6 flex flex-wrap gap-3">
                {summary.trackingNumber && (
                  <a
                    href={`https://israelpost.co.il/itemtrace?itemcode=${encodeURIComponent(summary.trackingNumber)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 rounded-full bg-[#E8742A] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#d5651e]"
                  >
                    <span>מעקב דואר ישראל: {summary.trackingNumber}</span>
                    <ExternalLink className="h-4 w-4" />
                  </a>
                )}

                {summary.invoiceUrl && (
                  <a
                    href={summary.invoiceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 rounded-full border border-border bg-background px-5 py-2.5 text-sm font-medium text-foreground hover:bg-secondary"
                  >
                    <FileText className="h-4 w-4 text-[#E8742A]" />
                    <span>צפייה בחשבונית מס</span>
                  </a>
                )}

                <button
                  type="button"
                  onClick={() => onNavigate('/')}
                  className="inline-flex items-center gap-2 rounded-full border border-border px-5 py-2.5 text-sm font-medium text-muted-foreground hover:text-foreground hover:bg-secondary"
                >
                  <ArrowRight className="h-4 w-4" />
                  <span>חזרה לחנות</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
