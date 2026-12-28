import dns from 'dns/promises';
import express from 'express';
import http from 'http';
import https from 'https';
import JSZip from 'jszip';
import net from 'net';
import path from 'path';
import { fileURLToPath } from 'url';
import { buildAndroidProjectFiles } from './server/androidProjectTemplate.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const MAX_DOWNLOAD_BYTES = 500 * 1024 * 1024; // 500 MB safety ceiling

function isPrivateIp(ip: string): boolean {
  const family = net.isIP(ip);
  if (family === 4) {
    const parts = ip.split('.').map(Number);
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    if (a >= 224) return true; // multicast / reserved
    return false;
  }
  if (family === 6) {
    const normalized = ip.toLowerCase();
    if (normalized === '::1' || normalized === '::') return true;
    if (normalized.startsWith('::ffff:')) {
      return isPrivateIp(normalized.slice(7));
    }
    if (normalized.startsWith('fc') || normalized.startsWith('fd')) return true;
    if (normalized.startsWith('fe8') || normalized.startsWith('fe9') || normalized.startsWith('fea') || normalized.startsWith('feb')) {
      return true;
    }
    if (normalized.startsWith('ff')) return true;
    return false;
  }
  return true;
}

async function validatePublicUrl(rawUrl: string): Promise<URL> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error('Invalid URL format');
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Only http and https URLs are supported');
  }
  const hostname = parsed.hostname;
  if (!hostname || hostname === 'localhost' || hostname.endsWith('.local')) {
    throw new Error('Access to local addresses is blocked');
  }

  if (net.isIP(hostname)) {
    if (isPrivateIp(hostname)) {
      throw new Error('Access to private IP addresses is blocked');
    }
  } else {
    const records = await dns.lookup(hostname, { all: true });
    if (records.length === 0) {
      throw new Error('Could not resolve host');
    }
    for (const rec of records) {
      if (isPrivateIp(rec.address)) {
        throw new Error('Access to private network hosts is blocked');
      }
    }
  }
  return parsed;
}

