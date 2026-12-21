export interface DeviceVideoRecord {
  id: string;
  name: string;
  folder: string;
  description?: string;
  mimeType: string;
  size: number;
  thumbnailDataUrl?: string;
  createdAt: number;
  blob: Blob;
}

export interface DeviceVideoMeta {
  id: string;
  name: string;
  folder: string;
  description?: string;
  mimeType: string;
  size: number;
  thumbnailDataUrl?: string;
  createdAt: number;
  blobUrl: string;
}

const DB_NAME = 'raj_device_videos_db';
const DB_VERSION = 1;
const STORE_NAME = 'videos';

function openDeviceVideoDb(): Promise<IDBDatabase> {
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
    request.onerror = () => reject(request.error || new Error('Failed to open device video database.'));
  });
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  const mb = bytes / (1024 * 1024);
  if (mb < 1024) {
    return `${mb.toFixed(1)} MB`;
  }
  return `${(mb / 1024).toFixed(2)} GB`;
}

export function stripFileExtension(filename: string): string {
  return filename.replace(/\.[^/.]+$/, '').trim();
}

export function isSupportedVideoFile(file: File): boolean {
  const lowerName = (file.name || '').toLowerCase();
  if (lowerName === '.ds_store' || lowerName === 'desktop.ini' || lowerName === 'thumbs.db') {
    return false;
  }
  return (
    Boolean(file.type && file.type.startsWith('video/')) ||
    /\.(mp4|webm|mov|mkv|m4v|avi|ogg|3gp|wmv|flv|mpeg|mpg|ts)$/i.test(lowerName)
  );
}

export function extractFolderNameFromFile(file: File, fallbackFolder = 'ডিভাইস ফোল্ডার'): string {
  const rel = (file as File & { webkitRelativePath?: string }).webkitRelativePath || '';
  if (rel) {
    const parts = rel.split('/').filter(Boolean);
    if (parts.length >= 2) {
      return parts[parts.length - 2].trim().slice(0, 100) || fallbackFolder;
    }
  }
  return fallbackFolder;
}

export async function requestDeviceStoragePersistence(): Promise<void> {
  try {
    if (typeof navigator !== 'undefined' && navigator.storage && typeof navigator.storage.persist === 'function') {
      await navigator.storage.persist();
    }
  } catch {
    // best-effort only
  }
}

export function captureVideoThumbnail(blob: Blob): Promise<string> {
  return new Promise((resolve) => {
    if (typeof document === 'undefined' || typeof URL === 'undefined') {
      resolve('');
      return;
    }

    let settled = false;
    let timeoutId: number | undefined;
    const video = document.createElement('video');
    const objectUrl = URL.createObjectURL(blob);

    const finish = (result: string) => {
      if (settled) return;
      settled = true;
      if (timeoutId !== undefined) window.clearTimeout(timeoutId);
      video.pause();
      video.removeAttribute('src');
      video.load();
      URL.revokeObjectURL(objectUrl);
      resolve(result);
    };

    timeoutId = window.setTimeout(() => finish(''), 5000);

    video.muted = true;
    video.playsInline = true;
    video.preload = 'metadata';
    video.src = objectUrl;

    video.onloadedmetadata = () => {
      const targetTime = Number.isFinite(video.duration) && video.duration > 1 ? Math.min(1, video.duration * 0.15) : 0;
      try {
        video.currentTime = targetTime;
      } catch {
        finish('');
      }
    };

    video.onseeked = () => {
      try {
        const width = 320;
        const height = 180;
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx || !video.videoWidth || !video.videoHeight) {
          finish('');
          return;
        }
        const scale = Math.max(width / video.videoWidth, height / video.videoHeight);
        const drawW = video.videoWidth * scale;
        const drawH = video.videoHeight * scale;
        const offsetX = (width - drawW) / 2;
        const offsetY = (height - drawH) / 2;
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(video, offsetX, offsetY, drawW, drawH);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.78);
        finish(dataUrl);
      } catch {
        finish('');
      }
    };

    video.onerror = () => finish('');
  });
}

