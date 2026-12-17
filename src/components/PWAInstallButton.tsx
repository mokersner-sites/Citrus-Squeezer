import { useState } from 'react';
import { Download, PlusSquare, Share, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall.ts';

export function PWAInstallButton() {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        aria-label="הוספה למסך הבית"
        title="הוספה למסך הבית"
        className="inline-flex h-9 w-9 lg:h-auto lg:w-auto items-center justify-center gap-1.5 rounded-full border border-border/80 bg-card/90 p-0 lg:px-3.5 lg:py-2 text-sm font-medium text-foreground shadow-xs transition-all duration-150 hover:bg-secondary active:scale-[0.98] whitespace-nowrap shrink-0"
      >
        <Download className="h-4 w-4 text-[#E8742A]" aria-hidden="true" />
        <span className="hidden lg:inline">התקנת אפליקציה</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          aria-label="הוספה למסך הבית"
          title="הוספה למסך הבית"
          className="inline-flex h-9 w-9 lg:h-auto lg:w-auto items-center justify-center gap-1.5 rounded-full border border-border/80 bg-card/90 p-0 lg:px-3.5 lg:py-2 text-sm font-medium text-foreground shadow-xs transition-all duration-150 hover:bg-secondary active:scale-[0.98] whitespace-nowrap shrink-0"
        >
          <Download className="h-4 w-4 text-[#E8742A]" aria-hidden="true" />
          <span className="hidden lg:inline">הוספה למסך הבית</span>
        </button>

        {showIOSGuide && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="ios-install-title"
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
            onClick={() => setShowIOSGuide(false)}
          >
            <div
              className="w-full max-w-sm rounded-2xl border border-border bg-card p-6 text-start shadow-xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <img
                    src="/apple-touch-icon.png?v=2"
                    alt="אייקון אפליקציית Citrus Squeezer"
                    className="h-14 w-14 rounded-2xl border border-border/70 shadow-sm object-cover shrink-0"
                  />
                  <div>
                    <h3
                      id="ios-install-title"
                      className="font-editorial text-lg font-bold text-foreground"
                    >
                      הוספה למסך הבית
                    </h3>
                    <p className="text-xs text-muted-foreground">
                      citrus squeezer · גישה מהירה כאפליקציה
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="סגירה"
                  className="rounded-lg p-1.5 text-muted-foreground hover:bg-secondary hover:text-foreground transition-colors"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <ol className="mt-5 space-y-3 text-sm text-foreground/90">
                <li className="flex items-center gap-2.5">
                  <Share
                    className="h-4 w-4 shrink-0 text-[#E8742A]"
                    aria-hidden="true"
                  />
                  <span>
                    1. הקישו על כפתור <strong>השיתוף (Share)</strong> בסרגל
                    התחתון של Safari.
                  </span>
                </li>
                <li className="flex items-center gap-2.5">
                  <PlusSquare
                    className="h-4 w-4 shrink-0 text-[#E8742A]"
                    aria-hidden="true"
                  />
                  <span>
                    2. גללו למטה ובחרו <strong>הוספה למסך הבית</strong> (Add to
                    Home Screen).
                  </span>
                </li>
              </ol>

              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-6 w-full rounded-xl bg-[#231d19] py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#352c26]"
              >
                הבנתי, סגירה
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-4 start-4 z-50 flex items-center gap-2 rounded-xl border border-amber-700/30 bg-[#231d19] px-3.5 py-2 text-xs font-medium text-[#F8FAFC] shadow-lg"
    >
      <WifiOff className="h-3.5 w-3.5 text-[#E8742A]" aria-hidden="true" />
      <span>אין חיבור לאינטרנט — מוצגת גרסה שמורה</span>
    </div>
  );
}
