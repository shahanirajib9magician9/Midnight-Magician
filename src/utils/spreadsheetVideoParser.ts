import JSZip from 'jszip';
import {
  detectVideoPlatform,
  extractYoutubeId,
  getYoutubeThumbnailUrl,
} from './urlHelper';

export interface ParsedSheetTable {
  name: string;
  rows: string[][];
  hyperlinks: Map<string, string>; // key: `${rowIdx}:${colIdx}` -> target URL
}

export interface ParsedWorkbook {
  sheets: ParsedSheetTable[];
  sourceFormat: 'xlsx' | 'csv';
}

export interface ParsedVideoCandidate {
  id: string;
  rowNumber: number;
  name: string;
  url: string;
  youtubeId: string;
  thumbnailUrl: string;
  platform: 'youtube' | 'facebook' | 'drive' | 'direct';
}

function colLettersToIndex(letters: string): number {
  let idx = 0;
  for (let i = 0; i < letters.length; i++) {
    const code = letters.toUpperCase().charCodeAt(i);
    if (code < 65 || code > 90) continue;
    idx = idx * 26 + (code - 64);
  }
  return Math.max(0, idx - 1);
}

function parseCellRef(ref: string): { row: number; col: number } | null {
  const match = ref.match(/^([A-Za-z]+)(\d+)$/);
  if (!match) return null;
  const col = colLettersToIndex(match[1]);
  const row = Math.max(0, Number(match[2]) - 1);
  return { row, col };
}

function parseXml(xmlText: string): Document {
  const parser = new DOMParser();
  return parser.parseFromString(xmlText, 'application/xml');
}

function extractXmlTextFromNode(node: Element): string {
  // Preserve multi-run rich text (<r><t>...</t></r>)
  const tNodes = Array.from(node.getElementsByTagName('t'));
  if (tNodes.length > 0) {
    return tNodes.map((n) => n.textContent || '').join('');
  }
  return node.textContent || '';
}

function getLocalTagName(el: Element): string {
  return el.localName || el.tagName.split(':').pop() || el.tagName;
}

function findDirectChild(parent: Element, localName: string): Element | null {
  for (let i = 0; i < parent.children.length; i++) {
    if (getLocalTagName(parent.children[i]) === localName) {
      return parent.children[i];
    }
  }
  return null;
}

function findAllByLocalName(root: Document | Element, localName: string): Element[] {
  const all = root.getElementsByTagName('*');
  const out: Element[] = [];
  for (let i = 0; i < all.length; i++) {
    if (getLocalTagName(all[i]) === localName) {
      out.push(all[i]);
    }
  }
  return out;
}

function normalizeZipPath(baseDir: string, target: string): string {
  const cleanTarget = target.replace(/^\/+/, '');
  if (target.startsWith('/')) return cleanTarget;
  const parts = `${baseDir}/${cleanTarget}`.split('/');
  const resolved: string[] = [];
  for (const part of parts) {
    if (!part || part === '.') continue;
    if (part === '..') {
      resolved.pop();
    } else {
      resolved.push(part);
    }
  }
  return resolved.join('/');
}

async function readRelsMap(zip: JSZip, relsPath: string): Promise<Map<string, string>> {
  const map = new Map<string, string>();
  const file = zip.file(relsPath);
  if (!file) return map;
  const xml = await readSafeZipXml(file);
  const doc = parseXml(xml);
  const rels = findAllByLocalName(doc, 'Relationship');
  for (const rel of rels) {
    const id = rel.getAttribute('Id') || '';
    const target = rel.getAttribute('Target') || '';
    if (id && target) {
      map.set(id, target);
    }
  }
  return map;
}

const MAX_XML_ENTRY_CHARS = 25 * 1024 * 1024; // 25M chars safety cap

async function readSafeZipXml(file: JSZip.JSZipObject): Promise<string> {
  const xml = await file.async('string');
  if (xml.length > MAX_XML_ENTRY_CHARS) {
    throw new Error('Excel ফাইলটি অতিরিক্ত বড়। অনুগ্রহ করে ছোট অংশে বা CSV হিসেবে আপলোড করুন।');
  }
  return xml;
}

