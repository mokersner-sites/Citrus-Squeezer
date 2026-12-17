import { ChevronDown } from 'lucide-react';
import {
  ASSET_IMAGES,
  type HomeFaqItem,
  type StorePublicSettings,
} from '../shared/types.ts';
import { type LegalPolicySection } from './LegalPolicyModal.tsx';
import { SafeImage } from './SafeImage.tsx';

const FAQ_ITEMS = [
  {
    q: 'איך מתבצע המשלוח וכמה זמן הוא לוקח?',
    a: 'המשלוח הוא שליח עד הבית בחינם (₪0) לכל רחבי הארץ תוך 2–4 ימי עסקים. ברגע שהחבילה יוצאת מהמחסן נשלח אליכם מספר מעקב לבדיקת סטטוס המשלוח.',
  },
  {
    q: 'האם מקבלים חשבונית מס וקבלה אוטומטית?',
    a: 'כן. מיד עם השלמת התשלום ב-Grow מופקת חשבונית מס/קבלה דיגיטלית חתומה ונשלחת אוטומטית לכתובת האימייל שהזנתם בהזמנה, כולל פירוט מלא של הדגם והמע״מ לצורכי עסקים ובתי קפה.',
  },
  {
    q: 'באילו אמצעי תשלום אפשר לשלם?',
    a: 'התשלום מתבצע בדף מאובטח של Grow (משולם) בתקן PCI-DSS ותומך בכל כרטיסי האשראי הישראליים והבינלאומיים, Bit, Apple Pay ו-Google Pay.',
  },
  {
    q: 'איך מנקים את קערת הנירוסטה, המוט והקונוסים?',
    a: 'קערת הנירוסטה, שני הקונוסים והמסנן מתפרקים בשליפה פשוטה ללא כלים — שוטפים אותם תחת מים חמימים וסבון תוך 30 שניות. את גוף האלומיניום מנגבים במטלית לחה בלבד (מתג ההפעלה מוגן מים).',
  },
  {
    q: 'האם המסחטה מתאימה לרשת החשמל בישראל?',
    a: 'בהחלט. מלכֶּה — יבוא מקצועי ובלעדי מבית ARTEMIS יוון (Greece). המסחטה עובדת במתח 220/230V ובתדר 50/60Hz, מגיעה עם כבל חשמל מוארק ועומדת בתקנים האירופיים המחמירים CE, EMC ו-LVD.',
  },
  {
    q: 'מהי האחריות ומדיניות ההחזרה?',
    a: 'כל מסחטת מלכֶּה מגיעה עם אחריות מלאה לשנה על המנוע ותמיכה טכנית זמינה בישראל. בנוסף, ניתן להחזיר מוצר חדש באריזתו המקורית שלא נעשה בו שימוש תוך 14 ימים ממועד הקבלה, בהתאם לחוק הגנת הצרכן.',
  },
];

interface FaqSectionProps {
  eyebrow?: string;
  title?: string;
  items?: HomeFaqItem[];
}

export function FaqSection({
  eyebrow = 'שאלות נפוצות',
  title = 'כל מה שחשוב לדעת לפני ההזמנה',
  items,
}: FaqSectionProps) {
  const faqList =
    items && items.length > 0
      ? items.map((f, idx) => ({
          key: f.id || `faq-${idx}`,
          q: f.question,
          a: f.answer,
        }))
      : FAQ_ITEMS.map((f, idx) => ({
          key: `default-faq-${idx}`,
          q: f.q,
          a: f.a,
        }));

  return (
    <section id="faq" className="border-t border-border/70 py-16 sm:py-22">
      <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-xl mx-auto">
          <p className="text-xs sm:text-sm font-medium text-[#B95619] mb-2">
            {eyebrow}
          </p>
          <h2 className="font-editorial text-3xl sm:text-4xl font-bold tracking-tight text-foreground">
            {title}
          </h2>
        </div>

        <div className="mt-10 divide-y divide-border/80 rounded-2xl border border-border/80 bg-card px-6">
          {faqList.map((item) => (
            <details key={item.key} className="group py-5">
              <summary className="flex cursor-pointer items-center justify-between gap-4 text-base font-semibold text-foreground select-none">
                <span>{item.q}</span>
                <ChevronDown
                  className="h-5 w-5 shrink-0 text-muted-foreground transition-transform duration-200 group-open:rotate-180"
                  aria-hidden="true"
                />
              </summary>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground ps-0 pe-6">
                {item.a}
              </p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

interface SiteFooterProps {
  settings: StorePublicSettings;
  onNavigate?: (path: string) => void;
  onOpenLegal?: (section: LegalPolicySection) => void;
}

export function SiteFooter({ settings, onOpenLegal }: SiteFooterProps) {
  return (
    <footer className="border-t border-border/80 bg-[#EDE6D9]/70 py-12">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
          <div className="max-w-md">
            <div className="flex items-center gap-2.5">
              <SafeImage
                src={ASSET_IMAGES.logo}
                alt={`לוגו ${settings.brandName}`}
                loading="lazy"
                className="h-8 w-8 rounded-full object-cover border border-border/70"
              />
              <span className="font-editorial text-2xl font-bold text-foreground">
                {settings.brandName}
              </span>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
              {settings.footerText}
            </p>
          </div>

          <nav
            aria-label="ניווט תחתון"
            className="flex flex-wrap items-center gap-5 text-sm text-muted-foreground"
          >
            <a href="#details" className="hover:text-foreground transition-colors">
              מפרט ויתרונות
            </a>
            <a href="#quiet" className="hover:text-foreground transition-colors">
              עבודה שקטה
            </a>
            <a href="#reviews" className="hover:text-foreground transition-colors">
              המלצות לקוחות
            </a>
            <a href="#order" className="hover:text-foreground transition-colors">
              הזמנה
            </a>
            <a href="#faq" className="hover:text-foreground transition-colors">
              שאלות נפוצות
            </a>
          </nav>
        </div>

        <div className="mt-8 border-t border-border/70 pt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between text-xs text-muted-foreground">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
            <p>
              © {new Date().getFullYear()} {settings.brandName}. כל הזכויות
              שמורות.
            </p>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => onOpenLegal?.('terms')}
                className="underline-offset-4 hover:text-foreground hover:underline transition-colors cursor-pointer"
              >
                תנאי שימוש
              </button>
              <span aria-hidden="true" className="text-border">
                |
              </span>
              <button
                type="button"
                onClick={() => onOpenLegal?.('privacy')}
                className="underline-offset-4 hover:text-foreground hover:underline transition-colors cursor-pointer"
              >
                מדיניות פרטיות
              </button>
            </div>
          </div>
          <p className="tabular-nums">מק״ט: {settings.catalogNumber}</p>
        </div>
      </div>
    </footer>
  );
}
