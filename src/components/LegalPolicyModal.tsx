import { useEffect, useRef } from 'react';
import { FileText, Mail, Phone, ShieldCheck, X } from 'lucide-react';

export type LegalPolicySection = 'terms' | 'privacy';

interface LegalPolicyModalProps {
  open: boolean;
  initialSection?: LegalPolicySection;
  onClose: () => void;
}

export function LegalPolicyModal({
  open,
  initialSection = 'terms',
  onClose,
}: LegalPolicyModalProps) {
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const privacyHeadingRef = useRef<HTMLHeadingElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    closeButtonRef.current?.focus();

    const scrollTimer = window.setTimeout(() => {
      if (initialSection === 'privacy' && privacyHeadingRef.current) {
        privacyHeadingRef.current.scrollIntoView({
          behavior: 'smooth',
          block: 'start',
        });
      } else if (scrollContainerRef.current) {
        scrollContainerRef.current.scrollTop = 0;
      }
    }, 40);

    return () => {
      window.clearTimeout(scrollTimer);
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [open, initialSection, onClose]);

  if (!open) return null;

  return (
    <div
      dir="rtl"
      role="dialog"
      aria-modal="true"
      aria-labelledby="legal-policy-modal-title"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-3 sm:p-6 backdrop-blur-[2px]"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative flex w-full max-w-2xl max-h-[85vh] flex-col overflow-hidden rounded-2xl border border-border/80 bg-card text-foreground shadow-xl"
      >
        {/* Sticky Modal Header */}
        <div className="flex items-start justify-between gap-4 border-b border-border/80 bg-[#f6f2ea]/90 px-5 py-4 sm:px-7 sm:py-5">
          <div className="min-w-0 text-start">
            <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#B95619] mb-1">
              <FileText className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>מסמך משפטי ושקיפות ללקוח</span>
            </div>
            <h2
              id="legal-policy-modal-title"
              className="font-editorial text-xl sm:text-2xl font-bold tracking-tight text-foreground"
            >
              תקנון, תנאי שימוש ומדיניות פרטיות
            </h2>
            <p className="mt-1 text-xs sm:text-sm text-muted-foreground">
              מלכֶּה — יבוא מקצועי ובלעדי מבית ARTEMIS יוון (Greece)
            </p>
          </div>

          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label="סגירת חלון תקנון ומדיניות פרטיות"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-border/80 bg-card text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E8742A]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable Policy Body */}
        <div
          ref={scrollContainerRef}
          className="flex-1 overflow-y-auto px-5 py-6 sm:px-7 sm:py-7 text-start text-[15px] sm:text-base leading-[1.75] text-foreground/90 space-y-6"
        >
          <section className="space-y-1.5">
            <h3 className="font-editorial text-base sm:text-lg font-bold text-foreground">
              א. כללי
            </h3>
            <p className="text-muted-foreground">
              האתר מופעל על ידי מלכֶּה — יבוא מקצועי ובלעדי מבית ARTEMIS יוון
              (Greece). הגלישה והרכישה באתר כפופות לתקנון זה, וביצוע הזמנה
              באתר מהווה אישור כי הלקוח קרא והסכים לתנאים המפורטים להלן.
            </p>
          </section>

          <section className="space-y-1.5 border-t border-border/60 pt-5">
            <h3 className="font-editorial text-base sm:text-lg font-bold text-foreground">
              ב. מחירים ותשלום
            </h3>
            <p className="text-muted-foreground">
              המחירים המוצגים באתר כוללים מע״מ כחוק. התשלום מתבצע באופן מאובטח
              דרך ספק הסליקה Grow (כרטיס אשראי, Bit, Apple Pay ו-Google Pay).
              פרטי כרטיס האשראי אינם נשמרים באתר. עם השלמת התשלום, חשבונית
              מס/קבלה דיגיטלית נשלחת אוטומטית לכתובת הדוא״ל שהוזנה בטופס
              ההזמנה.
            </p>
          </section>

          <section className="space-y-1.5 border-t border-border/60 pt-5">
            <h3 className="font-editorial text-base sm:text-lg font-bold text-foreground">
              ג. אספקה ומשלוחים
            </h3>
            <p className="text-muted-foreground">
              משלוח חינם עד הבית לכל רחבי הארץ באמצעות שליח (ללא תוספת תשלום,
              ₪0). זמן האספקה המשוער הינו 2–4 ימי עסקים ממועד אישור ההזמנה
              והתשלום.
            </p>
          </section>

          <section className="space-y-1.5 border-t border-border/60 pt-5">
            <h3 className="font-editorial text-base sm:text-lg font-bold text-foreground">
              ד. אחריות ושירות
            </h3>
            <p className="text-muted-foreground">
              ניתנת אחריות מלאה לשנה אחת על המנוע מיום קבלת המוצר, בכפוף
              להצגת חשבונית רכישה מקורית ולשימוש סביר ותקין בהתאם להוראות
              היצרן.
            </p>
          </section>

          <section className="space-y-1.5 border-t border-border/60 pt-5">
            <h3 className="font-editorial text-base sm:text-lg font-bold text-foreground">
              ה. ביטול עסקה והחזרות
            </h3>
            <p className="text-muted-foreground">
              בהתאם לחוק הגנת הצרכן, ניתן לבטל עסקה תוך 14 ימים מיום קבלת
              המוצר, ובלבד שהמוצר הוחזר באריזתו המקורית, שלם, ללא פגם וללא
              שימוש.
            </p>
          </section>

          <section className="space-y-1.5 border-t border-border/60 pt-5">
            <h3 className="font-editorial text-base sm:text-lg font-bold text-foreground">
              ו. קניין רוחני
            </h3>
            <p className="text-muted-foreground">
              כל התכנים, הטקסטים, התמונות, הסרטונים, העיצובים וסימני המסחר
              (מלכֶּה, ARTEMIS) המופיעים באתר שייכים בלעדית לחברה ו/או ליצרן,
              ואין להעתיקם או לעשות בהם שימוש ללא אישור מראש ובכתב.
            </p>
          </section>

          <section
            id="legal-privacy"
            className="space-y-2 border-t border-border/60 pt-5 scroll-mt-4"
          >
            <h3
              ref={privacyHeadingRef}
              className="font-editorial text-base sm:text-lg font-bold text-foreground flex items-center gap-2"
            >
              <ShieldCheck
                className="h-4 w-4 shrink-0 text-[#E8742A]"
                aria-hidden="true"
              />
              <span>ז. מדיניות פרטיות ואבטחת מידע</span>
            </h3>
            <p className="text-muted-foreground">
              הפרטים הנאספים בטופס ההזמנה (שם מלא, טלפון נייד, כתובת דוא״ל
              וכתובת למשלוח) משמשים אך ורק לצורך השלמת ההזמנה, הפקת חשבונית
              מס/קבלה, תיאום משלוח ושירות לקוחות. המידע לא יימכר ולא יועבר
              לצדדים שלישיים, למעט לספקים הנדרשים לצורך ביצוע ההזמנה בלבד
              (ספק הסליקה Grow, חברת השליחויות ומערכת הפקת החשבוניות). האתר
              מאובטח בפרוטוקול הצפנה SSL.
            </p>
          </section>

          <section className="space-y-2.5 border-t border-border/60 pt-5">
            <h3 className="font-editorial text-base sm:text-lg font-bold text-foreground">
              ח. יצירת קשר
            </h3>
            <div className="rounded-xl border border-border/70 bg-background/60 p-4 space-y-2 text-sm sm:text-[15px]">
              <p className="font-semibold text-foreground">
                מלכֶּה — יבוא מקצועי ובלעדי מבית ARTEMIS יוון (Greece)
              </p>
              <div className="flex items-center gap-2 text-muted-foreground">
                <Mail
                  className="h-4 w-4 shrink-0 text-[#E8742A]"
                  aria-hidden="true"
                />
                <span>
                  <strong className="font-medium text-foreground">
                    דוא״ל שירות לקוחות:
                  </strong>{' '}
                  <span dir="ltr" className="inline-block">
                    service@malka-artemis.co.il
                  </span>
                </span>
              </div>
              <div className="flex items-center gap-2 text-muted-foreground">
                <Phone
                  className="h-4 w-4 shrink-0 text-[#E8742A]"
                  aria-hidden="true"
                />
                <span>
                  <strong className="font-medium text-foreground">
                    טלפון שירות לקוחות:
                  </strong>{' '}
                  זמין בימים א׳–ה׳, 09:00–17:00 (פרטי המוקד הישיר מצורפים
                  לאישור ההזמנה ולתעודת האחריות)
                </span>
              </div>
            </div>
          </section>

          <p className="border-t border-border/60 pt-4 text-xs sm:text-sm text-muted-foreground">
            עדכון אחרון: דצמבר 2026.
          </p>
        </div>

        {/* Sticky Modal Footer */}
        <div className="flex items-center justify-between gap-3 border-t border-border/80 bg-[#f6f2ea]/70 px-5 py-3.5 sm:px-7">
          <span className="text-xs text-muted-foreground">
            הטופס ופרטי ההזמנה שלך נשמרים ברקע
          </span>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex min-h-[40px] items-center justify-center rounded-full bg-[#E8742A] px-6 py-2 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#d5651e]"
          >
            סגירה
          </button>
        </div>
      </div>
    </div>
  );
}