async function parseXlsxWorkbook(buffer: ArrayBuffer): Promise<ParsedWorkbook> {
  const zip = await JSZip.loadAsync(buffer);

  // Read shared strings
  const sharedStrings: string[] = [];
  const ssFile = zip.file('xl/sharedStrings.xml');
  if (ssFile) {
    const ssXml = await readSafeZipXml(ssFile);
    const ssDoc = parseXml(ssXml);
    const siNodes = findAllByLocalName(ssDoc, 'si');
    for (const si of siNodes) {
      sharedStrings.push(extractXmlTextFromNode(si));
    }
  }

  // Discover worksheet paths from workbook.xml + workbook.xml.rels
  const sheetEntries: Array<{ name: string; path: string }> = [];
  const wbFile = zip.file('xl/workbook.xml');
  if (wbFile) {
    const wbRels = await readRelsMap(zip, 'xl/_rels/workbook.xml.rels');
    const wbXml = await readSafeZipXml(wbFile);
    const wbDoc = parseXml(wbXml);
    const sheetNodes = findAllByLocalName(wbDoc, 'sheet');
    for (const sn of sheetNodes) {
      const name = sn.getAttribute('name') || `Sheet ${sheetEntries.length + 1}`;
      const rId =
        sn.getAttribute('r:id') ||
        sn.getAttributeNS(
          'http://schemas.openxmlformats.org/officeDocument/2006/relationships',
          'id'
        ) ||
        '';
      const relTarget = wbRels.get(rId);
      if (relTarget) {
        const sheetPath = normalizeZipPath('xl', relTarget);
        if (zip.file(sheetPath)) {
          sheetEntries.push({ name, path: sheetPath });
        }
      }
    }
  }

  // Fallback if workbook.xml didn't yield sheets
  if (sheetEntries.length === 0) {
    const wsPaths = Object.keys(zip.files)
      .filter((p) => /^xl\/worksheets\/sheet\d+\.xml$/i.test(p))
      .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
    wsPaths.forEach((p, idx) => {
      sheetEntries.push({ name: `Sheet ${idx + 1}`, path: p });
    });
  }

  if (sheetEntries.length === 0) {
    throw new Error('Excel ফাইলের ভেতরে কোনো শিট পাওয়া যায়নি।');
  }

  const sheets: ParsedSheetTable[] = [];

  for (const entry of sheetEntries) {
    const wsFile = zip.file(entry.path);
    if (!wsFile) continue;

    // Load worksheet hyperlinks from corresponding .rels file
    const slashIdx = entry.path.lastIndexOf('/');
    const dir = slashIdx >= 0 ? entry.path.slice(0, slashIdx) : '';
    const fileName = slashIdx >= 0 ? entry.path.slice(slashIdx + 1) : entry.path;
    const relsPath = `${dir}/_rels/${fileName}.rels`;
    const wsRels = await readRelsMap(zip, relsPath);

    const wsXml = await readSafeZipXml(wsFile);
    const wsDoc = parseXml(wsXml);

    const hyperlinks = new Map<string, string>();
    const hlNodes = findAllByLocalName(wsDoc, 'hyperlink');
    for (const hl of hlNodes) {
      const ref = hl.getAttribute('ref') || '';
      const rId =
        hl.getAttribute('r:id') ||
        hl.getAttributeNS(
          'http://schemas.openxmlformats.org/officeDocument/2006/relationships',
          'id'
        ) ||
        '';
      const target = rId ? wsRels.get(rId) : '';
      if (ref && target && /^https?:\/\//i.test(target)) {
        // Support single cell ref (e.g. "B2") or range start (e.g. "B2:B2")
        const startRef = ref.split(':')[0];
        const parsedRef = parseCellRef(startRef);
        if (parsedRef) {
          hyperlinks.set(`${parsedRef.row}:${parsedRef.col}`, target.trim());
        }
      }
    }

    const rowNodes = findAllByLocalName(wsDoc, 'row');
    const rows: string[][] = [];
    let maxColCount = 0;

    for (let rIdx = 0; rIdx < rowNodes.length; rIdx++) {
      const rNode = rowNodes[rIdx];
      const rowNumAttr = Number(rNode.getAttribute('r') || '0');
      const targetRowIdx = rowNumAttr > 0 ? rowNumAttr - 1 : rIdx;
      const cellNodes = Array.from(rNode.children).filter((ch) => getLocalTagName(ch) === 'c');
      const rowArr: string[] = [];

      for (let cFallback = 0; cFallback < cellNodes.length; cFallback++) {
        const cNode = cellNodes[cFallback];
        const refAttr = cNode.getAttribute('r') || '';
        const parsedRef = refAttr ? parseCellRef(refAttr) : null;
        const colIdx = parsedRef ? parsedRef.col : cFallback;
        const cellType = cNode.getAttribute('t') || '';

        let val = '';
        if (cellType === 's') {
          const vNode = findDirectChild(cNode, 'v');
          const sIndex = Number((vNode?.textContent || '').trim());
          if (Number.isInteger(sIndex) && sIndex >= 0 && sIndex < sharedStrings.length) {
            val = sharedStrings[sIndex];
          }
        } else if (cellType === 'inlineStr') {
          const isNode = findDirectChild(cNode, 'is');
          if (isNode) {
            val = extractXmlTextFromNode(isNode);
          }
        } else if (cellType === 'b') {
          const vNode = findDirectChild(cNode, 'v');
          val = (vNode?.textContent || '').trim() === '1' ? 'TRUE' : 'FALSE';
        } else {
          const vNode = findDirectChild(cNode, 'v');
          val = vNode?.textContent || '';
        }

        // If cell text is empty or non-URL and cell has an embedded hyperlink, also check hyperlink later
        while (rowArr.length <= colIdx) rowArr.push('');
        rowArr[colIdx] = val.trim();
        if (colIdx + 1 > maxColCount) maxColCount = colIdx + 1;
      }

      if (rowArr.some((cell) => cell.length > 0)) {
        rows[targetRowIdx] = rowArr;
      } else {
        rows[targetRowIdx] = rowArr;
      }
    }

    // Ensure rows with hyperlinks exist even if empty text
    hyperlinks.forEach((_, key) => {
      const [rStr, cStr] = key.split(':');
      const r = Number(rStr);
      const c = Number(cStr);
      if (!rows[r]) rows[r] = [];
      while (rows[r].length <= c) rows[r].push('');
      if (c + 1 > maxColCount) maxColCount = c + 1;
    });

    // Normalize width & compact completely empty trailing rows while tracking exact row numbers
    const normalizedRows: string[][] = [];
    const normalizedLinks = new Map<string, string>();
    for (let r = 0; r < rows.length; r++) {
      const row = rows[r] || [];
      let hasAny = false;
      const padded = new Array(Math.max(maxColCount, row.length)).fill('');
      for (let c = 0; c < padded.length; c++) {
        const text = (row[c] || '').trim();
        const link = hyperlinks.get(`${r}:${c}`);
        padded[c] = text;
        if (text || link) hasAny = true;
        if (link) {
          normalizedLinks.set(`${normalizedRows.length}:${c}`, link);
        }
      }
      if (hasAny) {
        normalizedRows.push(padded);
      }
    }

    if (normalizedRows.length > 0) {
      sheets.push({
        name: entry.name,
        rows: normalizedRows,
        hyperlinks: normalizedLinks,
      });
    }
  }

  if (sheets.length === 0) {
    throw new Error('Excel শিটে কোনো তথ্য পাওয়া যায়নি।');
  }

  return { sheets, sourceFormat: 'xlsx' };
}

