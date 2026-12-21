import unrarWasmUrl from 'node-unrar-js/esm/js/unrar.wasm?url';
import { isSupportedVideoFile, stripFileExtension } from './deviceVideoStore';
import { isSupportedPdfFile, parsePdfTitleAndAuthor } from './devicePdfStore';

export type DeviceImportKind = 'video' | 'pdf';

export interface StagedDeviceItem {
  id: string;
  file: File;
  folder: string;
  name: string;
  author?: string;
  sourceLabel: string;
}

let cachedWasmBinaryPromise: Promise<ArrayBuffer> | null = null;

function getUnrarWasmBinary(): Promise<ArrayBuffer> {
  if (!cachedWasmBinaryPromise) {
    cachedWasmBinaryPromise = fetch(unrarWasmUrl).then((res) => {
      if (!res.ok) {
        cachedWasmBinaryPromise = null;
        throw new Error('RAR এক্সট্রাক্টর লোড করা যায়নি।');
      }
      return res.arrayBuffer();
    });
  }
  return cachedWasmBinaryPromise;
}

function inferMimeType(filename: string, kind: DeviceImportKind): string {
  const lower = filename.toLowerCase();
  if (kind === 'pdf' || lower.endsWith('.pdf')) return 'application/pdf';
  if (lower.endsWith('.mp4') || lower.endsWith('.m4v')) return 'video/mp4';
  if (lower.endsWith('.webm')) return 'video/webm';
  if (lower.endsWith('.mov')) return 'video/quicktime';
  if (lower.endsWith('.mkv')) return 'video/x-matroska';
  if (lower.endsWith('.avi')) return 'video/x-msvideo';
  if (lower.endsWith('.ogg')) return 'video/ogg';
  if (lower.endsWith('.3gp')) return 'video/3gpp';
  if (lower.endsWith('.wmv')) return 'video/x-ms-wmv';
  if (lower.endsWith('.flv')) return 'video/x-flv';
  return kind === 'video' ? 'video/mp4' : 'application/pdf';
}

function shouldSkipArchiveEntry(normalizedPath: string): boolean {
  if (!normalizedPath) return true;
  if (normalizedPath.startsWith('__MACOSX/') || normalizedPath.includes('/__MACOSX/')) return true;
  const parts = normalizedPath.split('/').filter(Boolean);
  const baseName = (parts[parts.length - 1] || '').toLowerCase();
  if (!baseName) return true;
  if (baseName.startsWith('._') || baseName === '.ds_store' || baseName === 'desktop.ini' || baseName === 'thumbs.db') {
    return true;
  }
  return false;
}

function isMatchingFilename(filename: string, kind: DeviceImportKind): boolean {
  const dummy = { name: filename, type: inferMimeType(filename, kind) } as File;
  return kind === 'video' ? isSupportedVideoFile(dummy) : isSupportedPdfFile(dummy);
}

function extractFolderFromPath(rawPath: string, fallbackFolder: string): string {
  const normalized = rawPath.replace(/\\/g, '/').replace(/^\/+/, '');
  const parts = normalized.split('/').filter(Boolean);
  if (parts.length >= 2) {
    return parts[parts.length - 2].trim().slice(0, 100) || fallbackFolder;
  }
  return fallbackFolder.trim().slice(0, 100) || (kindDefault(fallbackFolder));
}

function kindDefault(fallback: string): string {
  return fallback || 'ডিভাইস ফোল্ডার';
}

function getBaseFilename(rawPath: string): string {
  const normalized = rawPath.replace(/\\/g, '/');
  const parts = normalized.split('/').filter(Boolean);
  return parts[parts.length - 1] || rawPath;
}

export function isArchiveFile(file: File): boolean {
  const lower = (file.name || '').toLowerCase();
  return lower.endsWith('.zip') || lower.endsWith('.rar');
}

