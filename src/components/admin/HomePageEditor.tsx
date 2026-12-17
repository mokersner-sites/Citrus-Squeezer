import { useMemo, useRef, useState, type ChangeEvent } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  Check,
  ExternalLink,
  Eye,
  EyeOff,
  Film,
  HelpCircle,
  LayoutTemplate,
  Link2,
  Loader2,
  Monitor,
  Pencil,
  Plus,
  Redo2,
  RotateCcw,
  Save,
  Smartphone,
  Sparkles,
  Star,
  Tablet,
  Trash2,
  Undo2,
  Upload,
  Video,
  VolumeX,
} from 'lucide-react';
import { adminFetch } from '../../lib/admin-client.ts';
import {
  ASSET_IMAGES,
  DEFAULT_HOME_PAGE_CONFIG,
  PRODUCT_COLORS,
  formatILS,
  type AdminInventoryItem,
  type GalleryImagePublic,
  type HomePageConfig,
  type HomeVideoAspectRatio,
  type HomeVideoItem,
  type ProductColor,
  type StorePublicSettings,
} from '../../shared/types.ts';
import { parseVideoSource } from '../ChromelessVideo.tsx';
import { DetailsSection } from '../DetailsSection.tsx';
import { FaqSection, SiteFooter } from '../FaqAndFooter.tsx';
import { Hero } from '../Hero.tsx';
import { QuietSection } from '../QuietSection.tsx';
import { ReviewsSection } from '../ReviewsSection.tsx';
import { SiteHeader } from '../SiteHeader.tsx';
import { VideoHeroSection } from '../VideoHeroSection.tsx';
import { VideoShowcaseSection } from '../VideoShowcaseSection.tsx';
import { VideoHeroSidebarControls } from './VideoHeroSidebarControls.tsx';

type EditorPanelTab =
  | 'layout'
  | 'hero'
  | 'video'
  | 'details'
  | 'quiet'
  | 'reviews'
  | 'faq';
type ViewportMode = 'desktop' | 'tablet' | 'mobile';

interface HomeEditorDraft {
  homePage: HomePageConfig;
  settings: {
    brandName: string;
    heroEyebrow: string;
    heroTitle: string;
    heroSubtitle: string;
    price: number;
    quietBadge: string;
    quietTitle: string;
    quietText: string;
    footerText: string;
  };
}

interface HomePageEditorProps {
  initialHomePage: HomePageConfig;
  initialSettings: StorePublicSettings;
  gallery: GalleryImagePublic[];
  inventory: AdminInventoryItem[];
  onSaved: (nextHomePage: HomePageConfig) => Promise<void> | void;
  onNavigate?: (path: string) => void;
}

const ANNOUNCEMENT_COLORS = ['#231d19', '#E8742A', '#2E7A3C', '#7A4E2D', '#1E293B'];

function buildInitialDraft(
  homePage: HomePageConfig,
  settings: StorePublicSettings,
): HomeEditorDraft {
  return {
    homePage: {
      ...DEFAULT_HOME_PAGE_CONFIG,
      ...homePage,
      sections: homePage.sections.map((s) => ({ ...s })),
      heroVideoConfig: {
        ...DEFAULT_HOME_PAGE_CONFIG.heroVideoConfig,
        ...homePage.heroVideoConfig,
      },
      features: homePage.features.map((f) => ({ ...f })),
      videos: Array.isArray(homePage.videos)
        ? homePage.videos.map((v) => ({ ...v }))
        : [],
      reviews: (homePage.reviews && homePage.reviews.length > 0
        ? homePage.reviews
        : DEFAULT_HOME_PAGE_CONFIG.reviews
      ).map((r) => ({ ...r })),
      faqs: homePage.faqs.map((f) => ({ ...f })),
    },
    settings: {
      brandName: settings.brandName,
      heroEyebrow: settings.heroEyebrow,
      heroTitle: settings.heroTitle,
      heroSubtitle: settings.heroSubtitle,
      price: settings.price,
      quietBadge: settings.quietBadge,
      quietTitle: settings.quietTitle,
      quietText: settings.quietText,
      footerText: settings.footerText,
    },
  };
}

