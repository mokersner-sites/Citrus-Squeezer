import { useState } from 'react';
import { Citrus } from 'lucide-react';

interface SafeImageProps {
  src: string;
  alt: string;
  className?: string;
  fallbackTitle?: string;
  loading?: 'eager' | 'lazy';
}

function isRawFilename(value?: string): boolean {
  if (!value) return false;
  const trimmed = value.trim();
  if (!trimmed || /[א-ת]/.test(trimmed)) return false;
  return /^[a-zA-Z0-9._-]{6,}$/.test(trimmed) && /[_.-]|\d{5,}/.test(trimmed);
}

export function SafeImage({
  src,
  alt,
  className = '',
  fallbackTitle,
  loading = 'eager',
}: SafeImageProps) {
  const [failed, setFailed] = useState(false);

  const safeLabel =
    (fallbackTitle && !isRawFilename(fallbackTitle) ? fallbackTitle : '') ||
    (!isRawFilename(alt) ? alt : 'מסחטת הדרים מקצועית מלכֶּה');

  if (!src || failed) {
    return (
      <div
        role="img"
        aria-label={safeLabel}
        className={`flex flex-col items-center justify-center gap-2 bg-gradient-to-br from-[#EDE6D8] to-[#DFD5C3] text-[#5B4D3E] p-6 text-center ${className}`}
      >
        <Citrus className="w-8 h-8 text-[#E8742A]" aria-hidden="true" />
        <span className="text-xs font-medium max-w-[18ch]">{safeLabel}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={safeLabel}
      loading={loading}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
