import dns from 'node:dns/promises';
import net from 'node:net';

const MAX_SPREADSHEET_BYTES = 10 * 1024 * 1024; // 10 MB
const FETCH_TIMEOUT_MS = 15000;
const MAX_REDIRECTS = 5;

export interface ProxySpreadsheetResult {
  buffer: Buffer;
  contentType: string;
  format: 'xlsx' | 'csv';
}

export class SpreadsheetProxyError extends Error {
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
  if (family === 4) {
    return isPrivateIpv4(clean);
  }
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

async function assertSafePublicUrl(rawUrl: string): Promise<URL> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new SpreadsheetProxyError(400, 'সঠিক Excel / Google Sheets লিংক দিন।');
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new SpreadsheetProxyError(400, 'শুধুমাত্র http অথবা https লিংক অনুমোদিত।');
  }

  if (parsed.username || parsed.password) {
    throw new SpreadsheetProxyError(400, 'লিংকে ইউজারনেম বা পাসওয়ার্ড থাকা যাবে না।');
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
    throw new SpreadsheetProxyError(403, 'লোকাল বা অভ্যন্তরীণ নেটওয়ার্ক লিংক অনুমোদিত নয়।');
  }

  if (net.isIP(host)) {
    if (isPrivateIp(host)) {
      throw new SpreadsheetProxyError(403, 'প্রাইভেট IP ঠিকানা অনুমোদিত নয়।');
    }
    return parsed;
  }

  let addresses: Array<{ address: string; family: number }>;
  try {
    addresses = await dns.lookup(host, { all: true });
  } catch {
    throw new SpreadsheetProxyError(422, 'লিংকের হোস্ট খুঁজে পাওয়া যায়নি।');
  }

  if (!addresses.length || addresses.some((entry) => isPrivateIp(entry.address))) {
    throw new SpreadsheetProxyError(403, 'নিরাপত্তাজনিত কারণে এই লিংকটি অনুমোদিত নয়।');
  }

  return parsed;
}

function extractGoogleDriveId(input: string): string | null {
  const dMatch = input.match(/\/d\/([a-zA-Z0-9_-]{10,})/);
  if (dMatch?.[1]) return dMatch[1];
  const idMatch = input.match(/[?&]id=([a-zA-Z0-9_-]{10,})/);
  if (idMatch?.[1]) return idMatch[1];
  return null;
}

function buildSpreadsheetCandidates(rawUrl: string): Array<{ url: string; hint?: 'xlsx' | 'csv' }> {
  const trimmed = rawUrl.trim();
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return [{ url: trimmed }];
  }

  const host = parsed.hostname.toLowerCase();
  const path = parsed.pathname;

  // Google Sheets published web link: /spreadsheets/d/e/PUB_ID/pub...
  if (host === 'docs.google.com' && /\/spreadsheets\/d\/e\//i.test(path)) {
    const pubMatch = path.match(/(\/spreadsheets\/d\/e\/[a-zA-Z0-9_-]+)/);
    const gid = parsed.searchParams.get('gid');
    if (pubMatch?.[1]) {
      const base = `https://docs.google.com${pubMatch[1]}/pub`;
      const gidSuffix = gid ? `&gid=${encodeURIComponent(gid)}&single=true` : '';
      return [
        { url: `${base}?output=xlsx${gidSuffix}`, hint: 'xlsx' },
        { url: `${base}?output=csv${gidSuffix}`, hint: 'csv' },
      ];
    }
  }

  // Google Sheets normal share/edit link: /spreadsheets/d/ID/...
  if (host === 'docs.google.com' && /\/spreadsheets\/d\//i.test(path)) {
    const idMatch = path.match(/\/spreadsheets\/d\/([a-zA-Z0-9_-]{10,})/);
    const gid =
      parsed.searchParams.get('gid') ||
      parsed.hash.match(/gid=(\d+)/)?.[1] ||
      '';
    if (idMatch?.[1]) {
      const id = idMatch[1];
      const gidQuery = gid ? `&gid=${encodeURIComponent(gid)}` : '';
      return [
        { url: `https://docs.google.com/spreadsheets/d/${id}/export?format=xlsx${gidQuery}`, hint: 'xlsx' },
        { url: `https://docs.google.com/spreadsheets/d/${id}/export?format=csv${gidQuery}`, hint: 'csv' },
      ];
    }
  }

  // Google Drive file link (uploaded .xlsx / .csv)
  if (host === 'drive.google.com' || host === 'drive.usercontent.google.com') {
    const driveId = extractGoogleDriveId(trimmed);
    if (driveId) {
      return [
        { url: `https://drive.google.com/uc?export=download&id=${encodeURIComponent(driveId)}` },
      ];
    }
  }

  // Dropbox share link -> force raw download
  if (host.endsWith('dropbox.com')) {
    const next = new URL(trimmed);
    next.searchParams.set('dl', '1');
    return [{ url: next.toString() }];
  }

  // OneDrive live direct download
  if (host.includes('onedrive.live.com')) {
    const next = new URL(trimmed);
    next.searchParams.set('download', '1');
    return [{ url: next.toString() }];
  }

  return [{ url: trimmed }];
}

