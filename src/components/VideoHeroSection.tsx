import { useState, type MouseEvent } from 'react';
import { Film, Pencil, RefreshCw, Trash2, Upload } from 'lucide-react';
import {
  ASSET_IMAGES,
  DEFAULT_VIDEO_HERO_CONFIG,
  type VideoHeroConfig,
} from '../shared/types.ts';
import { ChromelessVideo } from './ChromelessVideo.tsx';

interface VideoHeroSectionProps {
  videoUrl: string;
  config?: Partial<VideoHeroConfig> | null;
  fallbackPoster?: string;
  compactPreview?: boolean;
  /** Only true inside Admin Editor Canvas (NEVER in Preview mode or published pages) */
  editorMode?: boolean;
  onReplaceVideo?: () => void;
  onDeleteVideo?: () => void;
  onInlineChange?: (patch: Partial<VideoHeroConfig>) => void;
  onNavigate?: (path: string) => void;
  ctaClassName?: string;
  highlights?: string[];
}

export function resolveVideoHeroConfig(
  partial?: Partial<VideoHeroConfig> | null,
  fallbackShowControls = false,
): VideoHeroConfig {
  return {
    ...DEFAULT_VIDEO_HERO_CONFIG,
    showControls: fallbackShowControls,
    ...(partial ?? {}),
  };
}

