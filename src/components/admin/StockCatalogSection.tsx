import { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Edit3,
  ExternalLink,
  LayoutTemplate,
  PackagePlus,
  Plus,
  Rocket,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { adminFetch } from '../../lib/admin-client.ts';
import {
  ASSET_IMAGES,
  ORIGINAL_TEMPLATE_PRODUCT_SLUG,
  ORIGINAL_TEMPLATE_SELL_SLUG,
  formatILS,
  type AdminCatalogPayload,
  type CatalogItem,
  type CatalogItemStatus,
  type ProductPageConfig,
  type SellPageConfig,
} from '../../shared/types.ts';
import { SafeImage } from '../SafeImage.tsx';
import { ItemEditorDrawer } from './ItemEditorDrawer.tsx';
import { PageEditorModal } from './PageEditorModal.tsx';
import { SellPageBuilderModal } from './SellPageBuilderModal.tsx';

const STATUS_LABELS: Record<CatalogItemStatus, { label: string; cls: string }> = {
  active: { label: 'פעיל', cls: 'text-emerald-800 bg-emerald-50 border-emerald-700/20' },
  draft: { label: 'טיוטה', cls: 'text-[#A94A11] bg-amber-50 border-amber-700/20' },
  archived: { label: 'ארכיון', cls: 'text-muted-foreground bg-secondary border-border' },
};

const SELL_STATUS_LABELS: Record<SellPageConfig['status'], string> = {
  live: 'פעיל (Live)',
  unlisted: 'קישור בלבד',
  scheduled: 'מתוזמן',
};

const TEMPLATE_NAMES: Record<SellPageConfig['template'], string> = {
  original_storefront: 'תבנית מקורית (/)',
  spotlight: 'זרקור מוצר',
  flash_sale: 'מבצע בזק',
  bundle: 'עסקת חבילה',
  preorder: 'הזמנה מוקדמת',
};

interface StockCatalogSectionProps {
  catalog: AdminCatalogPayload;
  brandName: string;
  siteUrl: string;
  onRefresh: () => Promise<void>;
  onNotice: (type: 'ok' | 'err', text: string) => void;
}

export function StockCatalogSection({
  catalog,
  brandName,
  siteUrl,
  onRefresh,
  onNotice,
}: StockCatalogSectionProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | CatalogItemStatus>('all');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [confirmDeleteSellId, setConfirmDeleteSellId] = useState<string | null>(null);

  // Modal / Drawer states
  const [itemDrawerOpen, setItemDrawerOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<CatalogItem | null>(null);

  const [pageEditorOpen, setPageEditorOpen] = useState(false);
  const [pageEditorPageId, setPageEditorPageId] = useState<string | null>(null);
  const [pageEditorItemId, setPageEditorItemId] = useState<string | null>(null);
  const [pageEditorDuplicateOriginal, setPageEditorDuplicateOriginal] =
    useState(false);

  const [sellBuilderOpen, setSellBuilderOpen] = useState(false);
  const [editingSellPage, setEditingSellPage] = useState<SellPageConfig | null>(null);
  const [duplicatingSellPage, setDuplicatingSellPage] =
    useState<SellPageConfig | null>(null);
  const [sellBuilderItemId, setSellBuilderItemId] = useState<string | null>(null);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return catalog.items.filter((it) => {
      if (statusFilter !== 'all' && it.status !== statusFilter) return false;
      if (!q) return true;
      return (
        it.title.toLowerCase().includes(q) ||
        it.sku.toLowerCase().includes(q) ||
        it.category.toLowerCase().includes(q) ||
        it.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [catalog.items, search, statusFilter]);

  const pageByItemId = useMemo(() => {
    const map = new Map<string, ProductPageConfig>();
    for (const p of catalog.productPages) {
      if (p.itemId && !map.has(p.itemId)) map.set(p.itemId, p);
    }
    return map;
  }, [catalog.productPages]);

  const sellPageByItemId = useMemo(() => {
    const map = new Map<string, SellPageConfig>();
    for (const sp of catalog.sellPages) {
      for (const id of sp.linkedItemIds) {
        if (!map.has(id)) map.set(id, sp);
      }
    }
    return map;
  }, [catalog.sellPages]);

  const openNewItem = () => {
    setEditingItem(null);
    setItemDrawerOpen(true);
  };

  const openEditItem = (item: CatalogItem) => {
    setEditingItem(item);
    setItemDrawerOpen(true);
  };

  const openPageEditor = (opts?: {
    pageId?: string | null;
    itemId?: string | null;
    duplicateOriginal?: boolean;
  }) => {
    setPageEditorPageId(opts?.pageId ?? null);
    setPageEditorItemId(opts?.itemId ?? null);
    setPageEditorDuplicateOriginal(Boolean(opts?.duplicateOriginal));
    setPageEditorOpen(true);
  };

  const openSellBuilder = (opts?: {
    sellPage?: SellPageConfig | null;
    duplicateFrom?: SellPageConfig | null;
    itemId?: string | null;
  }) => {
    setEditingSellPage(opts?.sellPage ?? null);
    setDuplicatingSellPage(opts?.duplicateFrom ?? null);
    setSellBuilderItemId(opts?.itemId ?? null);
    setSellBuilderOpen(true);
  };

  const handleDeleteItem = async (itemId: string) => {
    const res = await adminFetch(`/api/admin/catalog/items/${itemId}`, {
      method: 'DELETE',
    });
    if (!res.ok) {
      onNotice('err', 'מחיקת הפריט נכשלה.');
      return;
    }
    setConfirmDeleteId(null);
    onNotice('ok', 'הפריט הוסר מהמלאי.');
    await onRefresh();
  };

  const handleDeleteSellPage = async (pageId: string) => {
    const res = await adminFetch(`/api/admin/sell-pages/${pageId}`, {
      method: 'DELETE',
    });
    if (!res.ok) {
      onNotice('err', 'מחיקת דף המכירה נכשלה.');
      return;
    }
    setConfirmDeleteSellId(null);
    onNotice('ok', 'דף המכירה נמחק בהצלחה.');
    await onRefresh();
  };

  const copyLink = (key: string, path: string) => {
    const cleanSiteUrl =
      siteUrl && !/\.vercel\.app(\/|$)/i.test(siteUrl) ? siteUrl : '';
    const full = `${(cleanSiteUrl || window.location.origin).replace(/\/$/, '')}${path}`;
    navigator.clipboard?.writeText(full);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1800);
  };

  return (
    <div className="space-y-8">
      {/* Top Action Bar & Navigation */}
      <div className="rounded-2xl border border-border/80 bg-card p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="font-editorial text-2xl font-bold text-foreground">
              ניהול מלאי, קטלוג ודפי מכירה
            </h1>
            <p className="mt-0.5 text-xs text-muted-foreground tabular-nums">
              {catalog.items.length} פריטים במלאי · {catalog.productPages.length}{' '}
              דפי מוצר · {catalog.sellPages.length} דפי מכירה ייעודיים
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={openNewItem}
              className="inline-flex items-center gap-2 rounded-xl bg-[#E8742A] px-4 py-2.5 text-xs font-semibold text-white shadow-xs hover:bg-[#d5651e] transition-colors whitespace-nowrap"
            >
              <Plus className="h-4 w-4" />
              <span>הוספת פריט חדש</span>
            </button>

            <button
              type="button"
              onClick={() => openPageEditor()}
              className="inline-flex items-center gap-2 rounded-xl border border-border bg-background px-4 py-2.5 text-xs font-semibold text-foreground hover:bg-secondary transition-colors whitespace-nowrap"
            >
              <LayoutTemplate className="h-4 w-4 text-[#E8742A]" />
              <span>עריכת דפי מוצר</span>
            </button>

            <button
              type="button"
              onClick={() => openSellBuilder()}
              className="inline-flex items-center gap-2 rounded-xl bg-foreground px-4 py-2.5 text-xs font-semibold text-background hover:opacity-90 transition-opacity whitespace-nowrap"
            >
              <Rocket className="h-4 w-4 text-[#E8742A]" />
              <span>+ יצירת דף מכירה חדש</span>
            </button>
          </div>
        </div>

        {/* Search & Status Filter */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/60 pt-4">
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="חיפוש לפי שם מוצר, מק״ט או תגית..."
              className="w-full rounded-lg border border-border bg-background pr-9 pl-3 py-2 text-xs"
            />
          </div>

          <div className="flex items-center gap-1 rounded-lg border border-border bg-secondary/60 p-1">
            {(
              [
                { id: 'all', label: 'הכל' },
                { id: 'active', label: 'פעיל' },
                { id: 'draft', label: 'טיוטה' },
                { id: 'archived', label: 'ארכיון' },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setStatusFilter(f.id)}
                className={`rounded-md px-3 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                  statusFilter === f.id
                    ? 'bg-card text-foreground shadow-xs'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {/* Stock Items Responsive Table */}
        {filteredItems.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border bg-background/60 p-8 text-center space-y-3">
            <PackagePlus className="mx-auto h-8 w-8 text-muted-foreground" />
            <p className="text-sm font-medium text-foreground">
              לא נמצאו פריטים התואמים לסינון.
            </p>
            <button
              type="button"
              onClick={openNewItem}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#E8742A] px-4 py-2 text-xs font-semibold text-white"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>הוסף פריט ראשון</span>
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-border">
            <table className="w-full text-right text-xs">
              <thead className="border-b border-border bg-secondary/60 text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 font-semibold">מוצר ומק״ט</th>
                  <th className="px-3 py-3 font-semibold">סטטוס</th>
                  <th className="px-3 py-3 font-semibold">מחיר ורווחיות</th>
                  <th className="px-3 py-3 font-semibold">מלאי ווריאנטים</th>
                  <th className="px-4 py-3 font-semibold text-left">פעולות מהירות</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/70 bg-card">
                {filteredItems.map((item) => {
                  const thumb =
                    item.media.find((m) => m.isPrimary)?.url ??
                    item.media[0]?.url ??
                    ASSET_IMAGES.heroColors;
                  const statusMeta = STATUS_LABELS[item.status];
                  const marginPct =
                    item.price > 0
                      ? Math.round(
                          ((item.price - item.costPerItem) / item.price) * 100,
                        )
                      : 0;
                  const isLow =
                    item.stock > 0 && item.stock <= item.lowStockThreshold;
                  const isOut = item.stock === 0;
                  const linkedProductPage = pageByItemId.get(item.id) ?? null;
                  const linkedSellPage = sellPageByItemId.get(item.id) ?? null;

                  return (
                    <tr
                      key={item.id}
                      className="hover:bg-secondary/35 transition-colors"
                    >
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-3 min-w-[220px]">
                          <SafeImage
                            src={thumb}
                            alt={item.title}
                            className="h-12 w-12 rounded-lg border border-border object-cover shrink-0"
                          />
                          <div className="min-w-0">
                            <div className="font-bold text-foreground text-sm truncate max-w-[260px]">
                              {item.title}
                            </div>
                            <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                              <span className="font-mono uppercase">{item.sku}</span>
                              <span>·</span>
                              <span>{item.category}</span>
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="px-3 py-3.5 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold ${statusMeta.cls}`}
                        >
                          {statusMeta.label}
                        </span>
                      </td>

                      <td className="px-3 py-3.5 whitespace-nowrap tabular-nums">
                        <div className="font-bold text-foreground text-sm">
                          {formatILS(item.price)}
                        </div>
                        <div className="text-[11px] text-muted-foreground">
                          {item.costPerItem > 0
                            ? `רווחיות ${marginPct}% (${formatILS(item.price - item.costPerItem)})`
                            : 'עלות לא הוזנה'}
                        </div>
                      </td>

                      <td className="px-3 py-3.5 whitespace-nowrap tabular-nums">
                        <div
                          className={`font-bold text-sm ${
                            isOut
                              ? 'text-destructive'
                              : isLow
                                ? 'text-[#C85E1B]'
                                : 'text-emerald-800'
                          }`}
                        >
                          {item.stock} יחידות
                        </div>
                        <div className="text-[11px] text-muted-foreground">
                          {item.variants.length > 0
                            ? `${item.variants.length} וריאנטים`
                            : isOut
                              ? 'אזל מהמלאי'
                              : isLow
                                ? `מתחת לסף (${item.lowStockThreshold})`
                                : 'פריט יחיד'}
                        </div>
                      </td>

                      <td className="px-4 py-3.5">
                        <div className="flex flex-wrap items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditItem(item)}
                            title="עריכת פריט (Edit Item)"
                            className="inline-flex items-center gap-1 rounded-lg border border-border bg-background px-2.5 py-1.5 text-[11px] font-semibold text-foreground hover:bg-secondary whitespace-nowrap"
                          >
                            <Edit3 className="h-3.5 w-3.5 text-[#E8742A]" />
                            <span>עריכת פריט</span>
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              openPageEditor({
                                pageId: linkedProductPage?.id ?? null,
                                itemId: item.id,
                              })
                            }
                            title="עריכת דף מוצר (Edit Product Page)"
                            className="inline-flex items-center gap-1 rounded-lg border border-border bg-background px-2.5 py-1.5 text-[11px] font-semibold text-foreground hover:bg-secondary whitespace-nowrap"
                          >
                            <LayoutTemplate className="h-3.5 w-3.5 text-[#E8742A]" />
                            <span>דף מוצר</span>
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              openSellBuilder({
                                sellPage: linkedSellPage,
                                itemId: item.id,
                              })
                            }
                            title="עריכת / יצירת דף מכירה (Edit Sell Page)"
                            className="inline-flex items-center gap-1 rounded-lg border border-[#E8742A]/35 bg-[#E8742A]/10 px-2.5 py-1.5 text-[11px] font-semibold text-[#A94A11] hover:bg-[#E8742A]/16 whitespace-nowrap"
                          >
                            <Sparkles className="h-3.5 w-3.5" />
                            <span>
                              {linkedSellPage ? 'עריכת דף מכירה' : 'צור דף מכירה'}
                            </span>
                          </button>

                          {linkedProductPage && (
                            <a
                              href={`/p/${linkedProductPage.slug}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              title="פתיחת דף מוצר ללקוח"
                              className="rounded-lg border border-border bg-background p-1.5 text-muted-foreground hover:text-[#E8742A]"
                            >
                              <ExternalLink className="h-3.5 w-3.5" />
                            </a>
                          )}

                          {confirmDeleteId === item.id ? (
                            <div className="inline-flex items-center gap-1 rounded-lg border border-destructive/40 bg-destructive/8 px-2 py-1">
                              <button
                                type="button"
                                onClick={() => handleDeleteItem(item.id)}
                                className="text-[11px] font-bold text-destructive hover:underline"
                              >
                                אישור מחיקה
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="text-[11px] text-muted-foreground hover:underline mr-1"
                              >
                                ביטול
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(item.id)}
                              title="מחיקת פריט"
                              className="rounded-lg border border-border bg-background p-1.5 text-muted-foreground hover:text-destructive hover:border-destructive/40"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Created Sell Pages & Product Pages Directory */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Sell Pages List */}
        <div className="rounded-2xl border border-border/80 bg-card p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-editorial text-xl font-bold text-foreground">
                דפי מכירה עצמאיים (Sell Pages)
              </h2>
              <p className="text-xs text-muted-foreground">
                דפי נחיתה ומבצעים המקושרים למלאי החי וניתנים לשיתוף ישיר.
              </p>
            </div>
            <button
              type="button"
              onClick={() => openSellBuilder()}
              className="inline-flex items-center gap-1 rounded-lg bg-[#E8742A] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#d5651e] whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>דף חדש</span>
            </button>
          </div>

          {catalog.sellPages.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border bg-background/60 p-6 text-center text-xs text-muted-foreground">
              עדיין לא נוצרו דפי מכירה ייעודיים. לחצו על &ldquo;+ יצירת דף מכירה
              חדש&rdquo; כדי להשיק דף מבצע או מארז.
            </div>
          ) : (
            <div className="space-y-2.5">
              {catalog.sellPages.map((sp) => {
                const isOriginalTemplate =
                  sp.slug === ORIGINAL_TEMPLATE_SELL_SLUG;
                return (
                <div
                  key={sp.id}
                  className={`rounded-xl border p-3.5 flex flex-wrap items-center justify-between gap-3 ${
                    isOriginalTemplate
                      ? 'border-[#E8742A]/45 bg-[#E8742A]/[0.04]'
                      : 'border-border bg-background'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-foreground truncate max-w-[230px]">
                        {sp.headline}
                      </span>
                      {isOriginalTemplate && (
                        <span className="rounded border border-[#E8742A]/40 bg-[#E8742A]/12 px-2 py-0.5 text-[11px] font-bold text-[#A94A11]">
                          תבנית מקורית שמורה
                        </span>
                      )}
                      <span className="rounded border border-border bg-card px-2 py-0.5 text-[11px] font-semibold text-muted-foreground">
                        {TEMPLATE_NAMES[sp.template]}
                      </span>
                      <span className="text-xs font-semibold text-emerald-800">
                        {SELL_STATUS_LABELS[sp.status]}
                      </span>
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground font-mono">
                      <span dir="ltr">/sell/{sp.slug}</span>
                      <span>·</span>
                      <span className="font-sans">
                        {sp.linkedItemIds.length} פריטים מקושרים
                      </span>
                      {sp.promoCode && (
                        <>
                          <span>·</span>
                          <span>
                            קופון {sp.promoCode} ({sp.promoDiscountPercent}%-)
                          </span>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => copyLink(`sell-${sp.id}`, `/sell/${sp.slug}`)}
                      title="העתקת קישור"
                      className="rounded-lg border border-border bg-card p-1.5 text-foreground hover:bg-secondary"
                    >
                      {copiedKey === `sell-${sp.id}` ? (
                        <Check className="h-3.5 w-3.5 text-emerald-700" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                    </button>
                    <a
                      href={`/sell/${sp.slug}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      title="פתיחת דף לקוח"
                      className="rounded-lg border border-border bg-card p-1.5 text-foreground hover:text-[#E8742A]"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                    <button
                      type="button"
                      onClick={() => openSellBuilder({ duplicateFrom: sp })}
                      title="שכפול לדף מכירה חדש"
                      className="rounded-lg border border-[#E8742A]/35 bg-[#E8742A]/10 px-2.5 py-1.5 text-xs font-semibold text-[#A94A11] hover:bg-[#E8742A]/16"
                    >
                      שכפול
                    </button>
                    <button
                      type="button"
                      onClick={() => openSellBuilder({ sellPage: sp })}
                      className="rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs font-semibold hover:bg-secondary"
                    >
                      עריכה
                    </button>
                    {!isOriginalTemplate &&
                      (confirmDeleteSellId === sp.id ? (
                        <button
                          type="button"
                          onClick={() => handleDeleteSellPage(sp.id)}
                          className="rounded-lg bg-destructive px-2 py-1 text-xs font-semibold text-white"
                        >
                          אשר מחיקה
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteSellId(sp.id)}
                          title="מחיקת דף מכירה"
                          className="rounded-lg border border-border bg-card p-1.5 text-muted-foreground hover:text-destructive"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      ))}
                  </div>
                </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Product Pages List */}
        <div className="rounded-2xl border border-border/80 bg-card p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-editorial text-xl font-bold text-foreground">
                דפי מוצר מותאמים (Product Pages)
              </h2>
              <p className="text-xs text-muted-foreground">
                דפי מוצר שעוצבו באמצעות עורך הדפים החזותי.
              </p>
            </div>
            <button
              type="button"
              onClick={() => openPageEditor()}
              className="inline-flex items-center gap-1 rounded-lg border border-border bg-background px-3 py-1.5 text-xs font-semibold hover:bg-secondary whitespace-nowrap"
            >
              <LayoutTemplate className="h-3.5 w-3.5 text-[#E8742A]" />
              <span>פתיחת העורך</span>
            </button>
          </div>

          <div className="space-y-2.5">
            {catalog.productPages.map((pp) => {
              const isOriginalTemplate =
                pp.slug === ORIGINAL_TEMPLATE_PRODUCT_SLUG;
              return (
              <div
                key={pp.id}
                className={`rounded-xl border p-3.5 flex flex-wrap items-center justify-between gap-3 ${
                  isOriginalTemplate
                    ? 'border-[#E8742A]/45 bg-[#E8742A]/[0.04]'
                    : 'border-border bg-background'
                }`}
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-bold text-foreground truncate max-w-[230px]">
                      {pp.title}
                    </span>
                    {isOriginalTemplate && (
                      <span className="rounded border border-[#E8742A]/40 bg-[#E8742A]/12 px-2 py-0.5 text-[11px] font-bold text-[#A94A11]">
                        תבנית מקורית שמורה
                      </span>
                    )}
                    <span
                      className={`text-xs font-semibold ${
                        pp.status === 'published'
                          ? 'text-emerald-800'
                          : 'text-[#C85E1B]'
                      }`}
                    >
                      {pp.status === 'published' ? 'מפורסם' : 'טיוטה'}
                    </span>
                  </div>
                  <div className="mt-1 text-xs text-muted-foreground font-mono" dir="ltr">
                    /p/{pp.slug} · {pp.themeLayout}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => copyLink(`pp-${pp.id}`, `/p/${pp.slug}`)}
                    title="העתקת קישור"
                    className="rounded-lg border border-border bg-card p-1.5 text-foreground hover:bg-secondary"
                  >
                    {copiedKey === `pp-${pp.id}` ? (
                      <Check className="h-3.5 w-3.5 text-emerald-700" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                  </button>
                  <a
                    href={`/p/${pp.slug}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    title="פתיחת דף מוצר"
                    className="rounded-lg border border-border bg-card p-1.5 text-foreground hover:text-[#E8742A]"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                  {isOriginalTemplate && (
                    <button
                      type="button"
                      onClick={() =>
                        openPageEditor({ duplicateOriginal: true })
                      }
                      title="שכפול לדף חדש מהתבנית המקורית"
                      className="rounded-lg border border-[#E8742A]/35 bg-[#E8742A]/10 px-2.5 py-1.5 text-xs font-semibold text-[#A94A11] hover:bg-[#E8742A]/16"
                    >
                      שכפול
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => openPageEditor({ pageId: pp.id })}
                    className="rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs font-semibold hover:bg-secondary"
                  >
                    עריכה
                  </button>
                </div>
              </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Tool 1: Add / Edit Stock Item Drawer */}
      {itemDrawerOpen && (
        <ItemEditorDrawer
          item={editingItem}
          onClose={() => setItemDrawerOpen(false)}
          onSaved={async (saved, isNew) => {
            setItemDrawerOpen(false);
            onNotice(
              'ok',
              isNew
                ? `הפריט "${saved.title}" נוסף בהצלחה למלאי.`
                : `השינויים בפריט "${saved.title}" נשמרו בהצלחה.`,
            );
            await onRefresh();
          }}
        />
      )}

      {/* Tool 2: Visual Split-Screen Product Page Editor */}
      {pageEditorOpen && (
        <PageEditorModal
          items={catalog.items}
          productPages={catalog.productPages}
          initialPageId={pageEditorPageId}
          initialItemId={pageEditorItemId}
          duplicateFromOriginal={pageEditorDuplicateOriginal}
          brandName={brandName}
          onClose={() => setPageEditorOpen(false)}
          onSaved={async (saved) => {
            onNotice(
              'ok',
              `דף המוצר "${saved.title}" (/p/${saved.slug}) נשמר בהצלחה.`,
            );
            await onRefresh();
          }}
        />
      )}

      {/* Tool 3: Create / Edit Sell Page Builder */}
      {sellBuilderOpen && (
        <SellPageBuilderModal
          items={catalog.items}
          existingPage={editingSellPage}
          duplicateFrom={duplicatingSellPage}
          initialItemId={sellBuilderItemId}
          siteUrl={siteUrl}
          onClose={() => setSellBuilderOpen(false)}
          onSaved={async (saved, isNew) => {
            onNotice(
              'ok',
              isNew
                ? `דף המכירה החדש "/sell/${saved.slug}" נוצר ופורסם!`
                : `דף המכירה "/sell/${saved.slug}" עודכן בהצלחה.`,
            );
            await onRefresh();
          }}
        />
      )}
    </div>
  );
}