function isZipBuffer(buf: Buffer): boolean {
  return buf.length >= 4 && buf[0] === 0x50 && buf[1] === 0x4b && (buf[2] === 0x03 || buf[2] === 0x05);
}

function isHtmlLikeBuffer(buf: Buffer): boolean {
  const head = buf.subarray(0, 512).toString('utf8').trimStart().toLowerCase();
  return head.startsWith('<!doctype html') || head.startsWith('<html') || head.includes('<title>google drive');
}

function detectFormat(
  buf: Buffer,
  contentType: string,
  hint?: 'xlsx' | 'csv',
  finalUrl?: string
): 'xlsx' | 'csv' {
  if (isZipBuffer(buf)) return 'xlsx';
  const lowerCt = contentType.toLowerCase();
  const lowerUrl = (finalUrl || '').toLowerCase();
  if (lowerCt.includes('spreadsheetml') || lowerCt.includes('excel')) {
    return 'xlsx';
  }
  if (lowerCt.includes('csv') || lowerCt.includes('tab-separated') || lowerUrl.includes('output=csv') || lowerUrl.includes('format=csv')) {
    return 'csv';
  }
  return hint === 'csv' ? 'csv' : 'csv';
}

async function fetchSingleCandidate(
  targetUrl: string,
  hint?: 'xlsx' | 'csv'
): Promise<ProxySpreadsheetResult> {
  let currentUrl = targetUrl;

  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const safeUrl = await assertSafePublicUrl(currentUrl);
    const response = await fetch(safeUrl.toString(), {
      method: 'GET',
      redirect: 'manual',
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      headers: {
        Accept:
          'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv,text/tab-separated-values,text/plain,application/octet-stream,*/*;q=0.5',
        'User-Agent': 'SpreadsheetVideoImporter/1.0',
      },
    });

    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get('location');
      if (!location) {
        throw new SpreadsheetProxyError(502, 'অসম্পূর্ণ রিডাইরেক্ট পাওয়া গেছে।');
      }
      currentUrl = new URL(location, safeUrl).toString();
      continue;
    }

    if (response.status === 401 || response.status === 403) {
      throw new SpreadsheetProxyError(
        403,
        'লিংকটি পাবলিক নয়। Google Sheets/Drive শেয়ারিং সেটিংস "Anyone with the link" করুন অথবা ফাইলটি আপলোড করুন।'
      );
    }

    if (!response.ok) {
      throw new SpreadsheetProxyError(502, `ফাইলটি লোড করা যায়নি (HTTP ${response.status})।`);
    }

    const contentLength = Number(response.headers.get('content-length') || '0');
    if (contentLength > MAX_SPREADSHEET_BYTES) {
      throw new SpreadsheetProxyError(413, 'ফাইলের আকার ১০ মেগাবাইটের বেশি হতে পারবে না।');
    }

    const reader = response.body?.getReader();
    let buf: Buffer;
    if (reader) {
      const chunks: Buffer[] = [];
      let totalBytes = 0;
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) {
          totalBytes += value.byteLength;
          if (totalBytes > MAX_SPREADSHEET_BYTES) {
            await reader.cancel().catch(() => {});
            throw new SpreadsheetProxyError(413, 'ফাইলের আকার ১০ মেগাবাইটের বেশি হতে পারবে না।');
          }
          chunks.push(Buffer.from(value));
        }
      }
      buf = Buffer.concat(chunks, totalBytes);
    } else {
      const arrayBuffer = await response.arrayBuffer();
      if (arrayBuffer.byteLength > MAX_SPREADSHEET_BYTES) {
        throw new SpreadsheetProxyError(413, 'ফাইলের আকার ১০ মেগাবাইটের বেশি হতে পারবে না।');
      }
      buf = Buffer.from(arrayBuffer);
    }
    if (buf.length === 0) {
      throw new SpreadsheetProxyError(422, 'খালি ফাইল পাওয়া গেছে।');
    }
    const contentTypeHeader = (response.headers.get('content-type') || '').toLowerCase();
    const mime = contentTypeHeader.split(';')[0].trim();

    if (!isZipBuffer(buf) && (mime === 'text/html' || isHtmlLikeBuffer(buf))) {
      throw new SpreadsheetProxyError(
        403,
        'লিংকটি থেকে সরাসরি Excel/CSV পাওয়া যায়নি (লগইন বা প্রাইভেট ফাইল হতে পারে)। ফাইলটি "Anyone with the link" করুন অথবা সরাসরি ফাইল আপলোড করুন।'
      );
    }

    const format = detectFormat(buf, mime, hint, currentUrl);
    if (format === 'xlsx' && !isZipBuffer(buf)) {
      throw new SpreadsheetProxyError(
        415,
        'লিংকটি বৈধ .xlsx বা .csv ফাইল নয়। পুরোনো .xls ফাইল হলে .xlsx বা .csv হিসেবে সেভ করে দিন।'
      );
    }

    // Detect legacy binary .xls (OLE2 compound file)
    if (
      buf.length >= 8 &&
      buf[0] === 0xd0 &&
      buf[1] === 0xcf &&
      buf[2] === 0x11 &&
      buf[3] === 0xe0
    ) {
      throw new SpreadsheetProxyError(
        415,
        'পুরোনো .xls ফরম্যাট সাপোর্ট করে না। অনুগ্রহ করে .xlsx অথবা .csv হিসেবে সেভ করে লিংক দিন।'
      );
    }

    return {
      buffer: buf,
      contentType:
        format === 'xlsx'
          ? 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
          : 'text/csv; charset=utf-8',
      format,
    };
  }

  throw new SpreadsheetProxyError(508, 'অতিরিক্ত রিডাইরেক্টের কারণে ফাইল লোড ব্যর্থ হয়েছে।');
}

export async function fetchProxiedSpreadsheet(rawUrl: string): Promise<ProxySpreadsheetResult> {
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > 2048) {
    throw new SpreadsheetProxyError(400, 'সঠিক Excel / Google Sheets লিংক দিন।');
  }

  // Validate original URL upfront
  await assertSafePublicUrl(trimmed);

  const candidates = buildSpreadsheetCandidates(trimmed);
  let lastError: SpreadsheetProxyError | null = null;

  for (const candidate of candidates) {
    try {
      return await fetchSingleCandidate(candidate.url, candidate.hint);
    } catch (err) {
      if (err instanceof SpreadsheetProxyError) {
        if (err.statusCode === 400 || err.statusCode === 413 || err.statusCode === 415) {
          throw err;
        }
        lastError = err;
      } else {
        lastError = new SpreadsheetProxyError(502, 'বহিরাগত Excel ফাইল সংগ্রহ করা যায়নি।');
      }
    }
  }

  throw lastError ?? new SpreadsheetProxyError(502, 'Excel ফাইল লোড করা যায়নি।');
}
