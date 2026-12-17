import { useRef, useState, type ChangeEvent } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  Check,
  ChevronDown,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  Film,
  Loader2,
  Monitor,
  Pencil,
  Plus,
  Redo2,
  Smartphone,
  Star,
  Tablet,
  Undo2,
  X,
} from 'lucide-react';
import { adminFetch, slugifyAscii } from '../../lib/admin-client.ts';
import {
  ASSET_IMAGES,
  DEFAULT_PAGE_BLOCKS,
  DEFAULT_VIDEO_HERO_CONFIG,
  ORIGINAL_TEMPLATE_PRODUCT_SLUG,
  PRODUCT_COLORS,
  formatILS,
  type CatalogItem,
  type PageBlockConfig,
  type PageThemeLayout,
  type ProductPageConfig,
} from '../../shared/types.ts';
import { ChromelessVideo } from '../ChromelessVideo.tsx';
import { SafeImage } from '../SafeImage.tsx';
import {
  VideoHeroSection,
  resolveVideoHeroConfig,
} from '../VideoHeroSection.tsx';
import { VideoHeroSidebarControls } from './VideoHeroSidebarControls.tsx';

type ViewportMode = 'desktop' | 'tablet' | 'mobile';

interface EditorDraft {
  id: string | null;
  itemId: string | null;
  slug: string;
  title: string;
  seoTitle: string;
  seoDescription: string;
  themeLayout: PageThemeLayout;
  blocks: PageBlockConfig[];
  status: 'draft' | 'published';
}

const THEME_OPTIONS: { id: PageThemeLayout; label: string; hint: string }[] = [
  {
    id: 'original_storefront',
    label: 'תבנית החנות המקורית (/)',
    hint: 'העיצוב המקורי המלא של דף הבית — כולל כרטיסי יתרונות ופס עבודה שקטה',
  },
  { id: 'editorial', label: 'אדיטוריאל חם', hint: 'כותרות נקיות ופלטת אבן חמה' },
  { id: 'classic', label: 'חנות קלאסית', hint: 'כרטיסים נקיים וגריד מסודר' },
  { id: 'minimal', label: 'מינימליסטי', hint: 'מרחב נשימה רחב וחד' },
  { id: 'showcase', label: 'תצוגת פרימיום', hint: 'ניגודיות עמוקה והדגשת מדיה' },
];

const PREVIEW_REVIEWS = [
  {
    name: 'יואב לוי',
    role: 'בעלים, קפה רוטשילד',
    quote:
      'מכונה שקטה בצורה מפתיעה. סוחטת עשרות כוסות בבוקר בלי להתחמם ובלי להפריע לשיחה בדלפק.',
  },
  {
    name: 'מיכל אברהם',
    role: 'מטבח ביתי, רעננה',
    quote:
      'הניקוי לוקח דקה בזכות הקערה והקונוסים הנשלפים. איכות בנייה שמרגישים מיד ביד.',
  },
];

const PREVIEW_FAQS = [
  {
    q: 'האם המסחטה מתאימה גם ללימונים וגם לאשכוליות?',
    a: 'כן. המסחטה מגיעה עם שני קונוסים בגדלים שונים להחלפה מהירה לפי גודל הפרי.',
  },
  {
    q: 'כמה זמן לוקח המשלוח?',
    a: 'משלוח לנקודת איסוף 3–5 ימי עסקים, או שליח עד הבית 2–4 ימי עסקים עם מספר מעקב.',
  },
];

function createDraftFromPage(page: ProductPageConfig): EditorDraft {
  return {
    id: page.id,
    itemId: page.itemId,
    slug: page.slug,
    title: page.title,
    seoTitle: page.seoTitle,
    seoDescription: page.seoDescription,
    themeLayout: page.themeLayout,
    blocks: page.blocks.length > 0 ? page.blocks : [...DEFAULT_PAGE_BLOCKS],
    status: page.status,
  };
}

function createDraftForItem(
  item: CatalogItem | null,
  layout: PageThemeLayout = 'original_storefront',
): EditorDraft {
  const title = item?.title ?? 'דף מוצר חדש';
  return {
    id: null,
    itemId: item?.id ?? null,
    slug: slugifyAscii(item?.sku || title, 'product'),
    title,
    seoTitle: `${title} | מלכה`,
    seoDescription:
      item?.description.slice(0, 155) ||
      'ציוד מקצועי למטבח ולבתי קפה מבית מלכה עם משלוח מהיר לכל הארץ.',
    themeLayout: layout,
    blocks: DEFAULT_PAGE_BLOCKS.map((b) => ({ ...b })),
    status: 'draft',
  };
}

function createCopyFromOriginal(
  originalPage: ProductPageConfig | undefined,
  fallbackItem: CatalogItem | null,
): EditorDraft {
  const suffix = Math.random().toString(36).slice(2, 6);
  if (originalPage) {
    return {
      ...createDraftFromPage(originalPage),
      id: null,
      slug: `storefront-${suffix}`,
      title: `${originalPage.title} (עותק)`,
      status: 'draft',
    };
  }
  return {
    ...createDraftForItem(fallbackItem, 'original_storefront'),
    slug: `storefront-${suffix}`,
  };
}

interface PageEditorModalProps {
  items: CatalogItem[];
  productPages: ProductPageConfig[];
  initialPageId?: string | null;
  initialItemId?: string | null;
  duplicateFromOriginal?: boolean;
  brandName: string;
  onClose: () => void;
  onSaved: (page: ProductPageConfig) => void;
}