export function VideoHeroSection({
  videoUrl,
  config: partialConfig,
  fallbackPoster = ASSET_IMAGES.orangeDetail,
  compactPreview = false,
  editorMode = false,
  onReplaceVideo,
  onDeleteVideo,
  onInlineChange,
  onNavigate,
  ctaClassName = '',
  highlights,
}: VideoHeroSectionProps) {
  const cfg = resolveVideoHeroConfig(partialConfig);
  const [inlineEditing, setInlineEditing] = useState(false);

  const trimmedUrl = videoUrl.trim();
  const poster = cfg.posterUrl.trim() || fallbackPoster;

  const handleCtaClick = (e: MouseEvent<HTMLAnchorElement>) => {
    if (editorMode) {
      e.preventDefault();
      return;
    }
    const target = cfg.ctaHref.trim();
    if (!target) {
      e.preventDefault();
      return;
    }
    if (target.startsWith('#')) {
      const el =
        document.querySelector(target) ||
        (target === '#checkout'
          ? document.querySelector('#sell-checkout') ||
            document.querySelector('#order')
          : null);
      if (el) {
        e.preventDefault();
        el.scrollIntoView({ behavior: 'smooth' });
      }
      return;
    }
    if (target.startsWith('/') && onNavigate) {
      e.preventDefault();
      onNavigate(target);
    }
  };

  // Standard (non-hero-background) clean chromeless video container
  if (!cfg.heroBackgroundMode) {
    return (
      <div className="group relative aspect-video w-full max-h-[85svh] md:max-h-screen overflow-hidden rounded-3xl bg-[#181411]">
        {trimmedUrl ? (
          <ChromelessVideo
            src={trimmedUrl}
            autoplay={true}
            showControls={false}
            objectFit="contain"
            poster={poster}
            fallbackImage={poster}
            title={cfg.headline || 'סרטון מוצר'}
            className="rounded-3xl"
          />
        ) : editorMode ? (
          <div className="flex h-full w-full flex-col items-center justify-center gap-2 rounded-3xl border border-dashed border-border bg-secondary/40 p-6 text-center">
            <Film className="h-6 w-6 text-[#E8742A]" />
            <p className="text-xs font-semibold text-foreground">
              הוסף וידאו (MP4 / WebM / YouTube / Vimeo)
            </p>
            {onReplaceVideo && (
              <button
                type="button"
                onClick={onReplaceVideo}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#E8742A] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#d5651e]"
              >
                <Upload className="h-3.5 w-3.5" />
                <span>העלאת וידאו</span>
              </button>
            )}
          </div>
        ) : null}

        {editorMode && trimmedUrl && (
          <div className="pointer-events-none absolute top-3 end-3 z-30 opacity-0 transition-opacity duration-150 group-hover:opacity-100">
            <div className="pointer-events-auto inline-flex items-center gap-1 rounded-lg bg-[#1d1815]/90 px-2 py-1 text-[#F8FAFC] shadow-lg backdrop-blur-sm">
              {onReplaceVideo && (
                <button
                  type="button"
                  onClick={onReplaceVideo}
                  className="inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-semibold hover:bg-white/15"
                >
                  <RefreshCw className="h-3 w-3" />
                  <span>החלף וידאו</span>
                </button>
              )}
              {onDeleteVideo && (
                <button
                  type="button"
                  onClick={onDeleteVideo}
                  className="inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-semibold text-red-300 hover:bg-red-500/20"
                >
                  <Trash2 className="h-3 w-3" />
                  <span>הסר</span>
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    );
  }

  // Full-Screen Hero Background Mode — bounded within desktop (dvh/max-h-screen)
  // and mobile portrait (svh) viewports so the bottom of the video never overflows.
  const heightClass = compactPreview
    ? cfg.height === 'compact'
      ? 'h-[240px]'
      : cfg.height === 'large'
        ? 'h-[300px]'
        : 'h-[360px]'
    : cfg.height === 'compact'
      ? 'h-[55svh] max-h-[60svh] md:h-[60dvh] md:max-h-[65dvh]'
      : cfg.height === 'large'
        ? 'h-[75svh] max-h-[80svh] md:h-[80dvh] md:max-h-[85dvh]'
        : 'h-[calc(100svh-4rem)] max-h-[100svh] md:h-[calc(100dvh-4rem)] md:max-h-screen';

  const alignItemsClass =
    cfg.alignment === 'center'
      ? 'items-center text-center mx-auto'
      : cfg.alignment === 'end'
        ? 'items-end text-end ms-auto'
        : 'items-start text-start me-auto';

  // Scale scrim stops smoothly from Overlay Darkness slider (0%..80%)
  const darkness = Math.max(0, Math.min(80, cfg.overlayDarkness));
  const bottomAlpha = Math.min(0.92, (darkness / 50) * 0.7);
  const midAlpha = Math.min(0.75, (darkness / 50) * 0.4);
  const topAlpha = Math.min(0.6, (darkness / 50) * 0.3);

  return (
    <section
      className={`group w-full max-w-full ${heightClass} relative overflow-hidden [contain:layout_paint] flex items-center bg-[#181411]`}
    >
      {/* Background Video Layer (z-0) */}
      <div className="absolute inset-0 flex h-full w-full items-center justify-center overflow-hidden z-0 pointer-events-none">
        {trimmedUrl ? (
          <ChromelessVideo
            src={trimmedUrl}
            autoplay={true}
            showControls={false}
            coverScale={false}
            objectFit="contain"
            poster={poster}
            fallbackImage={poster}
            title={cfg.headline || 'סרטון רקע ראשי'}
          />
        ) : (
          <img
            src={poster}
            alt={cfg.headline || 'תמונת רקע'}
            className="h-full w-full object-contain object-center"
          />
        )}
      </div>

      {/* Contrast Scrim Overlay (z-10, pointer-events-none) */}
      <div
        aria-hidden="true"
        className="absolute inset-0 z-10 pointer-events-none bg-gradient-to-t from-black/70 via-black/40 to-black/30"
        style={{
          backgroundImage: `linear-gradient(to top, rgba(0, 0, 0, ${bottomAlpha.toFixed(3)}), rgba(0, 0, 0, ${midAlpha.toFixed(3)}), rgba(0, 0, 0, ${topAlpha.toFixed(3)}))`,
        }}
      />

      {/* Foreground Content Layer (z-20) */}
      {cfg.showOverlayText && (
        <div
          className={`relative z-20 mx-auto w-full max-w-6xl ${
            compactPreview ? 'px-5 py-8' : 'px-4 sm:px-6 lg:px-8 py-12 sm:py-24'
          }`}
        >
          <div
            className={`flex flex-col ${alignItemsClass} ${
              compactPreview ? 'max-w-md gap-3' : 'max-w-2xl gap-4 sm:gap-5'
            }`}
          >
            {editorMode && inlineEditing && onInlineChange ? (
              <div className="w-full space-y-2.5 rounded-xl bg-black/55 p-3.5 backdrop-blur-sm border border-white/20">
                <input
                  type="text"
                  value={cfg.headline}
                  onChange={(e) => onInlineChange({ headline: e.target.value })}
                  placeholder="כותרת ראשית"
                  className="w-full rounded-lg border border-white/25 bg-black/40 px-3 py-1.5 font-editorial text-lg font-bold text-[#F8FAFC] placeholder:text-[#94A3B8]"
                />
                <textarea
                  rows={2}
                  value={cfg.subheadline}
                  onChange={(e) =>
                    onInlineChange({ subheadline: e.target.value })
                  }
                  placeholder="כותרת משנה"
                  className="w-full rounded-lg border border-white/25 bg-black/40 px-3 py-1.5 text-xs text-[#F8FAFC] placeholder:text-[#94A3B8]"
                />
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={cfg.ctaLabel}
                    onChange={(e) =>
                      onInlineChange({ ctaLabel: e.target.value })
                    }
                    placeholder="טקסט כפתור CTA"
                    className="flex-1 rounded-lg border border-white/25 bg-black/40 px-3 py-1.5 text-xs font-semibold text-[#F8FAFC]"
                  />
                  <button
                    type="button"
                    onClick={() => setInlineEditing(false)}
                    className="rounded-lg bg-[#E8742A] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#d5651e]"
                  >
                    סיום
                  </button>
                </div>
              </div>
            ) : (
              <>
                {cfg.headline && (
                  <h1
                    className={`font-editorial font-bold tracking-tight text-[#F8FAFC] drop-shadow-sm ${
                      compactPreview
                        ? 'text-xl sm:text-2xl leading-[1.2]'
                        : 'text-3xl sm:text-5xl lg:text-6xl leading-[1.15]'
                    }`}
                  >
                    {cfg.headline}
                  </h1>
                )}

                {cfg.subheadline && (
                  <p
                    className={`text-[#F8FAFC]/90 leading-[1.6] drop-shadow-xs ${
                      compactPreview
                        ? 'text-xs sm:text-sm'
                        : 'text-sm sm:text-lg lg:text-xl'
                    }`}
                  >
                    {cfg.subheadline}
                  </p>
                )}

                {cfg.ctaLabel && (
                  <div className="pt-1 max-w-full">
                    <a
                      href={cfg.ctaHref || '#order'}
                      onClick={handleCtaClick}
                      className={`inline-flex max-w-full items-center justify-center rounded-full ${
                        ctaClassName.includes('font-') ? '' : 'font-semibold'
                      } text-white shadow-md transition-all duration-150 hover:opacity-95 active:scale-[0.98] whitespace-nowrap ${
                        compactPreview
                          ? 'px-5 py-2 text-xs'
                          : `min-h-[48px] px-6 sm:px-8 py-3 sm:py-3.5 ${
                              ctaClassName.includes('text-[') ? '' : 'text-base'
                            }`
                      } ${ctaClassName}`}
                      style={{ backgroundColor: cfg.ctaColor || '#E8742A' }}
                    >
                      {cfg.ctaLabel}
                    </a>
                  </div>
                )}

                {highlights && highlights.length > 0 && !compactPreview && (
                  <p className="pt-2 text-xs sm:text-sm font-medium text-[#F8FAFC]/85 drop-shadow-xs">
                    {highlights.join(' · ')}
                  </p>
                )}
              </>
            )}
          </div>
        </div>
      )}

      {/* Editor-Only Lightweight Hover Toolbar — never rendered in Preview mode or live pages */}
      {editorMode && (
        <div className="pointer-events-none absolute top-3 end-3 z-30 opacity-0 transition-opacity duration-150 group-hover:opacity-100">
          <div className="pointer-events-auto inline-flex items-center gap-1 rounded-lg bg-[#1d1815]/92 px-2 py-1 text-[#F8FAFC] shadow-lg backdrop-blur-sm">
            {onReplaceVideo && (
              <button
                type="button"
                onClick={onReplaceVideo}
                className="inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-semibold hover:bg-white/15 whitespace-nowrap"
              >
                <RefreshCw className="h-3 w-3" />
                <span>החלף וידאו</span>
              </button>
            )}
            {onInlineChange && cfg.showOverlayText && (
              <button
                type="button"
                onClick={() => setInlineEditing((prev) => !prev)}
                className={`inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-semibold whitespace-nowrap ${
                  inlineEditing
                    ? 'bg-[#E8742A] text-white'
                    : 'hover:bg-white/15'
                }`}
              >
                <Pencil className="h-3 w-3" />
                <span>{inlineEditing ? 'סיום עריכה' : 'עריכת טקסט'}</span>
              </button>
            )}
            {onDeleteVideo && trimmedUrl && (
              <button
                type="button"
                onClick={onDeleteVideo}
                className="inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-semibold text-red-300 hover:bg-red-500/20 whitespace-nowrap"
              >
                <Trash2 className="h-3 w-3" />
                <span>הסר</span>
              </button>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
