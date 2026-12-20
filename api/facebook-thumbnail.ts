import dns from 'node:dns/promises';
import net from 'node:net';
import type { IncomingMessage, ServerResponse } from 'node:http';

const FETCH_TIMEOUT_MS = 10000;
const MAX_REDIRECTS = 5;
const MAX_HTML_BYTES = 512 * 1024;
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

const ALLOWED_IMAGE_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/avif',
  'image/gif',
]);

class FacebookThumbnailError extends Error {
  statusCode: number;
  constructor(statusCode: number, message: string) {
    super(message);
    this.statusCode = statusCode;
  }
}

function isPrivateIpv4(ip: string): boolean {
  const parts = ip.split('.').map((part) => Number(part));
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a, b] = parts;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  if (a >= 224) return true;
  return false;
}

function isPrivateIp(ip: string): boolean {
  const clean = ip.split('%')[0].toLowerCase();
  const family = net.isIP(clean);
  if (family === 4) return isPrivateIpv4(clean);
  if (family === 6) {
    if (clean === '::' || clean === '::1') return true;
    if (clean.startsWith('fc') || clean.startsWith('fd')) return true;
    if (
      clean.startsWith('fe8') ||
      clean.startsWith('fe9') ||
      clean.startsWith('fea') ||
      clean.startsWith('feb')
    ) {
      return true;
    }
    if (clean.startsWith('::ffff:')) {
      return isPrivateIpv4(clean.slice(7));
    }
    return false;
  }
  return true;
}

function isAllowedFacebookPageHost(hostname: string): boolean {
  const h = hostname.toLowerCase();
  return (
    h === 'facebook.com' ||
    h.endsWith('.facebook.com') ||
    h === 'fb.watch' ||
    h === 'fb.com' ||
    h.endsWith('.fb.com')
  );
}

function isAllowedFacebookImageHost(hostname: string): boolean {
  const h = hostname.toLowerCase();
  return (
    h === 'fbcdn.net' ||
    h.endsWith('.fbcdn.net') ||
    h === 'fbsbx.com' ||
    h.endsWith('.fbsbx.com') ||
    h === 'facebook.com' ||
    h.endsWith('.facebook.com')
  );
}

async function assertSafeAllowedUrl(
  rawUrl: string,
  hostValidator: (host: string) => boolean
): Promise<URL> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new FacebookThumbnailError(400, 'অবৈধ Facebook ভিডিও URL');
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new FacebookThumbnailError(400, 'শুধুমাত্র http অথবা https লিংক অনুমোদিত');
  }
  if (parsed.username || parsed.password) {
    throw new FacebookThumbnailError(400, 'URL-এ ইউজারনেম বা পাসওয়ার্ড অনুমোদিত নয়');
  }
  const host = parsed.hostname.toLowerCase();
  if (!host || !hostValidator(host) || net.isIP(host)) {
    throw new FacebookThumbnailError(403, 'শুধুমাত্র বৈধ Facebook লিংক অনুমোদিত');
  }
  let addresses: Array<{ address: string }>;
  try {
    addresses = await dns.lookup(host, { all: true });
  } catch {
    throw new FacebookThumbnailError(422, 'Facebook হোস্ট খুঁজে পাওয়া যায়নি');
  }
  if (!addresses.length || addresses.some((entry) => isPrivateIp(entry.address))) {
    throw new FacebookThumbnailError(403, 'নিরাপত্তাজনিত কারণে এই হোস্ট অনুমোদিত নয়');
  }
  return parsed;
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&#x27;/g, "'")
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => {
      const code = parseInt(hex, 16);
      return Number.isFinite(code) ? String.fromCodePoint(code) : '';
    })
    .replace(/&#([0-9]+);/g, (_, dec) => {
      const code = parseInt(dec, 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : '';
    });
}

