import { useCallback, useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Boxes,
  Check,
  Copy,
  ExternalLink,
  FileEdit,
  Image as ImageIcon,
  LayoutTemplate,
  Loader2,
  LogOut,
  Package,
  Play,
  RefreshCw,
  Send,
  Settings,
  Star,
  Trash2,
  Upload,
  Video,
} from 'lucide-react';
import { SafeImage } from '../components/SafeImage.tsx';
import { HomePageEditor } from '../components/admin/HomePageEditor.tsx';
import { StockCatalogSection } from '../components/admin/StockCatalogSection.tsx';
import { adminFetch, compressImageToWebp } from '../lib/admin-client.ts';
import {
  ASSET_IMAGES,
  COLOR_MAP,
  formatILS,
  type AdminDashboardPayload,
  type AdminOrderItem,
  type GalleryMediaType,
  type ProductColor,
} from '../shared/types.ts';

type AdminTab = 'orders' | 'home' | 'stock' | 'gallery' | 'content' | 'api';

const TAB_ITEMS: { id: AdminTab; label: string; icon: typeof Package }[] = [
  { id: 'orders', label: 'הזמנות ומשלוחים', icon: Package },
  { id: 'home', label: 'עורך דף הבית', icon: LayoutTemplate },
  { id: 'stock', label: 'שליטה במלאי', icon: Boxes },
  { id: 'gallery', label: 'גלריית תמונות ווידאו', icon: ImageIcon },
  { id: 'content', label: 'עורך תוכן ומחיר', icon: FileEdit },
  { id: 'api', label: 'API תשלום ומשלוח', icon: Settings },
];

interface AdminDashboardProps {
  onNavigate: (path: string) => void;
}

