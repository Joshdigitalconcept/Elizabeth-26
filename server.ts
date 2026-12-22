import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';
import {
  ALLOWED_ADMIN_EMAILS,
  VALIDATION_LIMITS,
  sanitizePlainText,
} from './src/shared/validation.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

// Load public Firebase web API key from provisioned config for server-side ID token verification.
function loadFirebaseApiKey(): string {
  try {
    const configPath = path.resolve(__dirname, 'firebase-applet-config.json');
    if (fs.existsSync(configPath)) {
      const parsed = JSON.parse(fs.readFileSync(configPath, 'utf8'));
      if (typeof parsed.apiKey === 'string') {
        return parsed.apiKey;
      }
    }
  } catch {
    // Intentionally silent; verification route will handle missing key safely.
  }
  return '';
}

const FIREBASE_WEB_API_KEY = loadFirebaseApiKey();

// Simple sliding-window in-memory rate limiter.
interface RateBucket {
  timestamps: number[];
}
const rateBuckets = new Map<string, RateBucket>();

function isRateLimited(key: string, maxRequests: number, windowMs: number): boolean {
  const now = Date.now();
  const bucket = rateBuckets.get(key) || { timestamps: [] };
  bucket.timestamps = bucket.timestamps.filter((ts) => now - ts < windowMs);
  if (bucket.timestamps.length >= maxRequests) {
    rateBuckets.set(key, bucket);
    return true;
  }
  bucket.timestamps.push(now);
  rateBuckets.set(key, bucket);
  return false;
}

function getClientIp(req: express.Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.length > 0) {
    return forwarded.split(',')[0].trim();
  }
  return req.socket.remoteAddress || 'unknown';
}

function getAllowedAdminEmails(): string[] {
  const configured = (process.env.ADMIN_EMAIL || '')
    .split(',')
    .map((entry) => entry.trim().toLowerCase())
    .filter(Boolean);
  return Array.from(
    new Set([...ALLOWED_ADMIN_EMAILS.map((email) => email.toLowerCase()), ...configured])
  );
}

async function verifyAdminIdToken(idToken: string): Promise<{ email: string; uid: string } | null> {
  if (!idToken || !FIREBASE_WEB_API_KEY) {
    return null;
  }
  try {
    const resp = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(FIREBASE_WEB_API_KEY)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      }
    );
    if (!resp.ok) {
      return null;
    }
    const payload = (await resp.json()) as {
      users?: Array<{ localId?: string; email?: string; emailVerified?: boolean }>;
    };
    const user = payload.users?.[0];
    if (!user || !user.localId || !user.email) {
      return null;
    }
    const allowedEmails = getAllowedAdminEmails();
    const emailLower = user.email.toLowerCase();
    if (!user.emailVerified || !allowedEmails.includes(emailLower)) {
      return null;
    }
    return { email: user.email, uid: user.localId };
  } catch {
    return null;
  }
}

const validateWishSchema = z.object({
  type: z.literal('wish'),
  name: z.string().max(VALIDATION_LIMITS.NAME_MAX).optional().default(''),
  message: z.string().min(VALIDATION_LIMITS.WISH_MESSAGE_MIN).max(VALIDATION_LIMITS.WISH_MESSAGE_MAX),
  isAnonymous: z.boolean(),
  website: z.string().max(200).optional().default(''),
});

const validateGiftSchema = z.object({
  type: z.literal('gift'),
  name: z.string().max(VALIDATION_LIMITS.NAME_MAX).optional().default(''),
  amount: z.string().max(VALIDATION_LIMITS.GIFT_AMOUNT_MAX).optional().default(''),
  message: z.string().max(VALIDATION_LIMITS.GIFT_MESSAGE_MAX).optional().default(''),
  isAnonymous: z.boolean(),
  website: z.string().max(200).optional().default(''),
});

const validatePayloadSchema = z.discriminatedUnion('type', [validateWishSchema, validateGiftSchema]);

const uploadImageSchema = z.object({
  imageBase64: z.string().min(20).max(9_000_000),
  filename: z.string().min(1).max(120).optional().default('elizabeth-photo.jpg'),
});

const ALLOWED_DOWNLOAD_HOSTS = new Set(['i.ibb.co', 'ibb.co', 'image.ibb.co']);

function sanitizeDownloadFilename(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9._-]/g, '-').slice(0, 80);
  if (!cleaned) return 'elizabeth-birthday-photo.jpg';
  return /\.(jpe?g|png|webp|gif)$/i.test(cleaned) ? cleaned : `${cleaned}.jpg`;
}