function extractMetaImage(html: string): string | null {
  const patterns = [
    /<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i,
    /<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i,
    /<meta[^>]+name=["']twitter:image["'][^>]+content=["']([^"']+)["']/i,
    /<meta[^>]+content=["']([^"']+)["'][^>]+name=["']twitter:image["']/i,
  ];
  for (const re of patterns) {
    const match = html.match(re);
    if (match?.[1]) {
      const decoded = decodeHtmlEntities(match[1].trim());
      if (decoded.startsWith('https://') || decoded.startsWith('http://')) {
        return decoded;
      }
    }
  }
  return null;
}

async function resolveOgImage(videoUrl: string): Promise<string> {
  let currentUrl = videoUrl;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const safeUrl = await assertSafeAllowedUrl(currentUrl, isAllowedFacebookPageHost);
    const response = await fetch(safeUrl.toString(), {
      method: 'GET',
      redirect: 'manual',
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      headers: {
        'User-Agent': 'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)',
        Accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.5',
        'Accept-Language': 'en-US,en;q=0.9',
      },
    });
    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get('location');
      if (!location) throw new FacebookThumbnailError(502, 'অসম্পূর্ণ রিডাইরেক্ট পাওয়া গেছে');
      currentUrl = new URL(location, safeUrl).toString();
      continue;
    }
    if (!response.ok) {
      throw new FacebookThumbnailError(502, `Facebook পেজ লোড করা যায়নি (HTTP ${response.status})`);
    }
    const text = (await response.text()).slice(0, MAX_HTML_BYTES);
    const og = extractMetaImage(text);
    if (!og) throw new FacebookThumbnailError(404, 'থাম্বনেইল পাওয়া যায়নি');
    return og;
  }
  throw new FacebookThumbnailError(508, 'অতিরিক্ত রিডাইরেক্ট হয়েছে');
}

async function fetchImage(imageUrl: string): Promise<{ buffer: Buffer; contentType: string }> {
  let currentUrl = imageUrl;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const safeUrl = await assertSafeAllowedUrl(currentUrl, isAllowedFacebookImageHost);
    const response = await fetch(safeUrl.toString(), {
      method: 'GET',
      redirect: 'manual',
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      headers: {
        'User-Agent': 'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)',
        Accept: 'image/avif,image/webp,image/jpeg,image/png,image/*;q=0.8',
      },
    });
    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get('location');
      if (!location) throw new FacebookThumbnailError(502, 'অসম্পূর্ণ ইমেজ রিডাইরেক্ট');
      currentUrl = new URL(location, safeUrl).toString();
      continue;
    }
    if (!response.ok) {
      throw new FacebookThumbnailError(502, `থাম্বনেইল লোড হয়নি (HTTP ${response.status})`);
    }
    const mime = (response.headers.get('content-type') || '').toLowerCase().split(';')[0].trim();
    if (!ALLOWED_IMAGE_TYPES.has(mime)) {
      throw new FacebookThumbnailError(415, 'অবৈধ থাম্বনেইল ইমেজ ফরম্যাট');
    }
    const contentLength = Number(response.headers.get('content-length') || '0');
    if (contentLength > MAX_IMAGE_BYTES) {
      throw new FacebookThumbnailError(413, 'থাম্বনেইল ইমেজ অনেক বড়');
    }
    const buf = await response.arrayBuffer();
    if (buf.byteLength === 0 || buf.byteLength > MAX_IMAGE_BYTES) {
      throw new FacebookThumbnailError(422, 'অবৈধ থাম্বনেইল আকার');
    }
    return { buffer: Buffer.from(buf), contentType: mime === 'image/jpg' ? 'image/jpeg' : mime };
  }
  throw new FacebookThumbnailError(508, 'অতিরিক্ত ইমেজ রিডাইরেক্ট হয়েছে');
}

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  const reqUrl = new URL(req.url || '/', 'http://localhost');
  const rawUrl = (reqUrl.searchParams.get('url') || '').trim();

  if (!rawUrl || rawUrl.length > 1024) {
    res.statusCode = 400;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify({ error: 'url query parameter is required' }));
    return;
  }

  try {
    const og = await resolveOgImage(rawUrl);
    const { buffer, contentType } = await fetchImage(og);
    res.statusCode = 200;
    res.setHeader('Content-Type', contentType);
    res.setHeader('Content-Length', String(buffer.length));
    res.setHeader('Cache-Control', 'public, max-age=14400, s-maxage=14400');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Security-Policy', "default-src 'none'");
    res.end(buffer);
  } catch (err) {
    res.statusCode = err instanceof FacebookThumbnailError ? err.statusCode : 502;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(
      JSON.stringify({
        error: err instanceof FacebookThumbnailError ? err.message : 'থাম্বনেইল লোড ত্রুটি হয়েছে',
      })
    );
  }
}
