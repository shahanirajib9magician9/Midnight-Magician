import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';

export type AdminRole = 'main_admin' | 'co_admin';

export interface StoredCoAdmin {
  id: string;
  email: string;
  note: string;
  passwordHash: string;
  createdAt: string;
}

export type CatalogCollectionName =
  | 'videos'
  | 'folders'
  | 'books'
  | 'book_folders'
  | 'contacts'
  | 'gimmicks'
  | 'site_texts'
  | 'home_tabs';

export interface CatalogItemRecord {
  id: string;
  [key: string]: unknown;
}

interface AdminStoreData {
  adminPasswordHash: string | null;
  coAdmins: StoredCoAdmin[];
  catalog: {
    videos: CatalogItemRecord[] | null;
    folders: CatalogItemRecord[] | null;
    books: CatalogItemRecord[] | null;
    book_folders: CatalogItemRecord[] | null;
    contacts: CatalogItemRecord[] | null;
    gimmicks: CatalogItemRecord[] | null;
    site_texts: CatalogItemRecord[] | null;
    home_tabs: CatalogItemRecord[] | null;
  };
}

const DEFAULT_ADMIN_EMAIL = 'shahanirajib9@gmail.com';
const DATA_DIR = path.resolve(process.cwd(), '.data');
const STORE_PATH = path.resolve(DATA_DIR, 'admin-store.json');

// Session signing key reads process.env.SESSION_SECRET with in-memory random fallback
const RUNTIME_SESSION_SECRET =
  (process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim()) ||
  crypto.randomBytes(32).toString('hex');

const TOKEN_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours

// Simple in-memory rate limiting for auth endpoints
const authAttempts = new Map<string, { count: number; resetAt: number }>();
const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;
const RATE_LIMIT_MAX_ATTEMPTS = 20;