export function AdminDashboard({ onNavigate }: AdminDashboardProps) {
  const [activeTab, setActiveTab] = useState<AdminTab>('orders');
  const [data, setData] = useState<AdminDashboardPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null,
  );

  // Tab 1 state: manual tracking inputs & order filter
  const [trackingInputs, setTrackingInputs] = useState<Record<string, string>>(
    {},
  );
  const [showAllOrders, setShowAllOrders] = useState(false);

  // Tab 2 state: exact stock inputs
  const [exactStockInputs, setExactStockInputs] = useState<
    Record<ProductColor, string>
  >({ orange: '', green: '', wood: '', silver: '' });

  // Tab 3 state: gallery add & inline edits
  const [newMediaType, setNewMediaType] = useState<GalleryMediaType>('image');
  const [newImgUrl, setNewImgUrl] = useState('');
  const [newImgAlt, setNewImgAlt] = useState('');
  const [newImgCaption, setNewImgCaption] = useState('');
  const [newImgHero, setNewImgHero] = useState(false);
  const [uploadingVideo, setUploadingVideo] = useState(false);
  const [galleryEdits, setGalleryEdits] = useState<
    Record<string, { alt: string; caption: string }>
  >({});

  // Tab 4 state: content form
  const [contentForm, setContentForm] = useState<
    AdminDashboardPayload['content'] | null
  >(null);

  // Tab 5 state: API settings form
  const [apiForm, setApiForm] = useState({
    paymentEnabled: true,
    growApiUrl: 'https://sandbox.meshulam.co.il',
    growUserId: '',
    growPageCode: '',
    growWebhookSecret: '',
    pickupEnabled: true,
    pickupLabel: '',
    pickupEta: '',
    pickupPrice: 25,
    homeEnabled: true,
    homeLabel: '',
    homeEta: '',
    homePrice: 45,
    shippingProvider: 'israel_post',
    shippingApiUrl: '',
    shippingApiKey: '',
    shippingWebhookSecret: '',
    shippingAutoDispatch: false,
  });
  const [copiedEndpoint, setCopiedEndpoint] = useState<string | null>(null);

  const showNotice = (type: 'ok' | 'err', text: string) => {
    setNotice({ type, text });
  };

  const loadDashboard = useCallback(async () => {
    try {
      const res = await adminFetch('/api/admin/dashboard', {
        cache: 'no-store',
      });
      if (res.status === 401) {
        onNavigate('/admin/login');
        return;
      }
      if (!res.ok) {
        const j = await res.json().catch(() => null);
        showNotice('err', j?.error || 'שגיאה בטעינת לוח הניהול.');
        return;
      }
      const payload = (await res.json()) as AdminDashboardPayload;
      setData(payload);

      setExactStockInputs({
        orange: String(
          payload.inventory.find((i) => i.color === 'orange')?.stock ?? 0,
        ),
        green: String(
          payload.inventory.find((i) => i.color === 'green')?.stock ?? 0,
        ),
        wood: String(
          payload.inventory.find((i) => i.color === 'wood')?.stock ?? 0,
        ),
        silver: String(
          payload.inventory.find((i) => i.color === 'silver')?.stock ?? 0,
        ),
      });

      const edits: Record<string, { alt: string; caption: string }> = {};
      for (const g of payload.gallery) {
        edits[g.id] = { alt: g.alt, caption: g.caption };
      }
      setGalleryEdits(edits);
      setContentForm(payload.content);
      setApiForm({
        paymentEnabled: payload.apiSettings.paymentEnabled,
        growApiUrl: payload.apiSettings.growApiUrl,
        growUserId: payload.apiSettings.growUserId,
        growPageCode: '',
        growWebhookSecret: '',
        pickupEnabled: payload.apiSettings.pickupEnabled,
        pickupLabel: payload.apiSettings.pickupLabel,
        pickupEta: payload.apiSettings.pickupEta,
        pickupPrice: payload.apiSettings.pickupPrice,
        homeEnabled: payload.apiSettings.homeEnabled,
        homeLabel: payload.apiSettings.homeLabel,
        homeEta: payload.apiSettings.homeEta,
        homePrice: payload.apiSettings.homePrice,
        shippingProvider: payload.apiSettings.shippingProvider,
        shippingApiUrl: payload.apiSettings.shippingApiUrl,
        shippingApiKey: '',
        shippingWebhookSecret: '',
        shippingAutoDispatch: payload.apiSettings.shippingAutoDispatch,
      });
    } catch {
      showNotice('err', 'שגיאת תקשורת מול השרת.');
    } finally {
      setLoading(false);
    }
  }, [onNavigate]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const handleLogout = async () => {
    await adminFetch('/api/admin/auth/logout', { method: 'POST' });
    onNavigate('/admin/login');
  };

  // Tab 1 actions
  const handleSaveTracking = async (orderId: string) => {
    const code = (trackingInputs[orderId] ?? '').trim().toUpperCase();
    if (!/^[A-Z0-9]{8,20}$/.test(code)) {
      showNotice(
        'err',
        'מספר מעקב חייב להכיל 8–20 אותיות אנגליות גדולות ומספרים בלבד.',
      );
      return;
    }
    setBusy(true);
    try {
      const res = await adminFetch(`/api/admin/orders/${orderId}/tracking`, {
        method: 'PATCH',
        body: JSON.stringify({ trackingNumber: code }),
      });
      const j = await res.json().catch(() => null);
      if (!res.ok) {
        showNotice('err', j?.error || 'שמירת מספר המעקב נכשלה.');
        return;
      }
      showNotice('ok', `מספר המעקב ${code} נשמר וההזמנה סומנה כנשלחה.`);
      await loadDashboard();
    } finally {
      setBusy(false);
    }
  };

  const handleDispatchOrder = async (orderId: string) => {
    setBusy(true);
    try {
      const res = await adminFetch('/api/shipping/dispatch', {
        method: 'POST',
        body: JSON.stringify({ orderId }),
      });
      const j = await res.json().catch(() => null);
      if (!res.ok || !j?.ok) {
        showNotice('err', j?.error || 'שליחה ל-API משלוחים נכשלה.');
        return;
      }
      showNotice(
        'ok',
        j.trackingNumber
          ? `נשלח ל-API משלוחים בהצלחה! מספר מעקב: ${j.trackingNumber}`
          : 'ההזמנה נשלחה ל-API משלוחים בהצלחה.',
      );
      await loadDashboard();
    } finally {
      setBusy(false);
    }
  };

  // Tab 2 actions
  const handleStockMutation = async (
    color: ProductColor,
    action: 'increment' | 'decrement' | 'zero' | 'set',
    value?: number,
  ) => {
    setBusy(true);
    try {
      const res = await adminFetch(`/api/admin/inventory/${color}`, {
        method: 'PATCH',
        body: JSON.stringify({ action, value }),
      });
      const j = await res.json().catch(() => null);
      if (!res.ok) {
        showNotice('err', j?.error || 'עדכון המלאי נכשל.');
        return;
      }
      showNotice('ok', `המלאי בצבע ${COLOR_MAP[color].label} עודכן בהצלחה.`);
      await loadDashboard();
    } finally {
      setBusy(false);
    }
  };

  // Tab 3 actions
  const handleFileUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.type === 'image/svg+xml') {
      showNotice('err', 'קבצי SVG אינם מותרים בגלריה מטעמי אבטחה.');
      return;
    }
    setBusy(true);
    try {
      const compressed = await compressImageToWebp(file);
      setNewMediaType('image');
      setNewImgUrl(compressed);
      if (!newImgAlt) {
        setNewImgAlt(file.name.replace(/\.[^.]+$/, ''));
      }
      showNotice('ok', 'התמונה נדחסה לפורמט WebP ומוכנה להוספה לגלריה.');
    } catch (err) {
      showNotice(
        'err',
        err instanceof Error ? err.message : 'שגיאה בדחיסת התמונה.',
      );
    } finally {
      setBusy(false);
      e.target.value = '';
    }
  };

  const handleVideoUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const allowed = ['video/mp4', 'video/webm', 'video/quicktime'];
    const mime = file.type.toLowerCase();
    if (!allowed.includes(mime)) {
      showNotice('err', 'ניתן להעלות סרטוני MP4, WebM או MOV בלבד.');
      e.target.value = '';
      return;
    }

    const maxBytes = 25 * 1024 * 1024;
    if (file.size > maxBytes) {
      showNotice('err', 'גודל הסרטון חורג מהמגבלה (מקסימום 25MB).');
      e.target.value = '';
      return;
    }

    setBusy(true);
    setUploadingVideo(true);
    try {
      const res = await adminFetch('/api/admin/gallery/upload-video', {
        method: 'POST',
        headers: {
          'Content-Type': mime,
          'X-File-Name': encodeURIComponent(file.name),
        },
        body: file,
      });
      const j = (await res.json().catch(() => null)) as {
        ok?: boolean;
        url?: string;
        sizeBytes?: number;
        error?: string;
      } | null;

      if (!res.ok || !j?.ok || !j.url) {
        showNotice('err', j?.error || 'העלאת הסרטון נכשלה.');
        return;
      }

      setNewMediaType('video');
      setNewImgUrl(j.url);
      if (!newImgAlt) {
        setNewImgAlt(file.name.replace(/\.[^.]+$/, ''));
      }
      const mb = ((j.sizeBytes ?? file.size) / (1024 * 1024)).toFixed(1);
      showNotice(
        'ok',
        `הסרטון הועלה בהצלחה (${mb}MB) ומוכן להוספה לגלריה.`,
      );
    } catch {
      showNotice('err', 'אירעה שגיאת תקשורת בהעלאת הסרטון.');
    } finally {
      setBusy(false);
      setUploadingVideo(false);
      e.target.value = '';
    }
  };

  const handleAddGalleryImage = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = newImgUrl.trim();
    if (
      trimmed.toLowerCase().startsWith('javascript:') ||
      trimmed.toLowerCase().startsWith('data:image/svg+xml')
    ) {
      showNotice('err', 'סוג קישור זה אסור מטעמי אבטחה.');
      return;
    }
    setBusy(true);
    try {
      const res = await adminFetch('/api/admin/gallery', {
        method: 'POST',
        body: JSON.stringify({
          url: trimmed,
          mediaType: newMediaType,
          alt:
            newImgAlt.trim() ||
            (newMediaType === 'video'
              ? 'סרטון הדגמה — מלכה'
              : 'תמונת מוצר — מלכה'),
          caption: newImgCaption.trim(),
          isHero: newImgHero,
        }),
      });
      const j = await res.json().catch(() => null);
      if (!res.ok) {
        showNotice('err', j?.error || 'הוספת הפריט נכשלה.');
        return;
      }
      setNewImgUrl('');
      setNewImgAlt('');
      setNewImgCaption('');
      setNewImgHero(false);
      showNotice(
        'ok',
        newMediaType === 'video'
          ? 'הסרטון נוסף לגלריה בהצלחה.'
          : 'התמונה נוספה לגלריה בהצלחה.',
      );
      await loadDashboard();
    } finally {
      setBusy(false);
    }
  };

  const handleUpdateGallery = async (
    id: string,
    payload: { alt?: string; caption?: string; setHero?: boolean; move?: 'up' | 'down' },
  ) => {
    setBusy(true);
    try {
      const res = await adminFetch(`/api/admin/gallery/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });
      const j = await res.json().catch(() => null);
      if (!res.ok) {
        showNotice('err', j?.error || 'עדכון התמונה נכשל.');
        return;
      }
      showNotice('ok', 'הגלריה עודכנה בהצלחה.');
      await loadDashboard();
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteGallery = async (id: string) => {
    setBusy(true);
    try {
      const res = await adminFetch(`/api/admin/gallery/${id}`, {
        method: 'DELETE',
      });
      if (!res.ok) {
        showNotice('err', 'מחיקת התמונה נכשלה.');
        return;
      }
      showNotice('ok', 'התמונה הוסרה מהגלריה.');
      await loadDashboard();
    } finally {
      setBusy(false);
    }
  };

  // Tab 4 action
  const handleSaveContent = async (e: FormEvent) => {
    e.preventDefault();
    if (!contentForm) return;
    setBusy(true);
    try {
      const res = await adminFetch('/api/admin/content', {
        method: 'PUT',
        body: JSON.stringify(contentForm),
      });
      const j = await res.json().catch(() => null);
      if (!res.ok) {
        showNotice('err', j?.error || 'שמירת התוכן נכשלה.');
        return;
      }
      showNotice('ok', 'התוכן והמחיר נשמרו ועודכנו בחנות.');
      await loadDashboard();
    } finally {
      setBusy(false);
    }
  };

  // Tab 5 action
  const handleSaveApiSettings = async (e: FormEvent) => {
    e.preventDefault();
    if (!apiForm.pickupEnabled && !apiForm.homeEnabled) {
      showNotice('err', 'חובה להשאיר לפחות שיטת משלוח אחת פעילה.');
      return;
    }
    setBusy(true);
    try {
      const res = await adminFetch('/api/admin/api-settings', {
        method: 'PUT',
        body: JSON.stringify(apiForm),
      });
      const j = await res.json().catch(() => null);
      if (!res.ok) {
        showNotice('err', j?.error || 'שמירת הגדרות ה-API נכשלה.');
        return;
      }
      showNotice('ok', 'הגדרות הסליקה והמשלוחים נשמרו בהצלחה.');
      await loadDashboard();
    } finally {
      setBusy(false);
    }
  };

  const copyText = (text: string) => {
    navigator.clipboard?.writeText(text);
    setCopiedEndpoint(text);
    setTimeout(() => setCopiedEndpoint(null), 1800);
  };

  if (loading || !data) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-[#E8742A]" />
      </div>
    );
  }

  const paidAndShippedOrders = data.orders.filter(
    (o) => o.status === 'paid' || o.status === 'shipped',
  );
  const displayedOrders = showAllOrders ? data.orders : paidAndShippedOrders;
  const paidCount = data.orders.filter((o) => o.status === 'paid').length;
  const configuredSiteUrl = data.apiSettings.siteUrl?.trim() || '';
  const isPreviewVercelUrl = /\.vercel\.app(\/|$)/i.test(configuredSiteUrl);
  const baseUrl =
    configuredSiteUrl && !isPreviewVercelUrl
      ? configuredSiteUrl.replace(/\/$/, '')
      : window.location.origin;

  const apiEndpointReference = [
    { label: 'יצירת תשלום (Checkout)', method: 'POST', url: `${baseUrl}/api/payments/create` },
    { label: 'בדיקת סטטוס תשלום', method: 'GET', url: `${baseUrl}/api/payments/status?order=<uuid>` },
    { label: 'Grow Notify Webhook', method: 'POST', url: `${baseUrl}/api/grow/notify/••••••••` },
    { label: 'Grow Invoice Webhook', method: 'POST', url: `${baseUrl}/api/grow/invoice/••••••••` },
    { label: 'תעריפי משלוח פעילים', method: 'GET', url: `${baseUrl}/api/shipping/rates` },
    { label: 'שליחת הזמנה ל-API משלוחים', method: 'POST', url: `${baseUrl}/api/shipping/dispatch` },
    { label: 'Shipping Tracking Webhook', method: 'POST', url: `${baseUrl}/api/shipping/webhook/••••••••` },
  ];

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Admin Top Header */}
      <header className="sticky top-0 z-30 border-b border-border bg-[#faf7f2]/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <SafeImage
              src={ASSET_IMAGES.logo}
              alt="לוגו"
              className="h-8 w-8 rounded-full object-cover border border-border"
            />
            <span className="font-editorial text-xl font-bold text-foreground whitespace-nowrap">
              {data.content.brandName} · ניהול חנות
            </span>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={() => setActiveTab('home')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors ${
                activeTab === 'home'
                  ? 'bg-[#E8742A] text-white'
                  : 'border border-[#E8742A]/35 bg-[#E8742A]/10 text-[#A94A11] hover:bg-[#E8742A]/18'
              }`}
            >
              <LayoutTemplate className="h-3.5 w-3.5" />
              <span>עורך דף הבית</span>
            </button>
            <button
              type="button"
              onClick={() => loadDashboard()}
              disabled={busy}
              className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-medium text-foreground hover:bg-secondary whitespace-nowrap"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${busy ? 'animate-spin' : ''}`} />
              <span>רענון</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-medium text-foreground hover:bg-secondary whitespace-nowrap"
            >
              <ArrowRight className="h-3.5 w-3.5" />
              <span>צפייה בחנות</span>
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-muted-foreground hover:text-destructive hover:border-destructive/40 whitespace-nowrap"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>התנתקות</span>
            </button>
          </div>
        </div>
      </header>

      <main
        className={`mx-auto px-4 py-8 sm:px-6 lg:px-8 ${
          activeTab === 'home' ? 'max-w-[1440px]' : 'max-w-6xl'
        }`}
      >
        {/* Status Notification */}
        {notice && (
          <div
            role="status"
            className={`mb-6 flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm ${
              notice.type === 'ok'
                ? 'border-emerald-700/25 bg-emerald-50 text-emerald-900'
                : 'border-destructive/30 bg-destructive/8 text-destructive'
            }`}
          >
            <div className="flex items-center gap-2">
              {notice.type === 'ok' ? (
                <Check className="h-4 w-4 shrink-0" />
              ) : (
                <AlertCircle className="h-4 w-4 shrink-0" />
              )}
              <span>{notice.text}</span>
            </div>
            <button
              type="button"
              onClick={() => setNotice(null)}
              className="text-xs underline"
            >
              סגירה
            </button>
          </div>
        )}

        {/* 5-Tab Segmented Navigation */}
        <div
          role="tablist"
          aria-label="לשוניות לוח הניהול"
          className="mb-8 flex items-center gap-1.5 overflow-x-auto rounded-xl border border-border/80 bg-secondary/70 p-1.5"
        >
          {TAB_ITEMS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-card text-foreground shadow-xs'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                <Icon className="h-4 w-4 text-[#E8742A]" aria-hidden="true" />
                <span>{tab.label}</span>
                {tab.id === 'orders' && paidCount > 0 && (
                  <span className="text-xs font-semibold text-[#C85E1B] tabular-nums">
                    ({paidCount})
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* ============================================================= */}
        {/* HOME PAGE VISUAL EDITOR                                       */}
        {/* ============================================================= */}
        {activeTab === 'home' && (
          <HomePageEditor
            initialHomePage={data.homePage}
            initialSettings={data.content}
            gallery={data.gallery}
            inventory={data.inventory}
            onNavigate={onNavigate}
            onSaved={async () => {
              showNotice('ok', 'שינויי דף הבית נשמרו ופורסמו בחנות.');
              await loadDashboard();
            }}
          />
        )}

        {/* ============================================================= */}
        {/* TAB 1: ORDERS & SHIPPING                                      */}
        {/* ============================================================= */}
        {activeTab === 'orders' && (
          <section className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="font-editorial text-2xl font-bold text-foreground">
                  הזמנות ומשלוחים
                </h1>
                <p className="text-xs text-muted-foreground tabular-nums">
                  {paidCount} הזמנות ששולמו וממתינות למשלוח · סה״כ{' '}
                  {data.orders.length} הזמנות במערכת
                </p>
              </div>
              <label className="inline-flex items-center gap-2 text-xs font-medium text-foreground cursor-pointer">
                <input
                  type="checkbox"
                  checked={showAllOrders}
                  onChange={(e) => setShowAllOrders(e.target.checked)}
                  className="h-4 w-4 accent-[#E8742A]"
                />
                <span>הצג גם הזמנות ממתינות / מבוטלות</span>
              </label>
            </div>

            {displayedOrders.length === 0 ? (
              <div className="rounded-2xl border border-border/80 bg-card p-10 text-center text-sm text-muted-foreground">
                אין כרגע הזמנות להצגה בקטגוריה זו.
              </div>
            ) : (
              <div className="space-y-4">
                {displayedOrders.map((order: AdminOrderItem) => {
                  const colorInfo = COLOR_MAP[order.color];
                  const trackingVal =
                    trackingInputs[order.id] ?? order.trackingNumber ?? '';
                  return (
                    <article
                      key={order.id}
                      className="rounded-2xl border border-border/80 bg-card p-5 sm:p-6"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border/60 pb-4">
                        <div>
                          <div className="flex flex-wrap items-center gap-2 text-sm">
                            <span className="font-editorial text-xl font-bold tabular-nums">
                              הזמנה #{order.orderNumber}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span
                              className={`font-semibold ${
                                order.status === 'paid'
                                  ? 'text-[#C85E1B]'
                                  : order.status === 'shipped'
                                    ? 'text-emerald-800'
                                    : 'text-muted-foreground'
                              }`}
                            >
                              {order.status === 'paid'
                                ? 'שולם (למשלוח)'
                                : order.status === 'shipped'
                                  ? 'נשלח'
                                  : order.status === 'pending'
                                    ? 'ממתין לתשלום'
                                    : 'בוטל'}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="text-xs text-muted-foreground tabular-nums">
                              {new Date(order.createdAt).toLocaleString('he-IL')}
                            </span>
                          </div>
                          <p className="mt-1 text-sm font-medium text-foreground">
                            {order.fullName} ·{' '}
                            <span dir="ltr" className="tabular-nums">
                              {order.phone}
                            </span>{' '}
                            · {order.email}
                          </p>
                        </div>

                        <div className="text-left">
                          <div className="font-editorial text-2xl font-bold tabular-nums">
                            {formatILS(order.total)}
                          </div>
                          <div className="text-xs text-muted-foreground tabular-nums">
                            {colorInfo?.label ?? order.color} × {order.quantity}{' '}
                            + משלוח {formatILS(order.shippingPrice)}
                          </div>
                        </div>
                      </div>

                      <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2 text-sm">
                        <div className="space-y-1">
                          <div className="text-xs font-medium text-muted-foreground">
                            כתובת ושיטת משלוח
                          </div>
                          <p className="text-foreground">
                            {order.street} {order.houseNumber}
                            {order.apartment ? `, דירה ${order.apartment}` : ''},{' '}
                            {order.city}
                            {order.zip ? ` (מיקוד ${order.zip})` : ''}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            שיטה:{' '}
                            {order.shippingMethod === 'post_home'
                              ? data.apiSettings.homeLabel
                              : data.apiSettings.pickupLabel}
                          </p>
                          {order.notes && (
                            <p className="text-xs text-foreground/85 bg-secondary/60 rounded-lg p-2 mt-1">
                              הערות לשליח: {order.notes}
                            </p>
                          )}
                        </div>

                        <div className="space-y-2">
                          <div className="text-xs font-medium text-muted-foreground">
                            מעקב דואר ישראל וחשבונית
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            <input
                              type="text"
                              dir="ltr"
                              aria-label={`מספר מעקב להזמנה ${order.orderNumber}`}
                              placeholder="RR123456789IL"
                              value={trackingVal}
                              onChange={(e) =>
                                setTrackingInputs((prev) => ({
                                  ...prev,
                                  [order.id]: e.target.value.toUpperCase(),
                                }))
                              }
                              className="w-44 rounded-lg border border-border bg-background px-3 py-2 text-xs font-mono uppercase tabular-nums"
                            />
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleSaveTracking(order.id)}
                              className="rounded-lg bg-foreground px-3.5 py-2 text-xs font-semibold text-background hover:opacity-90 disabled:opacity-50 whitespace-nowrap"
                            >
                              שמור מעקב
                            </button>

                            {data.apiSettings.shippingApiUrl && (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => handleDispatchOrder(order.id)}
                                className="inline-flex items-center gap-1.5 rounded-lg bg-[#E8742A] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#d5651e] disabled:opacity-50 whitespace-nowrap"
                              >
                                <Send className="h-3.5 w-3.5" />
                                <span>שליחה ל-API משלוחים</span>
                              </button>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-4 text-xs pt-1">
                            {order.trackingNumber && (
                              <a
                                href={`https://israelpost.co.il/itemtrace?itemcode=${encodeURIComponent(order.trackingNumber)}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 font-medium text-[#C85E1B] hover:underline"
                              >
                                <span>מעקב בדואר ישראל ({order.trackingNumber})</span>
                                <ExternalLink className="h-3 w-3" />
                              </a>
                            )}
                            {order.invoiceUrl && (
                              <a
                                href={order.invoiceUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 font-medium text-foreground hover:underline"
                              >
                                <span>
                                  חשבונית{' '}
                                  {order.invoiceNumber
                                    ? `#${order.invoiceNumber}`
                                    : 'Grow'}
                                </span>
                                <ExternalLink className="h-3 w-3" />
                              </a>
                            )}
                          </div>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* ============================================================= */}
        {/* TAB 2: STOCK CONTROL                                          */}
        {/* ============================================================= */}
        {activeTab === 'stock' && (
          <section className="space-y-8">
            <StockCatalogSection
              catalog={data.catalog}
              brandName={data.content.brandName}
              siteUrl={baseUrl}
              onRefresh={loadDashboard}
              onNotice={showNotice}
            />

            <div className="border-t border-border/80 pt-6 space-y-4">
              <div>
                <h2 className="font-editorial text-xl font-bold text-foreground">
                  שליטה מהירה במלאי דגם הדגל לפי צבע
                </h2>
                <p className="text-xs text-muted-foreground">
                  כל שינוי מתעדכן אטומית במסד הנתונים ומופיע מיד בדף החנות הראשי.
                </p>
              </div>

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              {data.inventory.map((item) => {
                const meta = COLOR_MAP[item.color];
                const isLow = item.stock > 0 && item.stock <= 3;
                const isOut = item.stock === 0;
                return (
                  <div
                    key={item.color}
                    className="rounded-2xl border border-border/80 bg-card p-6 space-y-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <span
                          className="h-9 w-9 rounded-full border border-black/15 shrink-0"
                          style={{ backgroundColor: meta.hex }}
                          aria-hidden="true"
                        />
                        <div>
                          <h2 className="text-lg font-bold text-foreground">
                            {meta.label}
                          </h2>
                          <p className="text-xs text-muted-foreground">
                            {meta.description}
                          </p>
                        </div>
                      </div>
                      <div className="text-left">
                        <div className="font-editorial text-3xl font-bold tabular-nums text-foreground">
                          {item.stock}
                        </div>
                        <div
                          className={`text-xs font-medium ${
                            isOut
                              ? 'text-destructive'
                              : isLow
                                ? 'text-[#C85E1B]'
                                : 'text-emerald-800'
                          }`}
                        >
                          {isOut
                            ? 'אזל מהמלאי'
                            : isLow
                              ? 'מלאי נמוך (≤3)'
                              : 'זמין במלאי'}
                        </div>
                      </div>
                    </div>

                    <p className="text-xs text-muted-foreground tabular-nums">
                      שמורות בהזמנות ממתינות לתשלום: {item.reserved} יחידות
                    </p>

                    <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-border/60">
                      <button
                        type="button"
                        disabled={busy || item.stock === 0}
                        onClick={() =>
                          handleStockMutation(item.color, 'decrement')
                        }
                        className="rounded-lg border border-border bg-background px-3.5 py-2 text-sm font-bold hover:bg-secondary disabled:opacity-40 tabular-nums"
                      >
                        -1
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          handleStockMutation(item.color, 'increment')
                        }
                        className="rounded-lg border border-border bg-background px-3.5 py-2 text-sm font-bold hover:bg-secondary disabled:opacity-40 tabular-nums"
                      >
                        +1
                      </button>
                      <button
                        type="button"
                        disabled={busy || item.stock === 0}
                        onClick={() => handleStockMutation(item.color, 'zero')}
                        className="rounded-lg border border-destructive/30 px-3 py-2 text-xs font-medium text-destructive hover:bg-destructive/8 disabled:opacity-40"
                      >
                        סמן כאזל (0)
                      </button>

                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          const parsed = Number(exactStockInputs[item.color]);
                          if (!Number.isInteger(parsed) || parsed < 0) return;
                          handleStockMutation(item.color, 'set', parsed);
                        }}
                        className="mr-auto flex items-center gap-1.5"
                      >
                        <input
                          type="number"
                          min={0}
                          max={9999}
                          aria-label={`כמות מדויקת לצבע ${meta.label}`}
                          value={exactStockInputs[item.color]}
                          onChange={(e) =>
                            setExactStockInputs((prev) => ({
                              ...prev,
                              [item.color]: e.target.value,
                            }))
                          }
                          className="w-20 rounded-lg border border-border bg-background px-2.5 py-1.5 text-sm tabular-nums text-center"
                        />
                        <button
                          type="submit"
                          disabled={busy}
                          className="rounded-lg bg-foreground px-3 py-2 text-xs font-semibold text-background hover:opacity-90 disabled:opacity-50"
                        >
                          שמור
                        </button>
                      </form>
                    </div>
                  </div>
                );
              })}
            </div>
            </div>
          </section>
        )}

        {/* ============================================================= */}
        {/* TAB 3: GALLERY MANAGER                                        */}
        {/* ============================================================= */}
        {activeTab === 'gallery' && (
          <section className="space-y-8">
            <form
              onSubmit={handleAddGalleryImage}
              className="rounded-2xl border border-border/80 bg-card p-6 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h1 className="font-editorial text-2xl font-bold text-foreground">
                  הוספת תמונה או סרטון לגלריה
                </h1>

                <div
                  role="group"
                  aria-label="סוג מדיה להוספה"
                  className="inline-flex items-center gap-1 rounded-lg border border-border bg-secondary/70 p-1"
                >
                  <button
                    type="button"
                    onClick={() => {
                      setNewMediaType('image');
                      if (newImgUrl.startsWith('/api/media/')) setNewImgUrl('');
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                      newMediaType === 'image'
                        ? 'bg-card text-foreground shadow-xs'
                        : 'text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    <ImageIcon className="h-3.5 w-3.5 text-[#E8742A]" />
                    <span>תמונה</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setNewMediaType('video');
                      if (newImgUrl.startsWith('data:image/')) setNewImgUrl('');
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                      newMediaType === 'video'
                        ? 'bg-card text-foreground shadow-xs'
                        : 'text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    <Video className="h-3.5 w-3.5 text-[#E8742A]" />
                    <span>סרטון וידאו</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label
                    htmlFor="gal-url"
                    className="block text-xs font-medium text-foreground mb-1.5"
                  >
                    {newMediaType === 'video'
                      ? 'כתובת סרטון (https://...mp4 או /videos/...) או העלאת קובץ וידאו (MP4 / WebM / MOV עד 25MB)'
                      : 'כתובת תמונה (https:// או /images/...) או העלאת קובץ (נדחס אוטומטית ל-WebP)'}
                  </label>
                  <div className="flex flex-wrap gap-2">
                    <input
                      id="gal-url"
                      type="text"
                      dir="ltr"
                      required
                      value={newImgUrl}
                      onChange={(e) => setNewImgUrl(e.target.value)}
                      placeholder={
                        newMediaType === 'video'
                          ? 'https://.../juicer.mp4 או העלו סרטון מהמחשב'
                          : 'https://... או /images/juicer.jpg'
                      }
                      className="flex-1 min-w-[220px] rounded-lg border border-border bg-background px-3.5 py-2 text-sm text-right"
                    />

                    <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-border bg-secondary px-4 py-2 text-xs font-semibold text-foreground hover:bg-secondary/80 whitespace-nowrap">
                      <Upload className="h-4 w-4 text-[#E8742A]" />
                      <span>העלאת תמונה</span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        disabled={busy}
                        onChange={handleFileUpload}
                        className="sr-only"
                      />
                    </label>

                    <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[#E8742A]/40 bg-[#E8742A]/10 px-4 py-2 text-xs font-semibold text-[#A94A11] hover:bg-[#E8742A]/16 whitespace-nowrap">
                      {uploadingVideo ? (
                        <Loader2 className="h-4 w-4 animate-spin text-[#E8742A]" />
                      ) : (
                        <Video className="h-4 w-4 text-[#E8742A]" />
                      )}
                      <span>
                        {uploadingVideo ? 'מעלה סרטון...' : 'העלאת סרטון'}
                      </span>
                      <input
                        type="file"
                        accept="video/mp4,video/webm,video/quicktime"
                        disabled={busy}
                        onChange={handleVideoUpload}
                        className="sr-only"
                      />
                    </label>
                  </div>
                </div>

                {newMediaType === 'video' && newImgUrl && (
                  <div className="sm:col-span-2">
                    <div className="overflow-hidden rounded-xl border border-border bg-black/90 max-w-md">
                      <video
                        key={newImgUrl}
                        src={newImgUrl}
                        controls
                        muted
                        playsInline
                        className="max-h-56 w-full object-contain"
                      />
                    </div>
                  </div>
                )}

                <div>
                  <label
                    htmlFor="gal-alt"
                    className="block text-xs font-medium text-foreground mb-1.5"
                  >
                    טקסט נגישות / תיאור (Alt) *
                  </label>
                  <input
                    id="gal-alt"
                    type="text"
                    required
                    value={newImgAlt}
                    onChange={(e) => setNewImgAlt(e.target.value)}
                    placeholder={
                      newMediaType === 'video'
                        ? 'סרטון הדגמה של מסחטת ההדרים בפעולה'
                        : 'מסחטת הדרים מלכה בצבע ירוק'
                    }
                    className="w-full rounded-lg border border-border bg-background px-3.5 py-2 text-sm"
                  />
                </div>

                <div>
                  <label
                    htmlFor="gal-caption"
                    className="block text-xs font-medium text-foreground mb-1.5"
                  >
                    כיתוב (מוצג ע״ג ה-Hero)
                  </label>
                  <input
                    id="gal-caption"
                    type="text"
                    value={newImgCaption}
                    onChange={(e) => setNewImgCaption(e.target.value)}
                    placeholder={
                      newMediaType === 'video'
                        ? 'צפו במסחטה בפעולה שקטה ומהירה'
                        : 'גימור אלומיניום ירוק מט'
                    }
                    className="w-full rounded-lg border border-border bg-background px-3.5 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <label className="inline-flex items-center gap-2 text-xs font-medium text-foreground cursor-pointer">
                  <input
                    type="checkbox"
                    checked={newImgHero}
                    onChange={(e) => setNewImgHero(e.target.checked)}
                    className="h-4 w-4 accent-[#E8742A]"
                  />
                  <span>הגדר כפריט ה-Hero הראשי</span>
                </label>

                <button
                  type="submit"
                  disabled={busy || !newImgUrl.trim()}
                  className="rounded-full bg-[#E8742A] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#d5651e] disabled:opacity-50"
                >
                  {newMediaType === 'video' ? 'הוסף סרטון לגלריה' : 'הוסף תמונה לגלריה'}
                </button>
              </div>
            </form>

            <div className="space-y-4">
              {data.gallery.map((img, index) => {
                const edit = galleryEdits[img.id] ?? {
                  alt: img.alt,
                  caption: img.caption,
                };
                const isVideo = img.mediaType === 'video';
                return (
                  <div
                    key={img.id}
                    className="flex flex-col gap-4 rounded-2xl border border-border/80 bg-card p-5 sm:flex-row sm:items-center"
                  >
                    <div className="relative h-28 w-36 shrink-0 overflow-hidden rounded-xl border border-border bg-secondary">
                      {isVideo ? (
                        <>
                          <video
                            src={img.url}
                            muted
                            playsInline
                            preload="metadata"
                            className="h-full w-full object-cover"
                          />
                          <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/25">
                            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-black/65 text-white">
                              <Play className="h-4 w-4 fill-current" />
                            </span>
                          </div>
                        </>
                      ) : (
                        <SafeImage
                          src={img.url}
                          alt={img.alt}
                          className="h-full w-full object-cover"
                        />
                      )}
                    </div>

                    <div className="flex-1 space-y-2.5">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-semibold text-foreground">
                          {isVideo ? 'סרטון' : 'תמונה'} #{index + 1}
                        </span>
                        {isVideo && (
                          <span className="text-muted-foreground">· וידאו</span>
                        )}
                        {img.isHero && (
                          <span className="font-semibold text-[#C85E1B]">
                            · פריט Hero ראשי
                          </span>
                        )}
                      </div>
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        <input
                          type="text"
                          aria-label="עריכת Alt"
                          value={edit.alt}
                          onChange={(e) =>
                            setGalleryEdits((prev) => ({
                              ...prev,
                              [img.id]: { ...edit, alt: e.target.value },
                            }))
                          }
                          placeholder="טקסט Alt"
                          className="rounded-lg border border-border bg-background px-3 py-1.5 text-xs"
                        />
                        <input
                          type="text"
                          aria-label="עריכת כיתוב"
                          value={edit.caption}
                          onChange={(e) =>
                            setGalleryEdits((prev) => ({
                              ...prev,
                              [img.id]: { ...edit, caption: e.target.value },
                            }))
                          }
                          placeholder="כיתוב"
                          className="rounded-lg border border-border bg-background px-3 py-1.5 text-xs"
                        />
                      </div>

                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            handleUpdateGallery(img.id, {
                              alt: edit.alt,
                              caption: edit.caption,
                            })
                          }
                          className="rounded-lg bg-foreground px-3 py-1.5 text-xs font-medium text-background hover:opacity-90"
                        >
                          שמור כיתוב
                        </button>
                        {!img.isHero && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              handleUpdateGallery(img.id, { setHero: true })
                            }
                            className="inline-flex items-center gap-1 rounded-lg border border-border px-3 py-1.5 text-xs font-medium hover:bg-secondary"
                          >
                            <Star className="h-3.5 w-3.5 text-[#E8742A]" />
                            <span>קבע כ-Hero</span>
                          </button>
                        )}
                        <button
                          type="button"
                          aria-label="הזז למעלה"
                          disabled={busy || index === 0}
                          onClick={() =>
                            handleUpdateGallery(img.id, { move: 'up' })
                          }
                          className="rounded-lg border border-border p-1.5 hover:bg-secondary disabled:opacity-35"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label="הזז למטה"
                          disabled={busy || index === data.gallery.length - 1}
                          onClick={() =>
                            handleUpdateGallery(img.id, { move: 'down' })
                          }
                          className="rounded-lg border border-border p-1.5 hover:bg-secondary disabled:opacity-35"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleDeleteGallery(img.id)}
                          className="mr-auto inline-flex items-center gap-1 rounded-lg border border-destructive/30 px-3 py-1.5 text-xs font-medium text-destructive hover:bg-destructive/8"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>מחיקה</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* ============================================================= */}
        {/* TAB 4: CONTENT & PRICE EDITOR                                 */}
        {/* ============================================================= */}
        {activeTab === 'content' && contentForm && (
          <form
            onSubmit={handleSaveContent}
            className="rounded-2xl border border-border/80 bg-card p-6 space-y-5"
          >
            <div>
              <h1 className="font-editorial text-2xl font-bold text-foreground">
                עורך תוכן ומחיר
              </h1>
              <p className="text-xs text-muted-foreground">
                שינויים אלו מעדכנים מיידית את כותרות דף הנחיתה, המחיר, שם המוצר בחשבונית והפוטר.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="c-brand" className="block text-xs font-medium mb-1.5">
                  שם המותג (brandName)
                </label>
                <input
                  id="c-brand"
                  type="text"
                  required
                  value={contentForm.brandName}
                  onChange={(e) =>
                    setContentForm({ ...contentForm, brandName: e.target.value })
                  }
                  className="w-full rounded-lg border border-border bg-background px-3.5 py-2 text-sm"
                />
              </div>

              <div>
                <label htmlFor="c-catalog" className="block text-xs font-medium mb-1.5">
                  מספר קטלוגי (catalogNumber)
                </label>
                <input
                  id="c-catalog"
                  type="text"
                  required
                  value={contentForm.catalogNumber}
                  onChange={(e) =>
                    setContentForm({
                      ...contentForm,
                      catalogNumber: e.target.value,
                    })
                  }
                  className="w-full rounded-lg border border-border bg-background px-3.5 py-2 text-sm tabular-nums"
                />
              </div>

              <div>
                <label htmlFor="c-price" className="block text-xs font-medium mb-1.5">
                  מחיר בש״ח (כולל מע״מ)
                </label>
                <input
                  id="c-price"
                  type="number"
                  min={1}
                  required
                  value={contentForm.price}
                  onChange={(e) =>
                    setContentForm({
                      ...contentForm,
                      price: Number(e.target.value),
                    })
                  }
                  className="w-full rounded-lg border border-border bg-background px-3.5 py-2 text-sm tabular-nums"
                />
              </div>

              <div>
                <label htmlFor="c-maxQty" className="block text-xs font-medium mb-1.5">
                  כמות מרבית להזמנה (maxQuantity)
                </label>
                <input
                  id="c-maxQty"
                  type="number"
                  min={1}
                  max={50}
                  required
                  value={contentForm.maxQuantity}
                  onChange={(e) =>
                    setContentForm({
                      ...contentForm,
                      maxQuantity: Number(e.target.value),
                    })
                  }
                  className="w-full rounded-lg border border-border bg-background px-3.5 py-2 text-sm tabular-nums"
                />
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="c-eyebrow" className="block text-xs font-medium mb-1.5">
                  שורת פתיחה עליונה (heroEyebrow)
                </label>
                <input
                  id="c-eyebrow"
                  type="text"
                  required
                  value={contentForm.heroEyebrow}
                  onChange={(e) =>
                    setContentForm({
                      ...contentForm,
                      heroEyebrow: e.target.value,
                    })
                  }
                  className="w-full rounded-lg border border-border bg-background px-3.5 py-2 text-sm"
                />
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="c-title" className="block text-xs font-medium mb-1.5">
                  כותרת ראשית (heroTitle)
                </label>
                <input
                  id="c-title"
                  type="text"
                  required
                  value={contentForm.heroTitle}
                  onChange={(e) =>
                    setContentForm({ ...contentForm, heroTitle: e.target.value })
                  }
                  className="w-full rounded-lg border border-border bg-background px-3.5 py-2 text-sm"
                />
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="c-subtitle" className="block text-xs font-medium mb-1.5">
                  כותרת משנה (heroSubtitle)
                </label>
                <textarea
                  id="c-subtitle"
                  rows={2}
                  required
                  value={contentForm.heroSubtitle}
                  onChange={(e) =>
                    setContentForm({
                      ...contentForm,
                      heroSubtitle: e.target.value,
                    })
                  }
                  className="w-full rounded-lg border border-border bg-background px-3.5 py-2 text-sm"
                />
              </div>

              <div>
                <label htmlFor="c-productName" className="block text-xs font-medium mb-1.5">
                  שם המוצר בתצוגה (productName)
                </label>
                <input
                  id="c-productName"
                  type="text"
                  required
                  value={contentForm.productName}
                  onChange={(e) =>
                    setContentForm({
                      ...contentForm,
                      productName: e.target.value,
                    })
                  }
                  className="w-full rounded-lg border border-border bg-background px-3.5 py-2 text-sm"
                />
              </div>

              <div>
                <label htmlFor="c-invoiceName" className="block text-xs font-medium mb-1.5">
                  תיאור שורת פריט בחשבונית (invoiceName)
                </label>
                <input
                  id="c-invoiceName"
                  type="text"
                  required
                  value={contentForm.invoiceName}
                  onChange={(e) =>
                    setContentForm({
                      ...contentForm,
                      invoiceName: e.target.value,
                    })
                  }
                  className="w-full rounded-lg border border-border bg-background px-3.5 py-2 text-sm"
                />
              </div>

              <div>
                <label htmlFor="c-quietBadge" className="block text-xs font-medium mb-1.5">
                  תגית מקטע עבודה שקטה (quietBadge)
                </label>
                <input
                  id="c-quietBadge"
                  type="text"
                  required
                  value={contentForm.quietBadge}
                  onChange={(e) =>
                    setContentForm({
                      ...contentForm,
                      quietBadge: e.target.value,
                    })
                  }
                  className="w-full rounded-lg border border-border bg-background px-3.5 py-2 text-sm"
                />
              </div>

              <div>
                <label htmlFor="c-quietTitle" className="block text-xs font-medium mb-1.5">
                  כותרת מקטע עבודה שקטה (quietTitle)
                </label>
                <input
                  id="c-quietTitle"
                  type="text"
                  required
                  value={contentForm.quietTitle}
                  onChange={(e) =>
                    setContentForm({
                      ...contentForm,
                      quietTitle: e.target.value,
                    })
                  }
                  className="w-full rounded-lg border border-border bg-background px-3.5 py-2 text-sm"
                />
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="c-quietText" className="block text-xs font-medium mb-1.5">
                  טקסט מקטע עבודה שקטה (quietText)
                </label>
                <textarea
                  id="c-quietText"
                  rows={3}
                  required
                  value={contentForm.quietText}
                  onChange={(e) =>
                    setContentForm({ ...contentForm, quietText: e.target.value })
                  }
                  className="w-full rounded-lg border border-border bg-background px-3.5 py-2 text-sm"
                />
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="c-footerText" className="block text-xs font-medium mb-1.5">
                  טקסט תחתון בפוטר (footerText)
                </label>
                <textarea
                  id="c-footerText"
                  rows={2}
                  required
                  value={contentForm.footerText}
                  onChange={(e) =>
                    setContentForm({
                      ...contentForm,
                      footerText: e.target.value,
                    })
                  }
                  className="w-full rounded-lg border border-border bg-background px-3.5 py-2 text-sm"
                />
              </div>
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={busy}
                className="rounded-full bg-[#E8742A] px-7 py-2.5 text-sm font-semibold text-white hover:bg-[#d5651e] disabled:opacity-50"
              >
                שמירת תוכן ומחיר
              </button>
            </div>
          </form>
        )}

        {/* ============================================================= */}
        {/* TAB 5: PAYMENT & SHIPPING API EDITOR                          */}
        {/* ============================================================= */}
        {activeTab === 'api' && (
          <div className="space-y-8">
            <form onSubmit={handleSaveApiSettings} className="space-y-6">
              {/* Grow Payment Settings */}
              <div className="rounded-2xl border border-border/80 bg-card p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h1 className="font-editorial text-2xl font-bold text-foreground">
                      הגדרות סליקה Grow (משולם)
                    </h1>
                    <p className="text-xs text-muted-foreground">
                      השארת שדות סיסמה ריקים תשמור על המפתחות הקיימים במסד הנתונים.
                    </p>
                  </div>
                  <label className="inline-flex items-center gap-2 text-sm font-semibold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={apiForm.paymentEnabled}
                      onChange={(e) =>
                        setApiForm({
                          ...apiForm,
                          paymentEnabled: e.target.checked,
                        })
                      }
                      className="h-4 w-4 accent-[#E8742A]"
                    />
                    <span>סליקה פעילה בחנות</span>
                  </label>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="api-growUrl" className="block text-xs font-medium mb-1.5">
                      כתובת שרת Grow API
                    </label>
                    <input
                      id="api-growUrl"
                      type="url"
                      dir="ltr"
                      required
                      value={apiForm.growApiUrl}
                      onChange={(e) =>
                        setApiForm({ ...apiForm, growApiUrl: e.target.value })
                      }
                      className="w-full rounded-lg border border-border bg-background px-3.5 py-2 text-sm text-right"
                    />
                    <div className="mt-1.5 flex gap-3 text-xs">
                      <button
                        type="button"
                        onClick={() =>
                          setApiForm({
                            ...apiForm,
                            growApiUrl: 'https://sandbox.meshulam.co.il',
                          })
                        }
                        className="text-[#C85E1B] hover:underline"
                      >
                        Sandbox
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setApiForm({
                            ...apiForm,
                            growApiUrl: 'https://secure.meshulam.co.il',
                          })
                        }
                        className="text-[#C85E1B] hover:underline"
                      >
                        Production
                      </button>
                    </div>
                  </div>

                  <div>
                    <label htmlFor="api-growUserId" className="block text-xs font-medium mb-1.5">
                      Grow User ID
                    </label>
                    <input
                      id="api-growUserId"
                      type="text"
                      dir="ltr"
                      value={apiForm.growUserId}
                      onChange={(e) =>
                        setApiForm({ ...apiForm, growUserId: e.target.value })
                      }
                      className="w-full rounded-lg border border-border bg-background px-3.5 py-2 text-sm text-right"
                    />
                  </div>

                  <div>
                    <label htmlFor="api-growPageCode" className="block text-xs font-medium mb-1.5">
                      Grow Page Code{' '}
                      {data.apiSettings.hasGrowPageCode && (
                        <span className="text-muted-foreground">
                          (שמור: {data.apiSettings.growPageCodePreview})
                        </span>
                      )}
                    </label>
                    <input
                      id="api-growPageCode"
                      type="password"
                      dir="ltr"
                      autoComplete="off"
                      placeholder="השאר ריק לשמירת הערך הקיים"
                      value={apiForm.growPageCode}
                      onChange={(e) =>
                        setApiForm({ ...apiForm, growPageCode: e.target.value })
                      }
                      className="w-full rounded-lg border border-border bg-background px-3.5 py-2 text-sm text-right"
                    />
                  </div>

                  <div>
                    <label htmlFor="api-growSecret" className="block text-xs font-medium mb-1.5">
                      Grow Webhook Secret{' '}
                      {data.apiSettings.hasGrowWebhookSecret && (
                        <span className="text-muted-foreground">
                          (שמור: {data.apiSettings.growWebhookSecretPreview})
                        </span>
                      )}
                    </label>
                    <input
                      id="api-growSecret"
                      type="password"
                      dir="ltr"
                      autoComplete="off"
                      placeholder="השאר ריק לשמירת הערך הקיים"
                      value={apiForm.growWebhookSecret}
                      onChange={(e) =>
                        setApiForm({
                          ...apiForm,
                          growWebhookSecret: e.target.value,
                        })
                      }
                      className="w-full rounded-lg border border-border bg-background px-3.5 py-2 text-sm text-right"
                    />
                  </div>
                </div>
              </div>

              {/* Shipping Methods */}
              <div className="rounded-2xl border border-border/80 bg-card p-6 space-y-5">
                <h2 className="font-editorial text-2xl font-bold text-foreground">
                  שיטות משלוח ותעריפים
                </h2>

                <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                  {/* post_pickup */}
                  <div className="rounded-xl border border-border/80 bg-background/50 p-4 space-y-3">
                    <label className="flex items-center gap-2 text-sm font-semibold cursor-pointer">
                      <input
                        type="checkbox"
                        checked={apiForm.pickupEnabled}
                        onChange={(e) =>
                          setApiForm({
                            ...apiForm,
                            pickupEnabled: e.target.checked,
                          })
                        }
                        className="h-4 w-4 accent-[#E8742A]"
                      />
                      <span>נקודת חלוקה (post_pickup)</span>
                    </label>
                    <input
                      type="text"
                      aria-label="תווית נקודת חלוקה"
                      value={apiForm.pickupLabel}
                      onChange={(e) =>
                        setApiForm({ ...apiForm, pickupLabel: e.target.value })
                      }
                      className="w-full rounded-lg border border-border bg-card px-3 py-2 text-sm"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        aria-label="זמן אספקה נקודת חלוקה"
                        value={apiForm.pickupEta}
                        onChange={(e) =>
                          setApiForm({ ...apiForm, pickupEta: e.target.value })
                        }
                        className="rounded-lg border border-border bg-card px-3 py-2 text-sm"
                      />
                      <input
                        type="number"
                        min={0}
                        aria-label="מחיר נקודת חלוקה"
                        value={apiForm.pickupPrice}
                        onChange={(e) =>
                          setApiForm({
                            ...apiForm,
                            pickupPrice: Number(e.target.value),
                          })
                        }
                        className="rounded-lg border border-border bg-card px-3 py-2 text-sm tabular-nums"
                      />
                    </div>
                  </div>

                  {/* post_home */}
                  <div className="rounded-xl border border-border/80 bg-background/50 p-4 space-y-3">
                    <label className="flex items-center gap-2 text-sm font-semibold cursor-pointer">
                      <input
                        type="checkbox"
                        checked={apiForm.homeEnabled}
                        onChange={(e) =>
                          setApiForm({
                            ...apiForm,
                            homeEnabled: e.target.checked,
                          })
                        }
                        className="h-4 w-4 accent-[#E8742A]"
                      />
                      <span>שליח עד הבית (post_home)</span>
                    </label>
                    <input
                      type="text"
                      aria-label="תווית שליח עד הבית"
                      value={apiForm.homeLabel}
                      onChange={(e) =>
                        setApiForm({ ...apiForm, homeLabel: e.target.value })
                      }
                      className="w-full rounded-lg border border-border bg-card px-3 py-2 text-sm"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        aria-label="זמן אספקה שליח עד הבית"
                        value={apiForm.homeEta}
                        onChange={(e) =>
                          setApiForm({ ...apiForm, homeEta: e.target.value })
                        }
                        className="rounded-lg border border-border bg-card px-3 py-2 text-sm"
                      />
                      <input
                        type="number"
                        min={0}
                        aria-label="מחיר שליח עד הבית"
                        value={apiForm.homePrice}
                        onChange={(e) =>
                          setApiForm({
                            ...apiForm,
                            homePrice: Number(e.target.value),
                          })
                        }
                        className="rounded-lg border border-border bg-card px-3 py-2 text-sm tabular-nums"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* External Shipping API */}
              <div className="rounded-2xl border border-border/80 bg-card p-6 space-y-4">
                <h2 className="font-editorial text-2xl font-bold text-foreground">
                  חיבור API חיצוני למשלוחים
                </h2>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="ship-provider" className="block text-xs font-medium mb-1.5">
                      ספק משלוחים (shippingProvider)
                    </label>
                    <input
                      id="ship-provider"
                      type="text"
                      value={apiForm.shippingProvider}
                      onChange={(e) =>
                        setApiForm({
                          ...apiForm,
                          shippingProvider: e.target.value,
                        })
                      }
                      className="w-full rounded-lg border border-border bg-background px-3.5 py-2 text-sm"
                    />
                  </div>

                  <div>
                    <label htmlFor="ship-url" className="block text-xs font-medium mb-1.5">
                      כתובת Dispatch API (HTTPS)
                    </label>
                    <input
                      id="ship-url"
                      type="url"
                      dir="ltr"
                      placeholder="https://api.shipping-provider.co.il/shipments"
                      value={apiForm.shippingApiUrl}
                      onChange={(e) =>
                        setApiForm({
                          ...apiForm,
                          shippingApiUrl: e.target.value,
                        })
                      }
                      className="w-full rounded-lg border border-border bg-background px-3.5 py-2 text-sm text-right"
                    />
                  </div>

                  <div>
                    <label htmlFor="ship-key" className="block text-xs font-medium mb-1.5">
                      Shipping API Key{' '}
                      {data.apiSettings.hasShippingApiKey && (
                        <span className="text-muted-foreground">
                          (שמור: {data.apiSettings.shippingApiKeyPreview})
                        </span>
                      )}
                    </label>
                    <input
                      id="ship-key"
                      type="password"
                      dir="ltr"
                      autoComplete="off"
                      placeholder="השאר ריק לשמירת הערך הקיים"
                      value={apiForm.shippingApiKey}
                      onChange={(e) =>
                        setApiForm({
                          ...apiForm,
                          shippingApiKey: e.target.value,
                        })
                      }
                      className="w-full rounded-lg border border-border bg-background px-3.5 py-2 text-sm text-right"
                    />
                  </div>

                  <div>
                    <label htmlFor="ship-secret" className="block text-xs font-medium mb-1.5">
                      Shipping Webhook Secret{' '}
                      {data.apiSettings.hasShippingWebhookSecret && (
                        <span className="text-muted-foreground">
                          (שמור: {data.apiSettings.shippingWebhookSecretPreview})
                        </span>
                      )}
                    </label>
                    <input
                      id="ship-secret"
                      type="password"
                      dir="ltr"
                      autoComplete="off"
                      placeholder="השאר ריק לשמירת הערך הקיים"
                      value={apiForm.shippingWebhookSecret}
                      onChange={(e) =>
                        setApiForm({
                          ...apiForm,
                          shippingWebhookSecret: e.target.value,
                        })
                      }
                      className="w-full rounded-lg border border-border bg-background px-3.5 py-2 text-sm text-right"
                    />
                  </div>
                </div>

                <label className="inline-flex items-center gap-2 text-sm font-medium cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    checked={apiForm.shippingAutoDispatch}
                    onChange={(e) =>
                      setApiForm({
                        ...apiForm,
                        shippingAutoDispatch: e.target.checked,
                      })
                    }
                    className="h-4 w-4 accent-[#E8742A]"
                  />
                  <span>שדר אוטומטית ל-API משלוחים מיד לאחר אישור תשלום מ-Grow</span>
                </label>

                <div className="pt-2">
                  <button
                    type="submit"
                    disabled={busy}
                    className="rounded-full bg-[#E8742A] px-7 py-2.5 text-sm font-semibold text-white hover:bg-[#d5651e] disabled:opacity-50"
                  >
                    שמירת הגדרות API ומשלוח
                  </button>
                </div>
              </div>
            </form>

            {/* Copyable Reference List of Payment & Shipping Endpoints */}
            <div className="rounded-2xl border border-border/80 bg-card p-6">
              <h2 className="font-editorial text-xl font-bold text-foreground mb-1">
                כתובות API ו-Webhooks (סודות מוסתרים)
              </h2>
              <p className="text-xs text-muted-foreground mb-4">
                העתיקו את הנתיבים להגדרת המערכת ב-Grow ובחברת המשלוחים (החליפו את •••••••• בסוד השמור).
              </p>
              <div className="divide-y divide-border/60">
                {apiEndpointReference.map((ep) => (
                  <div
                    key={ep.url}
                    className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs"
                  >
                    <div>
                      <span className="font-semibold text-foreground">
                        {ep.label}
                      </span>
                      <div
                        dir="ltr"
                        className="mt-0.5 font-mono text-muted-foreground break-all text-right"
                      >
                        {ep.method} {ep.url}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => copyText(ep.url)}
                      className="inline-flex items-center gap-1 rounded-lg border border-border px-3 py-1.5 font-medium text-foreground hover:bg-secondary shrink-0"
                    >
                      {copiedEndpoint === ep.url ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-emerald-700" />
                          <span>הועתק</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" />
                          <span>העתק</span>
                        </>
                      )}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
