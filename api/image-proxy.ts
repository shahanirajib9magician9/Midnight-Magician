import type { IncomingMessage, ServerResponse } from 'node:http';
import { fetchProxiedImage, ImageProxyError } from '../server/imageProxy.ts';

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