export function stageFilesFromFolderList(
  fileList: FileList | File[],
  kind: DeviceImportKind
): StagedDeviceItem[] {
  const defaultFolder = kind === 'video' ? 'ডিভাইস ফোল্ডার' : 'ডিভাইস PDF';
  const files = Array.from(fileList).filter((file) =>
    kind === 'video' ? isSupportedVideoFile(file) : isSupportedPdfFile(file)
  );

  files.sort((a, b) => {
    const pathA = (a as File & { webkitRelativePath?: string }).webkitRelativePath || a.name;
    const pathB = (b as File & { webkitRelativePath?: string }).webkitRelativePath || b.name;
    return pathA.localeCompare(pathB, undefined, { numeric: true, sensitivity: 'base' });
  });

  const stamp = Date.now().toString(36);
  return files.map((file, idx) => {
    const rel = (file as File & { webkitRelativePath?: string }).webkitRelativePath || '';
    const folder = rel ? extractFolderFromPath(rel, defaultFolder) : defaultFolder;
    const parsedPdf = kind === 'pdf' ? parsePdfTitleAndAuthor(file.name) : null;
    const name = (
      (parsedPdf ? parsedPdf.name : stripFileExtension(file.name)) ||
      (kind === 'video' ? 'ডিভাইস ভিডিও' : 'ডিভাইস PDF')
    ).slice(0, 200);
    return {
      id: `stg_${stamp}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
      file,
      folder,
      name,
      ...(parsedPdf?.author ? { author: parsedPdf.author.slice(0, 140) } : {}),
      sourceLabel: rel ? rel.split('/')[0] || folder : file.name,
    };
  });
}

export async function extractMediaFromZip(
  zipFile: File,
  kind: DeviceImportKind
): Promise<StagedDeviceItem[]> {
  const JSZip = (await import('jszip')).default;
  const archiveBaseName = stripFileExtension(zipFile.name) || (kind === 'video' ? 'ডিভাইস ফোল্ডার' : 'ডিভাইস PDF');
  const data = await zipFile.arrayBuffer();
  const zip = await JSZip.loadAsync(data);

  const matchingPaths: string[] = [];
  zip.forEach((relativePath, entry) => {
    if (entry.dir) return;
    const normalized = relativePath.replace(/\\/g, '/');
    if (shouldSkipArchiveEntry(normalized)) return;
    const baseName = getBaseFilename(normalized);
    if (!isMatchingFilename(baseName, kind)) return;
    matchingPaths.push(relativePath);
  });

  matchingPaths.sort((a, b) =>
    a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' })
  );

  const results: StagedDeviceItem[] = [];
  const stamp = Date.now().toString(36);

  for (let i = 0; i < matchingPaths.length; i++) {
    const rawPath = matchingPaths[i];
    const entry = zip.file(rawPath);
    if (!entry) continue;
    const normalized = rawPath.replace(/\\/g, '/');
    const baseName = getBaseFilename(normalized);
    const mimeType = inferMimeType(baseName, kind);
    const blob = await entry.async('blob');
    const file = new File([blob], baseName, { type: mimeType });
    const folder = extractFolderFromPath(normalized, archiveBaseName);
    const parsedPdf = kind === 'pdf' ? parsePdfTitleAndAuthor(baseName) : null;
    const name = (
      (parsedPdf ? parsedPdf.name : stripFileExtension(baseName)) ||
      (kind === 'video' ? 'ডিভাইস ভিডিও' : 'ডিভাইস PDF')
    ).slice(0, 200);
    results.push({
      id: `zip_${stamp}_${i}_${Math.random().toString(36).slice(2, 6)}`,
      file,
      folder,
      name,
      ...(parsedPdf?.author ? { author: parsedPdf.author.slice(0, 140) } : {}),
      sourceLabel: zipFile.name,
    });
  }

  return results;
}

export async function extractMediaFromRar(
  rarFile: File,
  kind: DeviceImportKind
): Promise<StagedDeviceItem[]> {
  const { createExtractorFromData } = await import('node-unrar-js/esm/index.esm.js');
  const archiveBaseName = stripFileExtension(rarFile.name) || (kind === 'video' ? 'ডিভাইস ফোল্ডার' : 'ডিভাইস PDF');
  const [wasmBinary, data] = await Promise.all([
    getUnrarWasmBinary(),
    rarFile.arrayBuffer(),
  ]);

  let extractor;
  try {
    extractor = await createExtractorFromData({ wasmBinary, data });
  } catch {
    throw new Error(`“${rarFile.name}” ফাইলটি খোলা যায়নি।`);
  }

  const extracted = extractor.extract({
    files: (fileHeader) => {
      if (fileHeader.flags.directory) return false;
      const normalized = (fileHeader.name || '').replace(/\\/g, '/');
      if (shouldSkipArchiveEntry(normalized)) return false;
      const baseName = getBaseFilename(normalized);
      return isMatchingFilename(baseName, kind);
    },
  });

  const collected: Array<{ path: string; bytes: Uint8Array }> = [];
  try {
    for (const item of extracted.files) {
      if (item.fileHeader.flags.directory || !item.extraction) continue;
      collected.push({
        path: item.fileHeader.name,
        bytes: item.extraction,
      });
    }
  } catch (err) {
    const reason = (err as { reason?: string })?.reason || '';
    if (reason.includes('PASSWORD')) {
      throw new Error(`“${rarFile.name}” পাসওয়ার্ড সুরক্ষিত হওয়ায় খোলা যায়নি।`);
    }
    throw new Error(`“${rarFile.name}” এক্সট্রাক্ট করতে সমস্যা হয়েছে।`);
  }

  collected.sort((a, b) =>
    a.path.localeCompare(b.path, undefined, { numeric: true, sensitivity: 'base' })
  );

  const stamp = Date.now().toString(36);
  return collected.map((entry, idx) => {
    const normalized = entry.path.replace(/\\/g, '/');
    const baseName = getBaseFilename(normalized);
    const mimeType = inferMimeType(baseName, kind);
    const copiedBytes = entry.bytes.slice();
    const file = new File([copiedBytes], baseName, { type: mimeType });
    const folder = extractFolderFromPath(normalized, archiveBaseName);
    const parsedPdf = kind === 'pdf' ? parsePdfTitleAndAuthor(baseName) : null;
    const name = (
      (parsedPdf ? parsedPdf.name : stripFileExtension(baseName)) ||
      (kind === 'video' ? 'ডিভাইস ভিডিও' : 'ডিভাইস PDF')
    ).slice(0, 200);
    return {
      id: `rar_${stamp}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
      file,
      folder,
      name,
      ...(parsedPdf?.author ? { author: parsedPdf.author.slice(0, 140) } : {}),
      sourceLabel: rarFile.name,
    };
  });
}

export async function extractMediaFromArchiveFile(
  file: File,
  kind: DeviceImportKind
): Promise<StagedDeviceItem[]> {
  const lower = (file.name || '').toLowerCase();
  if (lower.endsWith('.zip')) {
    return extractMediaFromZip(file, kind);
  }
  if (lower.endsWith('.rar')) {
    return extractMediaFromRar(file, kind);
  }
  throw new Error('শুধুমাত্র .zip অথবা .rar ফাইল সাপোর্ট করে।');
}
