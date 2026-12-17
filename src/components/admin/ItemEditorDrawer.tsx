import {
  useMemo,
  useState,
  type ChangeEvent,
  type DragEvent,
  type KeyboardEvent,
} from 'react';
import {
  AlertCircle,
  Boxes,
  DollarSign,
  Film,
  Image as ImageIcon,
  Layers,
  Loader2,
  Minus,
  Plus,
  Sparkles,
  Star,
  Tag,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  adminFetch,
  compressImageToWebp,
  generateRandomSku,
  uploadAdminVideo,
} from '../../lib/admin-client.ts';
import {
  formatILS,
  type CatalogItem,
  type CatalogItemStatus,
  type CatalogMediaItem,
  type CatalogVariant,
  type VariantOptionGroup,
} from '../../shared/types.ts';
import { SafeImage } from '../SafeImage.tsx';

type EditorTab = 'basic' | 'media' | 'pricing' | 'inventory' | 'variants';

const PRESET_CATEGORIES = [
  'מסחטות הדרים',
  'חלקי חילוף ואביזרים',
  'מארזים ומבצעים',
  'ציוד לבתי קפה ומסעדות',
  'אחריות ושירות',
];

const OPTION_PRESETS = ['צבע', 'גודל', 'חומר', 'מתח / תקע'];

interface ItemEditorDrawerProps {
  item: CatalogItem | null;
  onClose: () => void;
  onSaved: (saved: CatalogItem, isNew: boolean) => void;
}

function buildVariantsMatrix(
  options: VariantOptionGroup[],
  existing: CatalogVariant[],
  basePrice: number,
  baseSku: string,
): CatalogVariant[] {
  const validGroups = options.filter(
    (g) => g.name.trim().length > 0 && g.values.length > 0,
  );
  if (validGroups.length === 0) return [];

  let combos: Record<string, string>[] = [{}];
  for (const group of validGroups) {
    const next: Record<string, string>[] = [];
    for (const combo of combos) {
      for (const val of group.values) {
        next.push({ ...combo, [group.name.trim()]: val });
      }
    }
    combos = next;
  }

  const existingByKey = new Map<string, CatalogVariant>();
  for (const v of existing) {
    const key = Object.entries(v.combination)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([k, val]) => `${k}=${val}`)
      .join('|');
    existingByKey.set(key, v);
  }

  return combos.slice(0, 60).map((combo, idx) => {
    const key = Object.entries(combo)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([k, val]) => `${k}=${val}`)
      .join('|');
    const prev = existingByKey.get(key);
    const title = Object.values(combo).join(' / ');
    if (prev) {
      return { ...prev, title, combination: combo };
    }
    const cleanBase = (baseSku || 'MLK').replace(/\s+/g, '').toUpperCase();
    return {
      id: `var-${Date.now()}-${idx}`,
      title,
      combination: combo,
      price: basePrice > 0 ? basePrice : 0,
      sku: `${cleanBase}-V${idx + 1}`,
      stock: 5,
    };
  });
}