function detectDelimiter(sample: string): string {
  const firstLines = sample.split(/\r?\n/).slice(0, 5).join('\n');
  const commaCount = (firstLines.match(/,/g) || []).length;
  const tabCount = (firstLines.match(/\t/g) || []).length;
  const semiCount = (firstLines.match(/;/g) || []).length;
  if (tabCount > commaCount && tabCount >= semiCount) return '\t';
  if (semiCount > commaCount && semiCount > tabCount) return ';';
  return ',';
}

function parseDelimitedText(text: string): ParsedWorkbook {
  const clean = text.replace(/^\uFEFF/, '');
  const delimiter = detectDelimiter(clean);
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentField = '';
  let inQuotes = false;

  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    const next = clean[i + 1];

    if (inQuotes) {
      if (ch === '"') {
        if (next === '"') {
          currentField += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        currentField += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      currentRow.push(currentField.trim());
      currentField = '';
    } else if (ch === '\r') {
      if (next === '\n') i++;
      currentRow.push(currentField.trim());
      if (currentRow.some((cell) => cell.length > 0)) {
        rows.push(currentRow);
      }
      currentRow = [];
      currentField = '';
    } else if (ch === '\n') {
      currentRow.push(currentField.trim());
      if (currentRow.some((cell) => cell.length > 0)) {
        rows.push(currentRow);
      }
      currentRow = [];
      currentField = '';
    } else {
      currentField += ch;
    }
  }

  currentRow.push(currentField.trim());
  if (currentRow.some((cell) => cell.length > 0)) {
    rows.push(currentRow);
  }

  if (rows.length === 0) {
    throw new Error('CSV ফাইলে কোনো তথ্য পাওয়া যায়নি।');
  }

  return {
    sheets: [{ name: 'Sheet1', rows, hyperlinks: new Map() }],
    sourceFormat: 'csv',
  };
}

function isZipArrayBuffer(buf: ArrayBuffer): boolean {
  const bytes = new Uint8Array(buf);
  return bytes.length >= 4 && bytes[0] === 0x50 && bytes[1] === 0x4b && (bytes[2] === 0x03 || bytes[2] === 0x05);
}

export async function parseSpreadsheetBuffer(
  buffer: ArrayBuffer,
  formatHint?: 'xlsx' | 'csv'
): Promise<ParsedWorkbook> {
  const bytes = new Uint8Array(buffer);
  if (
    bytes.length >= 8 &&
    bytes[0] === 0xd0 &&
    bytes[1] === 0xcf &&
    bytes[2] === 0x11 &&
    bytes[3] === 0xe0
  ) {
    throw new Error('পুরোনো .xls ফরম্যাট সাপোর্ট করে না। অনুগ্রহ করে .xlsx অথবা .csv হিসেবে সেভ করে দিন।');
  }

  if (isZipArrayBuffer(buffer) || formatHint === 'xlsx') {
    return parseXlsxWorkbook(buffer);
  }

  const decoder = new TextDecoder('utf-8');
  const text = decoder.decode(buffer);
  const head = text.trimStart().slice(0, 400).toLowerCase();
  if (head.startsWith('<!doctype html') || head.startsWith('<html')) {
    throw new Error(
      'লিংকটি থেকে সরাসরি Excel/CSV পাওয়া যায়নি (লগইন বা প্রাইভেট ফাইল হতে পারে)। ফাইলটি "Anyone with the link" করুন অথবা সরাসরি ফাইল আপলোড করুন।'
    );
  }
  return parseDelimitedText(text);
}

function looksLikeVideoUrl(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return false;
  if (/https?:\/\/(www\.|m\.|music\.)?(youtube\.com|youtu\.be)\//i.test(trimmed)) return true;
  if (/https?:\/\/(www\.|m\.)?(facebook\.com|fb\.watch|fb\.com)\//i.test(trimmed)) return true;
  if (/https?:\/\/drive\.google\.com\//i.test(trimmed)) return true;
  if (/^https?:\/\/.+\.(mp4|webm|ogg|mov|m4v)(\?|$)/i.test(trimmed)) return true;
  // Bare 11-char YouTube ID (only if it has mixed/numeric chars to avoid matching words like "Description")
  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed) && /\d|[_-]/.test(trimmed)) return true;
  return false;
}

export function detectColumns(sheet: ParsedSheetTable): {
  nameCol: number;
  urlCol: number;
  maxCols: number;
} {
  let maxCols = 0;
  for (const row of sheet.rows) {
    if (row.length > maxCols) maxCols = row.length;
  }
  if (maxCols <= 1) {
    return { nameCol: 0, urlCol: 0, maxCols: Math.max(1, maxCols) };
  }

  const urlScores = new Array(maxCols).fill(0);
  const sampleLimit = Math.min(sheet.rows.length, 60);
  for (let r = 0; r < sampleLimit; r++) {
    const row = sheet.rows[r];
    for (let c = 0; c < maxCols; c++) {
      const text = (row[c] || '').trim();
      const link = sheet.hyperlinks.get(`${r}:${c}`) || '';
      if (looksLikeVideoUrl(link) || looksLikeVideoUrl(text)) {
        urlScores[c] += 1;
      }
    }
  }

  let bestUrlCol = -1;
  let bestScore = 0;
  for (let c = 0; c < maxCols; c++) {
    if (urlScores[c] > bestScore) {
      bestScore = urlScores[c];
      bestUrlCol = c;
    }
  }

  if (bestUrlCol === -1) {
    // Default as requested by user: first col = name, adjacent col = link
    return { nameCol: 0, urlCol: 1, maxCols };
  }

  // Prefer the column directly to the left of the link column as the video name
  const nameCol = bestUrlCol > 0 ? bestUrlCol - 1 : Math.min(1, maxCols - 1);
  return { nameCol, urlCol: bestUrlCol, maxCols };
}

export function columnIndexToLabel(colIdx: number): string {
  let n = colIdx + 1;
  let label = '';
  while (n > 0) {
    const rem = (n - 1) % 26;
    label = String.fromCharCode(65 + rem) + label;
    n = Math.floor((n - 1) / 26);
  }
  return `কলাম ${label}`;
}

export function extractVideosFromSheet(
  sheet: ParsedSheetTable,
  nameCol: number,
  urlCol: number
): ParsedVideoCandidate[] {
  const candidates: ParsedVideoCandidate[] = [];

  for (let r = 0; r < sheet.rows.length; r++) {
    const row = sheet.rows[r];
    const cellUrlText = (row[urlCol] || '').trim();
    const cellHyperlink = sheet.hyperlinks.get(`${r}:${urlCol}`) || '';
    const candidateUrl = looksLikeVideoUrl(cellUrlText)
      ? cellUrlText
      : looksLikeVideoUrl(cellHyperlink)
        ? cellHyperlink
        : '';

    if (!candidateUrl) {
      // Skip header / empty / invalid rows
      continue;
    }

    const rawName = nameCol !== urlCol ? (row[nameCol] || '').trim() : '';
    const cleanPlatformRaw = detectVideoPlatform(candidateUrl);
    const platform: ParsedVideoCandidate['platform'] =
      cleanPlatformRaw === 'facebook' || cleanPlatformRaw === 'drive' || cleanPlatformRaw === 'direct'
        ? cleanPlatformRaw
        : 'youtube';

    const youtubeId = platform === 'youtube' ? extractYoutubeId(candidateUrl) : candidateUrl;
    const thumbnailUrl = platform === 'youtube' ? getYoutubeThumbnailUrl(youtubeId, 'mqdefault') : '';

    // Normalize YouTube URL for clean storage
    const canonicalUrl =
      platform === 'youtube' && /^[a-zA-Z0-9_-]{11}$/.test(youtubeId)
        ? `https://youtu.be/${youtubeId}`
        : candidateUrl;

    candidates.push({
      id: `xls_${r}_${candidates.length}`,
      rowNumber: r + 1,
      name: (rawName || `ভিডিও ${candidates.length + 1}`).slice(0, 200),
      url: canonicalUrl.slice(0, 2000),
      youtubeId,
      thumbnailUrl,
      platform,
    });
  }

  return candidates;
}

function buildDirectClientUrls(rawUrl: string): Array<{ url: string; hint?: 'xlsx' | 'csv' }> {
  const trimmed = rawUrl.trim();
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return [{ url: trimmed }];
  }
  const host = parsed.hostname.toLowerCase();
  const path = parsed.pathname;

  if (host === 'docs.google.com' && /\/spreadsheets\/d\/e\//i.test(path)) {
    const pubMatch = path.match(/(\/spreadsheets\/d\/e\/[a-zA-Z0-9_-]+)/);
    const gid = parsed.searchParams.get('gid');
    if (pubMatch?.[1]) {
      const base = `https://docs.google.com${pubMatch[1]}/pub`;
      const gidSuffix = gid ? `&gid=${encodeURIComponent(gid)}&single=true` : '';
      return [
        { url: `${base}?output=csv${gidSuffix}`, hint: 'csv' },
        { url: `${base}?output=xlsx${gidSuffix}`, hint: 'xlsx' },
      ];
    }
  }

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
        { url: `https://docs.google.com/spreadsheets/d/${id}/export?format=csv${gidQuery}`, hint: 'csv' },
        { url: `https://docs.google.com/spreadsheets/d/${id}/export?format=xlsx${gidQuery}`, hint: 'xlsx' },
      ];
    }
  }

  if (host.endsWith('dropbox.com')) {
    const next = new URL(trimmed);
    next.searchParams.set('dl', '1');
    return [{ url: next.toString() }];
  }

  return [{ url: trimmed }];
}

