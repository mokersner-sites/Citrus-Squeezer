import { useEffect, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  Award,
  Check,
  ChevronDown,
  Loader2,
  Lock,
  Minus,
  Plus,
  ShieldCheck,
  Truck,
} from 'lucide-react';
import {
  COLOR_MAP,
  PRODUCT_COLORS,
  formatILS,
  type ProductColor,
  type ShippingMethodId,
  type ShippingOptionPublic,
  type StorePublicSettings,
} from '../shared/types.ts';
import { type LegalPolicySection } from './LegalPolicyModal.tsx';

interface OrderFormProps {
  settings: StorePublicSettings;
  inventory: Record<ProductColor, number>;
  shippingOptions: ShippingOptionPublic[];
  selectedColor: ProductColor;
  onSelectColor: (color: ProductColor) => void;
  onOpenLegal?: (section: LegalPolicySection) => void;
}

export function OrderForm({
  settings,
  inventory,
  shippingOptions,
  selectedColor,
  onSelectColor,
  onOpenLegal,
}: OrderFormProps) {
  const [quantity, setQuantity] = useState(1);
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [city, setCity] = useState('');
  const [street, setStreet] = useState('');
  const [houseNumber, setHouseNumber] = useState('');
  const [apartment, setApartment] = useState('');
  const [zip, setZip] = useState('');
  const [notes, setNotes] = useState('');
  const [shippingMethod, setShippingMethod] = useState<ShippingMethodId>(
    shippingOptions.find((opt) => opt.id === 'post_home')?.id ??
      shippingOptions[0]?.id ??
      'post_home',
  );
  const [showOptionalAddress, setShowOptionalAddress] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  // Ensure selected color falls back to an in-stock color if initial choice is out of stock
  useEffect(() => {
    if ((inventory[selectedColor] ?? 0) <= 0) {
      const firstInStock = PRODUCT_COLORS.find((c) => (inventory[c.id] ?? 0) > 0);
      if (firstInStock && firstInStock.id !== selectedColor) {
        onSelectColor(firstInStock.id);
      }
    }
  }, [inventory, selectedColor, onSelectColor]);

  // Keep shipping method valid when dynamic options change (preferring free home delivery)
  useEffect(() => {
    if (
      shippingOptions.length > 0 &&
      !shippingOptions.some((opt) => opt.id === shippingMethod)
    ) {
      const homeOpt = shippingOptions.find((opt) => opt.id === 'post_home');
      setShippingMethod(homeOpt?.id ?? shippingOptions[0].id);
    }
  }, [shippingOptions, shippingMethod]);

  const availableForSelected = inventory[selectedColor] ?? 0;
  const maxAllowedQty = Math.max(
    1,
    Math.min(settings.maxQuantity, availableForSelected || 1),
  );

  // Auto-clamp quantity when switching colors
  useEffect(() => {
    setQuantity((prev) => Math.max(1, Math.min(prev, maxAllowedQty)));
  }, [maxAllowedQty, selectedColor]);

  const anyInStock = PRODUCT_COLORS.some((c) => (inventory[c.id] ?? 0) > 0);
  const activeShipping =
    shippingOptions.find((s) => s.id === shippingMethod) ?? shippingOptions[0];
  const subtotal = settings.price * quantity;
  const shippingPrice = activeShipping?.price ?? 0;
  const total = subtotal + shippingPrice;

  const validateClient = (): Record<string, string> => {
    const errs: Record<string, string> = {};
    const trimmedName = fullName.trim();
    if (trimmedName.split(/\s+/).filter(Boolean).length < 2) {
      errs.fullName = 'יש להזין שם פרטי ושם משפחה (לפחות שתי מילים)';
    }
    const normalizedPhone = phone.replace(/[\s\-()]/g, '');
    const israelPhone = normalizedPhone.startsWith('+972')
      ? `0${normalizedPhone.slice(4)}`
      : normalizedPhone;
    if (!/^05\d{8}$/.test(israelPhone)) {
      errs.phone = 'יש להזין מספר נייד ישראלי תקין (05XXXXXXXX)';
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      errs.email = 'יש להזין כתובת אימייל תקינה';
    }
    if (city.trim().length < 2) errs.city = 'יש להזין עיר / יישוב';
    if (street.trim().length < 2) errs.street = 'יש להזין שם רחוב';
    if (!houseNumber.trim()) errs.houseNumber = 'יש להזין מספר בית';
    if (zip.trim() && !/^\d{7}$/.test(zip.trim())) {
      errs.zip = 'מיקוד חייב להכיל 7 ספרות בדיוק';
    }
    if (notes.trim().length > 300) {
      errs.notes = 'הערות לשליח מוגבלות לעד 300 תווים';
    }
    if (availableForSelected < quantity) {
      errs.color = 'הכמות המבוקשת עולה על המלאי הזמין בצבע שנבחר';
    }
    return errs;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const clientErrs = validateClient();
    setFieldErrors(clientErrs);
    if (clientErrs.zip || clientErrs.notes) {
      setShowOptionalAddress(true);
    }
    if (Object.keys(clientErrs).length > 0) {
      setFormError('יש לתקן את השדות המסומנים לפני מעבר לתשלום.');
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch('/api/payments/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          color: selectedColor,
          quantity,
          fullName: fullName.trim(),
          phone: phone.trim(),
          email: email.trim(),
          city: city.trim(),
          street: street.trim(),
          houseNumber: houseNumber.trim(),
          apartment: apartment.trim(),
          zip: zip.trim(),
          notes: notes.trim(),
          shippingMethod: activeShipping?.id ?? 'post_home',
        }),
      });

      const data = (await response.json().catch(() => null)) as {
        ok?: boolean;
        redirectUrl?: string;
        error?: string;
        fieldErrors?: Record<string, string>;
      } | null;

      if (!response.ok || !data?.ok || !data.redirectUrl) {
        if (data?.fieldErrors) {
          setFieldErrors(data.fieldErrors);
          if (data.fieldErrors.zip || data.fieldErrors.notes) {
            setShowOptionalAddress(true);
          }
        }
        setFormError(
          data?.error || 'אירעה שגיאה בפתיחת דף התשלום. אנא נסו שוב.',
        );
        return;
      }

      window.location.href = data.redirectUrl;
    } catch {
      setFormError('אירעה שגיאת תקשורת מול השרת. נסו שוב בעוד רגע.');
    } finally {
      setSubmitting(false);
    }
  };

  const inputBaseClass = (hasError: boolean) =>
    `w-full rounded-lg border bg-background/60 px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground/70 transition-colors focus:bg-card focus:outline-none focus:ring-2 focus:ring-[#E8742A]/35 ${
      hasError
        ? 'border-destructive focus:border-destructive'
        : 'border-border focus:border-[#E8742A]'
    }`;

  return (
    <section id="order" className="border-t border-border/70 py-16 sm:py-22">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="max-w-3xl">
          <p className="text-xs sm:text-sm font-medium text-[#B95619] mb-2">
            מלכֶּה — יבוא מקצועי ובלעדי מבית ARTEMIS יוון (Greece)
          </p>
          <h2 className="font-editorial text-3xl sm:text-4xl font-bold tracking-tight text-foreground">
            בחרו צבע, מלאו פרטי משלוח והשלימו תשלום מאובטח
          </h2>

          {/* Trust Guarantees Strip Above Checkout Form */}
          <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-2.5 border-y border-border/70 py-3.5 text-xs sm:text-sm font-medium text-foreground/90">
            <span className="inline-flex items-center gap-2">
              <ShieldCheck
                className="h-4 w-4 shrink-0 text-[#E8742A]"
                aria-hidden="true"
              />
              <span>אחריות מלאה לשנה על המנוע</span>
            </span>
            <span className="inline-flex items-center gap-2">
              <Award
                className="h-4 w-4 shrink-0 text-[#E8742A]"
                aria-hidden="true"
              />
              <span>מלכֶּה — יבוא מקצועי ובלעדי מבית ARTEMIS יוון (Greece)</span>
            </span>
            <span className="inline-flex items-center gap-2 text-emerald-800">
              <Truck
                className="h-4 w-4 shrink-0 text-emerald-700"
                aria-hidden="true"
              />
              <span>משלוח חינם עד הבית</span>
            </span>
          </div>
        </div>

        <form
          onSubmit={handleSubmit}
          noValidate
          className="mt-10 grid grid-cols-1 items-start gap-8 min-[820px]:grid-cols-12"
        >
          {/* Right/Start Column: 5 Clear Checkout Steps */}
          <div className="space-y-6 sm:space-y-8 min-[820px]:col-span-7 min-w-0">
            {/* Step 01: Color Radio Cards */}
            <fieldset className="rounded-2xl border border-border/80 bg-card p-4 sm:p-6">
              <legend className="sr-only">01. בחירת גימור וצבע</legend>
              <div className="flex items-center justify-between gap-2 mb-4">
                <h3 className="text-base font-semibold text-foreground">
                  <span className="tabular-nums">01.</span> בחירת גימור וצבע
                </h3>
                <span className="text-xs text-muted-foreground">
                  מלאי מתעדכן בזמן אמת
                </span>
              </div>

              <div
                role="radiogroup"
                aria-label="צבע המסחטה"
                className="grid grid-cols-1 gap-3 sm:grid-cols-2"
              >
                {PRODUCT_COLORS.map((color) => {
                  const stock = inventory[color.id] ?? 0;
                  const outOfStock = stock <= 0;
                  const checked = selectedColor === color.id;
                  const stockText = outOfStock
                    ? 'אזל מהמלאי'
                    : stock <= 3
                      ? `נותרו ${stock} במלאי`
                      : 'במלאי';

                  return (
                    <label
                      key={color.id}
                      className={`relative flex items-center justify-between gap-3 rounded-xl border p-4 transition-all duration-150 ${
                        outOfStock
                          ? 'cursor-not-allowed border-border/60 bg-muted/50 opacity-60'
                          : checked
                            ? 'cursor-pointer border-[#E8742A] bg-[#E8742A]/[0.05] ring-1 ring-[#E8742A]/35'
                            : 'cursor-pointer border-border bg-background/40 hover:border-foreground/30'
                      }`}
                    >
                      <input
                        type="radio"
                        name="color"
                        value={color.id}
                        checked={checked}
                        disabled={outOfStock}
                        onChange={() => {
                          onSelectColor(color.id);
                          setFieldErrors((prev) => {
                            const next = { ...prev };
                            delete next.color;
                            return next;
                          });
                        }}
                        className="sr-only"
                      />
                      <div className="flex items-center gap-3">
                        <span
                          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-black/15"
                          style={{ backgroundColor: color.hex }}
                          aria-hidden="true"
                        >
                          {checked && (
                            <Check className="h-4 w-4 text-white drop-shadow-xs" />
                          )}
                        </span>
                        <div>
                          <div className="text-sm font-semibold text-foreground">
                            {color.label}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            {color.description}
                          </div>
                        </div>
                      </div>
                      <span
                        className={`text-xs font-medium whitespace-nowrap tabular-nums ${
                          outOfStock
                            ? 'text-destructive'
                            : stock <= 3
                              ? 'text-[#B95619]'
                              : 'text-emerald-800'
                        }`}
                      >
                        {stockText}
                      </span>
                    </label>
                  );
                })}
              </div>
              {fieldErrors.color && (
                <p className="mt-2.5 text-xs font-medium text-destructive">
                  {fieldErrors.color}
                </p>
              )}
            </fieldset>

            {/* Step 2: Quantity Stepper */}
            <div className="rounded-2xl border border-border/80 bg-card p-4 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h3 className="text-base font-semibold text-foreground">
                    02. כמות יחידות
                  </h3>
                  <p className="mt-1 text-xs text-muted-foreground tabular-nums">
                    עד {maxAllowedQty} יחידות להזמנה בצבע{' '}
                    {COLOR_MAP[selectedColor].label}
                  </p>
                </div>

                <div className="inline-flex items-center rounded-xl border border-border bg-background/70 p-1">
                  <button
                    type="button"
                    aria-label="הפחתת כמות"
                    disabled={quantity <= 1 || !anyInStock}
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    className="flex h-10 w-10 items-center justify-center rounded-lg text-foreground transition-colors hover:bg-secondary disabled:opacity-40"
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                  <span
                    aria-live="polite"
                    className="w-12 text-center text-base font-bold tabular-nums text-foreground"
                  >
                    {quantity}
                  </span>
                  <button
                    type="button"
                    aria-label="הגדלת כמות"
                    disabled={quantity >= maxAllowedQty || !anyInStock}
                    onClick={() =>
                      setQuantity((q) => Math.min(maxAllowedQty, q + 1))
                    }
                    className="flex h-10 w-10 items-center justify-center rounded-lg text-foreground transition-colors hover:bg-secondary disabled:opacity-40"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>

            {/* Step 3: Customer Details */}
            <div className="rounded-2xl border border-border/80 bg-card p-4 sm:p-6">
              <h3 className="text-base font-semibold text-foreground mb-4">
                03. פרטי המזמין (לחשבונית ועדכוני משלוח)
              </h3>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label
                    htmlFor="checkout-fullName"
                    className="block text-xs font-medium text-foreground mb-1.5"
                  >
                    שם מלא *
                  </label>
                  <input
                    id="checkout-fullName"
                    type="text"
                    autoComplete="name"
                    required
                    placeholder="לדוגמה: יעל כהן"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className={inputBaseClass(Boolean(fieldErrors.fullName))}
                  />
                  {fieldErrors.fullName && (
                    <p className="mt-1 text-xs text-destructive">
                      {fieldErrors.fullName}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="checkout-phone"
                    className="block text-xs font-medium text-foreground mb-1.5"
                  >
                    טלפון נייד *
                  </label>
                  <input
                    id="checkout-phone"
                    type="tel"
                    dir="ltr"
                    autoComplete="tel"
                    required
                    placeholder="0501234567"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className={`${inputBaseClass(Boolean(fieldErrors.phone))} text-right tabular-nums`}
                  />
                  {fieldErrors.phone && (
                    <p className="mt-1 text-xs text-destructive">
                      {fieldErrors.phone}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="checkout-email"
                    className="block text-xs font-medium text-foreground mb-1.5"
                  >
                    דוא״ל (לשליחת חשבונית מס) *
                  </label>
                  <input
                    id="checkout-email"
                    type="email"
                    dir="ltr"
                    autoComplete="email"
                    required
                    placeholder="name@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className={`${inputBaseClass(Boolean(fieldErrors.email))} text-right`}
                  />
                  {fieldErrors.email && (
                    <p className="mt-1 text-xs text-destructive">
                      {fieldErrors.email}
                    </p>
                  )}
                </div>
              </div>
            </div>

            {/* Step 04: Delivery Address */}
            <div className="rounded-2xl border border-border/80 bg-card p-4 sm:p-6">
              <h3 className="text-base font-semibold text-foreground mb-4">
                <span className="tabular-nums">04.</span> כתובת למשלוח
              </h3>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-6">
                <div className="sm:col-span-2">
                  <label
                    htmlFor="checkout-city"
                    className="block text-xs font-medium text-foreground mb-1.5"
                  >
                    עיר / יישוב *
                  </label>
                  <input
                    id="checkout-city"
                    type="text"
                    autoComplete="address-level2"
                    required
                    placeholder="תל אביב-יפו"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className={inputBaseClass(Boolean(fieldErrors.city))}
                  />
                  {fieldErrors.city && (
                    <p className="mt-1 text-xs text-destructive">
                      {fieldErrors.city}
                    </p>
                  )}
                </div>

                <div className="sm:col-span-3">
                  <label
                    htmlFor="checkout-street"
                    className="block text-xs font-medium text-foreground mb-1.5"
                  >
                    רחוב *
                  </label>
                  <input
                    id="checkout-street"
                    type="text"
                    autoComplete="street-address"
                    required
                    placeholder="דיזנגוף"
                    value={street}
                    onChange={(e) => setStreet(e.target.value)}
                    className={inputBaseClass(Boolean(fieldErrors.street))}
                  />
                  {fieldErrors.street && (
                    <p className="mt-1 text-xs text-destructive">
                      {fieldErrors.street}
                    </p>
                  )}
                </div>

                <div className="sm:col-span-1">
                  <label
                    htmlFor="checkout-houseNumber"
                    className="block text-xs font-medium text-foreground mb-1.5"
                  >
                    מספר בית *
                  </label>
                  <input
                    id="checkout-houseNumber"
                    type="text"
                    required
                    placeholder="12"
                    value={houseNumber}
                    onChange={(e) => setHouseNumber(e.target.value)}
                    className={inputBaseClass(Boolean(fieldErrors.houseNumber))}
                  />
                  {fieldErrors.houseNumber && (
                    <p className="mt-1 text-xs text-destructive">
                      {fieldErrors.houseNumber}
                    </p>
                  )}
                </div>
              </div>

              {/* Expandable Optional Fields Toggle */}
              <div className="mt-4 pt-3 border-t border-border/50">
                <button
                  type="button"
                  aria-expanded={showOptionalAddress}
                  aria-controls="checkout-optional-address"
                  onClick={() => setShowOptionalAddress((prev) => !prev)}
                  className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-medium text-[#B95619] hover:text-[#9c4612] transition-colors"
                >
                  <span>
                    {showOptionalAddress
                      ? 'הסתרת דירה, מיקוד או הערות לשליח'
                      : '+ הוספת דירה, מיקוד או הערות לשליח'}
                  </span>
                  <ChevronDown
                    className={`h-4 w-4 transition-transform duration-150 ${
                      showOptionalAddress ? 'rotate-180' : ''
                    }`}
                    aria-hidden="true"
                  />
                </button>

                {showOptionalAddress && (
                  <div
                    id="checkout-optional-address"
                    className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-6"
                  >
                    <div className="sm:col-span-3">
                      <label
                        htmlFor="checkout-apartment"
                        className="block text-xs font-medium text-foreground mb-1.5"
                      >
                        דירה / כניסה (אופציונלי)
                      </label>
                      <input
                        id="checkout-apartment"
                        type="text"
                        placeholder="דירה 4"
                        value={apartment}
                        onChange={(e) => setApartment(e.target.value)}
                        className={inputBaseClass(Boolean(fieldErrors.apartment))}
                      />
                    </div>

                    <div className="sm:col-span-3">
                      <label
                        htmlFor="checkout-zip"
                        className="block text-xs font-medium text-foreground mb-1.5"
                      >
                        מיקוד 7 ספרות (אופציונלי)
                      </label>
                      <input
                        id="checkout-zip"
                        type="text"
                        dir="ltr"
                        inputMode="numeric"
                        maxLength={7}
                        placeholder="6433222"
                        value={zip}
                        onChange={(e) => setZip(e.target.value)}
                        className={`${inputBaseClass(Boolean(fieldErrors.zip))} text-right tabular-nums`}
                      />
                      {fieldErrors.zip && (
                        <p className="mt-1 text-xs text-destructive">
                          {fieldErrors.zip}
                        </p>
                      )}
                    </div>

                    <div className="sm:col-span-6">
                      <label
                        htmlFor="checkout-notes"
                        className="block text-xs font-medium text-foreground mb-1.5"
                      >
                        הערות לשליח (קוד כניסה, שעות מועדפות — אופציונלי)
                      </label>
                      <textarea
                        id="checkout-notes"
                        rows={2}
                        maxLength={300}
                        placeholder="קוד לבניין, או בקשה להשאיר אצל השכנים..."
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        className={inputBaseClass(Boolean(fieldErrors.notes))}
                      />
                      {fieldErrors.notes && (
                        <p className="mt-1 text-xs text-destructive">
                          {fieldErrors.notes}
                        </p>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Step 05: Dynamic Active Shipping Methods */}
            <fieldset className="rounded-2xl border border-border/80 bg-card p-4 sm:p-6">
              <legend className="sr-only">05. שיטת משלוח</legend>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                <h3 className="text-base font-semibold text-foreground">
                  <span className="tabular-nums">05.</span> שיטת משלוח
                </h3>
                {activeShipping?.price === 0 && (
                  <span className="text-xs font-semibold text-emerald-800">
                    משלוח חינם עד הבית
                  </span>
                )}
              </div>
              <div className="space-y-3">
                {shippingOptions.map((option) => {
                  const checked = activeShipping?.id === option.id;
                  const isFree = option.price === 0;
                  return (
                    <label
                      key={option.id}
                      className={`flex cursor-pointer items-center justify-between gap-4 rounded-xl border p-4 transition-all duration-150 ${
                        checked
                          ? 'border-[#E8742A] bg-[#E8742A]/[0.05] ring-1 ring-[#E8742A]/35'
                          : 'border-border bg-background/40 hover:border-foreground/30'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <input
                          type="radio"
                          name="shippingMethod"
                          value={option.id}
                          checked={checked}
                          onChange={() => setShippingMethod(option.id)}
                          className="h-4 w-4 accent-[#E8742A]"
                        />
                        <div>
                          <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
                            <Truck className="h-4 w-4 text-[#E8742A]" aria-hidden="true" />
                            <span>{option.label}</span>
                          </div>
                          <div className="mt-0.5 text-xs text-muted-foreground">
                            זמן אספקה משוער: {option.eta}
                          </div>
                        </div>
                      </div>
                      <span
                        className={`text-sm font-bold tabular-nums whitespace-nowrap ${
                          isFree ? 'text-emerald-800' : 'text-foreground'
                        }`}
                      >
                        {isFree ? 'חינם (₪0)' : formatILS(option.price)}
                      </span>
                    </label>
                  );
                })}
              </div>
            </fieldset>
          </div>

          {/* Left/End Column: Sticky Order Summary Card */}
          <aside className="min-[820px]:col-span-5 min-[820px]:sticky min-[820px]:top-24 min-w-0">
            <div className="rounded-2xl border border-border/80 bg-card p-4 sm:p-6 shadow-xs">
              <h3 className="font-editorial text-2xl font-bold text-foreground pb-4 border-b border-border/70">
                סיכום הזמנה
              </h3>

              <div className="mt-5 space-y-3.5 text-sm">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="font-semibold text-foreground">
                      {settings.productName}
                    </div>
                    <div className="mt-1 flex items-center gap-2 text-xs text-muted-foreground">
                      <span
                        className="inline-block h-3 w-3 rounded-full border border-black/15"
                        style={{ backgroundColor: COLOR_MAP[selectedColor].hex }}
                        aria-hidden="true"
                      />
                      <span>צבע: {COLOR_MAP[selectedColor].label}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">כמות: {quantity}</span>
                    </div>
                  </div>
                  <span className="font-semibold text-foreground tabular-nums whitespace-nowrap">
                    {formatILS(subtotal)}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-3 pt-2 border-t border-border/50">
                  <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                    <Truck className="h-3.5 w-3.5 text-emerald-700 shrink-0" aria-hidden="true" />
                    <span>
                      {shippingPrice === 0
                        ? 'משלוח חינם עד הבית'
                        : activeShipping?.label || 'משלוח'}
                    </span>
                  </span>
                  <span
                    className={`font-semibold tabular-nums whitespace-nowrap ${
                      shippingPrice === 0 ? 'text-emerald-800' : 'text-foreground'
                    }`}
                  >
                    {shippingPrice === 0 ? 'חינם (₪0)' : formatILS(shippingPrice)}
                  </span>
                </div>

                <div className="flex items-baseline justify-between gap-3 pt-4 border-t border-border">
                  <div>
                    <div className="text-base font-bold text-foreground">
                      סה״כ לתשלום
                    </div>
                    <div className="text-xs text-muted-foreground">
                      כולל מע״מ, משלוח חינם וחשבונית מס אוטומטית
                    </div>
                  </div>
                  <span className="font-editorial text-3xl font-bold text-foreground tabular-nums">
                    {formatILS(total)}
                  </span>
                </div>
              </div>

              {formError && (
                <div
                  role="alert"
                  className="mt-5 flex items-start gap-2.5 rounded-xl border border-destructive/30 bg-destructive/8 p-3.5 text-xs sm:text-sm text-destructive"
                >
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{formError}</span>
                </div>
              )}

              {!settings.paymentEnabled && (
                <div className="mt-5 rounded-xl border border-border bg-secondary/70 p-3.5 text-xs text-foreground">
                  ההזמנות אונליין מושהות כרגע זמנית. נסו שוב בקרוב.
                </div>
              )}

              <button
                type="submit"
                disabled={submitting || !anyInStock || !settings.paymentEnabled}
                className="mt-6 flex min-h-[50px] w-full items-center justify-center gap-2 rounded-full bg-[#e06d1b] px-6 py-3.5 text-base font-semibold text-white shadow-sm transition-all duration-150 hover:bg-[#b9530c] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-55"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>מעביר לדף התשלום המאובטח...</span>
                  </>
                ) : (
                  <>
                    <Lock className="h-4 w-4" aria-hidden="true" />
                    <span>
                      מעבר לתשלום מאובטח ·{' '}
                      <span className="tabular-nums">{formatILS(total)}</span>
                    </span>
                  </>
                )}
              </button>

              <p className="mt-3 text-center text-xs leading-relaxed text-muted-foreground">
                בלחיצה על מעבר לתשלום הנני מאשר/ת את{' '}
                <button
                  type="button"
                  onClick={() => onOpenLegal?.('terms')}
                  className="font-medium text-foreground/90 underline decoration-border underline-offset-4 transition-colors hover:text-[#B95619] hover:decoration-[#B95619] cursor-pointer"
                >
                  תנאי השימוש
                </button>{' '}
                ו
                <button
                  type="button"
                  onClick={() => onOpenLegal?.('privacy')}
                  className="font-medium text-foreground/90 underline decoration-border underline-offset-4 transition-colors hover:text-[#B95619] hover:decoration-[#B95619] cursor-pointer"
                >
                  מדיניות הפרטיות
                </button>
              </p>

              {/* Payment method & warranty indicators */}
              <div className="mt-5 border-t border-border/60 pt-4 text-center space-y-2">
                <div>
                  <p className="text-xs text-muted-foreground">
                    אמצעי תשלום נתמכים ב-Grow:
                  </p>
                  <p className="mt-1 text-xs font-medium text-foreground/85">
                    כרטיס אשראי · Bit · Apple Pay · Google Pay
                  </p>
                </div>
                <p className="text-[11px] text-muted-foreground pt-1 border-t border-border/40">
                  אחריות מלאה לשנה על המנוע · מלכֶּה — יבוא מקצועי ובלעדי מבית
                  ARTEMIS יוון (Greece)
                </p>
              </div>
            </div>
          </aside>
        </form>
      </div>
    </section>
  );
}
