import {
  formatImageUrl,
  getImageFallbackUrl,
  getImageThirdFallbackUrl,
} from './urlHelper';

const BANGLA_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'] as const;

const BANGLA_MONTHS = [
  'জানুয়ারি',
  'ফেব্রুয়ারি',
  'মার্চ',
  'এপ্রিল',
  'মে',
  'জুন',
  'জুলাই',
  'আগস্ট',
  'সেপ্টেম্বর',
  'অক্টোবর',
  'নভেম্বর',
  'ডিসেম্বর',
] as const;

const BANGLA_0_TO_99 = [
  'শূন্য', 'এক', 'দুই', 'তিন', 'চার', 'পাঁচ', 'ছয়', 'সাত', 'আট', 'নয়',
  'দশ', 'এগারো', 'বারো', 'তেরো', 'চৌদ্দ', 'পনেরো', 'ষোলো', 'সতেরো', 'আঠারো', 'উনিশ',
  'বিশ', 'একুশ', 'বাইশ', 'তেইশ', 'চব্বিশ', 'পঁচিশ', 'ছাব্বিশ', 'সাতাশ', 'আটাশ', 'উনত্রিশ',
  'ত্রিশ', 'একত্রিশ', 'বত্রিশ', 'তেত্রিশ', 'চৌত্রিশ', 'পঁয়ত্রিশ', 'ছত্রিশ', 'সাঁইত্রিশ', 'আটত্রিশ', 'উনচল্লিশ',
  'চল্লিশ', 'একচল্লিশ', 'বিয়াল্লিশ', 'তেতাল্লিশ', 'চুয়াল্লিশ', 'পঁয়তাল্লিশ', 'ছেচল্লিশ', 'সাতচল্লিশ', 'আটচল্লিশ', 'উনপঞ্চাশ',
  'পঞ্চাশ', 'একান্ন', 'বাহান্ন', 'তিপ্পান্ন', 'চুয়ান্ন', 'পঞ্চান্ন', 'ছাপ্পান্ন', 'সাতান্ন', 'আটান্ন', 'উনষাট',
  'ষাট', 'একষট্টি', 'বাষট্টি', 'তেষট্টি', 'চৌষট্টি', 'পঁয়ষট্টি', 'ছেষট্টি', 'সাতষট্টি', 'আটষট্টি', 'উনসত্তর',
  'সত্তর', 'একাত্তর', 'বাহাত্তর', 'তিয়াত্তর', 'চুয়াত্তর', 'পঁচাত্তর', 'ছিয়াত্তর', 'সাতাত্তর', 'আটাত্তর', 'উনআশি',
  'আশি', 'একাশি', 'বিরাশি', 'তিরাশি', 'চুরাশি', 'পঁচাশি', 'ছিয়াশি', 'সাতাশি', 'আটাশি', 'উননব্বই',
  'নব্বই', 'একানব্বই', 'বিরানব্বই', 'তিরানব্বই', 'চুরানব্বই', 'পঁচানব্বই', 'ছিয়ানব্বই', 'সাতানব্বই', 'আটানব্বই', 'নিরানব্বই',
] as const;

export function toBanglaDigits(input: string | number): string {
  return String(input).replace(/[0-9]/g, (digit) => BANGLA_DIGITS[Number(digit)] ?? digit);
}

export function toAsciiNumberString(input: string | number): string {
  return String(input)
    .replace(/[০-৯]/g, (ch) => {
      const idx = BANGLA_DIGITS.indexOf(ch as (typeof BANGLA_DIGITS)[number]);
      return idx >= 0 ? String(idx) : ch;
    })
    .replace(/[,৳/\-\s]/g, '');
}

export function parseAmountNumber(raw: string): number | null {
  const cleaned = toAsciiNumberString(raw);
  if (!cleaned) return null;
  const parsed = Number(cleaned);
  if (!Number.isFinite(parsed) || parsed < 0) return null;
  return parsed;
}

export function formatBanglaCurrencyNumber(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '০';
  const ascii = toAsciiNumberString(trimmed);
  if (!ascii || !/^\d+(\.\d+)?$/.test(ascii)) {
    return toBanglaDigits(trimmed);
  }
  const [intPartRaw, decPart] = ascii.split('.');
  const intNum = Number(intPartRaw);
  const formattedInt = Number.isFinite(intNum)
    ? intNum.toLocaleString('en-IN')
    : intPartRaw;
  const full = decPart ? `${formattedInt}.${decPart}` : formattedInt;
  return toBanglaDigits(full);
}