export async function listDeviceVideos(): Promise<DeviceVideoRecord[]> {
  const db = await openDeviceVideoDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);
    const request = store.getAll();
    request.onsuccess = () => {
      const items = (request.result as DeviceVideoRecord[]) || [];
      items.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
      resolve(items);
    };
    request.onerror = () => reject(request.error || new Error('Failed to load device videos.'));
    tx.oncomplete = () => db.close();
  });
}

/**
 * Reads only lightweight video metadata (no video Blobs retained in memory).
 */
export async function listDeviceVideoMetas(): Promise<Omit<DeviceVideoMeta, 'blobUrl'>[]> {
  const db = await openDeviceVideoDb();
  return new Promise((resolve, reject) => {
    const metas: Omit<DeviceVideoMeta, 'blobUrl'>[] = [];
    const tx = db.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);
    const request = store.openCursor();
    request.onsuccess = () => {
      const cursor = request.result;
      if (!cursor) return;
      const rec = cursor.value as DeviceVideoRecord;
      if (rec && rec.id) {
        metas.push({
          id: rec.id,
          name: rec.name,
          folder: rec.folder || 'সাধারণ',
          description: rec.description || '',
          mimeType: rec.mimeType || rec.blob?.type || 'video/mp4',
          size: rec.size || rec.blob?.size || 0,
          thumbnailDataUrl: rec.thumbnailDataUrl || '',
          createdAt: rec.createdAt || Date.now(),
        });
      }
      cursor.continue();
    };
    request.onerror = () => reject(request.error || new Error('Failed to load device video list.'));
    tx.oncomplete = () => {
      db.close();
      metas.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
      resolve(metas);
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error || new Error('Failed to load device video list.'));
    };
  });
}

/**
 * Loads only a single video Blob on demand when the user plays it.
 */
export async function getDeviceVideoBlob(id: string): Promise<Blob | null> {
  if (!id) return null;
  const db = await openDeviceVideoDb();
  return new Promise((resolve, reject) => {
    let foundBlob: Blob | null = null;
    const tx = db.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);
    const request = store.get(id);
    request.onsuccess = () => {
      const rec = request.result as DeviceVideoRecord | undefined;
      foundBlob = rec?.blob || null;
    };
    request.onerror = () => reject(request.error || new Error('Failed to read device video.'));
    tx.oncomplete = () => {
      db.close();
      resolve(foundBlob);
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error || new Error('Failed to read device video.'));
    };
  });
}

export async function saveDeviceVideo(record: DeviceVideoRecord): Promise<void> {
  const db = await openDeviceVideoDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const request = store.put(record);
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error || new Error('Failed to save device video.'));
    tx.oncomplete = () => db.close();
  });
  void requestDeviceStoragePersistence();
}

export async function saveDeviceVideosBatch(records: DeviceVideoRecord[]): Promise<void> {
  if (records.length === 0) return;
  const db = await openDeviceVideoDb();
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
      reject(tx.error || new Error('Failed to save device folder videos.'));
    };
    tx.onabort = () => {
      db.close();
      reject(tx.error || new Error('Saving device folder videos was aborted.'));
    };
  });
  void requestDeviceStoragePersistence();
}

export async function updateDeviceVideoMeta(
  id: string,
  updates: { name: string; folder: string; description?: string }
): Promise<DeviceVideoRecord | null> {
  const db = await openDeviceVideoDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const getReq = store.get(id);
    let updated: DeviceVideoRecord | null = null;

    getReq.onsuccess = () => {
      const existing = getReq.result as DeviceVideoRecord | undefined;
      if (!existing) {
        resolve(null);
        return;
      }
      updated = {
        ...existing,
        name: updates.name,
        folder: updates.folder,
        description: updates.description,
      };
      const putReq = store.put(updated);
      putReq.onerror = () => reject(putReq.error || new Error('Failed to update device video.'));
    };

    getReq.onerror = () => reject(getReq.error || new Error('Failed to read device video.'));
    tx.oncomplete = () => {
      db.close();
      resolve(updated);
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error || new Error('Failed to update device video.'));
    };
  });
}

export async function deleteDeviceVideo(id: string): Promise<void> {
  const db = await openDeviceVideoDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const request = store.delete(id);
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error || new Error('Failed to delete device video.'));
    tx.oncomplete = () => db.close();
  });
}
