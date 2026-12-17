import { useEffect, useId, useRef, useState } from 'react';
import { SafeImage } from './SafeImage.tsx';

export type ParsedVideoSource =
  | { kind: 'youtube'; id: string; isShort: boolean; rawUrl: string }
  | { kind: 'vimeo'; id: string; rawUrl: string }
  | { kind: 'gdrive'; id: string; rawUrl: string }
  | { kind: 'native'; src: string; rawUrl: string };

/**
 * Extracts an 11-character YouTube VIDEO_ID from any YouTube URL format:
 * youtube.com/watch?v=, youtu.be/, youtube.com/shorts/, youtube.com/embed/,
 * youtube-nocookie.com/embed/, or youtube.com/live/.
 */
export function extractYouTubeVideoId(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  const ytPatterns = [
    /(?:(?:m\.|www\.)?youtube\.com\/watch\?(?:[^#]*&)?v=)([A-Za-z0-9_-]{11})/i,
    /(?:youtu\.be\/)([A-Za-z0-9_-]{11})/i,
    /(?:(?:m\.|www\.)?youtube(?:-nocookie)?\.com\/(?:embed|shorts|live)\/)([A-Za-z0-9_-]{11})/i,
  ];

  for (const re of ytPatterns) {
    const match = re.exec(trimmed);
    if (match?.[1]) {
      return match[1];
    }
  }
  return null;
}

/**
 * Builds a clean, privacy-enhanced YouTube embed URL that auto-starts muted
 * and loops continuously with all YouTube controls, branding, and chrome hidden.
 */
export function buildCleanYouTubeEmbedUrl(
  videoId: string,
  _options?: { autoplay?: boolean; showControls?: boolean },
): string {
  const base = `https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&mute=1&loop=1&playlist=${videoId}&controls=0&modestbranding=1&rel=0&showinfo=0&iv_load_policy=3&playsinline=1&disablekb=1&fs=0&enablejsapi=1`;

  if (typeof window !== 'undefined' && window.location?.origin) {
    return `${base}&origin=${encodeURIComponent(window.location.origin)}`;
  }
  return base;
}

export function parseVideoSource(rawUrl: string): ParsedVideoSource {
  const trimmed = rawUrl.trim();

  const ytId = extractYouTubeVideoId(trimmed);
  if (ytId) {
    const isShort = /youtube(?:-nocookie)?\.com\/shorts\//i.test(trimmed);
    return { kind: 'youtube', id: ytId, isShort, rawUrl: trimmed };
  }

  // Vimeo: vimeo.com/123456789 or player.vimeo.com/video/123456789
  const vimeoPatterns = [
    /(?:player\.vimeo\.com\/video\/)(\d{6,14})/i,
    /(?:vimeo\.com\/(?:channels\/[^/]+\/|groups\/[^/]+\/videos\/|video\/)?)(\d{6,14})/i,
  ];
  for (const re of vimeoPatterns) {
    const match = re.exec(trimmed);
    if (match?.[1]) {
      return { kind: 'vimeo', id: match[1], rawUrl: trimmed };
    }
  }

  // Google Drive: /file/d/<ID>, ?id=<ID>
  const drivePatterns = [
    /drive\.google\.com\/file\/d\/([A-Za-z0-9_-]{10,120})/i,
    /drive\.google\.com\/(?:open|uc)\?[^#]*\bid=([A-Za-z0-9_-]{10,120})/i,
    /drive\.usercontent\.google\.com\/download\?[^#]*\bid=([A-Za-z0-9_-]{10,120})/i,
  ];
  for (const re of drivePatterns) {
    const match = re.exec(trimmed);
    if (match?.[1]) {
      return { kind: 'gdrive', id: match[1], rawUrl: trimmed };
    }
  }

  return { kind: 'native', src: trimmed, rawUrl: trimmed };
}

interface YouTubeBackgroundEmbedProps {
  videoId: string;
  isShort: boolean;
  autoplay: boolean;
  showControls: boolean;
  coverScale: boolean;
  objectFit: 'contain' | 'cover';
  aspectHint?: '16:9' | '9:16' | '4:3';
  poster?: string;
  title: string;
  className: string;
}

function YouTubeBackgroundEmbed({
  videoId,
  isShort,
  autoplay,
  showControls,
  coverScale,
  objectFit,
  aspectHint,
  poster,
  title,
  className,
}: YouTubeBackgroundEmbedProps) {
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const playerId = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const [isPlaying, setIsPlaying] = useState(false);
  const durationRef = useRef<number>(0);
  const receivedApiMessageRef = useRef<boolean>(false);

  const embedUrl = buildCleanYouTubeEmbedUrl(videoId, {
    autoplay,
    showControls,
  });

  const postCommand = (func: string, args: unknown[] = []) => {
    const win = iframeRef.current?.contentWindow;
    if (!win) return;
    try {
      win.postMessage(
        JSON.stringify({
          event: 'command',
          func,
          args,
          id: playerId,
          channel: 'widget',
        }),
        '*',
      );
    } catch {
      // Ignore cross-origin postMessage errors before iframe init
    }
  };

  const subscribeAndPlay = () => {
    const win = iframeRef.current?.contentWindow;
    if (!win) return;
    try {
      win.postMessage(
        JSON.stringify({
          event: 'listening',
          id: playerId,
          channel: 'widget',
        }),
        '*',
      );
      if (autoplay) {
        postCommand('mute');
        postCommand('playVideo');
      }
    } catch {
      // Ignore pre-init errors
    }
  };

  useEffect(() => {
    setIsPlaying(false);
    durationRef.current = 0;
    receivedApiMessageRef.current = false;

    // Only fallback-reveal if YouTube postMessage API never responded at all;
    // if YouTube explicitly reports paused/unstarted (e.g. mobile Low Power Mode),
    // keep the clean poster over it so paused YouTube play/control chrome never appears.
    const revealFallback = window.setTimeout(() => {
      if (!receivedApiMessageRef.current) {
        setIsPlaying(true);
      }
    }, 3400);

    const handleMessage = (event: MessageEvent) => {
      if (
        typeof event.origin === 'string' &&
        !event.origin.includes('youtube.com') &&
        !event.origin.includes('youtube-nocookie.com')
      ) {
        return;
      }
      if (
        iframeRef.current?.contentWindow &&
        event.source !== iframeRef.current.contentWindow
      ) {
        return;
      }

      let payload: {
        event?: string;
        info?:
          | number
          | {
              playerState?: number;
              currentTime?: number;
              duration?: number;
            };
      } | null = null;

      if (typeof event.data === 'string') {
        try {
          payload = JSON.parse(event.data);
        } catch {
          return;
        }
      } else if (event.data && typeof event.data === 'object') {
        payload = event.data as typeof payload;
      }

      if (!payload) return;
      receivedApiMessageRef.current = true;

      if (payload.event === 'onReady') {
        if (autoplay) {
          postCommand('mute');
          postCommand('playVideo');
        }
        return;
      }

      // Track duration/currentTime from infoDelivery to loop slightly before end
      // so related-video overlays never flash at the end of a cycle
      if (
        payload.event === 'infoDelivery' &&
        payload.info &&
        typeof payload.info === 'object'
      ) {
        if (
          typeof payload.info.duration === 'number' &&
          payload.info.duration > 0
        ) {
          durationRef.current = payload.info.duration;
        }
        if (
          payload.info.playerState === 1 ||
          (typeof payload.info.currentTime === 'number' &&
            payload.info.currentTime > 0.1)
        ) {
          setIsPlaying(true);
        }
        if (
          autoplay &&
          !showControls &&
          typeof payload.info.currentTime === 'number' &&
          durationRef.current > 1.5 &&
          payload.info.currentTime >= durationRef.current - 0.35
        ) {
          postCommand('seekTo', [0, true]);
          postCommand('playVideo');
          return;
        }
      }

      // Listen directly to YouTube onStateChange (0 = ENDED, 1 = PLAYING, 2 = PAUSED)
      const state =
        payload.event === 'onStateChange' && typeof payload.info === 'number'
          ? payload.info
          : payload.event === 'infoDelivery' &&
              payload.info &&
              typeof payload.info === 'object' &&
              typeof payload.info.playerState === 'number'
            ? payload.info.playerState
            : null;

      if (state === 1) {
        setIsPlaying(true);
      } else if (state === 0 && autoplay) {
        postCommand('seekTo', [0, true]);
        postCommand('playVideo');
      } else if (
        (state === -1 || state === 2 || state === 5) &&
        autoplay &&
        !showControls
      ) {
        postCommand('mute');
        postCommand('playVideo');
      }
    };

    window.addEventListener('message', handleMessage);

    // Mobile autoplay recovery: trigger mute + play on gesture, scroll, or visibility
    const retryPlayback = () => {
      if (!autoplay) return;
      postCommand('mute');
      postCommand('playVideo');
    };

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        retryPlayback();
      }
    };

    window.addEventListener('touchstart', retryPlayback, { passive: true });
    window.addEventListener('pointerdown', retryPlayback, { passive: true });
    window.addEventListener('scroll', retryPlayback, { passive: true, once: true });
    document.addEventListener('visibilitychange', handleVisibility);

    // Retry briefly after mount for mobile browsers where onReady fires before listener attaches
    const bootTimer1 = window.setTimeout(subscribeAndPlay, 350);
    const bootTimer2 = window.setTimeout(subscribeAndPlay, 1100);
    const bootTimer3 = window.setTimeout(subscribeAndPlay, 2200);

    return () => {
      window.clearTimeout(revealFallback);
      window.clearTimeout(bootTimer1);
      window.clearTimeout(bootTimer2);
      window.clearTimeout(bootTimer3);
      window.removeEventListener('message', handleMessage);
      window.removeEventListener('touchstart', retryPlayback);
      window.removeEventListener('pointerdown', retryPlayback);
      window.removeEventListener('scroll', retryPlayback);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [videoId, autoplay, showControls, playerId]);

  const effectivePoster =
    poster || `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;

  const effectiveIsShort = isShort || aspectHint === '9:16';

  // Slightly scale up the iframe inside the overflow-hidden container to crop out
  // YouTube's top title bar and bottom watermark/logo cleanly without distorting framing.
  const iframeSizingClass =
    objectFit === 'contain'
      ? 'h-full w-full scale-[1.14] border-0 pointer-events-none select-none'
      : effectiveIsShort
        ? coverScale
          ? 'absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 border-0 pointer-events-none select-none w-[132%] h-[max(165%,calc(100%+220px))] md:w-[max(135%,100%)] md:h-[max(165%,185cqw)]'
          : 'absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 border-0 pointer-events-none select-none w-[140%] h-[max(160%,calc(100%+200px))]'
        : coverScale
          ? 'absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 border-0 pointer-events-none select-none w-[max(145%,205cqh)] h-[max(150%,calc(100%+200px),80cqw)]'
          : 'absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 border-0 pointer-events-none select-none w-[140%] h-[max(150%,calc(100%+180px))]';

  return (
    <div
      className={`relative flex h-full w-full max-h-full max-w-full items-center justify-center overflow-hidden [contain:layout_paint] bg-[#181411] pointer-events-none select-none ${
        coverScale && objectFit === 'cover' ? '[container-type:size]' : ''
      } ${className}`}
    >
      {/* Dark / poster-image layer on top until video actually starts playing */}
      <div
        aria-hidden="true"
        className={`absolute inset-0 z-10 flex items-center justify-center bg-[#181411] transition-opacity duration-500 pointer-events-none ${
          isPlaying ? 'opacity-0' : 'opacity-100'
        }`}
      >
        <SafeImage
          src={effectivePoster}
          alt={title}
          className={`h-full w-full ${
            objectFit === 'cover' ? 'object-cover' : 'object-contain object-center'
          }`}
        />
      </div>

      <iframe
        ref={iframeRef}
        id={playerId}
        key={`${videoId}-chromeless-${objectFit}`}
        src={embedUrl}
        title={title}
        allow="autoplay; encrypted-media; picture-in-picture"
        allowFullScreen={false}
        tabIndex={-1}
        onLoad={subscribeAndPlay}
        className={iframeSizingClass}
      />
    </div>
  );
}

interface ChromelessVideoProps {
  src: string;
  autoplay?: boolean;
  showControls?: boolean;
  coverScale?: boolean;
  objectFit?: 'contain' | 'cover';
  aspectHint?: '16:9' | '9:16' | '4:3';
  poster?: string;
  fallbackImage?: string;
  title?: string;
  className?: string;
}

/**
 * Renders a clean, responsive autoplay & looping video canvas with zero
 * player chrome, controls, or borders by default.
 * Supports uploaded MP4/WebM, direct video URLs, YouTube (incl. Shorts), Vimeo,
 * and Google Drive, with full mobile iOS Safari / Android Chrome autoplay handling.
 */
export function ChromelessVideo({
  src,
  autoplay = true,
  showControls = false,
  coverScale = false,
  objectFit = 'contain',
  aspectHint,
  poster,
  fallbackImage,
  title = 'סרטון מוצר',
  className = '',
}: ChromelessVideoProps) {
  const parsed = parseVideoSource(src);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [nativeFailed, setNativeFailed] = useState(false);

  const nativeVideoSrc =
    parsed.kind === 'gdrive'
      ? `/api/media/drive/${parsed.id}`
      : parsed.kind === 'native'
        ? parsed.src
        : '';

  useEffect(() => {
    setNativeFailed(false);
  }, [src]);

  useEffect(() => {
    if (!nativeVideoSrc || nativeFailed) return;
    const el = videoRef.current;
    if (!el) return;

    // Always enforce chromeless, continuous muted inline playback across desktop & mobile
    el.controls = false;
    el.removeAttribute('controls');
    el.muted = true;
    el.defaultMuted = true;
    el.playsInline = true;
    el.loop = true;
    el.setAttribute('muted', '');
    el.setAttribute('playsinline', '');
    el.setAttribute('webkit-playsinline', '');
    el.setAttribute('autoplay', '');
    el.setAttribute('loop', '');

    const attemptPlay = () => {
      if (!el.paused) return;
      el.muted = true;
      el.defaultMuted = true;
      const p = el.play();
      if (p && typeof p.catch === 'function') {
        p.catch(() => {
          // Will retry on visibility / intersection / first mobile touch
        });
      }
    };

    attemptPlay();

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        attemptPlay();
      }
    };

    window.addEventListener('touchstart', attemptPlay, {
      passive: true,
      once: true,
    });
    window.addEventListener('pointerdown', attemptPlay, {
      passive: true,
      once: true,
    });
    document.addEventListener('visibilitychange', handleVisibility);

    let observer: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== 'undefined') {
      observer = new IntersectionObserver(
        (entries) => {
          if (entries.some((entry) => entry.isIntersecting)) {
            attemptPlay();
          }
        },
        { threshold: 0.1 },
      );
      observer.observe(el);
    }

    return () => {
      window.removeEventListener('touchstart', attemptPlay);
      window.removeEventListener('pointerdown', attemptPlay);
      document.removeEventListener('visibilitychange', handleVisibility);
      observer?.disconnect();
    };
  }, [autoplay, nativeVideoSrc, nativeFailed, showControls]);

  const forcePlay = (el: HTMLVideoElement) => {
    el.controls = false;
    el.removeAttribute('controls');
    el.muted = true;
    el.defaultMuted = true;
    el.playsInline = true;
    el.loop = true;
    el.setAttribute('muted', '');
    el.setAttribute('playsinline', '');
    el.setAttribute('webkit-playsinline', '');
    el.setAttribute('autoplay', '');
    el.setAttribute('loop', '');
    el.play().catch(() => {});
  };

  if (parsed.kind === 'youtube') {
    return (
      <YouTubeBackgroundEmbed
        videoId={parsed.id}
        isShort={parsed.isShort}
        autoplay={true}
        showControls={false}
        coverScale={coverScale}
        objectFit={objectFit}
        aspectHint={aspectHint}
        poster={poster || fallbackImage}
        title={title}
        className={className}
      />
    );
  }

  if (parsed.kind === 'vimeo') {
    const embedUrl = `https://player.vimeo.com/video/${parsed.id}?background=1&autoplay=1&loop=1&muted=1&autopause=0&playsinline=1`;

    return (
      <div
        className={`relative flex h-full w-full max-h-full max-w-full items-center justify-center overflow-hidden [contain:layout_paint] bg-[#181411] pointer-events-none select-none ${
          coverScale && objectFit === 'cover' ? '[container-type:size]' : ''
        } ${className}`}
      >
        <iframe
          key={`${parsed.id}-chromeless-${objectFit}`}
          src={embedUrl}
          title={title}
          allow="autoplay; picture-in-picture"
          allowFullScreen={false}
          tabIndex={-1}
          className={
            objectFit === 'contain'
              ? 'h-full w-full scale-[1.12] border-0 pointer-events-none select-none'
              : `absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 border-0 pointer-events-none select-none ${
                  coverScale
                    ? 'w-[max(140%,205cqh)] h-[max(145%,calc(100%+180px),80cqw)]'
                    : 'w-[140%] h-[max(145%,calc(100%+160px))]'
                }`
          }
        />
      </div>
    );
  }

  if (parsed.kind === 'gdrive' && nativeFailed) {
    return (
      <div
        className={`relative flex h-full w-full max-h-full max-w-full items-center justify-center overflow-hidden [contain:layout_paint] bg-[#181411] pointer-events-none select-none ${className}`}
      >
        <iframe
          key={`drive-${parsed.id}-chromeless-${objectFit}`}
          src={`https://drive.google.com/file/d/${parsed.id}/preview?autoplay=1&mute=1`}
          title={title}
          allow="autoplay; encrypted-media"
          allowFullScreen={false}
          tabIndex={-1}
          className={
            objectFit === 'contain'
              ? 'h-full w-full scale-[1.12] border-0 pointer-events-none select-none'
              : 'absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[140%] h-[max(150%,calc(100%+180px))] border-0 pointer-events-none select-none'
          }
        />
      </div>
    );
  }

  if (nativeFailed && (poster || fallbackImage)) {
    return (
      <div
        className={`relative flex h-full w-full max-h-full max-w-full items-center justify-center overflow-hidden bg-[#181411] ${className}`}
      >
        <SafeImage
          src={poster || fallbackImage || ''}
          alt={title}
          className={`h-full w-full ${
            objectFit === 'cover' ? 'object-cover' : 'object-contain object-center'
          }`}
        />
      </div>
    );
  }

  // Keep prop referenced for backwards-compatible signature without ever rendering controls
  void autoplay;
  void showControls;

  return (
    <div
      className={`relative flex h-full w-full max-h-full max-w-full items-center justify-center overflow-hidden [contain:layout_paint] bg-[#181411] pointer-events-none select-none ${className}`}
    >
      <video
        ref={videoRef}
        key={`${nativeVideoSrc}-chromeless-${objectFit}`}
        src={nativeVideoSrc}
        poster={poster || fallbackImage}
        autoPlay
        loop
        muted
        playsInline
        disablePictureInPicture
        disableRemotePlayback
        controlsList="nodownload noplaybackrate noremoteplayback"
        preload="auto"
        aria-label={title}
        onLoadedMetadata={(e) => forcePlay(e.currentTarget)}
        onCanPlay={(e) => forcePlay(e.currentTarget)}
        onError={() => setNativeFailed(true)}
        className={`h-full w-full max-h-full max-w-full ${
          objectFit === 'cover' ? 'object-cover' : 'object-contain'
        } object-center chromeless-video pointer-events-none select-none`}
      />
    </div>
  );
}
