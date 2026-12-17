import { Film } from 'lucide-react';
import {
  ASSET_IMAGES,
  DEFAULT_HOME_PAGE_CONFIG,
  type HomeVideoItem,
} from '../shared/types.ts';
import { ChromelessVideo } from './ChromelessVideo.tsx';

interface VideoShowcaseSectionProps {
  eyebrow?: string;
  title?: string;
  subtitle?: string;
  videos?: HomeVideoItem[];
  editorPreviewEmpty?: boolean;
}

export function VideoShowcaseSection({
  eyebrow = DEFAULT_HOME_PAGE_CONFIG.videoEyebrow,
  title = DEFAULT_HOME_PAGE_CONFIG.videoTitle,
  subtitle = DEFAULT_HOME_PAGE_CONFIG.videoSubtitle,
  videos = [],
  editorPreviewEmpty = false,
}: VideoShowcaseSectionProps) {
  const validVideos = videos.filter((v) => Boolean(v.url && v.url.trim()));

  if (validVideos.length === 0) {
    if (!editorPreviewEmpty) return null;
    return (
      <section id="video" className="border-t border-border/70 py-14 sm:py-18">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
          <div className="rounded-2xl border border-dashed border-border bg-card/80 p-8 text-center space-y-2">
            <div className="mx-auto inline-flex h-11 w-11 items-center justify-center rounded-xl bg-[#E8742A]/12 text-[#C85E1B]">
              <Film className="h-5 w-5" aria-hidden="true" />
            </div>
            <h3 className="font-editorial text-xl font-bold text-foreground">
              אזור הווידאו פעיל — הוסיפו סרטון בלשונית ״וידאו״
            </h3>
            <p className="text-xs sm:text-sm text-muted-foreground max-w-md mx-auto">
              העלו קובץ MP4 / WebM / MOV או הדביקו קישור YouTube / Shorts /
              Vimeo והסרטון יופיע כאן מיד.
            </p>
          </div>
        </div>
      </section>
    );
  }

  const isSinglePortrait =
    validVideos.length === 1 && validVideos[0].aspectRatio === '9:16';

  const gridClass =
    validVideos.length === 1
      ? isSinglePortrait
        ? 'grid-cols-1 max-w-[440px] mx-auto w-full'
        : 'grid-cols-1 max-w-5xl mx-auto w-full'
      : validVideos.length === 2
        ? 'grid-cols-1 md:grid-cols-2'
        : 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3';

  return (
    <section id="video" className="border-t border-border/70 py-16 sm:py-22">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        {(eyebrow || title || subtitle) && (
          <div className="max-w-2xl text-start">
            {eyebrow && (
              <p className="text-xs sm:text-sm font-medium text-[#B95619] mb-2">
                {eyebrow}
              </p>
            )}
            {title && (
              <h2 className="font-editorial text-3xl sm:text-4xl font-bold tracking-tight text-foreground">
                {title}
              </h2>
            )}
            {subtitle && (
              <p className="mt-3 text-sm sm:text-base leading-relaxed text-muted-foreground">
                {subtitle}
              </p>
            )}
          </div>
        )}

        <div className={`mt-10 grid gap-6 ${gridClass}`}>
          {validVideos.map((vid) => {
            const aspectClass =
              vid.aspectRatio === '9:16'
                ? 'aspect-[9/16] w-full max-h-[85svh] md:max-h-[calc(100dvh-6rem)]'
                : vid.aspectRatio === '4:3'
                  ? 'aspect-[4/3] w-full max-h-[85svh] md:max-h-[calc(100dvh-6rem)]'
                  : 'aspect-video w-full max-h-[85svh] md:max-h-[calc(100dvh-6rem)]';

            return (
              <article
                key={vid.id}
                className="flex w-full flex-col overflow-hidden rounded-2xl border border-border/80 bg-card shadow-xs"
              >
                <div
                  className={`relative flex items-center justify-center overflow-hidden bg-[#181411] ${aspectClass}`}
                >
                  <ChromelessVideo
                    src={vid.url}
                    autoplay={true}
                    showControls={false}
                    coverScale={false}
                    objectFit="contain"
                    aspectHint={vid.aspectRatio}
                    poster={vid.posterUrl || ASSET_IMAGES.heroColors}
                    fallbackImage={vid.posterUrl || ASSET_IMAGES.heroColors}
                    title={vid.title || title || 'סרטון הדגמה'}
                  />
                </div>

                {(vid.title.trim() || vid.caption.trim()) && (
                  <div className="p-4 sm:p-5 text-start border-t border-border/60">
                    {vid.title.trim() && (
                      <h3 className="text-base font-semibold text-foreground">
                        {vid.title}
                      </h3>
                    )}
                    {vid.caption.trim() && (
                      <p className="mt-1 text-xs sm:text-sm leading-relaxed text-muted-foreground">
                        {vid.caption}
                      </p>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