export function HomePageEditor({
  initialHomePage,
  initialSettings,
  gallery,
  inventory,
  onSaved,
  onNavigate,
}: HomePageEditorProps) {
  const [history, setHistory] = useState<HomeEditorDraft[]>(() => [
    buildInitialDraft(initialHomePage, initialSettings),
  ]);
  const [historyIndex, setHistoryIndex] = useState(0);
  const [panelTab, setPanelTab] = useState<EditorPanelTab>('layout');
  const [viewport, setViewport] = useState<ViewportMode>('desktop');
  const [canvasMode, setCanvasMode] = useState<'edit' | 'preview'>('edit');
  const [previewColor, setPreviewColor] = useState<ProductColor>('orange');
  const [saving, setSaving] = useState(false);
  const [uploadingVideo, setUploadingVideo] = useState(false);
  const [uploadingSectionVideo, setUploadingSectionVideo] = useState(false);
  const [uploadTargetVideoId, setUploadTargetVideoId] = useState<string | null>(
    null,
  );
  const [newVideoUrl, setNewVideoUrl] = useState('');
  const [newVideoTitle, setNewVideoTitle] = useState('');
  const [newVideoCaption, setNewVideoCaption] = useState('');
  const [newVideoAspect, setNewVideoAspect] =
    useState<HomeVideoAspectRatio>('16:9');
  const [newVideoAutoplay, setNewVideoAutoplay] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const videoFileInputRef = useRef<HTMLInputElement | null>(null);
  const sectionVideoFileInputRef = useRef<HTMLInputElement | null>(null);

  const draft = history[historyIndex];
  const canUndo = historyIndex > 0;
  const canRedo = historyIndex < history.length - 1;

  const commitDraft = (updater: (prev: HomeEditorDraft) => HomeEditorDraft) => {
    setError(null);
    setSavedMsg(null);
    setHistory((prevHistory) => {
      const current = prevHistory[historyIndex];
      const next = updater(current);
      const sliced = prevHistory.slice(0, historyIndex + 1);
      const appended = [...sliced, next].slice(-35);
      setHistoryIndex(appended.length - 1);
      return appended;
    });
  };

  const updateHomePage = (
    updater: (prev: HomePageConfig) => HomePageConfig,
  ) => {
    commitDraft((prev) => ({
      ...prev,
      homePage: updater(prev.homePage),
    }));
  };

  const updateSettings = (patch: Partial<HomeEditorDraft['settings']>) => {
    commitDraft((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...patch },
    }));
  };

  const handleUndo = () => {
    if (!canUndo) return;
    setHistoryIndex((i) => Math.max(0, i - 1));
  };

  const handleRedo = () => {
    if (!canRedo) return;
    setHistoryIndex((i) => Math.min(history.length - 1, i + 1));
  };

  const handleResetDefaults = () => {
    commitDraft((prev) => ({
      ...prev,
      homePage: {
        ...DEFAULT_HOME_PAGE_CONFIG,
        sections: DEFAULT_HOME_PAGE_CONFIG.sections.map((s) => ({ ...s })),
        heroVideoConfig: {
          ...DEFAULT_HOME_PAGE_CONFIG.heroVideoConfig,
          headline: prev.settings.heroTitle,
          subheadline: prev.settings.heroSubtitle,
        },
        features: DEFAULT_HOME_PAGE_CONFIG.features.map((f) => ({ ...f })),
        videos: DEFAULT_HOME_PAGE_CONFIG.videos.map((v) => ({ ...v })),
        reviews: DEFAULT_HOME_PAGE_CONFIG.reviews.map((r) => ({ ...r })),
        faqs: DEFAULT_HOME_PAGE_CONFIG.faqs.map((f) => ({ ...f })),
      },
    }));
  };

  const moveSection = (index: number, direction: 'up' | 'down') => {
    const targetIdx = direction === 'up' ? index - 1 : index + 1;
    if (targetIdx < 0 || targetIdx >= draft.homePage.sections.length) return;
    updateHomePage((prev) => {
      const next = [...prev.sections];
      const tmp = next[index];
      next[index] = next[targetIdx];
      next[targetIdx] = tmp;
      return { ...prev, sections: next };
    });
  };

  const toggleSection = (id: string) => {
    updateHomePage((prev) => ({
      ...prev,
      sections: prev.sections.map((s) =>
        s.id === id ? { ...s, visible: !s.visible } : s,
      ),
    }));
  };

  const handleVideoFileSelected = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!['video/mp4', 'video/webm', 'video/quicktime'].includes(file.type)) {
      setError('ניתן להעלות קבצי MP4, WebM או MOV בלבד.');
      return;
    }
    if (file.size > 25 * 1024 * 1024) {
      setError('גודל קובץ הווידאו המקסימלי הוא 25MB.');
      return;
    }

    setError(null);
    setUploadingVideo(true);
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

      updateHomePage((prev) => ({
        ...prev,
        heroMode: 'video',
        heroVideoUrl: json.url!,
      }));
    } catch {
      setError('שגיאת תקשורת בעת העלאת קובץ הווידאו.');
    } finally {
      setUploadingVideo(false);
    }
  };

  const appendHomeVideo = (item: Omit<HomeVideoItem, 'id'>) => {
    const newItem: HomeVideoItem = {
      ...item,
      id: `vid-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
    };
    updateHomePage((prev) => ({
      ...prev,
      sections: prev.sections.map((s) =>
        s.id === 'video' ? { ...s, visible: true } : s,
      ),
      videos: [...prev.videos, newItem].slice(0, 12),
    }));
  };

  const handleAddVideoFromUrl = () => {
    const trimmed = newVideoUrl.trim();
    if (!trimmed) {
      setError('יש להדביק קישור לווידאו (YouTube / Shorts / Vimeo / MP4) או להעלות קובץ.');
      return;
    }
    const detected = parseVideoSource(trimmed);
    const inferredAspect: HomeVideoAspectRatio =
      detected.kind === 'youtube' && detected.isShort
        ? '9:16'
        : newVideoAspect;

    appendHomeVideo({
      url: trimmed,
      title: newVideoTitle.trim(),
      caption: newVideoCaption.trim(),
      posterUrl: '',
      aspectRatio: inferredAspect,
      autoplayLoop: true,
      showControls: false,
    });
    setNewVideoUrl('');
    setNewVideoTitle('');
    setNewVideoCaption('');
    setNewVideoAspect('16:9');
    setError(null);
  };

  const handleSectionVideoFileSelected = async (
    e: ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    const targetId = uploadTargetVideoId;
    setUploadTargetVideoId(null);
    e.target.value = '';
    if (!file) return;

    if (!['video/mp4', 'video/webm', 'video/quicktime'].includes(file.type)) {
      setError('ניתן להעלות קבצי MP4, WebM או MOV בלבד.');
      return;
    }
    if (file.size > 25 * 1024 * 1024) {
      setError('גודל קובץ הווידאו המקסימלי הוא 25MB.');
      return;
    }

    setError(null);
    setUploadingSectionVideo(true);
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

      if (targetId) {
        updateHomePage((prev) => ({
          ...prev,
          videos: prev.videos.map((v) =>
            v.id === targetId ? { ...v, url: json.url! } : v,
          ),
        }));
      } else {
        appendHomeVideo({
          url: json.url,
          title: newVideoTitle.trim() || file.name.replace(/\.[^.]+$/, ''),
          caption: newVideoCaption.trim(),
          posterUrl: '',
          aspectRatio: newVideoAspect,
          autoplayLoop: true,
          showControls: false,
        });
        setNewVideoTitle('');
        setNewVideoCaption('');
      }
    } catch {
      setError('שגיאת תקשורת בעת העלאת קובץ הווידאו.');
    } finally {
      setUploadingSectionVideo(false);
    }
  };

  const moveHomeVideo = (index: number, direction: 'up' | 'down') => {
    const targetIdx = direction === 'up' ? index - 1 : index + 1;
    if (targetIdx < 0 || targetIdx >= draft.homePage.videos.length) return;
    updateHomePage((prev) => {
      const next = [...prev.videos];
      const tmp = next[index];
      next[index] = next[targetIdx];
      next[targetIdx] = tmp;
      return { ...prev, videos: next };
    });
  };

  const handleSaveAndPublish = async () => {
    setError(null);
    setSavedMsg(null);
    setSaving(true);
    try {
      const res = await adminFetch('/api/admin/home-page', {
        method: 'PUT',
        body: JSON.stringify({
          homePage: draft.homePage,
          settings: draft.settings,
        }),
      });
      const json = (await res.json().catch(() => null)) as {
        ok?: boolean;
        homePage?: HomePageConfig;
        error?: string;
      } | null;

      if (!res.ok || !json?.ok || !json.homePage) {
        setError(json?.error || 'שמירת דף הבית נכשלה.');
        return;
      }

      setSavedMsg('דף הבית עודכן ופורסם בהצלחה בכתובת /');
      await onSaved(json.homePage);
    } catch {
      setError('אירעה שגיאת תקשורת מול השרת.');
    } finally {
      setSaving(false);
    }
  };

  const inventoryMap = useMemo<Record<ProductColor, number>>(() => {
    const map: Record<ProductColor, number> = {
      orange: 14,
      green: 9,
      wood: 6,
      silver: 11,
    };
    for (const item of inventory) {
      map[item.color] = item.stock;
    }
    return map;
  }, [inventory]);

  const previewSettings: StorePublicSettings = useMemo(
    () => ({
      ...initialSettings,
      ...draft.settings,
    }),
    [initialSettings, draft.settings],
  );

  const heroGalleryItem =
    gallery.find((g) => g.isHero) ?? gallery[0];
  const resolvedPreviewVideoUrl =
    draft.homePage.heroVideoUrl.trim() ||
    (heroGalleryItem?.mediaType === 'video' ? heroGalleryItem.url : '') ||
    gallery.find((g) => g.mediaType === 'video')?.url ||
    '';

  const shouldShowVideoHero =
    draft.homePage.heroMode === 'video'
      ? Boolean(resolvedPreviewVideoUrl)
      : draft.homePage.heroMode === 'gallery'
        ? false
        : heroGalleryItem?.mediaType === 'video';

  const galleryImagesOnly = useMemo(
    () => gallery.filter((g) => g.mediaType === 'image'),
    [gallery],
  );

  const galleryVideosOnly = useMemo(
    () => gallery.filter((g) => g.mediaType === 'video'),
    [gallery],
  );

  const videoSectionVisible = Boolean(
    draft.homePage.sections.find((s) => s.id === 'video')?.visible,
  );

  const viewportWidthClass =
    viewport === 'mobile'
      ? 'max-w-[390px]'
      : viewport === 'tablet'
        ? 'max-w-[768px]'
        : 'max-w-full';

  const PANEL_TABS: {
    id: EditorPanelTab;
    label: string;
    icon: typeof LayoutTemplate;
  }[] = [
    { id: 'layout', label: 'מבנה וכותרת', icon: LayoutTemplate },
    { id: 'hero', label: 'באנר הירו', icon: Film },
    { id: 'video', label: 'הוסף וידאו', icon: Video },
    { id: 'details', label: 'יתרונות', icon: Sparkles },
    { id: 'quiet', label: 'עבודה שקטה', icon: VolumeX },
    { id: 'reviews', label: 'ביקורות', icon: Star },
    { id: 'faq', label: 'שאלות ופוטר', icon: HelpCircle },
  ];

  return (
    <div className="rounded-2xl border border-border bg-card shadow-sm overflow-hidden flex flex-col">
      <input
        ref={videoFileInputRef}
        type="file"
        accept="video/mp4,video/webm,video/quicktime"
        onChange={handleVideoFileSelected}
        className="hidden"
      />
      <input
        ref={sectionVideoFileInputRef}
        type="file"
        accept="video/mp4,video/webm,video/quicktime"
        onChange={handleSectionVideoFileSelected}
        className="hidden"
      />

      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-[#f6f2ea]/85 px-4 sm:px-5 py-3.5">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="font-editorial text-xl font-bold text-foreground">
              עורך דף הבית (Home Page Editor)
            </h2>
            <span
              dir="ltr"
              className="rounded-md border border-border bg-card px-2 py-0.5 font-mono text-[11px] font-semibold text-muted-foreground"
            >
              /
            </span>
          </div>
          <p className="text-xs text-muted-foreground">
            עצבו, סדרו וערכו את כל חלקי דף הבית עם תצוגה מקדימה חיה ושמירה ישירה לחנות.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center rounded-lg border border-border bg-card p-0.5">
            <button
              type="button"
              onClick={handleUndo}
              disabled={!canUndo}
              title="בטל שינוי (Undo)"
              aria-label="בטל שינוי"
              className="rounded-md p-1.5 text-foreground hover:bg-secondary disabled:opacity-35"
            >
              <Undo2 className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={handleRedo}
              disabled={!canRedo}
              title="בצע שוב (Redo)"
              aria-label="בצע שוב"
              className="rounded-md p-1.5 text-foreground hover:bg-secondary disabled:opacity-35"
            >
              <Redo2 className="h-4 w-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={handleResetDefaults}
            className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-2 text-xs font-medium text-foreground hover:bg-secondary whitespace-nowrap"
          >
            <RotateCcw className="h-3.5 w-3.5 text-muted-foreground" />
            <span>איפוס ברירת מחדל</span>
          </button>

          <a
            href="/"
            onClick={(e) => {
              if (onNavigate) {
                e.preventDefault();
                onNavigate('/');
              }
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-2 text-xs font-semibold text-foreground hover:bg-secondary whitespace-nowrap"
          >
            <ExternalLink className="h-3.5 w-3.5 text-[#E8742A]" />
            <span>דף הבית החי</span>
          </a>

          <button
            type="button"
            disabled={saving}
            onClick={handleSaveAndPublish}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#E8742A] px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-[#d5651e] disabled:opacity-60 whitespace-nowrap"
          >
            {saving ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Save className="h-3.5 w-3.5" />
            )}
            <span>שמירה ופרסום לדף הבית</span>
          </button>
        </div>
      </div>

      {/* Status Banners */}
      {error && (
        <div className="mx-4 mt-3 flex items-center gap-2 rounded-xl border border-destructive/30 bg-destructive/8 px-3.5 py-2.5 text-xs font-medium text-destructive">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}
      {savedMsg && (
        <div className="mx-4 mt-3 flex items-center justify-between gap-2 rounded-xl border border-emerald-700/25 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-900">
          <div className="flex items-center gap-2">
            <Check className="h-4 w-4 shrink-0" />
            <span>{savedMsg}</span>
          </div>
          <a
            href="/"
            target="_blank"
            rel="noopener noreferrer"
            className="font-bold underline inline-flex items-center gap-1"
          >
            <span>פתיחה בלשונית חדשה</span>
            <ExternalLink className="h-3 w-3" />
          </a>
        </div>
      )}

      {/* Split Screen Workspace */}
      <div className="flex flex-col lg:flex-row min-h-[760px]">
        {/* Controls Sidebar */}
        <aside className="w-full lg:w-[390px] xl:w-[420px] shrink-0 border-b lg:border-b-0 lg:border-e border-border bg-card flex flex-col">
          {/* Sub-section Navigation */}
          <div className="grid grid-cols-3 sm:grid-cols-4 gap-1 border-b border-border bg-secondary/45 p-1.5">
            {PANEL_TABS.map((t) => {
              const Icon = t.icon;
              const active = panelTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setPanelTab(t.id)}
                  className={`flex flex-col items-center justify-center gap-1 rounded-lg px-1.5 py-2 text-[11px] font-semibold transition-colors ${
                    active
                      ? 'bg-card text-foreground shadow-xs border border-border/70'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  <Icon
                    className={`h-3.5 w-3.5 ${
                      active ? 'text-[#E8742A]' : 'text-muted-foreground'
                    }`}
                  />
                  <span className="truncate max-w-full">{t.label}</span>
                </button>
              );
            })}
          </div>

          <div className="flex-1 overflow-y-auto max-h-[780px] p-4 space-y-5">
            {/* TAB 1: LAYOUT, SECTIONS, ANNOUNCEMENT & HEADER */}
            {panelTab === 'layout' && (
              <>
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
                      סדר והצגת אזורי דף הבית
                    </h3>
                    <span className="text-[11px] text-muted-foreground tabular-nums">
                      {draft.homePage.sections.filter((s) => s.visible).length} /{' '}
                      {draft.homePage.sections.length} פעילים
                    </span>
                  </div>

                  <div className="space-y-2">
                    {draft.homePage.sections.map((sec, idx) => (
                      <div
                        key={sec.id}
                        className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 transition-colors ${
                          sec.visible
                            ? 'border-border bg-background'
                            : 'border-border/60 bg-secondary/40 opacity-65'
                        }`}
                      >
                        <span className="text-xs font-semibold text-foreground truncate">
                          {sec.label}
                        </span>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => moveSection(idx, 'up')}
                            aria-label={`הזז את ${sec.label} למעלה`}
                            className="rounded-md border border-border bg-card p-1 text-foreground hover:bg-secondary disabled:opacity-30"
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === draft.homePage.sections.length - 1}
                            onClick={() => moveSection(idx, 'down')}
                            aria-label={`הזז את ${sec.label} למטה`}
                            className="rounded-md border border-border bg-card p-1 text-foreground hover:bg-secondary disabled:opacity-30"
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleSection(sec.id)}
                            aria-label={
                              sec.visible
                                ? `הסתר את ${sec.label}`
                                : `הצג את ${sec.label}`
                            }
                            className={`rounded-md border p-1 ${
                              sec.visible
                                ? 'border-[#E8742A]/35 bg-[#E8742A]/10 text-[#C85E1B]'
                                : 'border-border bg-card text-muted-foreground'
                            }`}
                          >
                            {sec.visible ? (
                              <Eye className="h-3.5 w-3.5" />
                            ) : (
                              <EyeOff className="h-3.5 w-3.5" />
                            )}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Top Announcement Bar */}
                <div className="space-y-3 border-t border-border pt-4">
                  <label className="flex items-center justify-between gap-2 cursor-pointer">
                    <div>
                      <div className="text-xs font-bold text-foreground">
                        פס הודעה עליון (Announcement Bar)
                      </div>
                      <div className="text-[11px] text-muted-foreground">
                        באנר דק בראש דף הבית למבצעים או מידע על משלוחים
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={draft.homePage.announcementEnabled}
                      onChange={(e) =>
                        updateHomePage((prev) => ({
                          ...prev,
                          announcementEnabled: e.target.checked,
                        }))
                      }
                      className="h-4 w-4 accent-[#E8742A] shrink-0"
                    />
                  </label>

                  {draft.homePage.announcementEnabled && (
                    <div className="space-y-2.5 rounded-xl border border-border bg-background p-3">
                      <div>
                        <label className="block text-[11px] font-semibold mb-1">
                          טקסט ההודעה
                        </label>
                        <input
                          type="text"
                          value={draft.homePage.announcementText}
                          onChange={(e) =>
                            updateHomePage((prev) => ({
                              ...prev,
                              announcementText: e.target.value,
                            }))
                          }
                          className="w-full rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-semibold mb-1">
                          צבע רקע הפס
                        </label>
                        <div className="flex items-center gap-1.5">
                          {ANNOUNCEMENT_COLORS.map((hex) => (
                            <button
                              key={hex}
                              type="button"
                              onClick={() =>
                                updateHomePage((prev) => ({
                                  ...prev,
                                  announcementBg: hex,
                                }))
                              }
                              aria-label={`צבע ${hex}`}
                              className={`h-6 w-6 rounded-full border-2 ${
                                draft.homePage.announcementBg.toLowerCase() ===
                                hex.toLowerCase()
                                  ? 'border-foreground scale-105'
                                  : 'border-transparent'
                              }`}
                              style={{ backgroundColor: hex }}
                            />
                          ))}
                          <input
                            type="color"
                            aria-label="צבע רקע מותאם"
                            value={draft.homePage.announcementBg}
                            onChange={(e) =>
                              updateHomePage((prev) => ({
                                ...prev,
                                announcementBg: e.target.value,
                              }))
                            }
                            className="h-6 w-8 cursor-pointer rounded border border-border bg-card"
                          />
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Header Settings */}
                <div className="space-y-3 border-t border-border pt-4">
                  <h3 className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
                    כותרת עליונה ומיתוג (Header)
                  </h3>

                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <div>
                      <label className="block text-[11px] font-semibold mb-1">
                        שם מותג בכותרת
                      </label>
                      <input
                        type="text"
                        value={draft.settings.brandName}
                        onChange={(e) =>
                          updateSettings({ brandName: e.target.value })
                        }
                        className="w-full rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs font-semibold"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold mb-1">
                        מחיר מוצר ראשי (₪)
                      </label>
                      <input
                        type="number"
                        min={1}
                        value={draft.settings.price}
                        onChange={(e) =>
                          updateSettings({
                            price: Math.max(1, Number(e.target.value) || 1),
                          })
                        }
                        className="w-full rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs font-semibold tabular-nums"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold mb-1">
                      טקסט כפתור ההזמנה בכותרת העליונה
                    </label>
                    <input
                      type="text"
                      value={draft.homePage.headerCtaLabel}
                      onChange={(e) =>
                        updateHomePage((prev) => ({
                          ...prev,
                          headerCtaLabel: e.target.value,
                        }))
                      }
                      className="w-full rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs"
                    />
                  </div>

                  <label className="flex items-center justify-between gap-2 rounded-lg border border-border bg-background px-3 py-2 cursor-pointer">
                    <span className="text-xs font-semibold text-foreground">
                      הצג כפתור שיתוף בכותרת העליונה
                    </span>
                    <input
                      type="checkbox"
                      checked={draft.homePage.showShareButton}
                      onChange={(e) =>
                        updateHomePage((prev) => ({
                          ...prev,
                          showShareButton: e.target.checked,
                        }))
                      }
                      className="h-4 w-4 accent-[#E8742A]"
                    />
                  </label>
                </div>
              </>
            )}

            {/* TAB 2: HERO & VIDEO HERO */}
            {panelTab === 'hero' && (
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wide text-muted-foreground mb-2">
                    סגנון אזור הפתיחה (Hero Mode)
                  </label>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(
                      [
                        { id: 'auto', label: 'אוטומטי (גלריה)' },
                        { id: 'video', label: 'וידאו הירו מלא' },
                        { id: 'gallery', label: 'תמונות וצבעים' },
                      ] as const
                    ).map((opt) => {
                      const active = draft.homePage.heroMode === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() =>
                            updateHomePage((prev) => ({
                              ...prev,
                              heroMode: opt.id,
                            }))
                          }
                          className={`rounded-lg border px-2 py-2 text-[11px] font-semibold transition-colors ${
                            active
                              ? 'border-[#E8742A] bg-[#E8742A]/12 text-[#A94A11]'
                              : 'border-border bg-background text-foreground hover:bg-secondary/60'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Core Hero Copy */}
                <div className="space-y-2.5 rounded-xl border border-border bg-background p-3.5">
                  <div className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
                    כותרות דף הבית
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold mb-0.5">
                      שורת פתיחה (Eyebrow)
                    </label>
                    <input
                      type="text"
                      value={draft.settings.heroEyebrow}
                      onChange={(e) =>
                        updateSettings({ heroEyebrow: e.target.value })
                      }
                      className="w-full rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold mb-0.5">
                      כותרת ראשית (H1)
                    </label>
                    <input
                      type="text"
                      value={draft.settings.heroTitle}
                      onChange={(e) => {
                        const val = e.target.value;
                        commitDraft((prev) => ({
                          ...prev,
                          settings: { ...prev.settings, heroTitle: val },
                          homePage: {
                            ...prev.homePage,
                            heroVideoConfig: {
                              ...prev.homePage.heroVideoConfig,
                              headline: val,
                            },
                          },
                        }));
                      }}
                      className="w-full rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs font-semibold"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold mb-0.5">
                      תיאור פתיחה (Subtitle)
                    </label>
                    <textarea
                      rows={3}
                      value={draft.settings.heroSubtitle}
                      onChange={(e) => {
                        const val = e.target.value;
                        commitDraft((prev) => ({
                          ...prev,
                          settings: { ...prev.settings, heroSubtitle: val },
                          homePage: {
                            ...prev.homePage,
                            heroVideoConfig: {
                              ...prev.homePage.heroVideoConfig,
                              subheadline: val,
                            },
                          },
                        }));
                      }}
                      className="w-full rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs leading-relaxed"
                    />
                  </div>
                </div>

                {/* Video Hero Full Controls */}
                <div className="rounded-xl border border-border bg-background p-3.5">
                  <VideoHeroSidebarControls
                    compact={true}
                    videoUrl={draft.homePage.heroVideoUrl}
                    config={draft.homePage.heroVideoConfig}
                    uploadingVideo={uploadingVideo}
                    onChangeVideoUrl={(url) =>
                      updateHomePage((prev) => ({
                        ...prev,
                        heroVideoUrl: url,
                      }))
                    }
                    onTriggerUpload={() => videoFileInputRef.current?.click()}
                    onChangeConfig={(patch) =>
                      commitDraft((prev) => ({
                        ...prev,
                        settings: {
                          ...prev.settings,
                          ...(patch.headline !== undefined
                            ? { heroTitle: patch.headline }
                            : {}),
                          ...(patch.subheadline !== undefined
                            ? { heroSubtitle: patch.subheadline }
                            : {}),
                        },
                        homePage: {
                          ...prev.homePage,
                          heroVideoConfig: {
                            ...prev.homePage.heroVideoConfig,
                            ...patch,
                          },
                        },
                      }))
                    }
                  />
                </div>
              </div>
            )}

            {/* TAB 3: ADD VIDEO TO HOME PAGE */}
            {panelTab === 'video' && (
              <div className="space-y-4">
                {/* Quick Add New Video Card */}
                <div className="space-y-3 rounded-xl border border-[#E8742A]/35 bg-[#E8742A]/[0.04] p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <Video className="h-4 w-4 text-[#E8742A]" />
                      <h3 className="text-xs font-bold text-foreground">
                        הוספת סרטון חדש לדף הבית
                      </h3>
                    </div>
                    <span className="text-[10px] font-semibold text-muted-foreground tabular-nums">
                      {draft.homePage.videos.length} / 12
                    </span>
                  </div>

                  {/* Upload Video File Button */}
                  <button
                    type="button"
                    disabled={
                      uploadingSectionVideo || draft.homePage.videos.length >= 12
                    }
                    onClick={() => {
                      setUploadTargetVideoId(null);
                      sectionVideoFileInputRef.current?.click();
                    }}
                    className="flex w-full items-center justify-center gap-2 rounded-xl border-2 border-dashed border-[#E8742A]/50 bg-card px-3 py-3 text-xs font-semibold text-foreground transition-colors hover:border-[#E8742A] hover:bg-[#E8742A]/5 disabled:opacity-50"
                  >
                    {uploadingSectionVideo ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin text-[#E8742A]" />
                        <span>מעלה סרטון...</span>
                      </>
                    ) : (
                      <>
                        <Upload className="h-4 w-4 text-[#E8742A]" />
                        <span>העלאת קובץ וידאו מהמכשיר (MP4 / WebM / MOV)</span>
                      </>
                    )}
                  </button>

                  <div className="relative flex items-center justify-center">
                    <span className="h-px flex-1 bg-border" />
                    <span className="px-2 text-[10px] font-medium text-muted-foreground">
                      או הדבקת קישור
                    </span>
                    <span className="h-px flex-1 bg-border" />
                  </div>

                  {/* Paste YouTube / Shorts / Vimeo / MP4 URL */}
                  <div className="space-y-2">
                    <div>
                      <label className="block text-[11px] font-semibold mb-1">
                        קישור וידאו (YouTube / Shorts / Vimeo / MP4)
                      </label>
                      <div className="relative">
                        <Link2 className="pointer-events-none absolute top-1/2 end-2.5 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                        <input
                          type="url"
                          dir="ltr"
                          value={newVideoUrl}
                          onChange={(e) => {
                            const val = e.target.value;
                            setNewVideoUrl(val);
                            const parsed = parseVideoSource(val.trim());
                            if (parsed.kind === 'youtube' && parsed.isShort) {
                              setNewVideoAspect('9:16');
                            }
                          }}
                          placeholder="https://youtube.com/watch?v=... או /shorts/..."
                          className="w-full rounded-lg border border-border bg-card ps-2.5 pe-8 py-1.5 text-[11px] font-mono"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <div>
                        <label className="block text-[11px] font-semibold mb-0.5">
                          כותרת הסרטון (אופציונלי)
                        </label>
                        <input
                          type="text"
                          value={newVideoTitle}
                          onChange={(e) => setNewVideoTitle(e.target.value)}
                          placeholder="לדוגמה: סחיטה מהירה בבוקר"
                          className="w-full rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold mb-0.5">
                          יחס מסך
                        </label>
                        <select
                          value={newVideoAspect}
                          onChange={(e) =>
                            setNewVideoAspect(
                              e.target.value as HomeVideoAspectRatio,
                            )
                          }
                          className="w-full rounded-lg border border-border bg-card px-2 py-1.5 text-xs font-medium"
                        >
                          <option value="16:9">16:9 רוחבי (YouTube)</option>
                          <option value="9:16">9:16 אנכי (Shorts / Reels)</option>
                          <option value="4:3">4:3 קלאסי</option>
                        </select>
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold mb-0.5">
                        תיאור קצר מתחת לסרטון (אופציונלי)
                      </label>
                      <input
                        type="text"
                        value={newVideoCaption}
                        onChange={(e) => setNewVideoCaption(e.target.value)}
                        placeholder="לדוגמה: מנוע 1/6 כ״ס שקט וניקוי ב־30 שניות"
                        className="w-full rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs"
                      />
                    </div>

                    <label className="flex items-center justify-between gap-2 rounded-lg border border-border bg-card px-2.5 py-2 cursor-pointer">
                      <span className="text-[11px] font-semibold text-foreground">
                        הפעלה אוטומטית ולולאה נקייה (ללא כפתורי YouTube)
                      </span>
                      <input
                        type="checkbox"
                        checked={newVideoAutoplay}
                        onChange={(e) => setNewVideoAutoplay(e.target.checked)}
                        className="h-4 w-4 accent-[#E8742A] shrink-0"
                      />
                    </label>

                    <button
                      type="button"
                      disabled={
                        !newVideoUrl.trim() || draft.homePage.videos.length >= 12
                      }
                      onClick={handleAddVideoFromUrl}
                      className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#E8742A] px-3 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-[#d5651e] disabled:opacity-45"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>הוסף סרטון לדף הבית</span>
                    </button>
                  </div>

                  {/* Quick-pick from Gallery Videos */}
                  {galleryVideosOnly.length > 0 && (
                    <div className="border-t border-border/70 pt-2.5 space-y-1.5">
                      <span className="block text-[10px] font-semibold text-muted-foreground">
                        בחירה מהירה מסרטוני הגלריה הקיימים:
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {galleryVideosOnly.map((gv, i) => {
                          const parsed = parseVideoSource(gv.url);
                          return (
                            <button
                              key={gv.id}
                              type="button"
                              disabled={draft.homePage.videos.length >= 12}
                              onClick={() =>
                                appendHomeVideo({
                                  url: gv.url,
                                  title: gv.alt || `סרטון הדגמה ${i + 1}`,
                                  caption: gv.caption || '',
                                  posterUrl: '',
                                  aspectRatio:
                                    parsed.kind === 'youtube' && parsed.isShort
                                      ? '9:16'
                                      : '16:9',
                                  autoplayLoop: true,
                                  showControls: false,
                                })
                              }
                              className="inline-flex items-center gap-1 rounded-lg border border-border bg-card px-2.5 py-1 text-[11px] font-medium text-foreground hover:border-[#E8742A] hover:text-[#B95619] disabled:opacity-50"
                            >
                              <Plus className="h-3 w-3 text-[#E8742A]" />
                              <span className="truncate max-w-[160px]">
                                {gv.alt || `סרטון גלריה #${i + 1}`}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>

                {/* Section Visibility & Headings */}
                <div className="space-y-2.5 rounded-xl border border-border bg-background p-3.5">
                  <label className="flex items-center justify-between gap-2 cursor-pointer">
                    <div>
                      <div className="text-xs font-bold text-foreground">
                        הצג אזור וידאו בדף הבית
                      </div>
                      <div className="text-[10px] text-muted-foreground">
                        ניתן לשנות את מיקום האזור בדף דרך לשונית ״מבנה וכותרת״
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={videoSectionVisible}
                      onChange={() => toggleSection('video')}
                      className="h-4 w-4 accent-[#E8742A] shrink-0"
                    />
                  </label>

                  <div className="border-t border-border/70 pt-2.5 space-y-2">
                    <div>
                      <label className="block text-[11px] font-semibold mb-0.5">
                        תגית עליונה (Eyebrow)
                      </label>
                      <input
                        type="text"
                        value={draft.homePage.videoEyebrow}
                        onChange={(e) =>
                          updateHomePage((prev) => ({
                            ...prev,
                            videoEyebrow: e.target.value,
                          }))
                        }
                        className="w-full rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold mb-0.5">
                        כותרת אזור הווידאו
                      </label>
                      <input
                        type="text"
                        value={draft.homePage.videoTitle}
                        onChange={(e) =>
                          updateHomePage((prev) => ({
                            ...prev,
                            videoTitle: e.target.value,
                          }))
                        }
                        className="w-full rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs font-semibold"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold mb-0.5">
                        כותרת משנה
                      </label>
                      <input
                        type="text"
                        value={draft.homePage.videoSubtitle}
                        onChange={(e) =>
                          updateHomePage((prev) => ({
                            ...prev,
                            videoSubtitle: e.target.value,
                          }))
                        }
                        className="w-full rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs"
                      />
                    </div>
                  </div>
                </div>

                {/* Added Videos List */}
                <div className="space-y-2.5">
                  <h3 className="text-xs font-bold text-foreground">
                    סרטונים באזור הווידאו ({draft.homePage.videos.length})
                  </h3>

                  {draft.homePage.videos.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-border bg-background/60 p-4 text-center text-xs text-muted-foreground">
                      עדיין לא נוספו סרטונים לאזור הווידאו. העלו קובץ או הדביקו
                      קישור למעלה כדי להוסיף סרטון ראשון.
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {draft.homePage.videos.map((vid, idx) => {
                        const detected = parseVideoSource(vid.url);
                        const badge =
                          detected.kind === 'youtube'
                            ? detected.isShort
                              ? 'YouTube Shorts'
                              : 'YouTube'
                            : detected.kind === 'vimeo'
                              ? 'Vimeo'
                              : detected.kind === 'gdrive'
                                ? 'Google Drive'
                                : 'MP4 / WebM';
                        return (
                          <div
                            key={vid.id}
                            className="rounded-xl border border-border bg-background p-3 space-y-2"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-1.5">
                                <span className="text-[11px] font-bold text-muted-foreground tabular-nums">
                                  סרטון #{idx + 1}
                                </span>
                                <span className="rounded bg-secondary px-1.5 py-0.5 font-mono text-[10px] font-semibold text-foreground">
                                  {badge}
                                </span>
                              </div>
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  disabled={idx === 0}
                                  onClick={() => moveHomeVideo(idx, 'up')}
                                  aria-label="הזז סרטון למעלה"
                                  className="rounded-md border border-border bg-card p-1 text-foreground hover:bg-secondary disabled:opacity-30"
                                >
                                  <ArrowUp className="h-3 w-3" />
                                </button>
                                <button
                                  type="button"
                                  disabled={
                                    idx === draft.homePage.videos.length - 1
                                  }
                                  onClick={() => moveHomeVideo(idx, 'down')}
                                  aria-label="הזז סרטון למטה"
                                  className="rounded-md border border-border bg-card p-1 text-foreground hover:bg-secondary disabled:opacity-30"
                                >
                                  <ArrowDown className="h-3 w-3" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateHomePage((prev) => ({
                                      ...prev,
                                      videos: prev.videos.filter(
                                        (v) => v.id !== vid.id,
                                      ),
                                    }))
                                  }
                                  aria-label="מחיקת סרטון"
                                  className="p-1 text-destructive hover:opacity-80"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </div>

                            <div className="flex items-center gap-1.5">
                              <input
                                type="url"
                                dir="ltr"
                                value={vid.url}
                                onChange={(e) =>
                                  updateHomePage((prev) => ({
                                    ...prev,
                                    videos: prev.videos.map((v) =>
                                      v.id === vid.id
                                        ? { ...v, url: e.target.value }
                                        : v,
                                    ),
                                  }))
                                }
                                placeholder="קישור לסרטון"
                                className="flex-1 min-w-0 rounded-lg border border-border bg-card px-2.5 py-1.5 text-[11px] font-mono"
                              />
                              <button
                                type="button"
                                disabled={uploadingSectionVideo}
                                onClick={() => {
                                  setUploadTargetVideoId(vid.id);
                                  sectionVideoFileInputRef.current?.click();
                                }}
                                title="החלפת קובץ וידאו"
                                className="inline-flex items-center gap-1 rounded-lg border border-border bg-secondary px-2 py-1.5 text-[11px] font-semibold text-foreground hover:bg-secondary/80 shrink-0"
                              >
                                <Upload className="h-3 w-3 text-[#E8742A]" />
                                <span>החלף</span>
                              </button>
                            </div>

                            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                              <input
                                type="text"
                                value={vid.title}
                                onChange={(e) =>
                                  updateHomePage((prev) => ({
                                    ...prev,
                                    videos: prev.videos.map((v) =>
                                      v.id === vid.id
                                        ? { ...v, title: e.target.value }
                                        : v,
                                    ),
                                  }))
                                }
                                placeholder="כותרת (אופציונלי)"
                                className="w-full rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs font-semibold"
                              />
                              <select
                                value={vid.aspectRatio}
                                onChange={(e) =>
                                  updateHomePage((prev) => ({
                                    ...prev,
                                    videos: prev.videos.map((v) =>
                                      v.id === vid.id
                                        ? {
                                            ...v,
                                            aspectRatio: e.target
                                              .value as HomeVideoAspectRatio,
                                          }
                                        : v,
                                    ),
                                  }))
                                }
                                className="w-full rounded-lg border border-border bg-card px-2 py-1.5 text-xs"
                              >
                                <option value="16:9">16:9 רוחבי</option>
                                <option value="9:16">9:16 אנכי</option>
                                <option value="4:3">4:3 קלאסי</option>
                              </select>
                            </div>

                            <input
                              type="text"
                              value={vid.caption}
                              onChange={(e) =>
                                updateHomePage((prev) => ({
                                  ...prev,
                                  videos: prev.videos.map((v) =>
                                    v.id === vid.id
                                      ? { ...v, caption: e.target.value }
                                      : v,
                                  ),
                                }))
                              }
                              placeholder="תיאור קצר מתחת לסרטון (אופציונלי)"
                              className="w-full rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs"
                            />

                            <div className="pt-1 text-[11px] font-medium text-muted-foreground">
                              הפעלה אוטומטית רציפה ללא פקדי נגן (Chromeless)
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Hero Background Video Quick Control */}
                <div className="space-y-2.5 border-t border-border pt-4">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-xs font-bold text-foreground">
                      סרטון רקע לבאנר הראשי (Hero Video)
                    </h3>
                    <button
                      type="button"
                      onClick={() => setPanelTab('hero')}
                      className="text-[11px] font-semibold text-[#B95619] hover:underline"
                    >
                      הגדרות הירו מלאות
                    </button>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="url"
                      dir="ltr"
                      value={draft.homePage.heroVideoUrl}
                      onChange={(e) =>
                        updateHomePage((prev) => ({
                          ...prev,
                          heroMode: e.target.value.trim() ? 'video' : prev.heroMode,
                          heroVideoUrl: e.target.value,
                        }))
                      }
                      placeholder="הדביקו קישור לווידאו ראשי (או השאירו ריק לשימוש בגלריה)"
                      className="flex-1 min-w-0 rounded-lg border border-border bg-background px-2.5 py-1.5 text-[11px] font-mono"
                    />
                    <button
                      type="button"
                      disabled={uploadingVideo}
                      onClick={() => videoFileInputRef.current?.click()}
                      className="inline-flex items-center gap-1 rounded-lg border border-border bg-secondary px-2.5 py-1.5 text-[11px] font-semibold text-foreground hover:bg-secondary/80 disabled:opacity-50 shrink-0"
                    >
                      {uploadingVideo ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <Upload className="h-3 w-3 text-[#E8742A]" />
                      )}
                      <span>העלאה</span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 3: DETAILS & FEATURE CARDS */}
            {panelTab === 'details' && (
              <div className="space-y-4">
                <div className="space-y-2.5">
                  <div>
                    <label className="block text-[11px] font-semibold mb-0.5">
                      כותרת עליונה קטנה (Eyebrow)
                    </label>
                    <input
                      type="text"
                      value={draft.homePage.detailsEyebrow}
                      onChange={(e) =>
                        updateHomePage((prev) => ({
                          ...prev,
                          detailsEyebrow: e.target.value,
                        }))
                      }
                      className="w-full rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold mb-0.5">
                      כותרת אזור המפרט והיתרונות
                    </label>
                    <input
                      type="text"
                      value={draft.homePage.detailsTitle}
                      onChange={(e) =>
                        updateHomePage((prev) => ({
                          ...prev,
                          detailsTitle: e.target.value,
                        }))
                      }
                      className="w-full rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs font-semibold"
                    />
                  </div>
                </div>

                <div className="border-t border-border pt-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold text-foreground">
                      כרטיסי יתרונות ({draft.homePage.features.length})
                    </h3>
                    {draft.homePage.features.length < 8 && (
                      <button
                        type="button"
                        onClick={() =>
                          updateHomePage((prev) => ({
                            ...prev,
                            features: [
                              ...prev.features,
                              {
                                id: `feat-${Date.now().toString(36)}`,
                                title: 'יתרון חדש',
                                description: 'תיאור קצר וברור של היתרון ללקוח.',
                              },
                            ],
                          }))
                        }
                        className="inline-flex items-center gap-1 rounded-lg border border-border bg-background px-2.5 py-1 text-[11px] font-semibold hover:bg-secondary"
                      >
                        <Plus className="h-3 w-3 text-[#E8742A]" />
                        <span>הוסף כרטיס</span>
                      </button>
                    )}
                  </div>

                  <div className="space-y-2.5">
                    {draft.homePage.features.map((feat, idx) => (
                      <div
                        key={feat.id}
                        className="rounded-xl border border-border bg-background p-3 space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-bold text-muted-foreground tabular-nums">
                            כרטיס #{idx + 1}
                          </span>
                          {draft.homePage.features.length > 1 && (
                            <button
                              type="button"
                              onClick={() =>
                                updateHomePage((prev) => ({
                                  ...prev,
                                  features: prev.features.filter(
                                    (f) => f.id !== feat.id,
                                  ),
                                }))
                              }
                              aria-label="מחיקת כרטיס"
                              className="text-destructive hover:opacity-80 p-1"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                        <input
                          type="text"
                          value={feat.title}
                          onChange={(e) =>
                            updateHomePage((prev) => ({
                              ...prev,
                              features: prev.features.map((f) =>
                                f.id === feat.id
                                  ? { ...f, title: e.target.value }
                                  : f,
                              ),
                            }))
                          }
                          placeholder="כותרת היתרון"
                          className="w-full rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs font-semibold"
                        />
                        <textarea
                          rows={2}
                          value={feat.description}
                          onChange={(e) =>
                            updateHomePage((prev) => ({
                              ...prev,
                              features: prev.features.map((f) =>
                                f.id === feat.id
                                  ? { ...f, description: e.target.value }
                                  : f,
                              ),
                            }))
                          }
                          placeholder="תיאור היתרון"
                          className="w-full rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs leading-relaxed"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 4: QUIET SECTION */}
            {panelTab === 'quiet' && (
              <div className="space-y-3.5">
                <div>
                  <label className="block text-[11px] font-semibold mb-0.5">
                    תגית עליונה (Badge)
                  </label>
                  <input
                    type="text"
                    value={draft.settings.quietBadge}
                    onChange={(e) =>
                      updateSettings({ quietBadge: e.target.value })
                    }
                    className="w-full rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold mb-0.5">
                    כותרת אזור עבודה שקטה
                  </label>
                  <input
                    type="text"
                    value={draft.settings.quietTitle}
                    onChange={(e) =>
                      updateSettings({ quietTitle: e.target.value })
                    }
                    className="w-full rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs font-semibold"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold mb-0.5">
                    טקסט מפורט
                  </label>
                  <textarea
                    rows={4}
                    value={draft.settings.quietText}
                    onChange={(e) =>
                      updateSettings({ quietText: e.target.value })
                    }
                    className="w-full rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs leading-relaxed"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold mb-1">
                    קישור תמונה לאזור עבודה שקטה
                  </label>
                  <input
                    type="url"
                    dir="ltr"
                    value={draft.homePage.quietImageUrl}
                    onChange={(e) =>
                      updateHomePage((prev) => ({
                        ...prev,
                        quietImageUrl: e.target.value,
                      }))
                    }
                    className="w-full rounded-lg border border-border bg-background px-2.5 py-1.5 text-[11px] font-mono"
                  />
                  {galleryImagesOnly.length > 0 && (
                    <div className="mt-2">
                      <span className="block text-[10px] text-muted-foreground mb-1.5">
                        בחירה מהירה מגלריית החנות:
                      </span>
                      <div className="grid grid-cols-4 gap-1.5">
                        {galleryImagesOnly.slice(0, 8).map((img) => {
                          const selected =
                            draft.homePage.quietImageUrl === img.url;
                          return (
                            <button
                              key={img.id}
                              type="button"
                              onClick={() =>
                                updateHomePage((prev) => ({
                                  ...prev,
                                  quietImageUrl: img.url,
                                }))
                              }
                              className={`aspect-[4/3] overflow-hidden rounded-lg border-2 ${
                                selected
                                  ? 'border-[#E8742A]'
                                  : 'border-border/70 opacity-80 hover:opacity-100'
                              }`}
                            >
                              <img
                                src={img.url}
                                alt={img.alt}
                                className="h-full w-full object-cover"
                              />
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* TAB 5: CUSTOMER REVIEWS & TESTIMONIALS */}
            {panelTab === 'reviews' && (
              <div className="space-y-4">
                <div className="space-y-2.5">
                  <div>
                    <label className="block text-[11px] font-semibold mb-0.5">
                      תגית אזור הביקורות (Eyebrow)
                    </label>
                    <input
                      type="text"
                      value={draft.homePage.reviewsEyebrow}
                      onChange={(e) =>
                        updateHomePage((prev) => ({
                          ...prev,
                          reviewsEyebrow: e.target.value,
                        }))
                      }
                      className="w-full rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold mb-0.5">
                      כותרת אזור ההמלצות
                    </label>
                    <input
                      type="text"
                      value={draft.homePage.reviewsTitle}
                      onChange={(e) =>
                        updateHomePage((prev) => ({
                          ...prev,
                          reviewsTitle: e.target.value,
                        }))
                      }
                      className="w-full rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs font-semibold"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold mb-0.5">
                      תת־כותרת (אופציונלי)
                    </label>
                    <textarea
                      rows={2}
                      value={draft.homePage.reviewsSubtitle}
                      onChange={(e) =>
                        updateHomePage((prev) => ({
                          ...prev,
                          reviewsSubtitle: e.target.value,
                        }))
                      }
                      className="w-full rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs leading-relaxed"
                    />
                  </div>
                </div>

                <div className="border-t border-border pt-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold text-foreground tabular-nums">
                      חוות דעת לקוחות ({draft.homePage.reviews.length})
                    </h3>
                    {draft.homePage.reviews.length < 16 && (
                      <button
                        type="button"
                        onClick={() =>
                          updateHomePage((prev) => ({
                            ...prev,
                            reviews: [
                              ...prev.reviews,
                              {
                                id: `rev-${Date.now().toString(36)}`,
                                name: 'לקוח חדש',
                                role: 'מטבח ביתי, תל אביב',
                                category: 'home',
                                rating: 5,
                                quote:
                                  'מסחטה שקטה, חזקה וקלה מאוד לניקוי — מרוצים מאוד מהרכישה.',
                                dateLabel: 'לאחרונה',
                                verified: true,
                              },
                            ],
                          }))
                        }
                        className="inline-flex items-center gap-1 rounded-lg border border-border bg-background px-2.5 py-1 text-[11px] font-semibold hover:bg-secondary"
                      >
                        <Plus className="h-3 w-3 text-[#E8742A]" />
                        <span>הוסף המלצה</span>
                      </button>
                    )}
                  </div>

                  <div className="space-y-3">
                    {draft.homePage.reviews.map((rev, idx) => (
                      <div
                        key={rev.id}
                        className="rounded-xl border border-border bg-background p-3 space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-bold text-muted-foreground tabular-nums">
                            המלצה #{idx + 1}
                          </span>
                          {draft.homePage.reviews.length > 1 && (
                            <button
                              type="button"
                              onClick={() =>
                                updateHomePage((prev) => ({
                                  ...prev,
                                  reviews: prev.reviews.filter(
                                    (r) => r.id !== rev.id,
                                  ),
                                }))
                              }
                              aria-label="מחיקת המלצה"
                              className="text-destructive hover:opacity-80 p-1"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>

                        <div className="grid grid-cols-2 gap-2">
                          <input
                            type="text"
                            value={rev.name}
                            onChange={(e) =>
                              updateHomePage((prev) => ({
                                ...prev,
                                reviews: prev.reviews.map((r) =>
                                  r.id === rev.id
                                    ? { ...r, name: e.target.value }
                                    : r,
                                ),
                              }))
                            }
                            placeholder="שם הלקוח"
                            className="w-full rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs font-semibold"
                          />
                          <input
                            type="text"
                            value={rev.role}
                            onChange={(e) =>
                              updateHomePage((prev) => ({
                                ...prev,
                                reviews: prev.reviews.map((r) =>
                                  r.id === rev.id
                                    ? { ...r, role: e.target.value }
                                    : r,
                                ),
                              }))
                            }
                            placeholder="עסק / עיר"
                            className="w-full rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs"
                          />
                        </div>

                        <div className="grid grid-cols-3 gap-2">
                          <select
                            aria-label="קטגוריה"
                            value={rev.category}
                            onChange={(e) =>
                              updateHomePage((prev) => ({
                                ...prev,
                                reviews: prev.reviews.map((r) =>
                                  r.id === rev.id
                                    ? {
                                        ...r,
                                        category:
                                          e.target.value === 'business'
                                            ? 'business'
                                            : 'home',
                                      }
                                    : r,
                                ),
                              }))
                            }
                            className="w-full rounded-lg border border-border bg-card px-2 py-1.5 text-[11px]"
                          >
                            <option value="business">בית קפה / עסק</option>
                            <option value="home">מטבח ביתי</option>
                          </select>

                          <select
                            aria-label="דירוג כוכבים"
                            value={rev.rating}
                            onChange={(e) =>
                              updateHomePage((prev) => ({
                                ...prev,
                                reviews: prev.reviews.map((r) =>
                                  r.id === rev.id
                                    ? {
                                        ...r,
                                        rating: Number(e.target.value) || 5,
                                      }
                                    : r,
                                ),
                              }))
                            }
                            className="w-full rounded-lg border border-border bg-card px-2 py-1.5 text-[11px] tabular-nums"
                          >
                            <option value={5}>5 כוכבים</option>
                            <option value={4}>4 כוכבים</option>
                            <option value={3}>3 כוכבים</option>
                            <option value={2}>2 כוכבים</option>
                            <option value={1}>1 כוכב</option>
                          </select>

                          <input
                            type="text"
                            value={rev.dateLabel}
                            onChange={(e) =>
                              updateHomePage((prev) => ({
                                ...prev,
                                reviews: prev.reviews.map((r) =>
                                  r.id === rev.id
                                    ? { ...r, dateLabel: e.target.value }
                                    : r,
                                ),
                              }))
                            }
                            placeholder="לפני שבוע"
                            className="w-full rounded-lg border border-border bg-card px-2 py-1.5 text-[11px]"
                          />
                        </div>

                        <textarea
                          rows={3}
                          value={rev.quote}
                          onChange={(e) =>
                            updateHomePage((prev) => ({
                              ...prev,
                              reviews: prev.reviews.map((r) =>
                                r.id === rev.id
                                  ? { ...r, quote: e.target.value }
                                  : r,
                              ),
                            }))
                          }
                          placeholder="תוכן ההמלצה"
                          className="w-full rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs leading-relaxed"
                        />

                        <label className="flex items-center gap-2 text-[11px] text-muted-foreground cursor-pointer">
                          <input
                            type="checkbox"
                            checked={rev.verified}
                            onChange={(e) =>
                              updateHomePage((prev) => ({
                                ...prev,
                                reviews: prev.reviews.map((r) =>
                                  r.id === rev.id
                                    ? { ...r, verified: e.target.checked }
                                    : r,
                                ),
                              }))
                            }
                            className="h-3.5 w-3.5 accent-[#E8742A]"
                          />
                          <span>סמן כרכישה מאומתת</span>
                        </label>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 6: FAQ & FOOTER */}
            {panelTab === 'faq' && (
              <div className="space-y-4">
                <div className="space-y-2.5">
                  <div>
                    <label className="block text-[11px] font-semibold mb-0.5">
                      תגית אזור שאלות נפוצות
                    </label>
                    <input
                      type="text"
                      value={draft.homePage.faqEyebrow}
                      onChange={(e) =>
                        updateHomePage((prev) => ({
                          ...prev,
                          faqEyebrow: e.target.value,
                        }))
                      }
                      className="w-full rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold mb-0.5">
                      כותרת שאלות נפוצות
                    </label>
                    <input
                      type="text"
                      value={draft.homePage.faqTitle}
                      onChange={(e) =>
                        updateHomePage((prev) => ({
                          ...prev,
                          faqTitle: e.target.value,
                        }))
                      }
                      className="w-full rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs font-semibold"
                    />
                  </div>
                </div>

                <div className="border-t border-border pt-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold text-foreground">
                      שאלות ותשובות ({draft.homePage.faqs.length})
                    </h3>
                    {draft.homePage.faqs.length < 16 && (
                      <button
                        type="button"
                        onClick={() =>
                          updateHomePage((prev) => ({
                            ...prev,
                            faqs: [
                              ...prev.faqs,
                              {
                                id: `faq-${Date.now().toString(36)}`,
                                question: 'שאלה חדשה של לקוחות',
                                answer: 'תשובה ברורה ומפורטת לשאלה.',
                              },
                            ],
                          }))
                        }
                        className="inline-flex items-center gap-1 rounded-lg border border-border bg-background px-2.5 py-1 text-[11px] font-semibold hover:bg-secondary"
                      >
                        <Plus className="h-3 w-3 text-[#E8742A]" />
                        <span>הוסף שאלה</span>
                      </button>
                    )}
                  </div>

                  <div className="space-y-2.5">
                    {draft.homePage.faqs.map((faq, idx) => (
                      <div
                        key={faq.id}
                        className="rounded-xl border border-border bg-background p-3 space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-bold text-muted-foreground tabular-nums">
                            שאלה #{idx + 1}
                          </span>
                          {draft.homePage.faqs.length > 1 && (
                            <button
                              type="button"
                              onClick={() =>
                                updateHomePage((prev) => ({
                                  ...prev,
                                  faqs: prev.faqs.filter((f) => f.id !== faq.id),
                                }))
                              }
                              aria-label="מחיקת שאלה"
                              className="text-destructive hover:opacity-80 p-1"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                        <input
                          type="text"
                          value={faq.question}
                          onChange={(e) =>
                            updateHomePage((prev) => ({
                              ...prev,
                              faqs: prev.faqs.map((f) =>
                                f.id === faq.id
                                  ? { ...f, question: e.target.value }
                                  : f,
                              ),
                            }))
                          }
                          placeholder="שאלה"
                          className="w-full rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs font-semibold"
                        />
                        <textarea
                          rows={2}
                          value={faq.answer}
                          onChange={(e) =>
                            updateHomePage((prev) => ({
                              ...prev,
                              faqs: prev.faqs.map((f) =>
                                f.id === faq.id
                                  ? { ...f, answer: e.target.value }
                                  : f,
                              ),
                            }))
                          }
                          placeholder="תשובה"
                          className="w-full rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs leading-relaxed"
                        />
                      </div>
                    ))}
                  </div>
                </div>

                {/* Footer Copy */}
                <div className="border-t border-border pt-4 space-y-1.5">
                  <label className="block text-xs font-bold text-foreground">
                    טקסט פוטר (תחתית דף הבית)
                  </label>
                  <textarea
                    rows={3}
                    value={draft.settings.footerText}
                    onChange={(e) =>
                      updateSettings({ footerText: e.target.value })
                    }
                    className="w-full rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs leading-relaxed"
                  />
                </div>
              </div>
            )}
          </div>
        </aside>

        {/* Live Interactive Storefront Preview */}
        <section className="flex flex-1 min-w-0 flex-col bg-secondary/50">
          {/* Preview Viewport & Mode Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-background/95 px-4 py-2.5">
            <span className="text-xs font-semibold text-muted-foreground">
              תצוגה מקדימה חיה של דף הבית
            </span>

            <div
              role="group"
              aria-label="בחירת גודל מסך"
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
                    className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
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
              aria-label="מצב עריכה או תצוגה נקייה"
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
                <span>תצוגה נקייה</span>
              </button>
            </div>
          </div>

          {/* Live Rendered Home Page Canvas */}
          <div className="flex-1 overflow-y-auto max-h-[780px] p-4">
            <div
              className={`mx-auto w-full ${viewportWidthClass} overflow-hidden rounded-2xl border border-border bg-background shadow-lg transition-all duration-300`}
            >
              {draft.homePage.announcementEnabled &&
                draft.homePage.announcementText.trim() && (
                  <div
                    className="px-4 py-2 text-center text-xs font-medium text-[#F8FAFC]"
                    style={{
                      backgroundColor:
                        draft.homePage.announcementBg || '#231d19',
                    }}
                  >
                    {draft.homePage.announcementText}
                  </div>
                )}

              <SiteHeader
                brandName={previewSettings.brandName}
                price={previewSettings.price}
                ctaLabel={draft.homePage.headerCtaLabel}
                showShareButton={draft.homePage.showShareButton}
                onNavigate={() => {}}
              />

              <div>
                {draft.homePage.sections
                  .filter((sec) => sec.visible)
                  .map((sec) => {
                    if (sec.id === 'hero') {
                      if (shouldShowVideoHero && resolvedPreviewVideoUrl) {
                        return (
                          <VideoHeroSection
                            key={sec.id}
                            videoUrl={resolvedPreviewVideoUrl}
                            config={{
                              ...draft.homePage.heroVideoConfig,
                              headline:
                                draft.homePage.heroVideoConfig.headline ||
                                previewSettings.heroTitle,
                              subheadline:
                                draft.homePage.heroVideoConfig.subheadline ||
                                previewSettings.heroSubtitle,
                              posterUrl:
                                draft.homePage.heroVideoConfig.posterUrl ||
                                ASSET_IMAGES.heroColors,
                            }}
                            compactPreview={true}
                            editorMode={canvasMode === 'edit'}
                            onReplaceVideo={() =>
                              videoFileInputRef.current?.click()
                            }
                            onDeleteVideo={
                              draft.homePage.heroVideoUrl
                                ? () =>
                                    updateHomePage((prev) => ({
                                      ...prev,
                                      heroVideoUrl: '',
                                    }))
                                : undefined
                            }
                            onInlineChange={(patch) =>
                              commitDraft((prev) => ({
                                ...prev,
                                settings: {
                                  ...prev.settings,
                                  ...(patch.headline !== undefined
                                    ? { heroTitle: patch.headline }
                                    : {}),
                                  ...(patch.subheadline !== undefined
                                    ? { heroSubtitle: patch.subheadline }
                                    : {}),
                                },
                                homePage: {
                                  ...prev.homePage,
                                  heroVideoConfig: {
                                    ...prev.homePage.heroVideoConfig,
                                    ...patch,
                                  },
                                },
                              }))
                            }
                          />
                        );
                      }
                      return (
                        <Hero
                          key={sec.id}
                          settings={previewSettings}
                          inventory={inventoryMap}
                          gallery={gallery}
                          selectedColor={previewColor}
                          onSelectColor={setPreviewColor}
                        />
                      );
                    }

                    if (sec.id === 'details') {
                      return (
                        <DetailsSection
                          key={sec.id}
                          gallery={gallery}
                          eyebrow={draft.homePage.detailsEyebrow}
                          title={draft.homePage.detailsTitle}
                          features={draft.homePage.features}
                        />
                      );
                    }

                    if (sec.id === 'video') {
                      return (
                        <VideoShowcaseSection
                          key={sec.id}
                          eyebrow={draft.homePage.videoEyebrow}
                          title={draft.homePage.videoTitle}
                          subtitle={draft.homePage.videoSubtitle}
                          videos={draft.homePage.videos}
                          editorPreviewEmpty={canvasMode === 'edit'}
                        />
                      );
                    }

                    if (sec.id === 'quiet') {
                      return (
                        <QuietSection
                          key={sec.id}
                          settings={previewSettings}
                          imageUrl={draft.homePage.quietImageUrl}
                        />
                      );
                    }

                    if (sec.id === 'reviews') {
                      return (
                        <ReviewsSection
                          key={sec.id}
                          eyebrow={draft.homePage.reviewsEyebrow}
                          title={draft.homePage.reviewsTitle}
                          subtitle={draft.homePage.reviewsSubtitle}
                          reviews={draft.homePage.reviews}
                        />
                      );
                    }

                    if (sec.id === 'order') {
                      return (
                        <section
                          key={sec.id}
                          className="border-t border-border/70 py-12 px-6"
                        >
                          <div className="mx-auto max-w-3xl rounded-2xl border border-border/80 bg-card p-6 space-y-4 text-center">
                            <p className="text-xs font-medium text-[#B95619]">
                              אזור ההזמנה והתשלום המאובטח
                            </p>
                            <h3 className="font-editorial text-2xl font-bold text-foreground">
                              {previewSettings.productName}
                            </h3>
                            <div className="font-editorial text-3xl font-bold text-[#C85E1B] tabular-nums">
                              {formatILS(previewSettings.price)}
                            </div>
                            <div className="flex flex-wrap items-center justify-center gap-2">
                              {PRODUCT_COLORS.map((c) => (
                                <span
                                  key={c.id}
                                  className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background px-3 py-1 text-xs font-medium tabular-nums"
                                >
                                  <span
                                    className="h-2.5 w-2.5 rounded-full"
                                    style={{ backgroundColor: c.hex }}
                                  />
                                  <span>
                                    {c.label} ({inventoryMap[c.id] ?? 0})
                                  </span>
                                </span>
                              ))}
                            </div>
                            <p className="text-xs text-muted-foreground">
                              טופס ההזמנה המלא והסליקה ב-Grow מוצגים כאן ללקוחות בדף הבית החי.
                            </p>
                          </div>
                        </section>
                      );
                    }

                    if (sec.id === 'faq') {
                      return (
                        <FaqSection
                          key={sec.id}
                          eyebrow={draft.homePage.faqEyebrow}
                          title={draft.homePage.faqTitle}
                          items={draft.homePage.faqs}
                        />
                      );
                    }

                    return null;
                  })}
              </div>

              <SiteFooter settings={previewSettings} onNavigate={() => {}} />
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