export function checkAuthRateLimit(clientKey: string): boolean {
  const now = Date.now();
  const entry = authAttempts.get(clientKey);
  if (!entry || entry.resetAt <= now) {
    authAttempts.set(clientKey, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    return true;
  }
  if (entry.count >= RATE_LIMIT_MAX_ATTEMPTS) {
    return false;
  }
  entry.count += 1;
  return true;
}

export function getConfiguredAdminEmail(): string {
  const raw = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  return raw || DEFAULT_ADMIN_EMAIL;
}

function getEnvAdminPassword(): string {
  return process.env.ADMIN_PASSWORD?.trim() || '';
}

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyScryptHash(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  try {
    const expected = Buffer.from(keyHex, 'hex');
    const actual = crypto.scryptSync(password, salt, expected.length);
    return expected.length === actual.length && crypto.timingSafeEqual(expected, actual);
  } catch {
    return false;
  }
}

function verifyConstantTimeString(a: string, b: string): boolean {
  const bufA = crypto.createHash('sha256').update(a).digest();
  const bufB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(bufA, bufB);
}

let writeQueue: Promise<void> = Promise.resolve();

function createEmptyStore(): AdminStoreData {
  return {
    adminPasswordHash: null,
    coAdmins: [],
    catalog: {
      videos: null,
      folders: null,
      books: null,
      book_folders: null,
      contacts: null,
      gimmicks: null,
      site_texts: null,
      home_tabs: null,
    },
  };
}

async function readStore(): Promise<AdminStoreData> {
  try {
    const raw = await fs.readFile(STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<AdminStoreData>;
    return {
      adminPasswordHash: typeof parsed.adminPasswordHash === 'string' ? parsed.adminPasswordHash : null,
      coAdmins: Array.isArray(parsed.coAdmins) ? parsed.coAdmins : [],
      catalog: {
        videos: Array.isArray(parsed.catalog?.videos) ? parsed.catalog.videos : null,
        folders: Array.isArray(parsed.catalog?.folders) ? parsed.catalog.folders : null,
        books: Array.isArray(parsed.catalog?.books) ? parsed.catalog.books : null,
        book_folders: Array.isArray(parsed.catalog?.book_folders) ? parsed.catalog.book_folders : null,
        contacts: Array.isArray(parsed.catalog?.contacts) ? parsed.catalog.contacts : null,
        gimmicks: Array.isArray(parsed.catalog?.gimmicks) ? parsed.catalog.gimmicks : null,
        site_texts: Array.isArray(parsed.catalog?.site_texts) ? parsed.catalog.site_texts : null,
        home_tabs: Array.isArray(parsed.catalog?.home_tabs) ? parsed.catalog.home_tabs : null,
      },
    };
  } catch {
    return createEmptyStore();
  }
}

async function writeStore(data: AdminStoreData): Promise<void> {
  const dirResolved = path.resolve(DATA_DIR);
  const targetResolved = path.resolve(STORE_PATH);
  if (!targetResolved.startsWith(dirResolved + path.sep)) {
    throw new Error('Invalid store path');
  }
  await fs.mkdir(dirResolved, { recursive: true });
  const tmpPath = path.resolve(dirResolved, `admin-store.${crypto.randomBytes(6).toString('hex')}.tmp`);
  if (!tmpPath.startsWith(dirResolved + path.sep)) {
    throw new Error('Invalid temp path');
  }
  await fs.writeFile(tmpPath, JSON.stringify(data, null, 2), { encoding: 'utf8', mode: 0o600 });
  await fs.rename(tmpPath, targetResolved);
}

function mutateStore<T>(fn: (data: AdminStoreData) => Promise<T> | T): Promise<T> {
  const task = writeQueue.then(async () => {
    const current = await readStore();
    const result = await fn(current);
    await writeStore(current);
    return result;
  });
  writeQueue = task.then(
    () => undefined,
    () => undefined
  );
  return task;
}

export interface AdminTokenPayload {
  email: string;
  role: AdminRole;
  exp: number;
}

export function issueAdminToken(email: string, role: AdminRole): string {
  const payload: AdminTokenPayload = {
    email,
    role,
    exp: Date.now() + TOKEN_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', RUNTIME_SESSION_SECRET)
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifyAdminToken(authHeader: string | undefined): AdminTokenPayload | null {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice('Bearer '.length).trim();
  const dotIdx = token.indexOf('.');
  if (dotIdx <= 0) return null;
  const encoded = token.slice(0, dotIdx);
  const sig = token.slice(dotIdx + 1);
  if (!encoded || !sig) return null;

  const expectedSig = crypto
    .createHmac('sha256', RUNTIME_SESSION_SECRET)
    .update(encoded)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as AdminTokenPayload;
    if (
      !parsed ||
      typeof parsed.email !== 'string' ||
      (parsed.role !== 'main_admin' && parsed.role !== 'co_admin') ||
      typeof parsed.exp !== 'number' ||
      parsed.exp < Date.now()
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export async function getAdminAuthStatus() {
  const store = await readStore();
  const envConfigured = Boolean(getEnvAdminPassword());
  const needsSetup = !envConfigured && !store.adminPasswordHash;
  return {
    adminEmail: getConfiguredAdminEmail(),
    envConfigured,
    needsSetup,
  };
}

export async function claimInitialAdminPassword(emailInput: string, passwordInput: string) {
  const adminEmail = getConfiguredAdminEmail();
  const email = emailInput.trim().toLowerCase();
  const password = passwordInput;

  if (email !== adminEmail) {
    return { ok: false as const, status: 400, error: `শুধুমাত্র মূল এডমিন ইমেইল (${adminEmail}) দিয়ে সেটআপ করা যাবে।` };
  }
  if (!password || password.length < 6 || password.length > 128) {
    return { ok: false as const, status: 400, error: 'পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।' };
  }

  return mutateStore((store) => {
    if (getEnvAdminPassword() || store.adminPasswordHash) {
      return { ok: false as const, status: 409, error: 'এডমিন পাসওয়ার্ড ইতিমধ্যে কনফিগার করা হয়েছে। অনুগ্রহ করে লগইন করুন।' };
    }
    store.adminPasswordHash = hashPassword(password);
    const token = issueAdminToken(adminEmail, 'main_admin');
    return {
      ok: true as const,
      token,
      email: adminEmail,
      role: 'main_admin' as AdminRole,
    };
  });
}

export async function verifyAdminCredentials(emailInput: string, passwordInput: string) {
  const email = emailInput.trim().toLowerCase();
  const password = passwordInput;
  if (!email || !password) {
    return { ok: false as const, error: 'ইমেইল এবং পাসওয়ার্ড দিন।' };
  }

  const adminEmail = getConfiguredAdminEmail();
  const envPassword = getEnvAdminPassword();
  const store = await readStore();

  if (email === adminEmail) {
    if (envPassword) {
      if (verifyConstantTimeString(password, envPassword)) {
        return {
          ok: true as const,
          email: adminEmail,
          role: 'main_admin' as AdminRole,
          token: issueAdminToken(adminEmail, 'main_admin'),
        };
      }
      return { ok: false as const, error: 'ইমেইল বা পাসওয়ার্ড সঠিক নয়।' };
    }
    if (!store.adminPasswordHash) {
      return {
        ok: false as const,
        needsSetup: true,
        error: 'প্রথমবার এডমিন পাসওয়ার্ড সেটআপ সম্পন্ন করুন।',
      };
    }
    if (verifyScryptHash(password, store.adminPasswordHash)) {
      return {
        ok: true as const,
        email: adminEmail,
        role: 'main_admin' as AdminRole,
        token: issueAdminToken(adminEmail, 'main_admin'),
      };
    }
    return { ok: false as const, error: 'ইমেইল বা পাসওয়ার্ড সঠিক নয়।' };
  }

  const coAdmin = store.coAdmins.find((c) => c.email === email);
  if (coAdmin && verifyScryptHash(password, coAdmin.passwordHash)) {
    return {
      ok: true as const,
      email: coAdmin.email,
      role: 'co_admin' as AdminRole,
      token: issueAdminToken(coAdmin.email, 'co_admin'),
    };
  }

  return { ok: false as const, error: 'ইমেইল বা পাসওয়ার্ড সঠিক নয়।' };
}

export async function listCoAdmins() {
  const store = await readStore();
  return store.coAdmins.map(({ id, email, note, createdAt }) => ({ id, email, note, createdAt }));
}

export async function upsertCoAdmin(emailInput: string, passwordInput: string, noteInput: string) {
  const email = emailInput.trim().toLowerCase();
  const note = noteInput.trim().slice(0, 200);
  const adminEmail = getConfiguredAdminEmail();

  if (!email || email.length > 128 || /[\/\s]/.test(email) || !email.includes('@')) {
    return { ok: false as const, status: 400, error: 'সঠিক ইমেইল দিন।' };
  }
  if (email === adminEmail) {
    return { ok: false as const, status: 400, error: 'মূল এডমিন ইমেইল কো-এডমিন হিসেবে ব্যবহার করা যাবে না!' };
  }
  if (!passwordInput || passwordInput.length < 6 || passwordInput.length > 128) {
    return { ok: false as const, status: 400, error: 'কো-এডমিনের জন্য কমপক্ষে ৬ অক্ষরের পাসওয়ার্ড দিন।' };
  }

  const passwordHash = hashPassword(passwordInput);
  const createdAt = new Date().toLocaleDateString('bn-BD');

  await mutateStore((store) => {
    const idx = store.coAdmins.findIndex((c) => c.email === email);
    const entry: StoredCoAdmin = {
      id: email,
      email,
      note,
      passwordHash,
      createdAt,
    };
    if (idx >= 0) {
      store.coAdmins[idx] = entry;
    } else {
      store.coAdmins.push(entry);
    }
  });

  return { ok: true as const, item: { id: email, email, note, createdAt } };
}

export async function removeCoAdmin(idOrEmail: string) {
  const target = idOrEmail.trim().toLowerCase();
  await mutateStore((store) => {
    store.coAdmins = store.coAdmins.filter((c) => c.id !== target && c.email !== target);
  });
}

export async function isActiveAdminSession(payload: AdminTokenPayload): Promise<boolean> {
  const adminEmail = getConfiguredAdminEmail();
  if (payload.role === 'main_admin') {
    return payload.email === adminEmail;
  }
  const store = await readStore();
  return store.coAdmins.some((c) => c.email === payload.email);
}

export async function getCatalogSnapshot() {
  const store = await readStore();
  return store.catalog;
}

export async function replaceCatalogCollection(
  collection: CatalogCollectionName,
  items: CatalogItemRecord[]
) {
  await mutateStore((store) => {
    store.catalog[collection] = items;
  });
}