export function ItemEditorDrawer({
  item,
  onClose,
  onSaved,
}: ItemEditorDrawerProps) {
  const isEditing = Boolean(item);
  const [activeTab, setActiveTab] = useState<EditorTab>('basic');
  const [saving, setSaving] = useState(false);
  const [uploadingMedia, setUploadingMedia] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Basic Details
  const [title, setTitle] = useState(item?.title ?? '');
  const [sku, setSku] = useState(item?.sku ?? generateRandomSku());
  const [category, setCategory] = useState(item?.category ?? PRESET_CATEGORIES[0]);
  const [tags, setTags] = useState<string[]>(item?.tags ?? []);
  const [tagDraft, setTagDraft] = useState('');
  const [brand, setBrand] = useState(item?.brand ?? 'מלכה');
  const [status, setStatus] = useState<CatalogItemStatus>(item?.status ?? 'active');
  const [description, setDescription] = useState(item?.description ?? '');

  // Media Gallery
  const [media, setMedia] = useState<CatalogMediaItem[]>(item?.media ?? []);
  const [mediaUrlInput, setMediaUrlInput] = useState('');
  const [mediaUrlType, setMediaUrlType] = useState<'image' | 'video'>('image');

  // Pricing & Tax
  const [price, setPrice] = useState<string>(item ? String(item.price) : '');
  const [compareAtPrice, setCompareAtPrice] = useState<string>(
    item?.compareAtPrice != null ? String(item.compareAtPrice) : '',
  );
  const [costPerItem, setCostPerItem] = useState<string>(
    item ? String(item.costPerItem) : '0',
  );
  const [taxable, setTaxable] = useState<boolean>(item?.taxable ?? true);

  // Inventory & Shipping
  const [stock, setStock] = useState<number>(item?.stock ?? 10);
  const [lowStockThreshold, setLowStockThreshold] = useState<number>(
    item?.lowStockThreshold ?? 3,
  );
  const [trackQuantity, setTrackQuantity] = useState<boolean>(
    item?.trackQuantity ?? true,
  );
  const [allowBackorders, setAllowBackorders] = useState<boolean>(
    item?.allowBackorders ?? false,
  );
  const [weightKg, setWeightKg] = useState(item?.weightKg ?? '');
  const [lengthCm, setLengthCm] = useState(item?.lengthCm ?? '');
  const [widthCm, setWidthCm] = useState(item?.widthCm ?? '');
  const [heightCm, setHeightCm] = useState(item?.heightCm ?? '');

  // Variants Matrix
  const [options, setOptions] = useState<VariantOptionGroup[]>(item?.options ?? []);
  const [variants, setVariants] = useState<CatalogVariant[]>(item?.variants ?? []);
  const [optionValueDrafts, setOptionValueDrafts] = useState<Record<number, string>>(
    {},
  );

  // Pricing calculations
  const parsedPrice = Number(price) || 0;
  const parsedCompareAt = compareAtPrice.trim() ? Number(compareAtPrice) : null;
  const parsedCost = Number(costPerItem) || 0;
  const netProfit = parsedPrice - parsedCost;
  const profitMarginPct =
    parsedPrice > 0 ? Math.round((netProfit / parsedPrice) * 1000) / 10 : 0;
  const discountPct =
    parsedCompareAt && parsedCompareAt > parsedPrice && parsedPrice > 0
      ? Math.round(((parsedCompareAt - parsedPrice) / parsedCompareAt) * 100)
      : null;

  const totalVariantsStock = useMemo(
    () => variants.reduce((sum, v) => sum + (Number(v.stock) || 0), 0),
    [variants],
  );

  const addTag = () => {
    const clean = tagDraft.trim();
    if (!clean) return;
    if (!tags.includes(clean) && tags.length < 20) {
      setTags((prev) => [...prev, clean]);
    }
    setTagDraft('');
  };

  const handleTagKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      addTag();
    }
  };

  const processFiles = async (files: FileList | File[]) => {
    const list = Array.from(files);
    if (list.length === 0) return;
    setUploadingMedia(true);
    setError(null);
    try {
      const additions: CatalogMediaItem[] = [];
      for (const file of list) {
        const isVideo = file.type.toLowerCase().startsWith('video/');
        if (isVideo) {
          const url = await uploadAdminVideo(file);
          additions.push({
            id: `med-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            url,
            mediaType: 'video',
            alt: file.name.replace(/\.[^.]+$/, ''),
            isPrimary: false,
          });
        } else {
          const compressed = await compressImageToWebp(file);
          additions.push({
            id: `med-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            url: compressed,
            mediaType: 'image',
            alt: file.name.replace(/\.[^.]+$/, ''),
            isPrimary: false,
          });
        }
      }
      setMedia((prev) => {
        const merged = [...prev, ...additions];
        if (merged.length > 0 && !merged.some((m) => m.isPrimary)) {
          merged[0] = { ...merged[0], isPrimary: true };
        }
        return merged;
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'העלאת הקובץ נכשלה.');
    } finally {
      setUploadingMedia(false);
    }
  };

  const handleFileInput = async (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      await processFiles(e.target.files);
      e.target.value = '';
    }
  };

  const handleDrop = async (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragOver(false);
    if (e.dataTransfer.files?.length) {
      await processFiles(e.dataTransfer.files);
    }
  };

  const handleAddMediaUrl = () => {
    const trimmed = mediaUrlInput.trim();
    if (!trimmed) return;
    if (
      trimmed.toLowerCase().startsWith('javascript:') ||
      trimmed.toLowerCase().startsWith('data:image/svg+xml')
    ) {
      setError('כתובת זו אסורה מטעמי אבטחה.');
      return;
    }
    setMedia((prev) => {
      const next: CatalogMediaItem[] = [
        ...prev,
        {
          id: `med-${Date.now()}`,
          url: trimmed,
          mediaType: mediaUrlType,
          alt: title.trim() || 'תמונת מוצר',
          isPrimary: prev.length === 0,
        },
      ];
      return next;
    });
    setMediaUrlInput('');
    setError(null);
  };

  const syncVariantsForOptions = (nextOptions: VariantOptionGroup[]) => {
    setOptions(nextOptions);
    setVariants((prev) =>
      buildVariantsMatrix(nextOptions, prev, parsedPrice, sku),
    );
  };

  const addOptionGroup = (presetName = '') => {
    if (options.length >= 4) return;
    const defaultName =
      presetName ||
      OPTION_PRESETS.find((p) => !options.some((o) => o.name === p)) ||
      `אפשרות ${options.length + 1}`;
    syncVariantsForOptions([...options, { name: defaultName, values: [] }]);
  };

  const updateOptionName = (idx: number, nextName: string) => {
    const next = options.map((g, i) => (i === idx ? { ...g, name: nextName } : g));
    syncVariantsForOptions(next);
  };

  const addOptionValue = (idx: number) => {
    const val = (optionValueDrafts[idx] ?? '').trim();
    if (!val) return;
    const group = options[idx];
    if (!group || group.values.includes(val)) {
      setOptionValueDrafts((prev) => ({ ...prev, [idx]: '' }));
      return;
    }
    const next = options.map((g, i) =>
      i === idx ? { ...g, values: [...g.values, val] } : g,
    );
    setOptionValueDrafts((prev) => ({ ...prev, [idx]: '' }));
    syncVariantsForOptions(next);
  };

  const removeOptionValue = (groupIdx: number, val: string) => {
    const next = options.map((g, i) =>
      i === groupIdx ? { ...g, values: g.values.filter((v) => v !== val) } : g,
    );
    syncVariantsForOptions(next);
  };

  const removeOptionGroup = (idx: number) => {
    const next = options.filter((_, i) => i !== idx);
    syncVariantsForOptions(next);
  };

  const updateVariantField = (
    variantId: string,
    field: 'price' | 'sku' | 'stock',
    value: string,
  ) => {
    setVariants((prev) =>
      prev.map((v) => {
        if (v.id !== variantId) return v;
        if (field === 'sku') return { ...v, sku: value.toUpperCase() };
        const num = Math.max(0, Math.round(Number(value) || 0));
        return { ...v, [field]: num };
      }),
    );
  };

  const handleSave = async (targetStatus: CatalogItemStatus) => {
    setError(null);
    if (title.trim().length < 2) {
      setActiveTab('basic');
      setError('יש להזין שם מוצר (לפחות 2 תווים).');
      return;
    }
    if (sku.trim().length < 2) {
      setActiveTab('basic');
      setError('יש להזין מק״ט (SKU) תקין.');
      return;
    }
    if (!Number.isFinite(parsedPrice) || parsedPrice <= 0) {
      setActiveTab('pricing');
      setError('יש להזין מחיר רגיל חיובי (גדול מ-0).');
      return;
    }

    const effectiveStock = variants.length > 0 ? totalVariantsStock : stock;

    const payload = {
      title: title.trim(),
      sku: sku.trim().toUpperCase(),
      category: category.trim() || 'מסחטות הדרים',
      tags,
      brand: brand.trim() || 'מלכה',
      status: targetStatus,
      description: description.trim(),
      media,
      price: Math.round(parsedPrice),
      compareAtPrice:
        parsedCompareAt && parsedCompareAt > 0 ? Math.round(parsedCompareAt) : null,
      costPerItem: Math.max(0, Math.round(parsedCost)),
      taxable,
      stock: Math.max(0, Math.round(effectiveStock)),
      lowStockThreshold: Math.max(0, Math.round(lowStockThreshold)),
      trackQuantity,
      allowBackorders,
      weightKg: weightKg.trim(),
      lengthCm: lengthCm.trim(),
      widthCm: widthCm.trim(),
      heightCm: heightCm.trim(),
      options: options.filter((o) => o.name.trim() && o.values.length > 0),
      variants,
    };

    setSaving(true);
    try {
      const endpoint = isEditing
        ? `/api/admin/catalog/items/${item!.id}`
        : '/api/admin/catalog/items';
      const res = await adminFetch(endpoint, {
        method: isEditing ? 'PUT' : 'POST',
        body: JSON.stringify(payload),
      });
      const json = (await res.json().catch(() => null)) as {
        ok?: boolean;
        item?: CatalogItem;
        error?: string;
      } | null;

      if (!res.ok || !json?.ok || !json.item) {
        setError(json?.error || 'שמירת הפריט נכשלה.');
        return;
      }
      onSaved(json.item, !isEditing);
    } catch {
      setError('אירעה שגיאת תקשורת מול השרת.');
    } finally {
      setSaving(false);
    }
  };

  const TABS: { id: EditorTab; label: string; icon: typeof Tag }[] = [
    { id: 'basic', label: 'פרטים בסיסיים', icon: Tag },
    { id: 'media', label: `מדיה (${media.length})`, icon: ImageIcon },
    { id: 'pricing', label: 'תמחור ומס', icon: DollarSign },
    { id: 'inventory', label: 'מלאי ומשלוח', icon: Boxes },
    { id: 'variants', label: `וריאנטים (${variants.length})`, icon: Layers },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/45 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label={isEditing ? 'עריכת פריט במלאי' : 'הוספת פריט חדש למלאי'}
    >
      <div className="flex h-full w-full max-w-3xl flex-col bg-background shadow-2xl border-r border-border">
        {/* Drawer Header */}
        <div className="flex items-center justify-between gap-4 border-b border-border bg-card px-5 py-4 sm:px-6">
          <div className="min-w-0">
            <h2 className="font-editorial text-2xl font-bold text-foreground truncate">
              {isEditing ? `עריכת פריט: ${item?.title}` : 'הוספת פריט חדש למלאי'}
            </h2>
            <p className="text-xs text-muted-foreground">
              {isEditing
                ? `מק״ט נוכחי: ${item?.sku}`
                : 'הזינו את פרטי המוצר, התמחור, המלאי והווריאנטים לשמירה במסד הנתונים.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="סגירת עורך הפריט"
            className="rounded-lg border border-border bg-background p-2 text-muted-foreground hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Section Tabs */}
        <div className="flex items-center gap-1 overflow-x-auto border-b border-border bg-secondary/60 px-4 py-2">
          {TABS.map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-card text-foreground shadow-xs'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                <Icon className="h-3.5 w-3.5 text-[#E8742A]" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        {/* Validation Banner */}
        {error && (
          <div className="mx-5 mt-4 flex items-center gap-2 rounded-xl border border-destructive/30 bg-destructive/8 px-4 py-2.5 text-xs font-medium text-destructive">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-5 py-5 sm:px-6 space-y-6">
          {/* TAB 1: BASIC DETAILS */}
          {activeTab === 'basic' && (
            <div className="space-y-5">
              <div>
                <label
                  htmlFor="item-title"
                  className="block text-xs font-semibold text-foreground mb-1.5"
                >
                  שם המוצר *
                </label>
                <input
                  id="item-title"
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="לדוגמה: מסחטת הדרים המקצועית Citrus Squeezer"
                  className="w-full rounded-lg border border-border bg-card px-3.5 py-2.5 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="item-sku"
                    className="block text-xs font-semibold text-foreground mb-1.5"
                  >
                    מק״ט (SKU) *
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      id="item-sku"
                      type="text"
                      dir="ltr"
                      value={sku}
                      onChange={(e) => setSku(e.target.value.toUpperCase())}
                      placeholder="MLK-CS-1500"
                      className="flex-1 rounded-lg border border-border bg-card px-3.5 py-2.5 text-sm font-mono uppercase tabular-nums"
                    />
                    <button
                      type="button"
                      onClick={() => setSku(generateRandomSku('MLK'))}
                      className="inline-flex items-center gap-1 rounded-lg border border-border bg-secondary px-3 py-2.5 text-xs font-semibold text-foreground hover:bg-secondary/80 whitespace-nowrap"
                    >
                      <Sparkles className="h-3.5 w-3.5 text-[#E8742A]" />
                      <span>ייצור אוטומטי</span>
                    </button>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="item-brand"
                    className="block text-xs font-semibold text-foreground mb-1.5"
                  >
                    מותג / ספק
                  </label>
                  <input
                    id="item-brand"
                    type="text"
                    value={brand}
                    onChange={(e) => setBrand(e.target.value)}
                    placeholder="מלכה"
                    className="w-full rounded-lg border border-border bg-card px-3.5 py-2.5 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="item-category"
                    className="block text-xs font-semibold text-foreground mb-1.5"
                  >
                    קטגוריה
                  </label>
                  <select
                    id="item-category"
                    value={
                      PRESET_CATEGORIES.includes(category) ? category : '__custom'
                    }
                    onChange={(e) => {
                      if (e.target.value !== '__custom') {
                        setCategory(e.target.value);
                      }
                    }}
                    className="w-full rounded-lg border border-border bg-card px-3.5 py-2.5 text-sm"
                  >
                    {PRESET_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <span className="block text-xs font-semibold text-foreground mb-1.5">
                    סטטוס פריט
                  </span>
                  <div className="grid grid-cols-3 gap-1.5 rounded-lg border border-border bg-secondary/60 p-1">
                    {(
                      [
                        { id: 'active', label: 'פעיל' },
                        { id: 'draft', label: 'טיוטה' },
                        { id: 'archived', label: 'ארכיון' },
                      ] as const
                    ).map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => setStatus(s.id)}
                        className={`rounded-md py-1.5 text-xs font-semibold transition-colors ${
                          status === s.id
                            ? 'bg-card text-foreground shadow-xs'
                            : 'text-muted-foreground hover:text-foreground'
                        }`}
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Tags Selector */}
              <div>
                <label
                  htmlFor="item-tags"
                  className="block text-xs font-semibold text-foreground mb-1.5"
                >
                  תגיות (Tags)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    id="item-tags"
                    type="text"
                    value={tagDraft}
                    onChange={(e) => setTagDraft(e.target.value)}
                    onKeyDown={handleTagKeyDown}
                    placeholder="הקלידו תגית ולחצו Enter (למשל: מקצועי, תקן CE)"
                    className="flex-1 rounded-lg border border-border bg-card px-3.5 py-2 text-sm"
                  />
                  <button
                    type="button"
                    onClick={addTag}
                    className="rounded-lg border border-border bg-secondary px-3.5 py-2 text-xs font-semibold text-foreground hover:bg-secondary/80 whitespace-nowrap"
                  >
                    הוסף תגית
                  </button>
                </div>
                {tags.length > 0 && (
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {tags.map((t) => (
                      <span
                        key={t}
                        className="inline-flex items-center gap-1 rounded-md border border-border bg-card px-2.5 py-1 text-xs font-medium text-foreground"
                      >
                        <span>{t}</span>
                        <button
                          type="button"
                          onClick={() =>
                            setTags((prev) => prev.filter((itemTag) => itemTag !== t))
                          }
                          aria-label={`הסרת תגית ${t}`}
                          className="text-muted-foreground hover:text-destructive"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <label
                  htmlFor="item-desc"
                  className="block text-xs font-semibold text-foreground mb-1.5"
                >
                  תיאור המוצר
                </label>
                <textarea
                  id="item-desc"
                  rows={4}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="תארו את תכונות המוצר, החומרים, ההספק והיתרונות המרכזיים..."
                  className="w-full rounded-lg border border-border bg-card px-3.5 py-2.5 text-sm leading-relaxed"
                />
              </div>
            </div>
          )}

          {/* TAB 2: MEDIA GALLERY */}
          {activeTab === 'media' && (
            <div className="space-y-5">
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOver(true);
                }}
                onDragLeave={() => setDragOver(false)}
                onDrop={handleDrop}
                className={`rounded-2xl border-2 border-dashed p-6 text-center transition-colors ${
                  dragOver
                    ? 'border-[#E8742A] bg-[#E8742A]/8'
                    : 'border-border bg-card'
                }`}
              >
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-secondary text-[#E8742A]">
                  {uploadingMedia ? (
                    <Loader2 className="h-6 w-6 animate-spin" />
                  ) : (
                    <Upload className="h-6 w-6" />
                  )}
                </div>
                <p className="mt-3 text-sm font-semibold text-foreground">
                  גררו תמונות או סרטונים לכאן, או בחרו קבצים מהמחשב
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  תמונות נדחסות אוטומטית ל-WebP · סרטוני MP4 / WebM / MOV עד 25MB
                </p>
                <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-foreground px-4 py-2 text-xs font-semibold text-background hover:opacity-90 whitespace-nowrap">
                    <ImageIcon className="h-3.5 w-3.5" />
                    <span>העלאת תמונות</span>
                    <input
                      type="file"
                      multiple
                      accept="image/jpeg,image/png,image/webp"
                      disabled={uploadingMedia}
                      onChange={handleFileInput}
                      className="sr-only"
                    />
                  </label>
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#E8742A]/40 bg-[#E8742A]/10 px-4 py-2 text-xs font-semibold text-[#A94A11] hover:bg-[#E8742A]/15 whitespace-nowrap">
                    <Film className="h-3.5 w-3.5" />
                    <span>העלאת וידאו</span>
                    <input
                      type="file"
                      accept="video/mp4,video/webm,video/quicktime"
                      disabled={uploadingMedia}
                      onChange={handleFileInput}
                      className="sr-only"
                    />
                  </label>
                </div>
              </div>

              {/* Add by URL */}
              <div className="rounded-xl border border-border bg-card p-4 space-y-2.5">
                <div className="text-xs font-semibold text-foreground">
                  או הוספה לפי כתובת URL
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    aria-label="סוג מדיה"
                    value={mediaUrlType}
                    onChange={(e) =>
                      setMediaUrlType(e.target.value as 'image' | 'video')
                    }
                    className="rounded-lg border border-border bg-background px-3 py-2 text-xs font-medium"
                  >
                    <option value="image">תמונה</option>
                    <option value="video">וידאו</option>
                  </select>
                  <input
                    type="text"
                    dir="ltr"
                    value={mediaUrlInput}
                    onChange={(e) => setMediaUrlInput(e.target.value)}
                    placeholder="https://... או /src/assets/images/..."
                    className="flex-1 min-w-[200px] rounded-lg border border-border bg-background px-3 py-2 text-xs text-right"
                  />
                  <button
                    type="button"
                    onClick={handleAddMediaUrl}
                    className="rounded-lg border border-border bg-secondary px-3.5 py-2 text-xs font-semibold text-foreground hover:bg-secondary/80 whitespace-nowrap"
                  >
                    הוסף
                  </button>
                </div>
              </div>

              {/* Thumbnails Grid */}
              {media.length === 0 ? (
                <div className="rounded-xl border border-border/70 bg-card/50 p-6 text-center text-xs text-muted-foreground">
                  עדיין לא נוספו תמונות או סרטונים לפריט זה.
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {media.map((m) => (
                    <div
                      key={m.id}
                      className={`rounded-xl border bg-card p-3 space-y-2.5 ${
                        m.isPrimary ? 'border-[#E8742A] ring-1 ring-[#E8742A]/30' : 'border-border'
                      }`}
                    >
                      <div className="relative aspect-[4/3] overflow-hidden rounded-lg bg-secondary">
                        {m.mediaType === 'video' ? (
                          <video
                            src={m.url}
                            muted
                            playsInline
                            controls
                            className="h-full w-full object-cover bg-black"
                          />
                        ) : (
                          <SafeImage
                            src={m.url}
                            alt={m.alt || 'תצוגה מקדימה'}
                            className="h-full w-full object-cover"
                          />
                        )}
                        {m.isPrimary && (
                          <span className="absolute top-2 right-2 inline-flex items-center gap-1 rounded-md bg-[#E8742A] px-2 py-0.5 text-[11px] font-semibold text-white">
                            <Star className="h-3 w-3 fill-current" />
                            <span>תמונה ראשית</span>
                          </span>
                        )}
                      </div>

                      <div>
                        <label className="block text-[11px] font-medium text-muted-foreground mb-1">
                          טקסט חלופי (Alt Text)
                        </label>
                        <input
                          type="text"
                          value={m.alt}
                          onChange={(e) =>
                            setMedia((prev) =>
                              prev.map((x) =>
                                x.id === m.id ? { ...x, alt: e.target.value } : x,
                              ),
                            )
                          }
                          placeholder="תיאור קצר לנגישות ו-SEO"
                          className="w-full rounded-md border border-border bg-background px-2.5 py-1.5 text-xs"
                        />
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-1">
                        <button
                          type="button"
                          disabled={m.isPrimary}
                          onClick={() =>
                            setMedia((prev) =>
                              prev.map((x) => ({
                                ...x,
                                isPrimary: x.id === m.id,
                              })),
                            )
                          }
                          className="inline-flex items-center gap-1 rounded-md border border-border bg-background px-2.5 py-1 text-[11px] font-medium text-foreground hover:bg-secondary disabled:opacity-50"
                        >
                          <Star className="h-3 w-3 text-[#E8742A]" />
                          <span>{m.isPrimary ? 'מוגדרת כראשית' : 'הגדר כראשית'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setMedia((prev) => {
                              const filtered = prev.filter((x) => x.id !== m.id);
                              if (
                                filtered.length > 0 &&
                                !filtered.some((x) => x.isPrimary)
                              ) {
                                filtered[0] = { ...filtered[0], isPrimary: true };
                              }
                              return filtered;
                            })
                          }
                          className="inline-flex items-center gap-1 rounded-md border border-destructive/30 px-2.5 py-1 text-[11px] font-medium text-destructive hover:bg-destructive/8"
                        >
                          <Trash2 className="h-3 w-3" />
                          <span>הסר</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 3: PRICING & TAX */}
          {activeTab === 'pricing' && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label
                    htmlFor="item-price"
                    className="block text-xs font-semibold text-foreground mb-1.5"
                  >
                    מחיר רגיל (₪) *
                  </label>
                  <input
                    id="item-price"
                    type="number"
                    min={1}
                    max={999999}
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    placeholder="1999"
                    className="w-full rounded-lg border border-border bg-card px-3.5 py-2.5 text-sm font-semibold tabular-nums"
                  />
                </div>

                <div>
                  <label
                    htmlFor="item-compare-price"
                    className="block text-xs font-semibold text-foreground mb-1.5"
                  >
                    מחיר לפני הנחה (Compare-at ₪)
                  </label>
                  <input
                    id="item-compare-price"
                    type="number"
                    min={0}
                    max={999999}
                    value={compareAtPrice}
                    onChange={(e) => setCompareAtPrice(e.target.value)}
                    placeholder="2290"
                    className="w-full rounded-lg border border-border bg-card px-3.5 py-2.5 text-sm tabular-nums"
                  />
                </div>

                <div>
                  <label
                    htmlFor="item-cost"
                    className="block text-xs font-semibold text-foreground mb-1.5"
                  >
                    עלות ליחידה (₪)
                  </label>
                  <input
                    id="item-cost"
                    type="number"
                    min={0}
                    max={999999}
                    value={costPerItem}
                    onChange={(e) => setCostPerItem(e.target.value)}
                    placeholder="1120"
                    className="w-full rounded-lg border border-border bg-card px-3.5 py-2.5 text-sm tabular-nums"
                  />
                </div>
              </div>

              {/* Automatic Profit & Margin Calculator */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 rounded-2xl border border-border bg-card p-5">
                <div>
                  <div className="text-xs text-muted-foreground">רווח נקי ליחידה</div>
                  <div
                    className={`mt-1 font-editorial text-2xl font-bold tabular-nums ${
                      netProfit >= 0 ? 'text-emerald-800' : 'text-destructive'
                    }`}
                  >
                    {formatILS(netProfit)}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-muted-foreground">
                    שיעור רווחיות (Margin)
                  </div>
                  <div
                    className={`mt-1 font-editorial text-2xl font-bold tabular-nums ${
                      profitMarginPct >= 25
                        ? 'text-emerald-800'
                        : profitMarginPct > 0
                          ? 'text-[#C85E1B]'
                          : 'text-destructive'
                    }`}
                  >
                    {profitMarginPct}%
                  </div>
                </div>
                <div>
                  <div className="text-xs text-muted-foreground">הנחה מוצגת ללקוח</div>
                  <div className="mt-1 font-editorial text-2xl font-bold tabular-nums text-foreground">
                    {discountPct !== null ? `${discountPct}%-` : 'ללא הנחה'}
                  </div>
                </div>
              </div>

              <label className="flex items-center justify-between gap-4 rounded-xl border border-border bg-card p-4 cursor-pointer">
                <div>
                  <div className="text-sm font-semibold text-foreground">
                    פריט חייב במס / מע״מ (18%)
                  </div>
                  <div className="text-xs text-muted-foreground">
                    המחיר כולל מע״מ ומופיע כפריט חייב בחשבונית המס.
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={taxable}
                  onChange={(e) => setTaxable(e.target.checked)}
                  className="h-5 w-5 accent-[#E8742A]"
                />
              </label>
            </div>
          )}

          {/* TAB 4: INVENTORY & SHIPPING */}
          {activeTab === 'inventory' && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="rounded-xl border border-border bg-card p-4 space-y-2.5">
                  <label className="block text-xs font-semibold text-foreground">
                    כמות במלאי
                  </label>
                  {variants.length > 0 ? (
                    <div className="space-y-1">
                      <div className="font-editorial text-2xl font-bold tabular-nums text-foreground">
                        {totalVariantsStock} יחידות
                      </div>
                      <p className="text-xs text-muted-foreground">
                        מחושב אוטומטית מסך המלאי של {variants.length} הווריאנטים.
                      </p>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setStock((s) => Math.max(0, s - 1))}
                        aria-label="הפחת יחידה"
                        className="rounded-lg border border-border bg-background p-2 hover:bg-secondary"
                      >
                        <Minus className="h-4 w-4" />
                      </button>
                      <input
                        type="number"
                        min={0}
                        max={99999}
                        value={stock}
                        onChange={(e) =>
                          setStock(Math.max(0, Math.round(Number(e.target.value) || 0)))
                        }
                        className="w-24 rounded-lg border border-border bg-background px-3 py-2 text-center text-sm font-bold tabular-nums"
                      />
                      <button
                        type="button"
                        onClick={() => setStock((s) => s + 1)}
                        aria-label="הוסף יחידה"
                        className="rounded-lg border border-border bg-background p-2 hover:bg-secondary"
                      >
                        <Plus className="h-4 w-4" />
                      </button>
                    </div>
                  )}
                </div>

                <div className="rounded-xl border border-border bg-card p-4 space-y-2.5">
                  <label
                    htmlFor="low-stock-threshold"
                    className="block text-xs font-semibold text-foreground"
                  >
                    סף התראת מלאי נמוך
                  </label>
                  <input
                    id="low-stock-threshold"
                    type="number"
                    min={0}
                    max={9999}
                    value={lowStockThreshold}
                    onChange={(e) =>
                      setLowStockThreshold(
                        Math.max(0, Math.round(Number(e.target.value) || 0)),
                      )
                    }
                    className="w-full rounded-lg border border-border bg-background px-3.5 py-2 text-sm tabular-nums"
                  />
                  <p className="text-[11px] text-muted-foreground">
                    כאשר המלאי יורד לסף זה תוצג התראה בטבלת המלאי.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="flex items-center justify-between gap-3 rounded-xl border border-border bg-card p-4 cursor-pointer">
                  <div>
                    <div className="text-xs font-semibold text-foreground">
                      מעקב כמויות מלאי (Track Quantity)
                    </div>
                    <div className="text-[11px] text-muted-foreground">
                      הפחתת מלאי אוטומטית בכל רכישה.
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={trackQuantity}
                    onChange={(e) => setTrackQuantity(e.target.checked)}
                    className="h-4 w-4 accent-[#E8742A]"
                  />
                </label>

                <label className="flex items-center justify-between gap-3 rounded-xl border border-border bg-card p-4 cursor-pointer">
                  <div>
                    <div className="text-xs font-semibold text-foreground">
                      אפשר הזמנה גם כשאזל (Allow Backorders)
                    </div>
                    <div className="text-[11px] text-muted-foreground">
                      המשך קבלת הזמנות גם במלאי 0.
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={allowBackorders}
                    onChange={(e) => setAllowBackorders(e.target.checked)}
                    className="h-4 w-4 accent-[#E8742A]"
                  />
                </label>
              </div>

              {/* Weight & Dimensions */}
              <div className="rounded-xl border border-border bg-card p-4 space-y-3">
                <div className="text-xs font-semibold text-foreground">
                  משקל ומידות למשלוח
                </div>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <div>
                    <label className="block text-[11px] text-muted-foreground mb-1">
                      משקל (ק״ג)
                    </label>
                    <input
                      type="text"
                      dir="ltr"
                      value={weightKg}
                      onChange={(e) => setWeightKg(e.target.value)}
                      placeholder="6.0"
                      className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm tabular-nums text-center"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-muted-foreground mb-1">
                      אורך L (ס״מ)
                    </label>
                    <input
                      type="text"
                      dir="ltr"
                      value={lengthCm}
                      onChange={(e) => setLengthCm(e.target.value)}
                      placeholder="36"
                      className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm tabular-nums text-center"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-muted-foreground mb-1">
                      רוחב W (ס״מ)
                    </label>
                    <input
                      type="text"
                      dir="ltr"
                      value={widthCm}
                      onChange={(e) => setWidthCm(e.target.value)}
                      placeholder="20"
                      className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm tabular-nums text-center"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-muted-foreground mb-1">
                      גובה H (ס״מ)
                    </label>
                    <input
                      type="text"
                      dir="ltr"
                      value={heightCm}
                      onChange={(e) => setHeightCm(e.target.value)}
                      placeholder="26"
                      className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm tabular-nums text-center"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 5: VARIANTS MATRIX */}
          {activeTab === 'variants' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-foreground">
                    סוגי אפשרויות (Options)
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    הוסיפו צבע, גודל או חומר כדי ליצור אוטומטית טבלת צירופים עם מחיר,
                    מק״ט ומלאי לכל וריאנט.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={options.length >= 4}
                  onClick={() => addOptionGroup()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-foreground px-3.5 py-2 text-xs font-semibold text-background hover:opacity-90 disabled:opacity-40 whitespace-nowrap"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>הוסף סוג אפשרות</span>
                </button>
              </div>

              {options.length === 0 ? (
                <div className="rounded-xl border border-dashed border-border bg-card p-6 text-center space-y-3">
                  <p className="text-xs text-muted-foreground">
                    לפריט זה אין עדיין וריאנטים. ניתן להתחיל באפשרות מהירה:
                  </p>
                  <div className="flex flex-wrap justify-center gap-2">
                    {OPTION_PRESETS.map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => addOptionGroup(preset)}
                        className="rounded-lg border border-border bg-background px-3 py-1.5 text-xs font-medium text-foreground hover:bg-secondary"
                      >
                        + {preset}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  {options.map((group, idx) => (
                    <div
                      key={idx}
                      className="rounded-xl border border-border bg-card p-4 space-y-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <input
                          type="text"
                          value={group.name}
                          onChange={(e) => updateOptionName(idx, e.target.value)}
                          placeholder="שם האפשרות (למשל: צבע)"
                          className="w-48 rounded-lg border border-border bg-background px-3 py-1.5 text-xs font-semibold"
                        />
                        <button
                          type="button"
                          onClick={() => removeOptionGroup(idx)}
                          className="inline-flex items-center gap-1 text-xs text-destructive hover:underline"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>הסר אפשרות</span>
                        </button>
                      </div>

                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={optionValueDrafts[idx] ?? ''}
                          onChange={(e) =>
                            setOptionValueDrafts((prev) => ({
                              ...prev,
                              [idx]: e.target.value,
                            }))
                          }
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ',') {
                              e.preventDefault();
                              addOptionValue(idx);
                            }
                          }}
                          placeholder={`הוסיפו ערך ל${group.name || 'אפשרות'} ולחצו Enter (למשל: כתום, ירוק)`}
                          className="flex-1 rounded-lg border border-border bg-background px-3 py-1.5 text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => addOptionValue(idx)}
                          className="rounded-lg border border-border bg-secondary px-3 py-1.5 text-xs font-semibold hover:bg-secondary/80 whitespace-nowrap"
                        >
                          הוסף ערך
                        </button>
                      </div>

                      {group.values.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {group.values.map((val) => (
                            <span
                              key={val}
                              className="inline-flex items-center gap-1 rounded-md border border-[#E8742A]/35 bg-[#E8742A]/10 px-2.5 py-1 text-xs font-medium text-[#A94A11]"
                            >
                              <span>{val}</span>
                              <button
                                type="button"
                                onClick={() => removeOptionValue(idx, val)}
                                aria-label={`הסרת ${val}`}
                                className="hover:text-destructive"
                              >
                                <X className="h-3 w-3" />
                              </button>
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {/* Generated Variants Table */}
              {variants.length > 0 && (
                <div className="overflow-x-auto rounded-xl border border-border bg-card">
                  <table className="w-full text-right text-xs">
                    <thead className="border-b border-border bg-secondary/60 text-muted-foreground">
                      <tr>
                        <th className="px-3.5 py-2.5 font-semibold">צירוף וריאנט</th>
                        <th className="px-3 py-2.5 font-semibold">מחיר (₪)</th>
                        <th className="px-3 py-2.5 font-semibold">מק״ט (SKU)</th>
                        <th className="px-3 py-2.5 font-semibold">מלאי</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/70">
                      {variants.map((v) => (
                        <tr key={v.id}>
                          <td className="px-3.5 py-2.5 font-semibold text-foreground whitespace-nowrap">
                            {v.title}
                          </td>
                          <td className="px-3 py-2">
                            <input
                              type="number"
                              min={0}
                              max={999999}
                              value={v.price}
                              onChange={(e) =>
                                updateVariantField(v.id, 'price', e.target.value)
                              }
                              className="w-24 rounded-md border border-border bg-background px-2 py-1 text-xs tabular-nums"
                            />
                          </td>
                          <td className="px-3 py-2">
                            <input
                              type="text"
                              dir="ltr"
                              value={v.sku}
                              onChange={(e) =>
                                updateVariantField(v.id, 'sku', e.target.value)
                              }
                              className="w-36 rounded-md border border-border bg-background px-2 py-1 text-xs font-mono uppercase"
                            />
                          </td>
                          <td className="px-3 py-2">
                            <input
                              type="number"
                              min={0}
                              max={99999}
                              value={v.stock}
                              onChange={(e) =>
                                updateVariantField(v.id, 'stock', e.target.value)
                              }
                              className="w-20 rounded-md border border-border bg-background px-2 py-1 text-xs tabular-nums text-center"
                            />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Sticky Footer Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-card px-5 py-4 sm:px-6">
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            className="rounded-lg border border-border bg-background px-4 py-2.5 text-xs font-semibold text-foreground hover:bg-secondary disabled:opacity-50 whitespace-nowrap"
          >
            ביטול
          </button>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={saving}
              onClick={() => handleSave('draft')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-secondary px-4 py-2.5 text-xs font-semibold text-foreground hover:bg-secondary/80 disabled:opacity-50 whitespace-nowrap"
            >
              {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>שמירה כטיוטה</span>
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => handleSave('active')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#E8742A] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#d5651e] disabled:opacity-50 whitespace-nowrap"
            >
              {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>שמירה ופרסום פריט</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
