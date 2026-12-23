import express from 'express';
import type { Request, Response } from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { fetchProxiedImage, ImageProxyError } from './server/imageProxy.ts';
import {
  fetchFacebookThumbnail,
  FacebookThumbnailError,
} from './server/facebookThumbnail.ts';
import {
  fetchProxiedSpreadsheet,
  SpreadsheetProxyError,
} from './server/spreadsheetProxy.ts';
import type { CatalogCollectionName, CatalogItemRecord } from './server/adminAuthStore.ts';
import {
  checkAuthRateLimit,
  claimInitialAdminPassword,
  getAdminAuthStatus,
  getCatalogSnapshot,
  isActiveAdminSession,
  listCoAdmins,
  removeCoAdmin,
  replaceCatalogCollection,
  upsertCoAdmin,
  verifyAdminCredentials,
  verifyAdminToken,
} from './server/adminAuthStore.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const isProduction = process.env.NODE_ENV === 'production';
const port = Number(process.env.PORT || 3000);

const VALID_COLLECTIONS = new Set<CatalogCollectionName>([
  'videos',
  'folders',
  'books',
  'book_folders',
  'contacts',
  'gimmicks',
  'site_texts',
  'home_tabs',
]);

const HEX_COLOR_RE = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/;

function sanitizeStyleRecord(raw: unknown): Record<string, unknown> | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const obj = raw as Record<string, unknown>;
  const clean: Record<string, unknown> = {};
  if (obj.bold === 'bold' || obj.bold === 'normal') {
    clean.bold = obj.bold;
  }
  if (typeof obj.color === 'string' && HEX_COLOR_RE.test(obj.color.trim())) {
    clean.color = obj.color.trim();
  }
  if (typeof obj.fontSize === 'number' && Number.isFinite(obj.fontSize)) {
    const clamped = Math.min(48, Math.max(10, Math.round(obj.fontSize)));
    clean.fontSize = clamped;
  }
  if (
    obj.align === 'left' ||
    obj.align === 'center' ||
    obj.align === 'right' ||
    obj.align === 'justify'
  ) {
    clean.align = obj.align;
  }
  return Object.keys(clean).length > 0 ? clean : undefined;
}