function convertBelowOneCroreToBanglaWords(num: number): string {
  const parts: string[] = [];
  let rem = Math.floor(num);

  if (rem >= 100000) {
    const lakh = Math.floor(rem / 100000);
    parts.push(`${BANGLA_0_TO_99[lakh]} লক্ষ`);
    rem %= 100000;
  }

  if (rem >= 1000) {
    const thousand = Math.floor(rem / 1000);
    parts.push(`${BANGLA_0_TO_99[thousand]} হাজার`);
    rem %= 1000;
  }

  if (rem >= 100) {
    const hundred = Math.floor(rem / 100);
    parts.push(`${BANGLA_0_TO_99[hundred]} শত`);
    rem %= 100;
  }

  if (rem > 0) {
    parts.push(BANGLA_0_TO_99[rem]);
  }

  return parts.join(' ').trim();
}

export function numberToBanglaWords(rawInput: string | number): string {
  const numeric = typeof rawInput === 'number' ? rawInput : parseAmountNumber(rawInput);
  if (numeric === null || !Number.isFinite(numeric)) return '';
  if (numeric === 0) return 'শূন্য টাকা মাত্র';

  const integerPart = Math.floor(numeric);
  const poishaPart = Math.round((numeric - integerPart) * 100);

  const chunks: string[] = [];
  if (integerPart === 0) {
    chunks.push('শূন্য');
  } else {
    const crore = Math.floor(integerPart / 10000000);
    const belowCrore = integerPart % 10000000;

    if (crore > 0) {
      if (crore >= 10000000) {
        chunks.push(`${convertBelowOneCroreToBanglaWords(crore % 10000000)} কোটি`);
      } else {
        chunks.push(`${convertBelowOneCroreToBanglaWords(crore)} কোটি`);
      }
    }

    if (belowCrore > 0) {
      chunks.push(convertBelowOneCroreToBanglaWords(belowCrore));
    }
  }

  let result = `${chunks.join(' ').trim()} টাকা`;
  if (poishaPart > 0 && poishaPart < 100) {
    result += ` ${BANGLA_0_TO_99[poishaPart]} পয়সা`;
  }
  return `${result} মাত্র`;
}

export function formatBanglaLongDate(dateValue: string): string {
  const trimmed = dateValue.trim();
  if (!trimmed) return '—';

  const isoMatch = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (isoMatch) {
    const year = toBanglaDigits(isoMatch[1]);
    const monthIndex = Number(isoMatch[2]) - 1;
    const dayNum = Number(isoMatch[3]);
    const monthName = BANGLA_MONTHS[monthIndex];
    if (monthName && dayNum >= 1 && dayNum <= 31) {
      return `${toBanglaDigits(dayNum)} ${monthName} ${year}`;
    }
  }

  return toBanglaDigits(trimmed);
}

export function formatBanglaSlashDate(dateValue: string): string {
  const trimmed = dateValue.trim();
  if (!trimmed) return '—';

  const isoMatch = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (isoMatch) {
    return `${toBanglaDigits(isoMatch[3])}/${toBanglaDigits(isoMatch[2])}/${toBanglaDigits(isoMatch[1])}`;
  }

  return toBanglaDigits(trimmed);
}

export function getTodayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function normalizeHexColor(hex: string, fallback = '#ffffff'): string {
  const clean = hex.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(clean)) return clean;
  if (/^#[0-9a-fA-F]{3}$/.test(clean)) {
    const r = clean[1];
    const g = clean[2];
    const b = clean[3];
    return `#${r}${r}${g}${g}${b}${b}`;
  }
  return fallback;
}

export function getRelativeLuminance(hex: string): number {
  const normalized = normalizeHexColor(hex, '#ffffff').slice(1);
  const channels = [
    parseInt(normalized.slice(0, 2), 16) / 255,
    parseInt(normalized.slice(2, 4), 16) / 255,
    parseInt(normalized.slice(4, 6), 16) / 255,
  ].map((c) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)));

  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

export function isDarkColor(hex: string): boolean {
  return getRelativeLuminance(hex) < 0.42;
}

export function getContrastForeground(hex: string): '#ffffff' | '#0f172a' {
  return getRelativeLuminance(hex) < 0.45 ? '#ffffff' : '#0f172a';
}

