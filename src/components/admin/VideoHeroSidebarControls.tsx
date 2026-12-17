import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Film,
  Image as ImageIcon,
  Loader2,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  type VideoHeroAlignment,
  type VideoHeroConfig,
  type VideoHeroHeight,
} from '../../shared/types.ts';
import { parseVideoSource } from '../ChromelessVideo.tsx';

const CTA_COLOR_PRESETS = ['#E8742A', '#C84B1B', '#2E7A3C', '#2B241E', '#7A4E2D'];

interface VideoHeroSidebarControlsProps {
  videoUrl: string;
  config: VideoHeroConfig;
  uploadingVideo?: boolean;
  onChangeVideoUrl: (url: string) => void;
  onTriggerUpload: () => void;
  onChangeConfig: (patch: Partial<VideoHeroConfig>) => void;
  compact?: boolean;
}

export function VideoHeroSidebarControls({
  videoUrl,
  config,
  uploadingVideo = false,
  onChangeVideoUrl,
  onTriggerUpload,
  onChangeConfig,
  compact = false,
}: VideoHeroSidebarControlsProps) {
  const detected = videoUrl.trim() ? parseVideoSource(videoUrl.trim()) : null;
  const sourceLabel =
    detected?.kind === 'youtube'
      ? 'YouTube'
      : detected?.kind === 'vimeo'
        ? 'Vimeo'
        : detected?.kind === 'gdrive'
          ? 'Google Drive'
          : detected
            ? 'MP4 / WebM'
            : null;

  return (
    <div className="space-y-3 text-start">
      {/* Source Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <span className="inline-flex items-center gap-1.5 font-semibold text-[#A94A11]">
          <Film className="h-3.5 w-3.5 text-[#E8742A]" />
          <span>
            {config.heroBackgroundMode
              ? 'רקע הירו מלא · Autoplay & Loop'
              : config.showControls
                ? 'וידאו רגיל + פקדי נגן'
                : 'Autoplay & Loop (ללא פקדים)'}
          </span>
        </span>
        {sourceLabel && (
          <span className="rounded bg-secondary px-1.5 py-0.5 font-mono text-[10px] font-semibold text-foreground">
            {sourceLabel}
          </span>
        )}
      </div>

      {/* Video Source URL + Upload */}
      <div className="space-y-1.5">
        <label className="block text-[11px] font-semibold text-foreground">
          מקור וידאו (העלאת MP4/WebM או קישור YouTube / Vimeo)
        </label>
        <div className="flex flex-wrap items-center gap-1.5">
          <input
            type="url"
            dir="ltr"
            value={videoUrl}
            onChange={(e) => onChangeVideoUrl(e.target.value)}
            placeholder="https://youtube.com/... | https://vimeo.com/... | .mp4"
            className="flex-1 min-w-[160px] rounded-lg border border-border bg-card px-2.5 py-1.5 text-[11px] font-mono"
          />
          <button
            type="button"
            disabled={uploadingVideo}
            onClick={onTriggerUpload}
            className="inline-flex items-center gap-1 rounded-lg border border-border bg-secondary px-2.5 py-1.5 text-[11px] font-semibold text-foreground hover:bg-secondary/80 disabled:opacity-50 shrink-0 whitespace-nowrap"
          >
            {uploadingVideo ? (
              <Loader2 className="h-3 w-3 animate-spin" />
            ) : (
              <Upload className="h-3 w-3 text-[#E8742A]" />
            )}
            <span>העלאה</span>
          </button>
          {videoUrl && (
            <button
              type="button"
              onClick={() => onChangeVideoUrl('')}
              title="נקה קישור וידאו"
              className="rounded-lg border border-border bg-card p-1.5 text-destructive hover:bg-destructive/10 shrink-0"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Optional Poster / Fallback Image */}
      <div className="space-y-1">
        <label className="flex items-center gap-1 text-[11px] font-semibold text-foreground">
          <ImageIcon className="h-3 w-3 text-muted-foreground" />
          <span>תמונת פוסטר / גיבוי לחיבור איטי (אופציונלי)</span>
        </label>
        <input
          type="url"
          dir="ltr"
          value={config.posterUrl}
          onChange={(e) => onChangeConfig({ posterUrl: e.target.value })}
          placeholder="https://... או /images/..."
          className="w-full rounded-lg border border-border bg-card px-2.5 py-1.5 text-[11px] font-mono"
        />
      </div>

      {/* Mode Toggles */}
      <div className="space-y-1.5">
        <label className="flex items-center justify-between gap-2 rounded-lg border border-border/80 bg-card px-2.5 py-2 cursor-pointer">
          <div>
            <div className="text-[11px] font-semibold text-foreground">
              מצב רקע הירו מלא (Hero Background Mode)
            </div>
            <div className="text-[10px] text-muted-foreground">
              מציג את הווידאו על מסך מלא עם שכבת טקסט וכפתור פעולה מעליו
            </div>
          </div>
          <input
            type="checkbox"
            checked={config.heroBackgroundMode}
            onChange={(e) =>
              onChangeConfig({ heroBackgroundMode: e.target.checked })
            }
            className="h-4 w-4 accent-[#E8742A] shrink-0"
          />
        </label>

        <label className="flex items-center justify-between gap-2 rounded-lg border border-border/80 bg-card px-2.5 py-2 cursor-pointer">
          <div>
            <div className="text-[11px] font-semibold text-foreground">
              הפעלה אוטומטית ולולאה ללא פקדים (Autoplay & Loop)
            </div>
          </div>
          <input
            type="checkbox"
            checked={config.autoplayChromeless}
            onChange={(e) =>
              onChangeConfig({ autoplayChromeless: e.target.checked })
            }
            className="h-4 w-4 accent-[#E8742A] shrink-0"
          />
        </label>

        {config.heroBackgroundMode && (
          <label className="flex items-center justify-between gap-2 rounded-lg border border-border/80 bg-card px-2.5 py-2 cursor-pointer">
            <div>
              <div className="text-[11px] font-semibold text-foreground">
                שכבת טקסט וכפתור מעל הווידאו (Hero Text Overlay)
              </div>
            </div>
            <input
              type="checkbox"
              checked={config.showOverlayText}
              onChange={(e) =>
                onChangeConfig({ showOverlayText: e.target.checked })
              }
              className="h-4 w-4 accent-[#E8742A] shrink-0"
            />
          </label>
        )}

        <label className="flex items-center justify-between gap-2 rounded-lg border border-border/80 bg-card px-2.5 py-2 cursor-pointer">
          <div>
            <div className="text-[11px] font-semibold text-foreground">
              הצג פקדי נגן (Show Player Controls)
            </div>
            <div className="text-[10px] text-muted-foreground">
              כבוי כברירת מחדל לתצוגה נקייה לחלוטין
            </div>
          </div>
          <input
            type="checkbox"
            checked={config.showControls}
            onChange={(e) => onChangeConfig({ showControls: e.target.checked })}
            className="h-4 w-4 accent-[#E8742A] shrink-0"
          />
        </label>
      </div>

      {/* Hero Overlay Copy + CTA + Layout & Readability (when Hero Background Mode is ON) */}
      {config.heroBackgroundMode && (
        <div className="space-y-3 border-t border-border/70 pt-3">
          {config.showOverlayText && (
            <div className="space-y-2">
              <div className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
                טקסט וכפתור מעל הווידאו (Hero Overlay)
              </div>

              <div>
                <label className="block text-[11px] font-semibold mb-0.5">
                  כותרת ראשית (Headline)
                </label>
                <input
                  type="text"
                  value={config.headline}
                  onChange={(e) => onChangeConfig({ headline: e.target.value })}
                  className="w-full rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs font-semibold"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold mb-0.5">
                  כותרת משנה (Subheadline)
                </label>
                <textarea
                  rows={2}
                  value={config.subheadline}
                  onChange={(e) =>
                    onChangeConfig({ subheadline: e.target.value })
                  }
                  className="w-full rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs leading-relaxed"
                />
              </div>

              <div
                className={`grid gap-2 ${
                  compact ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2'
                }`}
              >
                <div>
                  <label className="block text-[11px] font-semibold mb-0.5">
                    טקסט כפתור CTA
                  </label>
                  <input
                    type="text"
                    value={config.ctaLabel}
                    onChange={(e) =>
                      onChangeConfig({ ctaLabel: e.target.value })
                    }
                    className="w-full rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold mb-0.5">
                    יעד קישור / עוגן (CTA Link)
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    value={config.ctaHref}
                    onChange={(e) =>
                      onChangeConfig({ ctaHref: e.target.value })
                    }
                    placeholder="#order / #sell-checkout"
                    className="w-full rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold mb-1">
                  צבע כפתור CTA
                </label>
                <div className="flex items-center gap-1.5">
                  {CTA_COLOR_PRESETS.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => onChangeConfig({ ctaColor: hex })}
                      aria-label={`צבע ${hex}`}
                      className={`h-6 w-6 rounded-full border-2 ${
                        config.ctaColor.toLowerCase() === hex.toLowerCase()
                          ? 'border-foreground scale-105'
                          : 'border-transparent'
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                  <input
                    type="color"
                    aria-label="צבע כפתור מותאם אישית"
                    value={config.ctaColor}
                    onChange={(e) =>
                      onChangeConfig({ ctaColor: e.target.value })
                    }
                    className="h-6 w-8 cursor-pointer rounded border border-border bg-card"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Layout & Readability */}
          <div className="space-y-2.5 border-t border-border/70 pt-3">
            <div className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
              פריסה וקריאות (Layout & Readability)
            </div>

            {/* Overlay Darkness Slider (0% - 80%) */}
            <div>
              <div className="flex items-center justify-between text-[11px] mb-1">
                <label className="font-semibold text-foreground">
                  עוצמת הצללת רקע (Overlay Darkness)
                </label>
                <span className="font-mono font-semibold text-[#A94A11] tabular-nums">
                  {config.overlayDarkness}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={80}
                step={5}
                value={config.overlayDarkness}
                onChange={(e) =>
                  onChangeConfig({
                    overlayDarkness: Math.max(
                      0,
                      Math.min(80, Number(e.target.value) || 0),
                    ),
                  })
                }
                className="w-full accent-[#E8742A]"
              />
            </div>

            {/* Content Alignment (RTL/LTR logical) */}
            <div>
              <label className="block text-[11px] font-semibold text-foreground mb-1">
                יישור תוכן (Alignment)
              </label>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { id: 'start', label: 'התחלה', icon: AlignRight },
                    { id: 'center', label: 'מרכז', icon: AlignCenter },
                    { id: 'end', label: 'סוף', icon: AlignLeft },
                  ] as {
                    id: VideoHeroAlignment;
                    label: string;
                    icon: typeof AlignCenter;
                  }[]
                ).map((opt) => {
                  const Icon = opt.icon;
                  const active = config.alignment === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onChangeConfig({ alignment: opt.id })}
                      className={`inline-flex items-center justify-center gap-1 rounded-lg border px-2 py-1.5 text-[11px] font-semibold transition-colors ${
                        active
                          ? 'border-[#E8742A] bg-[#E8742A]/12 text-[#A94A11]'
                          : 'border-border bg-card text-foreground hover:bg-secondary/60'
                      }`}
                    >
                      <Icon className="h-3 w-3" />
                      <span>{opt.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Hero Height */}
            <div>
              <label className="block text-[11px] font-semibold text-foreground mb-1">
                גובה הירו (Hero Height)
              </label>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { id: 'full', label: 'מסך מלא 100vh' },
                    { id: 'large', label: 'גדול 80vh' },
                    { id: 'compact', label: 'קומפקטי 60vh' },
                  ] as { id: VideoHeroHeight; label: string }[]
                ).map((opt) => {
                  const active = config.height === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onChangeConfig({ height: opt.id })}
                      className={`rounded-lg border px-2 py-1.5 text-[10px] font-semibold transition-colors text-center tabular-nums ${
                        active
                          ? 'border-[#E8742A] bg-[#E8742A]/12 text-[#A94A11]'
                          : 'border-border bg-card text-foreground hover:bg-secondary/60'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
