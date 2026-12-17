export async function adminFetch(
  url: string,
  init: RequestInit = {},
): Promise<Response> {
  const headers = new Headers(init.headers);
  headers.set('X-Requested-With', 'XMLHttpRequest');
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  return fetch(url, {
    ...init,
    credentials: 'include',
    headers,
  });
}

/**
 * Compresses an uploaded image file client-side via <canvas> into a WebP data URL (<900KB).
 */
export async function compressImageToWebp(file: File): Promise<string> {
  if (file.type === 'image/svg+xml') {
    throw new Error('קבצי SVG אינם מותרים מטעמי אבטחה.');
  }
  const imageUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('קובץ התמונה לא ניתן לקריאה'));
      el.src = imageUrl;
    });

    const maxDim = 1400;
    let width = img.naturalWidth;
    let height = img.naturalHeight;
    if (width > maxDim || height > maxDim) {
      const ratio = Math.min(maxDim / width, maxDim / height);
      width = Math.round(width * ratio);
      height = Math.round(height * ratio);
    }

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('שגיאה בעיבוד התמונה בדפדפן');
    ctx.drawImage(img, 0, 0, width, height);

    let quality = 0.85;
    let dataUrl = canvas.toDataURL('image/webp', quality);
    while (dataUrl.length > 1_150_000 && quality > 0.35) {
      quality -= 0.1;
      dataUrl = canvas.toDataURL('image/webp', quality);
    }
    if (!dataUrl.startsWith('data:image/webp')) {
      dataUrl = canvas.toDataURL('image/jpeg', 0.82);
    }
    if (dataUrl.length > 1_200_000) {
      throw new Error(
        'התמונה גדולה מדי (מעל 900KB לאחר דחיסה). נסו קובץ קטן יותר.',
      );
    }
    return dataUrl;
  } finally {
    URL.revokeObjectURL(imageUrl);
  }
}

export async function uploadAdminVideo(file: File): Promise<string> {
  const allowed = ['video/mp4', 'video/webm', 'video/quicktime'];
  const mime = file.type.toLowerCase();
  if (!allowed.includes(mime)) {
    throw new Error('ניתן להעלות סרטוני MP4, WebM או MOV בלבד.');
  }
  const maxBytes = 25 * 1024 * 1024;
  if (file.size > maxBytes) {
    throw new Error('גודל הסרטון חורג מהמגבלה (מקסימום 25MB).');
  }

  const res = await adminFetch('/api/admin/gallery/upload-video', {
    method: 'POST',
    headers: {
      'Content-Type': mime,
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
    throw new Error(json?.error || 'העלאת הסרטון נכשלה.');
  }
  return json.url;
}

export function slugifyAscii(input: string, fallbackPrefix = 'page'): string {
  const ascii = input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  if (ascii.length >= 2) return ascii;
  const suffix = Math.random().toString(36).slice(2, 7);
  return `${fallbackPrefix}-${suffix}`;
}

export function generateRandomSku(prefix = 'MLK'): string {
  const num = Math.floor(1000 + Math.random() * 9000);
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const letters =
    chars[Math.floor(Math.random() * chars.length)] +
    chars[Math.floor(Math.random() * chars.length)];
  return `${prefix}-${letters}-${num}`;
}

export function generatePromoCode(): string {
  const prefixes = ['CITRUS', 'MALKA', 'FRESH', 'VIP', 'SAVE'];
  const pick = prefixes[Math.floor(Math.random() * prefixes.length)];
  const num = Math.floor(10 + Math.random() * 89);
  return `${pick}${num}`;
}

export interface SafeRichBlock {
  type: 'heading' | 'bullet' | 'paragraph';
  segments: { text: string; bold: boolean }[];
}

function parseBoldSegments(line: string): { text: string; bold: boolean }[] {
  const parts = line.split(/(\*\*[^*]+\*\*)/g);
  return parts
    .filter((p) => p.length > 0)
    .map((p) =>
      p.startsWith('**') && p.endsWith('**') && p.length > 4
        ? { text: p.slice(2, -2), bold: true }
        : { text: p, bold: false },
    );
}

/**
 * Safely parses simple markdown-like formatting (## headings, - bullets, **bold**)
 * into structured data rendered with standard React JSX (never dangerouslySetInnerHTML).
 */
export function parseSafeRichText(raw: string): SafeRichBlock[] {
  const lines = raw.split(/\r?\n/);
  const blocks: SafeRichBlock[] = [];
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;
    if (line.startsWith('## ')) {
      blocks.push({
        type: 'heading',
        segments: parseBoldSegments(line.slice(3).trim()),
      });
    } else if (line.startsWith('- ') || line.startsWith('• ')) {
      blocks.push({
        type: 'bullet',
        segments: parseBoldSegments(line.slice(2).trim()),
      });
    } else {
      blocks.push({
        type: 'paragraph',
        segments: parseBoldSegments(line),
      });
    }
  }
  return blocks;
}