async function authenticateAdmin(req: Request, res: Response) {
  const payload = verifyAdminToken(req.headers.authorization);
  if (!payload || !(await isActiveAdminSession(payload))) {
    res.status(401).json({ error: 'অননুমোদিত অ্যাক্সেস। অনুগ্রহ করে পুনরায় লগইন করুন।' });
    return null;
  }
  return payload;
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use('/api', express.json({ limit: '2mb' }));

  app.get('/api/image-proxy', async (req, res) => {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url : '';
    if (!rawUrl.trim()) {
      res.status(400).json({ error: 'url query parameter is required' });
      return;
    }

    try {
      const { buffer, contentType } = await fetchProxiedImage(rawUrl);
      res.setHeader('Content-Type', contentType);
      res.setHeader('Content-Length', String(buffer.length));
      res.setHeader('Cache-Control', 'public, max-age=3600');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Content-Security-Policy', "default-src 'none'");
      res.status(200).send(buffer);
    } catch (err) {
      if (err instanceof ImageProxyError) {
        res.status(err.statusCode).json({ error: err.message });
        return;
      }
      res.status(502).json({ error: 'ইমেজ প্রক্সি ত্রুটি হয়েছে' });
    }
  });

  app.get('/api/facebook-thumbnail', async (req, res) => {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url : '';
    if (!rawUrl.trim()) {
      res.status(400).json({ error: 'url query parameter is required' });
      return;
    }

    try {
      const { buffer, contentType } = await fetchFacebookThumbnail(rawUrl);
      res.setHeader('Content-Type', contentType);
      res.setHeader('Content-Length', String(buffer.length));
      res.setHeader('Cache-Control', 'public, max-age=14400');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Content-Security-Policy', "default-src 'none'");
      res.status(200).send(buffer);
    } catch (err) {
      if (err instanceof FacebookThumbnailError) {
        res.status(err.statusCode).json({ error: err.message });
        return;
      }
      res.status(502).json({ error: 'Facebook থাম্বনেইল লোড করা যায়নি' });
    }
  });

  app.get('/api/spreadsheet-proxy', async (req, res) => {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url : '';
    if (!rawUrl.trim()) {
      res.status(400).json({ error: 'Excel বা Google Sheets লিংক প্রদান করুন।' });
      return;
    }

    try {
      const { buffer, contentType, format } = await fetchProxiedSpreadsheet(rawUrl);
      res.setHeader('Content-Type', contentType);
      res.setHeader('Content-Length', String(buffer.length));
      res.setHeader('X-Spreadsheet-Format', format);
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Content-Security-Policy', "default-src 'none'");
      res.status(200).send(buffer);
    } catch (err) {
      if (err instanceof SpreadsheetProxyError) {
        res.status(err.statusCode).json({ error: err.message });
        return;
      }
      res.status(502).json({ error: 'Excel ফাইল লোড করতে সমস্যা হয়েছে।' });
    }
  });

  // ==================== ADMIN AUTH & SETUP API ====================
  app.get('/api/admin/status', async (_req, res) => {
    try {
      const status = await getAdminAuthStatus();
      res.setHeader('Cache-Control', 'no-store');
      res.json(status);
    } catch {
      res.status(500).json({ error: 'এডমিন স্ট্যাটাস লোড করা যায়নি।' });
    }
  });

  app.post('/api/admin/setup', async (req, res) => {
    const clientIp = req.ip || 'unknown';
    if (!checkAuthRateLimit(`setup:${clientIp}`)) {
      res.status(429).json({ error: 'অনেকবার চেষ্টা করা হয়েছে। কিছুক্ষণ পর আবার চেষ্টা করুন।' });
      return;
    }
    const email = typeof req.body?.email === 'string' ? req.body.email : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const result = await claimInitialAdminPassword(email, password);
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.status(201).json({
      token: result.token,
      email: result.email,
      role: result.role,
    });
  });

  app.post('/api/admin/login', async (req, res) => {
    const clientIp = req.ip || 'unknown';
    if (!checkAuthRateLimit(`login:${clientIp}`)) {
      res.status(429).json({ error: 'অনেকবার চেষ্টা করা হয়েছে। কিছুক্ষণ পর আবার চেষ্টা করুন।' });
      return;
    }
    const email = typeof req.body?.email === 'string' ? req.body.email : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const result = await verifyAdminCredentials(email, password);
    if (!result.ok) {
      res.status(401).json({
        error: result.error,
        ...(result.needsSetup ? { needsSetup: true } : {}),
      });
      return;
    }
    res.json({
      token: result.token,
      email: result.email,
      role: result.role,
    });
  });

  app.get('/api/admin/me', async (req, res) => {
    const session = await authenticateAdmin(req, res);
    if (!session) return;
    res.json({ email: session.email, role: session.role });
  });

  app.get('/api/admin/co-admins', async (req, res) => {
    const session = await authenticateAdmin(req, res);
    if (!session) return;
    if (session.role !== 'main_admin') {
      res.status(403).json({ error: 'শুধুমাত্র মূল এডমিন কো-এডমিন তালিকা দেখতে পারবেন।' });
      return;
    }
    const coAdmins = await listCoAdmins();
    res.json({ coAdmins });
  });

  app.post('/api/admin/co-admins', async (req, res) => {
    const session = await authenticateAdmin(req, res);
    if (!session) return;
    if (session.role !== 'main_admin') {
      res.status(403).json({ error: 'শুধুমাত্র মূল এডমিন কো-এডমিন যুক্ত করতে পারবেন।' });
      return;
    }
    const email = typeof req.body?.email === 'string' ? req.body.email : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const note = typeof req.body?.note === 'string' ? req.body.note : '';
    const result = await upsertCoAdmin(email, password, note);
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.status(201).json({ item: result.item });
  });

  app.delete('/api/admin/co-admins/:id', async (req, res) => {
    const session = await authenticateAdmin(req, res);
    if (!session) return;
    if (session.role !== 'main_admin') {
      res.status(403).json({ error: 'শুধুমাত্র মূল এডমিন কো-এডমিন মুছতে পারবেন।' });
      return;
    }
    await removeCoAdmin(decodeURIComponent(String(req.params.id || '')));
    res.json({ ok: true });
  });

  // ==================== PUBLIC CATALOG & ADMIN SYNC API ====================
  app.get('/api/catalog', async (_req, res) => {
    try {
      const catalog = await getCatalogSnapshot();
      res.setHeader('Cache-Control', 'no-store');
      res.json({ catalog });
    } catch {
      res.status(500).json({ error: 'ক্যাটালগ লোড করা যায়নি।' });
    }
  });

  app.put('/api/catalog/:collection', async (req, res) => {
    const session = await authenticateAdmin(req, res);
    if (!session) return;

    const collectionParam = String(req.params.collection || '') as CatalogCollectionName;
    if (!VALID_COLLECTIONS.has(collectionParam)) {
      res.status(400).json({ error: 'অবৈধ কালেকশন নাম।' });
      return;
    }

    const items = req.body?.items;
    if (!Array.isArray(items) || items.length > 2000) {
      res.status(400).json({ error: 'সঠিক তালিকা প্রদান করুন।' });
      return;
    }

    const sanitized: CatalogItemRecord[] = [];
    for (const item of items) {
      if (!item || typeof item !== 'object' || typeof (item as { id?: unknown }).id !== 'string') {
        res.status(400).json({ error: 'প্রতিটি আইটেমের সঠিক আইডি থাকতে হবে।' });
        return;
      }
      if (collectionParam === 'site_texts') {
        const rec = item as {
          id: string;
          original?: unknown;
          replacement?: unknown;
          style?: unknown;
          updatedAt?: unknown;
        };
        if (typeof rec.original !== 'string' || typeof rec.replacement !== 'string') {
          res.status(400).json({ error: 'সঠিক টেক্সট তথ্য প্রদান করুন।' });
          return;
        }
        const styleClean = sanitizeStyleRecord(rec.style);
        sanitized.push({
          id: rec.id.slice(0, 200),
          original: rec.original.slice(0, 4000),
          replacement: rec.replacement.slice(0, 4000),
          ...(styleClean ? { style: styleClean } : {}),
          updatedAt: typeof rec.updatedAt === 'string' ? rec.updatedAt.slice(0, 64) : '',
        });
      } else if (collectionParam === 'home_tabs') {
        const rec = item as {
          id: string;
          title?: unknown;
          subtitle?: unknown;
          description?: unknown;
          highlights?: unknown;
          styles?: unknown;
          updatedAt?: unknown;
        };
        if (
          typeof rec.title !== 'string' ||
          typeof rec.subtitle !== 'string' ||
          typeof rec.description !== 'string'
        ) {
          res.status(400).json({ error: 'সঠিক হোম ট্যাব বিবরণ প্রদান করুন।' });
          return;
        }
        const cleanHighlights = Array.isArray(rec.highlights)
          ? rec.highlights
              .filter((h): h is string => typeof h === 'string')
              .slice(0, 20)
              .map((h) => h.slice(0, 1000))
          : [];
        const rawStyles =
          rec.styles && typeof rec.styles === 'object' ? (rec.styles as Record<string, unknown>) : {};
        const cleanStyles: Record<string, unknown> = {};
        for (const key of ['title', 'subtitle', 'description', 'highlights'] as const) {
          const st = sanitizeStyleRecord(rawStyles[key]);
          if (st) cleanStyles[key] = st;
        }
        sanitized.push({
          id: rec.id.slice(0, 64),
          title: rec.title.slice(0, 500),
          subtitle: rec.subtitle.slice(0, 500),
          description: rec.description.slice(0, 6000),
          highlights: cleanHighlights,
          ...(Object.keys(cleanStyles).length > 0 ? { styles: cleanStyles } : {}),
          updatedAt: typeof rec.updatedAt === 'string' ? rec.updatedAt.slice(0, 64) : '',
        });
      } else {
        sanitized.push(item as CatalogItemRecord);
      }
    }

    if (collectionParam === 'contacts' && session.role !== 'main_admin') {
      const snapshot = await getCatalogSnapshot();
      const existingIds = new Set((snapshot.contacts || []).map((c) => c.id));
      const nextIds = new Set(sanitized.map((c) => c.id));
      for (const existingId of existingIds) {
        if (!nextIds.has(existingId)) {
          res.status(403).json({ error: 'কো-এডমিন কন্টাক্ট ডিলিট করতে পারবেন না।' });
          return;
        }
      }
    }

    await replaceCatalogCollection(collectionParam, sanitized);
    res.json({ ok: true, count: sanitized.length });
  });

  if (!isProduction) {
    // In dev mode, replace any previously installed PWA service worker (e.g. from an earlier prod build)
    // with a self-unregistering script so the browser stops serving stale precached index.html/chunks.
    app.get(['/sw.js', '/dev-sw.js'], (_req, res) => {
      res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
      res.status(200).send(`
self.addEventListener('install', () => {
  self.skipWaiting();
});
self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    try {
      const keys = await caches.keys();
      await Promise.all(keys.map((k) => caches.delete(k)));
      await self.registration.unregister();
      const clients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      for (const client of clients) {
        if ('navigate' in client) client.navigate(client.url);
      }
    } catch {}
  })());
});
`);
    });

    app.get('/registerSW.js', (_req, res) => {
      res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
      res.status(200).send(`
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.getRegistrations().then((regs) => {
    regs.forEach((r) => r.unregister());
  });
}
`);
    });

    // Never return index.html (200 text/html) for stale hashed bundle requests in dev mode
    app.all(/^\/assets\/.*\.(js|mjs|css|map)$/, (_req, res) => {
      res.status(404).type('text/plain').send('Not found');
    });

    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== 'true',
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(
      express.static(distDir, {
        setHeaders: (res, filePath) => {
          if (filePath.endsWith('.html') || filePath.endsWith('sw.js') || filePath.endsWith('registerSW.js')) {
            res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
          }
        },
      })
    );
    app.all(/^\/(assets|api)\/.*/, (_req, res) => {
      res.status(404).send('Not found');
    });
    app.use((_req, res) => {
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
