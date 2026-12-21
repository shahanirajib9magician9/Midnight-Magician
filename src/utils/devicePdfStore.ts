export interface DevicePdfRecord {
  id: string;
  name: string;
  author?: string;
  folder: string;
  description?: string;
  mimeType: string;
  size: number;
  coverDataUrl?: string;
  createdAt: number;
  blob: Blob;
}

export interface DevicePdfMeta {
  id: string;
  name: string;
  author?: string;
  folder: string;
  description?: string;
  mimeType: string;
  size: number;
  coverDataUrl?: string;
  createdAt: number;
  blobUrl: string;
}

const DB_NAME = 'raj_device_pdfs_db';
const DB_VERSION = 1;
const STORE_NAME = 'pdfs';

function openDevicePdfDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !('indexedDB' in window)) {
      reject(new Error('IndexedDB is not supported in this browser.'));
      return;
    }

    const request = window.indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        store.createIndex('createdAt', 'createdAt', { unique: false });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('Failed to open device PDF database.'));
  });
}

export function isSupportedPdfFile(file: File): boolean {
  const lowerName = (file.name || '').toLowerCase();
  if (lowerName === '.ds_store' || lowerName === 'desktop.ini' || lowerName === 'thumbs.db') {
    return false;
  }
  return file.type === 'application/pdf' || /\.pdf$/i.test(lowerName);
}

/**
 * Splits a PDF filename on the first '@' character:
 * text before '@' becomes the book/PDF title, text after '@' becomes the author.
 */
export function parsePdfTitleAndAuthor(filename: string): { name: string; author: string } {
  const withoutExt = (filename || '').replace(/\.[^/.]+$/, '').trim();
  if (!withoutExt) {
    return { name: '', author: '' };
  }
  const atIndex = withoutExt.indexOf('@');
  if (atIndex === -1) {
    return { name: withoutExt, author: '' };
  }
  const before = withoutExt.slice(0, atIndex).trim();
  const after = withoutExt.slice(atIndex + 1).trim();
  if (!before) {
    return { name: withoutExt, author: '' };
  }
  return { name: before, author: after };
}

async function requestPdfStoragePersistence(): Promise<void> {
  try {
    if (typeof navigator !== 'undefined' && navigator.storage && typeof navigator.storage.persist === 'function') {
      await navigator.storage.persist();
    }
  } catch {
    // best-effort only
  }
}

export async function listDevicePdfs(): Promise<DevicePdfRecord[]> {
  const db = await openDevicePdfDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);
    const request = store.getAll();
    request.onsuccess = () => {
      const items = (request.result as DevicePdfRecord[]) || [];
      items.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
      resolve(items);
    };
    request.onerror = () => reject(request.error || new Error('Failed to load device PDFs.'));
    tx.oncomplete = () => db.close();
  });
}

/**
 * Reads only lightweight PDF metadata (no PDF Blobs retained in memory).
 */
export async function listDevicePdfMetas(): Promise<Omit<DevicePdfMeta, 'blobUrl'>[]> {
  const db = await openDevicePdfDb();
  return new Promise((resolve, reject) => {
    const metas: Omit<DevicePdfMeta, 'blobUrl'>[] = [];
    const tx = db.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);
    const request = store.openCursor();
    request.onsuccess = () => {
      const cursor = request.result;
      if (!cursor) return;
      const rec = cursor.value as DevicePdfRecord;
      if (rec && rec.id) {
        metas.push({
          id: rec.id,
          name: rec.name,
          author: rec.author || '',
          folder: rec.folder || 'ম্যাজিক বই',
          description: rec.description || '',
          mimeType: rec.mimeType || 'application/pdf',
          size: rec.size || rec.blob?.size || 0,
          coverDataUrl: rec.coverDataUrl || '',
          createdAt: rec.createdAt || Date.now(),
        });
      }
      cursor.continue();
    };
    request.onerror = () => reject(request.error || new Error('Failed to load device PDF list.'));
    tx.oncomplete = () => {
      db.close();
      metas.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
      resolve(metas);
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error || new Error('Failed to load device PDF list.'));
    };
  });
}

/**
 * Loads only a single PDF Blob on demand when the user opens or downloads it.
 */
export async function getDevicePdfBlob(id: string): Promise<Blob | null> {
  if (!id) return null;
  const db = await openDevicePdfDb();
  return new Promise((resolve, reject) => {
    let foundBlob: Blob | null = null;
    const tx = db.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);
    const request = store.get(id);
    request.onsuccess = () => {
      const rec = request.result as DevicePdfRecord | undefined;
      foundBlob = rec?.blob || null;
    };
    request.onerror = () => reject(request.error || new Error('Failed to read device PDF.'));
    tx.oncomplete = () => {
      db.close();
      resolve(foundBlob);
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error || new Error('Failed to read device PDF.'));
    };
  });
}

export async function saveDevicePdf(record: DevicePdfRecord): Promise<void> {
  const db = await openDevicePdfDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const request = store.put(record);
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error || new Error('Failed to save device PDF.'));
    tx.oncomplete = () => db.close();
  });
  void requestPdfStoragePersistence();
}

export async function saveDevicePdfsBatch(records: DevicePdfRecord[]): Promise<void> {
  if (records.length === 0) return;
  const db = await openDevicePdfDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    for (const record of records) {
      store.put(record);
    }
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error || new Error('Failed to save device folder PDFs.'));
    };
    tx.onabort = () => {
      db.close();
      reject(tx.error || new Error('Saving device folder PDFs was aborted.'));
    };
  });
  void requestPdfStoragePersistence();
}

export async function updateDevicePdfMeta(
  id: string,
  updates: { name: string; author?: string; folder: string; description?: string }
): Promise<DevicePdfRecord | null> {
  const db = await openDevicePdfDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const getReq = store.get(id);
    let updated: DevicePdfRecord | null = null;

    getReq.onsuccess = () => {
      const existing = getReq.result as DevicePdfRecord | undefined;
      if (!existing) {
        resolve(null);
        return;
      }
      updated = {
        ...existing,
        name: updates.name,
        author: updates.author,
        folder: updates.folder,
        description: updates.description,
      };
      const putReq = store.put(updated);
      putReq.onerror = () => reject(putReq.error || new Error('Failed to update device PDF.'));
    };

    getReq.onerror = () => reject(getReq.error || new Error('Failed to read device PDF.'));
    tx.oncomplete = () => {
      db.close();
      resolve(updated);
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error || new Error('Failed to update device PDF.'));
    };
  });
}

export async function updateDevicePdfCover(id: string, coverDataUrl: string): Promise<void> {
  if (!coverDataUrl) return;
  const db = await openDevicePdfDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const getReq = store.get(id);
    getReq.onsuccess = () => {
      const existing = getReq.result as DevicePdfRecord | undefined;
      if (!existing) return;
      store.put({ ...existing, coverDataUrl });
    };
    getReq.onerror = () => reject(getReq.error || new Error('Failed to read device PDF.'));
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error || new Error('Failed to update device PDF cover.'));
    };
  });
}

export async function deleteDevicePdf(id: string): Promise<void> {
  const db = await openDevicePdfDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const request = store.delete(id);
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error || new Error('Failed to delete device PDF.'));
    tx.oncomplete = () => db.close();
  });
}