export async function fetchSpreadsheetFromUrl(rawUrl: string): Promise<ParsedWorkbook> {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    throw new Error('Excel বা Google Sheets লিংক দিন।');
  }
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error('সঠিক URL দিন (http:// বা https:// দিয়ে শুরু)।');
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('শুধুমাত্র http অথবা https লিংক অনুমোদিত।');
  }

  // 1. Try server-side proxy first (avoids CORS and supports .xlsx with hyperlinks)
  let serverErrorMsg = '';
  let proxyAvailable = false;
  try {
    const proxyRes = await fetch(`/api/spreadsheet-proxy?url=${encodeURIComponent(trimmed)}`);
    const ct = (proxyRes.headers.get('content-type') || '').toLowerCase();
    if (proxyRes.ok && !ct.includes('text/html')) {
      proxyAvailable = true;
      const formatHeader = (proxyRes.headers.get('x-spreadsheet-format') || '').toLowerCase();
      const hint: 'xlsx' | 'csv' | undefined =
        formatHeader === 'xlsx' || ct.includes('spreadsheetml')
          ? 'xlsx'
          : formatHeader === 'csv' || ct.includes('csv')
            ? 'csv'
            : undefined;
      const buf = await proxyRes.arrayBuffer();
      return await parseSpreadsheetBuffer(buf, hint);
    }
    if (proxyRes.status !== 404 && !ct.includes('text/html')) {
      proxyAvailable = true;
      const errJson = (await proxyRes.json().catch(() => null)) as { error?: string } | null;
      serverErrorMsg = errJson?.error || `ফাইল লোড করা যায়নি (HTTP ${proxyRes.status})।`;
    }
  } catch {
    // Proxy unavailable on static hosting; fall through to direct browser fetch
  }

  if (proxyAvailable && serverErrorMsg) {
    throw new Error(serverErrorMsg);
  }

  // 2. Fallback: direct browser fetch (works on static hosts for CORS-enabled public Google Sheets / CSV)
  const candidates = buildDirectClientUrls(trimmed);
  for (const cand of candidates) {
    try {
      const res = await fetch(cand.url);
      if (!res.ok) continue;
      const buf = await res.arrayBuffer();
      if (buf.byteLength === 0) continue;
      return await parseSpreadsheetBuffer(buf, cand.hint);
    } catch {
      // try next candidate
    }
  }

  throw new Error(
    'এই লিংকটি সরাসরি পড়া যায়নি (প্রাইভেট ফাইল বা CORS ব্লক)। লিংকটি "Anyone with the link" করুন অথবা ফাইলটি ডাউনলোড করে নিচে আপলোড করুন।'
  );
}