export function PageEditorModal({
  items,
  productPages,
  initialPageId,
  initialItemId,
  duplicateFromOriginal = false,
  brandName,
  onClose,
  onSaved,
}: PageEditorModalProps) {
  const originalTemplatePage = productPages.find(
    (p) => p.slug === ORIGINAL_TEMPLATE_PRODUCT_SLUG,
  );

  const resolveInitialDraft = (): EditorDraft => {
    if (duplicateFromOriginal) {
      return createCopyFromOriginal(originalTemplatePage, items[0] ?? null);
    }
    if (initialPageId) {
      const found = productPages.find((p) => p.id === initialPageId);
      if (found) return createDraftFromPage(found);
    }
    if (initialItemId) {
      const foundByItem = productPages.find((p) => p.itemId === initialItemId);
      if (foundByItem) return createDraftFromPage(foundByItem);
      const item = items.find((i) => i.id === initialItemId) ?? null;
      return createDraftForItem(item, 'original_storefront');
    }
    if (originalTemplatePage) return createDraftFromPage(originalTemplatePage);
    if (productPages[0]) return createDraftFromPage(productPages[0]);
    return createDraftForItem(items[0] ?? null, 'original_storefront');
  };

  const [history, setHistory] = useState<EditorDraft[]>(() => [
    resolveInitialDraft(),
  ]);
  const [historyIndex, setHistoryIndex] = useState(0);
  const [viewport, setViewport] = useState<ViewportMode>('desktop');
  const [canvasMode, setCanvasMode] = useState<'edit' | 'preview'>('edit');
  const [uploadingVideoBlockId, setUploadingVideoBlockId] = useState<string | null>(
    null,
  );
  const videoFileInputRef = useRef<HTMLInputElement | null>(null);
  const activeUploadBlockIdRef = useRef<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedBanner, setSavedBanner] = useState<string | null>(null);
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);

  const draft = history[historyIndex];
  const canUndo = historyIndex > 0;
  const canRedo = historyIndex < history.length - 1;

  const commitDraft = (updater: (prev: EditorDraft) => EditorDraft) => {
    setError(null);
    setSavedBanner(null);
    setHistory((prevHistory) => {
      const current = prevHistory[historyIndex];
      const next = updater(current);
      const sliced = prevHistory.slice(0, historyIndex + 1);
      const appended = [...sliced, next].slice(-40);
      setHistoryIndex(appended.length - 1);
      return appended;
    });
  };

  const loadIntoEditor = (nextDraft: EditorDraft) => {
    setError(null);
    setSavedBanner(null);
    setHistory([nextDraft]);
    setHistoryIndex(0);
  };

  const handleUndo = () => {
    if (!canUndo) return;
    setHistoryIndex((i) => Math.max(0, i - 1));
  };

  const handleRedo = () => {
    if (!canRedo) return;
    setHistoryIndex((i) => Math.min(history.length - 1, i + 1));
  };

  const moveBlock = (index: number, direction: 'up' | 'down') => {
    const targetIdx = direction === 'up' ? index - 1 : index + 1;
    if (targetIdx < 0 || targetIdx >= draft.blocks.length) return;
    commitDraft((prev) => {
      const nextBlocks = [...prev.blocks];
      const tmp = nextBlocks[index];
      nextBlocks[index] = nextBlocks[targetIdx];
      nextBlocks[targetIdx] = tmp;
      return { ...prev, blocks: nextBlocks };
    });
  };

  const toggleBlockVisibility = (blockId: string) => {
    commitDraft((prev) => ({
      ...prev,
      blocks: prev.blocks.map((b) =>
        b.id === blockId ? { ...b, visible: !b.visible } : b,
      ),
    }));
  };

  const updateBlockConfig = (
    blockId: string,
    patch: Partial<PageBlockConfig>,
  ) => {
    commitDraft((prev) => ({
      ...prev,
      blocks: prev.blocks.map((b) =>
        b.id === blockId ? { ...b, ...patch } : b,
      ),
    }));
  };

  const addVideoBlock = () => {
    if (draft.blocks.some((b) => b.type === 'video')) return;
    const newVideoBlock: PageBlockConfig = {
      id: `blk-video-${Date.now().toString(36)}`,
      type: 'video',
      label: 'וידאו הירו / סרטון (Video)',
      visible: true,
      videoUrl: '',
      showControls: false,
      videoHero: {
        ...DEFAULT_VIDEO_HERO_CONFIG,
        headline: draft.title || DEFAULT_VIDEO_HERO_CONFIG.headline,
      },
    };
    commitDraft((prev) => ({
      ...prev,
      blocks: [newVideoBlock, ...prev.blocks],
    }));
  };

  const removeVideoFromBlock = (blockId: string) => {
    commitDraft((prev) => ({
      ...prev,
      blocks: prev.blocks.map((b) =>
        b.id === blockId ? { ...b, videoUrl: '', visible: false } : b,
      ),
    }));
  };

  const triggerVideoUploadForBlock = (blockId: string) => {
    activeUploadBlockIdRef.current = blockId;
    videoFileInputRef.current?.click();
  };

  const handleVideoFileSelected = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    const blockId = activeUploadBlockIdRef.current;
    if (!file || !blockId) return;

    if (!['video/mp4', 'video/webm', 'video/quicktime'].includes(file.type)) {
      setError('ניתן להעלות קבצי MP4, WebM או MOV בלבד.');
      return;
    }
    if (file.size > 25 * 1024 * 1024) {
      setError('גודל קובץ הווידאו המקסימלי הוא 25MB.');
      return;
    }

    setError(null);
    setUploadingVideoBlockId(blockId);
    try {
      const res = await adminFetch('/api/admin/gallery/upload-video', {
        method: 'POST',
        headers: {
          'Content-Type': file.type,
          'X-File-Name': encodeURIComponent(file.name),
        },
        body: file,
      });
      const json = (await res.json().catch(() => null)) as {
        ok?: boolean;
        url?: string;
        error?: string;
      } | null;

      if (!res.ok || !json?.ok || !json.url) {
        setError(json?.error || 'העלאת קובץ הווידאו נכשלה.');
        return;
      }

      updateBlockConfig(blockId, { videoUrl: json.url, visible: true });
    } catch {
      setError('שגיאת תקשורת בעת העלאת קובץ הווידאו.');
    } finally {
      setUploadingVideoBlockId(null);
    }
  };

  const handleSave = async (status: 'draft' | 'published') => {
    setError(null);
    setSavedBanner(null);
    const cleanSlug = draft.slug.trim().toLowerCase();
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(cleanSlug)) {
      setError('כתובת Slug חייבת להכיל אותיות אנגליות קטנות, מספרים ומקפים בלבד.');
      return;
    }
    if (draft.title.trim().length < 2) {
      setError('יש להזין כותרת לדף המוצר.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        itemId: draft.itemId,
        slug: cleanSlug,
        title: draft.title.trim(),
        seoTitle: draft.seoTitle.trim(),
        seoDescription: draft.seoDescription.trim(),
        themeLayout: draft.themeLayout,
        blocks: draft.blocks,
        status,
      };
      const endpoint = draft.id
        ? `/api/admin/product-pages/${draft.id}`
        : '/api/admin/product-pages';
      const res = await adminFetch(endpoint, {
        method: draft.id ? 'PUT' : 'POST',
        body: JSON.stringify(payload),
      });
      const json = (await res.json().catch(() => null)) as {
        ok?: boolean;
        page?: ProductPageConfig;
        error?: string;
      } | null;

      if (!res.ok || !json?.ok || !json.page) {
        setError(json?.error || 'שמירת דף המוצר נכשלה.');
        return;
      }

      const savedPage = json.page;
      setHistory((prev) =>
        prev.map((entry, i) =>
          i === historyIndex ? createDraftFromPage(savedPage) : entry,
        ),
      );
      setSavedBanner(
        status === 'published'
          ? `הדף פורסם בכתובת /p/${savedPage.slug}`
          : 'הטיוטה נשמרה בהצלחה.',
      );
      onSaved(savedPage);
    } catch {
      setError('אירעה שגיאת תקשורת מול השרת.');
    } finally {
      setSaving(false);
    }
  };

  const linkedItem =
    (draft.itemId ? items.find((i) => i.id === draft.itemId) : items[0]) ?? null;
  const relatedItems = items
    .filter((i) => i.id !== linkedItem?.id && i.status === 'active')
    .slice(0, 3);
  const primaryMedia =
    linkedItem?.media.find((m) => m.isPrimary) ??
    linkedItem?.media[0] ?? {
      id: 'fallback',
      url: ASSET_IMAGES.heroColors,
      mediaType: 'image' as const,
      alt: linkedItem?.title || draft.title,
      isPrimary: true,
    };

  const previewShellClass =
    draft.themeLayout === 'showcase'
      ? 'dark bg-[#1d1815] text-[#F8FAFC]'
      : draft.themeLayout === 'minimal'
        ? 'bg-white text-foreground'
        : draft.themeLayout === 'classic'
          ? 'bg-[#faf8f4] text-foreground'
          : 'bg-[#f6f2ea] text-foreground';

  const previewCardClass =
    draft.themeLayout === 'showcase'
      ? 'bg-[#2a231e] border-white/12 text-[#F8FAFC]'
      : 'bg-card border-border/80 text-foreground';

  const viewportWidthClass =
    viewport === 'mobile'
      ? 'max-w-[390px]'
      : viewport === 'tablet'
        ? 'max-w-[768px]'
        : 'max-w-full';

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-background"
      role="dialog"
      aria-modal="true"
      aria-label="עורך דפי מוצר חזותי"
    >
      {/* Top Bar */}
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-card px-4 py-3 sm:px-6">
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onClose}
            aria-label="סגירת עורך הדפים"
            className="rounded-lg border border-border bg-background p-2 text-muted-foreground hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
          <div>
            <h2 className="font-editorial text-lg font-bold text-foreground">
              עורך דפי מוצר חזותי
            </h2>
            <p className="text-[11px] text-muted-foreground">
              התאמה אישית של בלוקים, ערכת עיצוב ו-SEO עם תצוגה חיה
            </p>
          </div>

          {/* Page Selector */}
          <div className="flex items-center gap-1.5 mr-2">
            <select
              aria-label="בחירת דף מוצר לעריכה"
              value={draft.id ?? '__new'}
              onChange={(e) => {
                if (e.target.value === '__new') {
                  loadIntoEditor(createDraftForItem(items[0] ?? null));
                  return;
                }
                const found = productPages.find((p) => p.id === e.target.value);
                if (found) loadIntoEditor(createDraftFromPage(found));
              }}
              className="rounded-lg border border-border bg-background px-3 py-1.5 text-xs font-medium"
            >
              {productPages.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title} (/p/{p.slug})
                </option>
              ))}
              <option value="__new">+ דף מוצר חדש</option>
            </select>

            <button
              type="button"
              onClick={() =>
                loadIntoEditor(
                  createCopyFromOriginal(originalTemplatePage, items[0] ?? null),
                )
              }
              title="שכפל עותק מהתבנית המקורית של דף הבית"
              className="inline-flex items-center gap-1 rounded-lg border border-[#E8742A]/40 bg-[#E8742A]/10 px-2.5 py-1.5 text-xs font-semibold text-[#A94A11] hover:bg-[#E8742A]/16 whitespace-nowrap"
            >
              <Copy className="h-3.5 w-3.5" />
              <span>שכפול מהתבנית המקורית</span>
            </button>

            <button
              type="button"
              onClick={() => loadIntoEditor(createDraftForItem(items[0] ?? null))}
              title="צור דף מוצר חדש"
              className="inline-flex items-center gap-1 rounded-lg border border-border bg-secondary px-2.5 py-1.5 text-xs font-semibold hover:bg-secondary/80 whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5 text-[#E8742A]" />
              <span>דף חדש</span>
            </button>
          </div>
        </div>

        {/* Right Top Controls: Undo/Redo + Save Draft + Publish */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center rounded-lg border border-border bg-background p-0.5">
            <button
              type="button"
              disabled={!canUndo}
              onClick={handleUndo}
              title="ביטול פעולה (Undo)"
              className="inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium text-foreground hover:bg-secondary disabled:opacity-35"
            >
              <Undo2 className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">ביטול</span>
            </button>
            <button
              type="button"
              disabled={!canRedo}
              onClick={handleRedo}
              title="חזרה על פעולה (Redo)"
              className="inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium text-foreground hover:bg-secondary disabled:opacity-35"
            >
              <Redo2 className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">בצע שוב</span>
            </button>
          </div>

          <button
            type="button"
            disabled={saving}
            onClick={() => handleSave('draft')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-secondary px-3.5 py-2 text-xs font-semibold text-foreground hover:bg-secondary/80 disabled:opacity-50 whitespace-nowrap"
          >
            {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            <span>שמירת טיוטה</span>
          </button>

          <button
            type="button"
            disabled={saving}
            onClick={() => handleSave('published')}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#E8742A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#d5651e] disabled:opacity-50 whitespace-nowrap"
          >
            {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            <span>פרסום שינויים</span>
          </button>
        </div>
      </header>

      {/* Alerts */}
      {(error || savedBanner) && (
        <div
          className={`flex items-center justify-between gap-3 border-b px-5 py-2.5 text-xs font-medium ${
            error
              ? 'border-destructive/30 bg-destructive/8 text-destructive'
              : 'border-emerald-700/25 bg-emerald-50 text-emerald-900'
          }`}
        >
          <div className="flex items-center gap-2">
            {error ? (
              <AlertCircle className="h-4 w-4 shrink-0" />
            ) : (
              <Check className="h-4 w-4 shrink-0" />
            )}
            <span>{error || savedBanner}</span>
          </div>
          {savedBanner && draft.id && (
            <a
              href={`/p/${draft.slug}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-semibold underline"
            >
              <span>פתיחת הדף החי</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          )}
        </div>
      )}

      {/* Split Screen Workspace */}
      <div className="flex flex-1 min-h-0 flex-col lg:flex-row">
        {/* Controls Sidebar (inline-start) */}
        <aside className="w-full lg:w-[370px] xl:w-[400px] shrink-0 overflow-y-auto border-b lg:border-b-0 lg:border-l border-border bg-card p-5 space-y-6">
          {/* Linked Item & Basic Meta */}
          <div className="space-y-3.5">
            <h3 className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
              הגדרות דף וכתובת
            </h3>

            <div>
              <label className="block text-xs font-semibold text-foreground mb-1">
                מוצר מקושר מהמלאי
              </label>
              <select
                value={draft.itemId ?? ''}
                onChange={(e) => {
                  const nextItemId = e.target.value || null;
                  const foundItem = items.find((i) => i.id === nextItemId);
                  commitDraft((prev) => ({
                    ...prev,
                    itemId: nextItemId,
                    title: prev.id ? prev.title : foundItem?.title || prev.title,
                  }));
                }}
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs"
              >
                <option value="">דף חנות כללי (ברירת מחדל)</option>
                {items.map((it) => (
                  <option key={it.id} value={it.id}>
                    {it.title} ({it.sku})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-foreground mb-1">
                כותרת הדף (Page Title)
              </label>
              <input
                type="text"
                value={draft.title}
                onChange={(e) =>
                  commitDraft((prev) => ({ ...prev, title: e.target.value }))
                }
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm font-medium"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-foreground mb-1">
                כתובת URL (Slug)
              </label>
              <div className="flex items-center gap-1.5" dir="ltr">
                <span className="rounded-lg border border-border bg-secondary px-2.5 py-2 text-xs text-muted-foreground font-mono">
                  /p/
                </span>
                <input
                  type="text"
                  value={draft.slug}
                  onChange={(e) =>
                    commitDraft((prev) => ({
                      ...prev,
                      slug: e.target.value
                        .toLowerCase()
                        .replace(/[^a-z0-9-]/g, ''),
                    }))
                  }
                  className="flex-1 rounded-lg border border-border bg-background px-3 py-2 text-xs font-mono"
                />
                {draft.id && (
                  <a
                    href={`/p/${draft.slug}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    title="פתח דף לקוח בלשונית חדשה"
                    className="rounded-lg border border-border bg-background p-2 text-muted-foreground hover:text-[#E8742A]"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                )}
              </div>
            </div>
          </div>

          {/* SEO Section with character counters */}
          <div className="space-y-3.5 border-t border-border pt-5">
            <h3 className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
              קידום אורגני (SEO Meta)
            </h3>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-semibold text-foreground">
                  SEO Meta Title
                </label>
                <span
                  className={`text-[11px] font-medium tabular-nums ${
                    draft.seoTitle.length > 60
                      ? 'text-[#C85E1B]'
                      : 'text-emerald-800'
                  }`}
                >
                  {draft.seoTitle.length} / 60
                </span>
              </div>
              <input
                type="text"
                maxLength={120}
                value={draft.seoTitle}
                onChange={(e) =>
                  commitDraft((prev) => ({ ...prev, seoTitle: e.target.value }))
                }
                placeholder="כותרת מנוע חיפוש (מומלץ עד 60 תווים)"
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-semibold text-foreground">
                  SEO Meta Description
                </label>
                <span
                  className={`text-[11px] font-medium tabular-nums ${
                    draft.seoDescription.length > 160
                      ? 'text-[#C85E1B]'
                      : 'text-emerald-800'
                  }`}
                >
                  {draft.seoDescription.length} / 160
                </span>
              </div>
              <textarea
                rows={3}
                maxLength={320}
                value={draft.seoDescription}
                onChange={(e) =>
                  commitDraft((prev) => ({
                    ...prev,
                    seoDescription: e.target.value,
                  }))
                }
                placeholder="תיאור קצר שיופיע בתוצאות החיפוש ובשיתוף (מומלץ עד 160 תווים)"
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs leading-relaxed"
              />
            </div>
          </div>

          {/* Theme / Layout Selector */}
          <div className="space-y-3 border-t border-border pt-5">
            <h3 className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
              ערכת עיצוב ופריסה (Theme / Layout)
            </h3>
            <div className="grid grid-cols-2 gap-2">
              {THEME_OPTIONS.map((t) => {
                const selected = draft.themeLayout === t.id;
                const isOriginal = t.id === 'original_storefront';
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() =>
                      commitDraft((prev) => ({ ...prev, themeLayout: t.id }))
                    }
                    className={`rounded-xl border p-3 text-right transition-colors ${
                      isOriginal ? 'col-span-2' : ''
                    } ${
                      selected
                        ? 'border-[#E8742A] bg-[#E8742A]/10'
                        : 'border-border bg-background hover:bg-secondary/60'
                    }`}
                  >
                    <div className="text-xs font-bold text-foreground">
                      {t.label}
                    </div>
                    <div className="mt-0.5 text-[11px] text-muted-foreground">
                      {t.hint}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Hidden Video File Picker */}
          <input
            ref={videoFileInputRef}
            type="file"
            accept="video/mp4,video/webm,video/quicktime"
            onChange={handleVideoFileSelected}
            className="hidden"
          />

          {/* Reorderable Content Blocks */}
          <div className="space-y-3 border-t border-border pt-5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
                בלוקים בתצוגת הדף
              </h3>
              <div className="flex items-center gap-2">
                {!draft.blocks.some((b) => b.type === 'video') && (
                  <button
                    type="button"
                    onClick={addVideoBlock}
                    className="inline-flex items-center gap-1 rounded-md border border-[#E8742A]/35 bg-[#E8742A]/10 px-2 py-1 text-[11px] font-semibold text-[#A94A11] hover:bg-[#E8742A]/18"
                  >
                    <Film className="h-3 w-3" />
                    <span>+ בלוק וידאו</span>
                  </button>
                )}
                <span className="text-[11px] text-muted-foreground tabular-nums">
                  {draft.blocks.filter((b) => b.visible).length} /{' '}
                  {draft.blocks.length} פעילים
                </span>
              </div>
            </div>

            <div className="space-y-2">
              {draft.blocks.map((block, idx) => {
                const isVideoBlock = block.type === 'video';
                const blockHeroCfg = isVideoBlock
                  ? resolveVideoHeroConfig(
                      block.videoHero,
                      Boolean(block.showControls),
                    )
                  : null;

                return (
                  <div
                    key={block.id}
                    className={`rounded-xl border px-3 py-2.5 transition-colors space-y-2.5 ${
                      block.visible
                        ? 'border-border bg-background'
                        : 'border-border/60 bg-secondary/40 opacity-65'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 min-w-0">
                        {isVideoBlock && (
                          <Film className="h-3.5 w-3.5 text-[#E8742A] shrink-0" />
                        )}
                        <div className="text-xs font-semibold text-foreground truncate">
                          {block.label}
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => moveBlock(idx, 'up')}
                          aria-label={`הזז את ${block.label} למעלה`}
                          className="rounded-md border border-border bg-card p-1 text-foreground hover:bg-secondary disabled:opacity-30"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === draft.blocks.length - 1}
                          onClick={() => moveBlock(idx, 'down')}
                          aria-label={`הזז את ${block.label} למטה`}
                          className="rounded-md border border-border bg-card p-1 text-foreground hover:bg-secondary disabled:opacity-30"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleBlockVisibility(block.id)}
                          aria-label={
                            block.visible
                              ? `הסתר את ${block.label}`
                              : `הצג את ${block.label}`
                          }
                          className={`rounded-md border p-1 ${
                            block.visible
                              ? 'border-[#E8742A]/35 bg-[#E8742A]/10 text-[#C85E1B]'
                              : 'border-border bg-card text-muted-foreground'
                          }`}
                        >
                          {block.visible ? (
                            <Eye className="h-3.5 w-3.5" />
                          ) : (
                            <EyeOff className="h-3.5 w-3.5" />
                          )}
                        </button>
                      </div>
                    </div>

                    {/* Video Hero & Chromeless Settings Sidebar Controls */}
                    {isVideoBlock && blockHeroCfg && (
                      <div className="border-t border-border/70 pt-2.5">
                        <VideoHeroSidebarControls
                          compact={true}
                          videoUrl={block.videoUrl ?? ''}
                          config={blockHeroCfg}
                          uploadingVideo={uploadingVideoBlockId === block.id}
                          onChangeVideoUrl={(url) =>
                            updateBlockConfig(block.id, { videoUrl: url })
                          }
                          onTriggerUpload={() =>
                            triggerVideoUploadForBlock(block.id)
                          }
                          onChangeConfig={(patch) => {
                            const nextHero = { ...blockHeroCfg, ...patch };
                            updateBlockConfig(block.id, {
                              videoHero: nextHero,
                              showControls: nextHero.showControls,
                            });
                          }}
                        />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </aside>

        {/* Live Interactive Preview Panel */}
        <section className="flex flex-1 min-w-0 flex-col bg-secondary/50">
          {/* Viewport Switcher Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-background/90 px-4 py-2.5">
            <div className="text-xs font-medium text-muted-foreground font-mono" dir="ltr">
              /p/{draft.slug || 'preview'}
            </div>

            <div
              role="group"
              aria-label="גודל מסך בתצוגה המקדימה"
              className="inline-flex items-center gap-1 rounded-lg border border-border bg-secondary/70 p-1"
            >
              {(
                [
                  { id: 'desktop', label: 'מחשב', icon: Monitor },
                  { id: 'tablet', label: 'טאבלט', icon: Tablet },
                  { id: 'mobile', label: 'נייד', icon: Smartphone },
                ] as const
              ).map((vp) => {
                const Icon = vp.icon;
                const active = viewport === vp.id;
                return (
                  <button
                    key={vp.id}
                    type="button"
                    onClick={() => setViewport(vp.id)}
                    className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-card text-foreground shadow-xs'
                        : 'text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5 text-[#E8742A]" />
                    <span>{vp.label}</span>
                  </button>
                );
              })}
            </div>

            <div
              role="group"
              aria-label="מצב קנבס עריכה או תצוגה מקדימה"
              className="inline-flex items-center gap-1 rounded-lg border border-border bg-secondary/70 p-1"
            >
              <button
                type="button"
                onClick={() => setCanvasMode('edit')}
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                  canvasMode === 'edit'
                    ? 'bg-card text-foreground shadow-xs'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                <Pencil className="h-3 w-3 text-[#E8742A]" />
                <span>עריכה</span>
              </button>
              <button
                type="button"
                onClick={() => setCanvasMode('preview')}
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                  canvasMode === 'preview'
                    ? 'bg-card text-foreground shadow-xs'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                <Eye className="h-3 w-3 text-[#E8742A]" />
                <span>תצוגה מקדימה</span>
              </button>
            </div>
          </div>

          {/* Scrollable Preview Frame */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-6">
            <div
              className={`mx-auto w-full ${viewportWidthClass} overflow-hidden rounded-2xl border border-border shadow-lg transition-all duration-300 ${previewShellClass}`}
            >
              {/* Mini Store Header */}
              <div className="flex items-center justify-between border-b border-current/10 px-5 py-3.5">
                <div className="flex items-center gap-2">
                  <SafeImage
                    src={ASSET_IMAGES.logo}
                    alt={brandName}
                    className="h-7 w-7 rounded-full object-cover"
                  />
                  <span className="font-editorial text-base font-bold">
                    {brandName}
                  </span>
                </div>
                <span className="rounded-full bg-[#E8742A] px-3.5 py-1 text-xs font-semibold text-white tabular-nums">
                  להזמנה · {formatILS(linkedItem?.price ?? 1999)}
                </span>
              </div>

              {/* Render visible blocks in configured order */}
              <div className="divide-y divide-current/10">
                {draft.blocks
                  .filter((b) => b.visible)
                  .map((block) => {
                    if (block.type === 'hero') {
                      return (
                        <div
                          key={block.id}
                          className={`p-6 sm:p-8 grid gap-6 items-center ${
                            viewport === 'mobile'
                              ? 'grid-cols-1'
                              : 'grid-cols-1 md:grid-cols-2'
                          }`}
                        >
                          <div className="space-y-3">
                            <span className="inline-block text-xs font-semibold text-[#B95619]">
                              {draft.themeLayout === 'original_storefront'
                                ? 'מנוע 1/6 כ״ס · 1500 סל״ד · תקן CE'
                                : `${linkedItem?.category || 'ציוד מקצועי'} · ${linkedItem?.brand || brandName}`}
                            </span>
                            <h1 className="font-editorial text-2xl sm:text-3xl font-bold leading-tight">
                              {draft.title || linkedItem?.title}
                            </h1>
                            <p className="text-xs sm:text-sm opacity-80 leading-relaxed">
                              {linkedItem?.description ||
                                'מוצר מקצועי בעיצוב קלאסי וביצועים שקטים במיוחד.'}
                            </p>
                            <div className="flex flex-wrap items-baseline gap-3 pt-1">
                              <span className="font-editorial text-2xl font-bold tabular-nums">
                                {formatILS(linkedItem?.price ?? 1999)}
                              </span>
                              {linkedItem?.compareAtPrice &&
                                linkedItem.compareAtPrice > linkedItem.price && (
                                  <span className="text-sm line-through opacity-55 tabular-nums">
                                    {formatILS(linkedItem.compareAtPrice)}
                                  </span>
                                )}
                            </div>
                            {draft.themeLayout === 'original_storefront' ? (
                              <div className="flex flex-wrap gap-1.5 pt-1">
                                {PRODUCT_COLORS.map((c) => (
                                  <span
                                    key={c.id}
                                    className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-2.5 py-1 text-xs font-medium text-foreground"
                                  >
                                    <span
                                      className="h-2.5 w-2.5 rounded-full"
                                      style={{ backgroundColor: c.hex }}
                                    />
                                    <span>{c.label}</span>
                                  </span>
                                ))}
                              </div>
                            ) : (
                              linkedItem &&
                              linkedItem.variants.length > 0 && (
                                <div className="flex flex-wrap gap-1.5 pt-1">
                                  {linkedItem.variants.slice(0, 6).map((v) => (
                                    <span
                                      key={v.id}
                                      className="rounded-md border border-current/20 px-2.5 py-1 text-xs font-medium"
                                    >
                                      {v.title}
                                    </span>
                                  ))}
                                </div>
                              )
                            )}
                            <div className="flex flex-wrap items-center gap-2 pt-2">
                              <span className="inline-block rounded-full bg-[#E8742A] px-5 py-2 text-xs font-semibold text-white">
                                להזמנה · {formatILS(linkedItem?.price ?? 1999)}
                              </span>
                              {draft.themeLayout === 'original_storefront' && (
                                <span className="inline-block rounded-full border border-border bg-card px-4 py-2 text-xs font-medium text-foreground">
                                  מפרט מלא
                                </span>
                              )}
                            </div>
                          </div>

                          <div
                            className={`overflow-hidden rounded-2xl aspect-[4/3] ${
                              primaryMedia.mediaType === 'video'
                                ? ''
                                : 'border border-current/10 bg-black/5'
                            }`}
                          >
                            {primaryMedia.mediaType === 'video' ? (
                              <ChromelessVideo
                                src={primaryMedia.url}
                                showControls={false}
                                title={primaryMedia.alt || draft.title}
                                fallbackImage={ASSET_IMAGES.heroColors}
                                className="rounded-2xl"
                              />
                            ) : (
                              <SafeImage
                                src={primaryMedia.url}
                                alt={primaryMedia.alt}
                                className="h-full w-full object-cover"
                              />
                            )}
                          </div>
                        </div>
                      );
                    }

                    if (block.type === 'video') {
                      const resolvedVideoUrl =
                        block.videoUrl?.trim() ||
                        linkedItem?.media.find((m) => m.mediaType === 'video')
                          ?.url ||
                        '';
                      const heroCfg = resolveVideoHeroConfig(
                        block.videoHero,
                        Boolean(block.showControls),
                      );
                      const videoSection = (
                        <VideoHeroSection
                          videoUrl={resolvedVideoUrl}
                          config={heroCfg}
                          fallbackPoster={
                            primaryMedia.mediaType === 'image'
                              ? primaryMedia.url
                              : ASSET_IMAGES.orangeDetail
                          }
                          compactPreview={true}
                          editorMode={canvasMode === 'edit'}
                          onReplaceVideo={() =>
                            triggerVideoUploadForBlock(block.id)
                          }
                          onDeleteVideo={() => removeVideoFromBlock(block.id)}
                          onInlineChange={(patch) => {
                            const nextHero = { ...heroCfg, ...patch };
                            updateBlockConfig(block.id, {
                              videoHero: nextHero,
                              showControls: nextHero.showControls,
                            });
                          }}
                        />
                      );

                      return heroCfg.heroBackgroundMode ? (
                        <div key={block.id}>{videoSection}</div>
                      ) : (
                        <div key={block.id} className="p-6 sm:p-8">
                          {videoSection}
                        </div>
                      );
                    }

                    if (block.type === 'details') {
                      return (
                        <div key={block.id} className="p-6 sm:p-8 space-y-5">
                          <h2 className="font-editorial text-xl font-bold">
                            {draft.themeLayout === 'original_storefront'
                              ? 'בנויה לעבוד קשה — מתוכננת להישאר שקטה ונקייה'
                              : 'פרטי מוצר ומפרט טכני'}
                          </h2>

                          {draft.themeLayout === 'original_storefront' && (
                            <div className="rounded-2xl border border-border/80 bg-[#EDE6D9] p-4 grid grid-cols-3 gap-2 text-center">
                              <div className="rounded-xl bg-card/90 p-2.5">
                                <div className="font-editorial text-base font-bold text-[#C85E1B] tabular-nums">
                                  1500 סל״ד
                                </div>
                                <div className="text-[11px] font-medium text-muted-foreground">
                                  סיבוב יציב
                                </div>
                              </div>
                              <div className="rounded-xl bg-card/90 p-2.5">
                                <div className="font-editorial text-base font-bold text-[#C85E1B] tabular-nums">
                                  1/6 כ״ס
                                </div>
                                <div className="text-[11px] font-medium text-muted-foreground">
                                  מנוע השראה שקט
                                </div>
                              </div>
                              <div className="rounded-xl bg-card/90 p-2.5">
                                <div className="font-editorial text-base font-bold text-[#C85E1B] tabular-nums">
                                  6 ק״ג
                                </div>
                                <div className="text-[11px] font-medium text-muted-foreground">
                                  משקל נטו יציב
                                </div>
                              </div>
                            </div>
                          )}

                          <div
                            className={`grid gap-3 ${
                              viewport === 'mobile' ? 'grid-cols-1' : 'grid-cols-2'
                            }`}
                          >
                            <div className={`rounded-xl border p-4 ${previewCardClass}`}>
                              <div className="text-xs opacity-65">מק״ט (SKU)</div>
                              <div className="mt-1 font-mono text-sm font-semibold">
                                {linkedItem?.sku || 'MLK-CS-1500'}
                              </div>
                            </div>
                            <div className={`rounded-xl border p-4 ${previewCardClass}`}>
                              <div className="text-xs opacity-65">זמינות במלאי</div>
                              <div className="mt-1 text-sm font-semibold tabular-nums">
                                {linkedItem
                                  ? `${linkedItem.stock} יחידות זמינות`
                                  : 'במלאי למשלוח מיידי'}
                              </div>
                            </div>
                            {(linkedItem?.weightKg || linkedItem?.lengthCm) && (
                              <div
                                className={`rounded-xl border p-4 sm:col-span-2 ${previewCardClass}`}
                              >
                                <div className="text-xs opacity-65">
                                  משקל ומידות
                                </div>
                                <div className="mt-1 text-xs font-medium tabular-nums">
                                  {linkedItem.weightKg
                                    ? `משקל: ${linkedItem.weightKg} ק״ג`
                                    : ''}{' '}
                                  {linkedItem.lengthCm &&
                                  linkedItem.widthCm &&
                                  linkedItem.heightCm
                                    ? `· מידות: ${linkedItem.lengthCm}×${linkedItem.widthCm}×${linkedItem.heightCm} ס״מ`
                                    : ''}
                                </div>
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    }

                    if (block.type === 'gallery') {
                      const galleryList =
                        linkedItem && linkedItem.media.length > 0
                          ? linkedItem.media
                          : [primaryMedia];
                      return (
                        <div key={block.id} className="p-6 sm:p-8 space-y-4">
                          <h2 className="font-editorial text-xl font-bold">
                            גלריית תמונות
                          </h2>
                          <div
                            className={`grid gap-3 ${
                              viewport === 'mobile' ? 'grid-cols-2' : 'grid-cols-3'
                            }`}
                          >
                            {galleryList.map((m) => (
                              <div
                                key={m.id}
                                className={`aspect-[4/3] overflow-hidden rounded-xl ${
                                  m.mediaType === 'video'
                                    ? ''
                                    : 'border border-current/10'
                                }`}
                              >
                                {m.mediaType === 'video' ? (
                                  <ChromelessVideo
                                    src={m.url}
                                    showControls={false}
                                    title={m.alt || draft.title}
                                    fallbackImage={ASSET_IMAGES.orangeDetail}
                                    className="rounded-xl"
                                  />
                                ) : (
                                  <SafeImage
                                    src={m.url}
                                    alt={m.alt}
                                    className="h-full w-full object-cover"
                                  />
                                )}
                              </div>
                            ))}
                          </div>
                        </div>
                      );
                    }

                    if (block.type === 'reviews') {
                      return (
                        <div key={block.id} className="p-6 sm:p-8 space-y-4">
                          <h2 className="font-editorial text-xl font-bold">
                            ביקורות לקוחות
                          </h2>
                          <div
                            className={`grid gap-3 ${
                              viewport === 'mobile' ? 'grid-cols-1' : 'grid-cols-2'
                            }`}
                          >
                            {PREVIEW_REVIEWS.map((rev) => (
                              <div
                                key={rev.name}
                                className={`rounded-xl border p-4 space-y-2 ${previewCardClass}`}
                              >
                                <div className="flex items-center gap-0.5 text-[#E8742A]">
                                  {[1, 2, 3, 4, 5].map((n) => (
                                    <Star
                                      key={n}
                                      className="h-3.5 w-3.5 fill-current"
                                    />
                                  ))}
                                </div>
                                <p className="text-xs leading-relaxed opacity-85">
                                  &ldquo;{rev.quote}&rdquo;
                                </p>
                                <div className="text-[11px] font-semibold">
                                  {rev.name} ·{' '}
                                  <span className="font-normal opacity-65">
                                    {rev.role}
                                  </span>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      );
                    }

                    if (block.type === 'faq') {
                      return (
                        <div key={block.id} className="p-6 sm:p-8 space-y-3">
                          <h2 className="font-editorial text-xl font-bold">
                            שאלות נפוצות
                          </h2>
                          <div className="space-y-2">
                            {PREVIEW_FAQS.map((faq, idx) => {
                              const open = openFaqIdx === idx;
                              return (
                                <div
                                  key={faq.q}
                                  className={`rounded-xl border ${previewCardClass}`}
                                >
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setOpenFaqIdx(open ? null : idx)
                                    }
                                    className="flex w-full items-center justify-between gap-3 px-4 py-3 text-right text-xs font-semibold"
                                  >
                                    <span>{faq.q}</span>
                                    <ChevronDown
                                      className={`h-4 w-4 shrink-0 transition-transform ${
                                        open ? 'rotate-180' : ''
                                      }`}
                                    />
                                  </button>
                                  {open && (
                                    <div className="border-t border-current/10 px-4 py-3 text-xs opacity-80">
                                      {faq.a}
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      );
                    }

                    // Related products
                    return (
                      <div key={block.id} className="p-6 sm:p-8 space-y-4">
                        <h2 className="font-editorial text-xl font-bold">
                          מוצרים קשורים
                        </h2>
                        {relatedItems.length === 0 ? (
                          <p className="text-xs opacity-65">
                            הוסיפו מוצרים נוספים למלאי כדי להציג אותם כאן.
                          </p>
                        ) : (
                          <div
                            className={`grid gap-3 ${
                              viewport === 'mobile' ? 'grid-cols-1' : 'grid-cols-2'
                            }`}
                          >
                            {relatedItems.map((rel) => {
                              const thumb =
                                rel.media.find((m) => m.isPrimary)?.url ??
                                rel.media[0]?.url ??
                                ASSET_IMAGES.stainlessParts;
                              return (
                                <div
                                  key={rel.id}
                                  className={`flex items-center gap-3 rounded-xl border p-3 ${previewCardClass}`}
                                >
                                  <SafeImage
                                    src={thumb}
                                    alt={rel.title}
                                    className="h-14 w-14 rounded-lg object-cover shrink-0"
                                  />
                                  <div className="min-w-0">
                                    <div className="text-xs font-bold truncate">
                                      {rel.title}
                                    </div>
                                    <div className="text-xs font-semibold text-[#E8742A] tabular-nums">
                                      {formatILS(rel.price)}
                                    </div>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })}
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