function fetchWithSafeRedirects(
  targetUrl: string,
  method: 'GET' | 'HEAD',
  rangeHeader: string | undefined,
  redirectsLeft = 5
): Promise<{ response: http.IncomingMessage; finalUrl: string }> {
  return new Promise((resolve, reject) => {
    validatePublicUrl(targetUrl)
      .then((parsed) => {
        const client = parsed.protocol === 'https:' ? https : http;
        const headers: Record<string, string> = {
          'User-Agent': 'UltraPlayer/1.0',
        };
        if (rangeHeader) {
          headers.Range = rangeHeader;
        }
        const req = client.request(
          parsed,
          { method, headers, timeout: 15000 },
          (res) => {
            const status = res.statusCode || 0;
            const loc = res.headers.location;
            if (status >= 300 && status < 400 && loc && redirectsLeft > 0) {
              res.resume();
              const nextUrl = new URL(loc, parsed).toString();
              fetchWithSafeRedirects(nextUrl, method, rangeHeader, redirectsLeft - 1)
                .then(resolve)
                .catch(reject);
              return;
            }
            resolve({ response: res, finalUrl: parsed.toString() });
          }
        );
        req.on('timeout', () => {
          req.destroy(new Error('Upstream request timed out'));
        });
        req.on('error', reject);
        req.end();
      })
      .catch(reject);
  });
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  // Check whether a URL allows iframe embedding without bypassing its security headers
  app.get('/api/browser/check', async (req, res) => {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url : '';
    if (!rawUrl) {
      res.status(400).json({ error: 'Missing url parameter' });
      return;
    }
    try {
      const { response, finalUrl } = await fetchWithSafeRedirects(rawUrl, 'HEAD', undefined);
      response.resume();
      const xfo = String(response.headers['x-frame-options'] || '').toLowerCase();
      const csp = String(response.headers['content-security-policy'] || '').toLowerCase();
      const blockedByXfo = xfo.includes('deny') || xfo.includes('sameorigin');
      const blockedByCsp = csp.includes('frame-ancestors') && (csp.includes("'none'") || csp.includes("'self'"));
      res.json({
        ok: true,
        status: response.statusCode || 0,
        finalUrl,
        contentType: response.headers['content-type'] || '',
        contentLength: Number(response.headers['content-length'] || 0) || 0,
        embeddable: !(blockedByXfo || blockedByCsp),
        reason: blockedByXfo
          ? 'This site sends X-Frame-Options restricting embedded viewing.'
          : blockedByCsp
          ? 'This site sends a Content-Security-Policy frame-ancestors restriction.'
          : undefined,
      });
    } catch (err) {
      res.status(502).json({
        ok: false,
        embeddable: true,
        error: err instanceof Error ? err.message : 'Unable to reach URL',
      });
    }
  });

  // Real streaming download endpoint supporting HTTP Range for pause/resume
  app.get('/api/download', async (req, res) => {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url : '';
    if (!rawUrl) {
      res.status(400).json({ error: 'Missing url parameter' });
      return;
    }

    const rangeHeader = typeof req.headers.range === 'string' ? req.headers.range : undefined;

    try {
      const { response, finalUrl } = await fetchWithSafeRedirects(rawUrl, 'GET', rangeHeader);
      const status = response.statusCode || 500;
      if (status >= 400) {
        response.resume();
        res.status(status).json({ error: `Server responded with HTTP ${status}` });
        return;
      }

      const contentLength = Number(response.headers['content-length'] || 0);
      if (contentLength > MAX_DOWNLOAD_BYTES) {
        response.destroy();
        res.status(413).json({ error: 'File exceeds the 500 MB streaming limit' });
        return;
      }

      const contentType = String(response.headers['content-type'] || 'application/octet-stream');
      const acceptRanges = String(response.headers['accept-ranges'] || '');
      const contentRange = response.headers['content-range'];
      const contentDisposition = response.headers['content-disposition'];

      res.status(status);
      res.setHeader('Content-Type', contentType);
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('X-Final-Url', finalUrl);
      if (contentLength > 0) res.setHeader('Content-Length', String(contentLength));
      if (acceptRanges) res.setHeader('Accept-Ranges', acceptRanges);
      if (contentRange) res.setHeader('Content-Range', String(contentRange));
      if (contentDisposition) res.setHeader('X-Source-Disposition', String(contentDisposition));

      let transferred = 0;
      response.on('data', (chunk: Buffer) => {
        transferred += chunk.length;
        if (transferred > MAX_DOWNLOAD_BYTES) {
          response.destroy();
          res.end();
        }
      });

      req.on('close', () => {
        if (!response.destroyed) response.destroy();
      });

      response.on('error', () => {
        if (!res.headersSent) {
          res.status(502).json({ error: 'Upstream stream failed' });
        } else {
          res.end();
        }
      });

      response.pipe(res);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Download failed' });
    }
  });

  // Download complete Android Studio Kotlin / Jetpack Compose project ZIP
  app.get('/api/android-project', async (_req, res) => {
    try {
      const zip = new JSZip();
      const files = buildAndroidProjectFiles();
      for (const [filePath, content] of Object.entries(files)) {
        zip.file(`UltraPlayer/${filePath}`, content);
      }
      const buffer = await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader('Content-Disposition', 'attachment; filename="UltraPlayer-AndroidStudio.zip"');
      res.setHeader('Content-Length', String(buffer.length));
      res.send(buffer);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to build archive' });
    }
  });

  // List Android Studio project files for previewing in Settings
  app.get('/api/android-project/manifest', (_req, res) => {
    const files = buildAndroidProjectFiles();
    res.json({
      files: Object.keys(files).sort(),
      totalFiles: Object.keys(files).length,
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ULTRA PLAYER server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
