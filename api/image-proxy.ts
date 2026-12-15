import dns from 'node:dns/promises';
import net from 'node:net';
import type { IncomingMessage, ServerResponse } from 'node:http';

const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
const FETCH_TIMEOUT_MS = 12000;
const MAX_REDIRECTS = 4;

class ImageProxyError extends Error {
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
    if (clean.startsWith('fe8') || clean.startsWith('fe9') || clean.startsWith('fea') || clean.startsWith('feb')) {
      return true;
    }
    if (clean.startsWith('::ffff:')) return isPrivateIpv4(clean.slice(7));
    return false;
  }
  return true;
}

async function assertSafePublicUrl(rawUrl: string): Promise<URL> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new ImageProxyError(400, 'অবৈধ ইমেজ URL');
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new ImageProxyError(400, 'শুধুমাত্র http অথবা https ইমেজ লিংক অনুমোদিত');
  }

  if (parsed.username || parsed.password) {
    throw new ImageProxyError(400, 'URL-এ ইউজারনেম বা পাসওয়ার্ড অনুমোদিত নয়');
  }

  const host = parsed.hostname.toLowerCase();
  if (
    !host ||
    host === 'localhost' ||
    host === 'metadata' ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host.endsWith('.localhost')
  ) {
    throw new ImageProxyError(403, 'লোকাল বা অভ্যন্তরীণ নেটওয়ার্ক লিংক অনুমোদিত নয়');
  }

  if (net.isIP(host)) {
    if (isPrivateIp(host)) {
      throw new ImageProxyError(403, 'প্রাইভেট IP ঠিকানা অনুমোদিত নয়');
    }
    return parsed;
  }

  let addresses: Array<{ address: string }>;
  try {
    addresses = await dns.lookup(host, { all: true });
  } catch {
    throw new ImageProxyError(422, 'ইমেজ হোস্ট খুঁজে পাওয়া যায়নি');
  }

  if (!addresses.length || addresses.some((entry) => isPrivateIp(entry.address))) {
    throw new ImageProxyError(403, 'নিরাপত্তাজনিত কারণে এই হোস্ট অনুমোদিত নয়');
  }

  return parsed;
}

function extractGoogleDriveId(input: string): string | null {
  const trimmed = input.trim();
  const dMatch = trimmed.match(/\/d\/([a-zA-Z0-9_-]{10,})/);
  if (dMatch?.[1]) return dMatch[1];
  const idMatch = trimmed.match(/[?&]id=([a-zA-Z0-9_-]{10,})/);
  if (idMatch?.[1]) return idMatch[1];
  const lh3Match = trimmed.match(/googleusercontent\.com\/d\/([a-zA-Z0-9_-]{10,})/);
  if (lh3Match?.[1]) return lh3Match[1];
  return null;
}

function buildCandidateUrls(rawUrl: string): string[] {
  const trimmed = rawUrl.trim();
  if (/drive\.google\.com|docs\.google\.com|googleusercontent\.com/i.test(trimmed)) {
    const driveId = extractGoogleDriveId(trimmed);
    if (driveId) {
      return [
        `https://lh3.googleusercontent.com/d/${driveId}`,
        `https://drive.google.com/thumbnail?id=${driveId}&sz=w1600`,
        `https://drive.google.com/uc?export=download&id=${driveId}`,
      ];
    }
  }
  return [trimmed];
}

async function fetchSingleCandidate(targetUrl: string): Promise<{ buffer: Buffer; contentType: string }> {
  let currentUrl = targetUrl;

  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const safeUrl = await assertSafePublicUrl(currentUrl);
    const response = await fetch(safeUrl.toString(), {
      method: 'GET',
      redirect: 'manual',
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      headers: {
        Accept: 'image/avif,image/webp,image/apng,image/png,image/jpeg,image/*;q=0.8',
        'User-Agent': 'MidnightReceiptImageProxy/1.0',
      },
    });

    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get('location');
      if (!location) {
        throw new ImageProxyError(502, 'অসম্পূর্ণ রিডাইরেক্ট পাওয়া গেছে');
      }
      currentUrl = new URL(location, safeUrl).toString();
      continue;
    }

    if (!response.ok) {
      throw new ImageProxyError(502, `ইমেজ লোড করা যায়নি (HTTP ${response.status})`);
    }

    const mime = (response.headers.get('content-type') || '').toLowerCase().split(';')[0].trim();
    if (!mime.startsWith('image/') || mime === 'image/svg+xml') {
      throw new ImageProxyError(415, 'লিংকটি বৈধ ইমেজ ফাইল নয়');
    }

    const contentLength = Number(response.headers.get('content-length') || '0');
    if (contentLength > MAX_IMAGE_BYTES) {
      throw new ImageProxyError(413, 'ইমেজের আকার ১০ মেগাবাইটের বেশি হতে পারবে না');
    }

    const arrayBuffer = await response.arrayBuffer();
    if (arrayBuffer.byteLength === 0 || arrayBuffer.byteLength > MAX_IMAGE_BYTES) {
      throw new ImageProxyError(422, 'অবৈধ ইমেজ সাইজ');
    }

    return { buffer: Buffer.from(arrayBuffer), contentType: mime };
  }

  throw new ImageProxyError(508, 'অতিরিক্ত রিডাইরেক্টের কারণে ইমেজ লোড ব্যর্থ হয়েছে');
}

async function fetchProxiedImage(rawUrl: string) {
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > 2048) {
    throw new ImageProxyError(400, 'বৈধ ইমেজ URL প্রদান করুন');
  }

  const candidates = buildCandidateUrls(trimmed);
  let lastError: ImageProxyError | null = null;
  for (const candidate of candidates) {
    try {
      return await fetchSingleCandidate(candidate);
    } catch (err) {
      if (err instanceof ImageProxyError) {
        if (err.statusCode === 400 || err.statusCode === 403) throw err;
        lastError = err;
      } else {
        lastError = new ImageProxyError(502, 'বহিরাগত ইমেজ সংগ্রহ করা যায়নি');
      }
    }
  }
  throw lastError ?? new ImageProxyError(502, 'বহিরাগত ইমেজ লোড করা যায়নি');
}

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  const reqUrl = new URL(req.url || '/', 'http://localhost');
  const rawUrl = reqUrl.searchParams.get('url') || '';

  if (!rawUrl.trim()) {
    res.statusCode = 400;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify({ error: 'url query parameter is required' }));
    return;
  }

  try {
    const { buffer, contentType } = await fetchProxiedImage(rawUrl);
    res.statusCode = 200;
    res.setHeader('Content-Type', contentType);
    res.setHeader('Content-Length', String(buffer.length));
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Security-Policy', "default-src 'none'");
    res.end(buffer);
  } catch (err) {
    res.statusCode = err instanceof ImageProxyError ? err.statusCode : 502;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(
      JSON.stringify({
        error: err instanceof ImageProxyError ? err.message : 'ইমেজ প্রক্সি ত্রুটি হয়েছে',
      })
    );
  }
}