async function createApp() {
  const app = express();
  app.set('trust proxy', 1);

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  app.use(express.json({ limit: '10mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  app.get('/api/config-status', (_req, res) => {
    res.json({
      imgbbConfigured: Boolean(process.env.IMGBB_API_KEY && process.env.IMGBB_API_KEY.trim().length > 0),
    });
  });

  // Server-side validation, sanitization, honeypot, and rate limiting before Firestore write.
  app.post('/api/submissions/validate', (req, res) => {
    const ip = getClientIp(req);
    const parsed = validatePayloadSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        ok: false,
        error: 'Please check your message details and try again.',
      });
      return;
    }

    // Quietly reject automated bots that fill the hidden honeypot input.
    if (parsed.data.website && parsed.data.website.trim().length > 0) {
      res.status(400).json({
        ok: false,
        error: 'Submission could not be processed.',
      });
      return;
    }

    const rateKey = `submit:${parsed.data.type}:${ip}`;
    if (isRateLimited(rateKey, 6, 10 * 60 * 1000)) {
      res.status(429).json({
        ok: false,
        error: 'You have sent several submissions recently. Please wait a few minutes and try again.',
      });
      return;
    }

    if (parsed.data.type === 'wish') {
      const message = sanitizePlainText(parsed.data.message, VALIDATION_LIMITS.WISH_MESSAGE_MAX);
      if (message.length < VALIDATION_LIMITS.WISH_MESSAGE_MIN) {
        res.status(400).json({ ok: false, error: 'Please write a short birthday message before sending.' });
        return;
      }
      const rawName = sanitizePlainText(parsed.data.name, VALIDATION_LIMITS.NAME_MAX);
      const name = parsed.data.isAnonymous ? 'Anonymous' : rawName || 'Anonymous';
      res.json({
        ok: true,
        sanitized: { name, message, isAnonymous: parsed.data.isAnonymous },
      });
      return;
    }

    const rawName = sanitizePlainText(parsed.data.name, VALIDATION_LIMITS.NAME_MAX);
    const name = parsed.data.isAnonymous ? 'Anonymous' : rawName || 'Anonymous';
    const amount = sanitizePlainText(parsed.data.amount, VALIDATION_LIMITS.GIFT_AMOUNT_MAX);
    const message = sanitizePlainText(parsed.data.message, VALIDATION_LIMITS.GIFT_MESSAGE_MAX);
    res.json({
      ok: true,
      sanitized: { name, amount, message, isAnonymous: parsed.data.isAnonymous },
    });
  });

  // Protected server-side ImgBB upload proxy. Delete URLs and API keys never leave the server.
  app.post('/api/upload-image', async (req, res) => {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    const verifiedAdmin = await verifyAdminIdToken(token);
    if (!verifiedAdmin) {
      res.status(401).json({ error: 'Authorized administrator sign-in is required to upload photos.' });
      return;
    }

    const ip = getClientIp(req);
    if (isRateLimited(`upload:${verifiedAdmin.uid}:${ip}`, 20, 10 * 60 * 1000)) {
      res.status(429).json({ error: 'Upload limit reached for now. Please wait a few minutes.' });
      return;
    }

    const imgbbApiKey = (process.env.IMGBB_API_KEY || '').trim();
    if (!imgbbApiKey) {
      res.status(503).json({
        error: 'ImgBB hosting is not configured yet. Add IMGBB_API_KEY in Settings → Secrets to enable uploads.',
      });
      return;
    }

    const parsed = uploadImageSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Please select a valid image file under 6 MB.' });
      return;
    }

    let rawBase64 = parsed.data.imageBase64.trim();
    if (rawBase64.startsWith('data:')) {
      const match = /^data:(image\/(?:jpeg|jpg|png|webp|gif));base64,([A-Za-z0-9+/=\s]+)$/i.exec(rawBase64);
      if (!match) {
        res.status(400).json({ error: 'Only JPEG, PNG, WebP, and GIF images are allowed.' });
        return;
      }
      rawBase64 = match[2].replace(/\s+/g, '');
    }

    // Approximate decoded size guard (6 MB max).
    const estimatedBytes = Math.floor((rawBase64.length * 3) / 4);
    if (estimatedBytes > 6 * 1024 * 1024) {
      res.status(413).json({ error: 'Image is too large. Please upload a file under 6 MB.' });
      return;
    }

    try {
      const formBody = new URLSearchParams();
      formBody.set('image', rawBase64);
      formBody.set('name', sanitizeDownloadFilename(parsed.data.filename).replace(/\.[^.]+$/, ''));

      const uploadResp = await fetch(
        `https://api.imgbb.com/1/upload?key=${encodeURIComponent(imgbbApiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: formBody.toString(),
        }
      );

      if (!uploadResp.ok) {
        res.status(502).json({ error: 'Image upload service returned an error. Please try again.' });
        return;
      }

      const payload = (await uploadResp.json()) as {
        success?: boolean;
        data?: {
          url?: string;
          display_url?: string;
          image?: { url?: string };
        };
      };

      const originalUrl = payload.data?.url || payload.data?.image?.url || '';
      const imageUrl = payload.data?.display_url || originalUrl;
      if (!payload.success || !originalUrl || !imageUrl) {
        res.status(502).json({ error: 'Unable to save uploaded image metadata.' });
        return;
      }

      // Explicitly return only public viewing URLs—never expose ImgBB delete_url.
      res.json({ imageUrl, originalUrl });
    } catch {
      res.status(502).json({ error: 'Could not reach the image hosting service.' });
    }
  });

  // Safe allowlisted image download proxy for cross-origin ImgBB photographs.
  app.get('/api/download-image', async (req, res) => {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url.trim() : '';
    const rawName = typeof req.query.filename === 'string' ? req.query.filename : 'elizabeth-photo.jpg';
    if (!rawUrl) {
      res.status(400).json({ error: 'Missing image URL.' });
      return;
    }

    let parsedUrl: URL;
    try {
      parsedUrl = new URL(rawUrl);
    } catch {
      res.status(400).json({ error: 'Invalid image URL.' });
      return;
    }

    if (parsedUrl.protocol !== 'https:' || !ALLOWED_DOWNLOAD_HOSTS.has(parsedUrl.hostname.toLowerCase())) {
      res.status(403).json({ error: 'Downloads are restricted to approved gallery image hosts.' });
      return;
    }

    try {
      const upstream = await fetch(parsedUrl.toString());
      if (!upstream.ok) {
        res.status(502).json({ error: 'Could not fetch image for download.' });
        return;
      }
      const contentType = upstream.headers.get('content-type') || 'image/jpeg';
      if (!contentType.startsWith('image/')) {
        res.status(400).json({ error: 'Requested resource is not an image.' });
        return;
      }
      const buffer = Buffer.from(await upstream.arrayBuffer());
      const safeName = sanitizeDownloadFilename(rawName);
      res.setHeader('Content-Type', contentType);
      res.setHeader('Content-Disposition', `attachment; filename="${safeName}"`);
      res.setHeader('Cache-Control', 'private, max-age=300');
      res.send(buffer);
    } catch {
      res.status(502).json({ error: 'Failed to download image.' });
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    const indexHtmlPath = path.resolve(distPath, 'index.html');
    const baseIndexHtml = fs.existsSync(indexHtmlPath)
      ? fs.readFileSync(indexHtmlPath, 'utf8')
      : '';

    const resolveSafeOrigin = (req: express.Request): string => {
      const envCandidate = (process.env.SITE_URL || process.env.VITE_SITE_URL || process.env.APP_URL || '')
        .trim()
        .replace(/\/+$/, '');
      const candidates = [
        envCandidate,
        (() => {
          const forwardedHost = req.headers['x-forwarded-host'];
          const rawHost = typeof forwardedHost === 'string' && forwardedHost.length > 0
            ? forwardedHost.split(',')[0].trim()
            : (req.headers.host || '').trim();
          return rawHost ? `https://${rawHost}` : '';
        })(),
      ];

      for (const candidate of candidates) {
        if (!candidate) continue;
        const withProtocol = /^https?:\/\//i.test(candidate) ? candidate : `https://${candidate}`;
        try {
          const parsed = new URL(withProtocol);
          if (!/^[a-zA-Z0-9.-]+$/.test(parsed.hostname)) continue;
          const isLocal = parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1';
          if (!isLocal && parsed.protocol === 'http:') {
            parsed.protocol = 'https:';
          }
          return parsed.origin;
        } catch {
          continue;
        }
      }
      return '';
    };

    app.use(express.static(distPath, { index: false }));
    app.get('*', (req, res) => {
      if (!baseIndexHtml) {
        res.sendFile(indexHtmlPath);
        return;
      }
      const origin = resolveSafeOrigin(req);
      let html = baseIndexHtml;
      if (origin && html.includes('content="/og-preview.jpg"')) {
        const imageUrl = `${origin}/og-preview.jpg`;
        const pageUrl = `${origin}/`;
        html = html
          .replaceAll('content="/og-preview.jpg"', `content="${imageUrl}"`)
          .replaceAll('"image": "/og-preview.jpg"', `"image": "${imageUrl}"`)
          .replaceAll('"url": "/"', `"url": "${pageUrl}"`);
        const extraTags = [
          !html.includes('rel="canonical"') ? `<link rel="canonical" href="${pageUrl}" />` : '',
          !html.includes('property="og:url"') ? `<meta property="og:url" content="${pageUrl}" />` : '',
          origin.startsWith('https://') && !html.includes('property="og:image:secure_url"')
            ? `<meta property="og:image:secure_url" content="${imageUrl}" />`
            : '',
        ]
          .filter(Boolean)
          .join('\n    ');
        if (extraTags) {
          html = html.replace('</head>', `    ${extraTags}\n  </head>`);
        }
      }
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.send(html);
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Legal and Blessed '26 server listening on http://0.0.0.0:${PORT}`);
  });
}

createApp().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
