import { useState } from 'react';
import { Check, Share2 } from 'lucide-react';
import { ASSET_IMAGES } from '../shared/types.ts';
import { SafeImage } from './SafeImage.tsx';

interface SiteHeaderProps {
  brandName: string;
  price?: number;
  ctaLabel?: string;
  showShareButton?: boolean;
  onNavigate?: (path: string) => void;
}

export function SiteHeader({
  brandName,
  ctaLabel = 'להזמנה מיידית',
  showShareButton = true,
  onNavigate,
}: SiteHeaderProps) {
  const [copied, setCopied] = useState(false);

  const handleShare = async () => {
    const shareUrl = window.location.href;
    const shareTitle = document.title || brandName;

    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: shareTitle,
          url: shareUrl,
        });
        return;
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return;
        }
      }
    }

    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = shareUrl;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <header className="sticky top-0 z-40 h-16 w-full max-w-full overflow-x-clip border-b border-border bg-[#faf7f2]/95 backdrop-blur-md">
      <div className="mx-auto flex h-full w-full max-w-6xl items-center justify-between gap-2 sm:gap-5 px-3 sm:px-6 lg:px-8">
        {/* Zone 1: Brand mark & single-line name */}
        <a
          href="/"
          onClick={(e) => {
            if (onNavigate) {
              e.preventDefault();
              onNavigate('/');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }
          }}
          className="flex items-center gap-2 sm:gap-2.5 shrink-0 whitespace-nowrap group min-w-0"
        >
          <SafeImage
            src={ASSET_IMAGES.logo}
            alt={`לוגו ${brandName}`}
            className="h-8 w-8 sm:h-9 sm:w-9 rounded-full object-cover border border-border transition-transform duration-200 group-hover:scale-105 shrink-0"
          />
          <span className="font-editorial text-xl sm:text-2xl font-bold tracking-tight text-foreground">
            {brandName}
          </span>
        </a>

        {/* Zone 2: Clean single-line typography navigation */}
        <nav
          aria-label="ניווט ראשי"
          className="hidden min-[820px]:flex items-center gap-6 lg:gap-7 text-sm font-medium text-muted-foreground"
        >
          <a
            href="#features"
            className="whitespace-nowrap shrink-0 transition-colors hover:text-foreground underline-offset-4 hover:underline"
          >
            מפרט ויתרונות
          </a>
          <a
            href="#quiet"
            className="whitespace-nowrap shrink-0 transition-colors hover:text-foreground underline-offset-4 hover:underline"
          >
            עבודה שקטה
          </a>
          <a
            href="#reviews"
            className="whitespace-nowrap shrink-0 transition-colors hover:text-foreground underline-offset-4 hover:underline"
          >
            המלצות לקוחות
          </a>
          <a
            href="#faq"
            className="whitespace-nowrap shrink-0 transition-colors hover:text-foreground underline-offset-4 hover:underline"
          >
            שאלות נפוצות
          </a>
          <a
            href="#order"
            className="whitespace-nowrap shrink-0 transition-colors hover:text-foreground underline-offset-4 hover:underline"
          >
            הזמנה
          </a>
        </nav>

        {/* Zone 3: Share & primary CTA */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {showShareButton && (
            <button
              type="button"
              onClick={handleShare}
              aria-label="שיתוף הדף"
              title="שיתוף הדף"
              className="inline-flex h-9 w-9 sm:h-auto sm:w-auto items-center justify-center gap-1.5 rounded-full border border-border bg-card/95 p-0 sm:px-3.5 sm:py-2 text-sm font-medium text-foreground shadow-xs transition-all duration-150 hover:bg-secondary active:scale-[0.98] whitespace-nowrap shrink-0"
            >
              {copied ? (
                <>
                  <Check className="h-4 w-4 text-emerald-700" aria-hidden="true" />
                  <span className="hidden sm:inline">הקישור הועתק</span>
                </>
              ) : (
                <>
                  <Share2 className="h-4 w-4 text-[#e06d1b]" aria-hidden="true" />
                  <span className="hidden sm:inline">שיתוף</span>
                </>
              )}
            </button>
          )}

          <a
            href="#order"
            className="inline-flex h-9 sm:h-auto items-center justify-center rounded-full bg-[#e06d1b] px-3.5 sm:px-5 py-2 sm:py-2.5 text-xs sm:text-sm font-semibold text-white shadow-sm transition-all duration-150 hover:bg-[#b9530c] active:scale-[0.98] whitespace-nowrap shrink-0 tabular-nums"
          >
            {ctaLabel || 'להזמנה מיידית'}
          </a>
        </div>
      </div>
    </header>
  );
}