export function hexToRgba(hex: string, alpha: number): string {
  const normalized = normalizeHexColor(hex, '#ffffff').slice(1);
  const r = parseInt(normalized.slice(0, 2), 16);
  const g = parseInt(normalized.slice(2, 4), 16);
  const b = parseInt(normalized.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function toAppAssetUrl(path: string): string {
  const trimmed = path.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('data:') || trimmed.startsWith('blob:') || /^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }
  const clean = trimmed.replace(/^\.?\//, '');
  const base = (import.meta as { env?: { BASE_URL?: string } }).env?.BASE_URL || './';
  return base.endsWith('/') ? `${base}${clean}` : `${base}/${clean}`;
}

export function getReceiptImageCandidates(rawInput: string): string[] {
  const trimmed = rawInput.trim();
  if (!trimmed) return [];

  if (trimmed.startsWith('data:') || trimmed.startsWith('blob:')) {
    return [trimmed];
  }

  if (trimmed.startsWith('/api/image-proxy')) {
    return [trimmed];
  }

  if (trimmed.startsWith('/') || trimmed.startsWith('./')) {
    return [toAppAssetUrl(trimmed), trimmed].filter((v, i, a) => Boolean(v) && a.indexOf(v) === i);
  }

  if (/^https?:\/\//i.test(trimmed)) {
    const proxyUrl = `/api/image-proxy?url=${encodeURIComponent(trimmed)}`;
    const direct = formatImageUrl(trimmed);
    const fb1 = getImageFallbackUrl(trimmed);
    const fb2 = getImageThirdFallbackUrl(trimmed);
    return [proxyUrl, direct, fb1, fb2, trimmed].filter(
      (v, i, arr): v is string => Boolean(v) && arr.indexOf(v) === i
    );
  }

  return [trimmed];
}

export function resolveReceiptImageSrc(rawInput: string): string {
  return getReceiptImageCandidates(rawInput)[0] || '';
}

export async function compressReceiptImageFile(file: File, maxDimension = 900): Promise<string> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('ইমেজ লোড করা যায়নি'));
      el.src = objectUrl;
    });

    const ratio = Math.min(1, maxDimension / Math.max(img.width || 1, img.height || 1));
    const width = Math.max(1, Math.round(img.width * ratio));
    const height = Math.max(1, Math.round(img.height * ratio));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('ক্যানভাস পাওয়া যায়নি');
    }

    ctx.clearRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);

    let hasAlpha = file.type === 'image/png' || file.type === 'image/webp' || file.type === 'image/gif';
    if (!hasAlpha) {
      const data = ctx.getImageData(0, 0, width, height).data;
      for (let i = 3; i < data.length; i += 16) {
        if (data[i] < 252) {
          hasAlpha = true;
          break;
        }
      }
    }

    if (hasAlpha) {
      let pngData = canvas.toDataURL('image/png');
      // If oversized PNG (> 450KB), downscale smoothly while keeping PNG transparency intact
      if (pngData.length > 450_000 && Math.max(width, height) > 520) {
        const smallerRatio = 520 / Math.max(width, height);
        const w2 = Math.max(1, Math.round(width * smallerRatio));
        const h2 = Math.max(1, Math.round(height * smallerRatio));
        const c2 = document.createElement('canvas');
        c2.width = w2;
        c2.height = h2;
        const ctx2 = c2.getContext('2d');
        if (ctx2) {
          ctx2.clearRect(0, 0, w2, h2);
          ctx2.drawImage(canvas, 0, 0, w2, h2);
          pngData = c2.toDataURL('image/png');
        }
      }
      return pngData;
    }

    return canvas.toDataURL('image/jpeg', 0.86);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export async function sourceToInlineDataUrl(src: string): Promise<string> {
  if (!src) return '';
  if (src.startsWith('data:')) return src;

  const response = await fetch(src, { cache: 'no-store' });
  if (!response.ok) {
    throw new Error(`ইমেজ ফেচ ব্যর্থ (HTTP ${response.status})`);
  }
  const blob = await response.blob();
  const mime = (blob.type || '').toLowerCase();
  if (mime && !mime.startsWith('image/')) {
    throw new Error('লিংকটি ইমেজ ফাইল নয়');
  }
  return await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('ইমেজ কনভার্ট করা যায়নি'));
      }
    };
    reader.onerror = () => reject(new Error('ইমেজ কনভার্ট করা যায়নি'));
    reader.readAsDataURL(blob);
  });
}

export async function inlineImageFromCandidates(rawInput: string): Promise<string> {
  const candidates = getReceiptImageCandidates(rawInput);
  for (const candidate of candidates) {
    try {
      const dataUrl = await sourceToInlineDataUrl(candidate);
      if (dataUrl) return dataUrl;
    } catch {
      // Continue trying next candidate (e.g. direct URL if /api/image-proxy 404s on static host)
    }
  }
  return '';
}

