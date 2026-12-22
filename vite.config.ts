import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig, loadEnv} from 'vite';

function normalizeSiteOrigin(raw?: string): string {
  const trimmed = (raw || '').trim().replace(/\/+$/, '');
  if (!trimmed) return '';
  const withProtocol = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(withProtocol);
    const isLocal = parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1';
    if (!isLocal && parsed.protocol === 'http:') {
      parsed.protocol = 'https:';
    }
    return parsed.origin;
  } catch {
    return '';
  }
}

export default defineConfig(({mode}) => {
  const env = loadEnv(mode, process.cwd(), '');
  const siteOrigin =
    normalizeSiteOrigin(env.SITE_URL || process.env.SITE_URL) ||
    normalizeSiteOrigin(env.VITE_SITE_URL || process.env.VITE_SITE_URL) ||
    normalizeSiteOrigin(process.env.VERCEL_PROJECT_PRODUCTION_URL) ||
    normalizeSiteOrigin(env.APP_URL || process.env.APP_URL) ||
    normalizeSiteOrigin(process.env.VERCEL_URL);

  return {
    plugins: [
      react(),
      tailwindcss(),
      {
        name: 'inject-absolute-og-urls',
        transformIndexHtml(html) {
          if (!siteOrigin) {
            return html;
          }
          const imageUrl = `${siteOrigin}/og-preview.jpg`;
          const pageUrl = `${siteOrigin}/`;
          const updatedHtml = html
            .replaceAll('content="/og-preview.jpg"', `content="${imageUrl}"`)
            .replaceAll('"image": "/og-preview.jpg"', `"image": "${imageUrl}"`)
            .replaceAll('"url": "/"', `"url": "${pageUrl}"`);

          const tags = [
            {
              tag: 'link',
              attrs: {rel: 'canonical', href: pageUrl},
              injectTo: 'head' as const,
            },
            {
              tag: 'meta',
              attrs: {property: 'og:url', content: pageUrl},
              injectTo: 'head' as const,
            },
            ...(siteOrigin.startsWith('https://')
              ? [
                  {
                    tag: 'meta',
                    attrs: {property: 'og:image:secure_url', content: imageUrl},
                    injectTo: 'head' as const,
                  },
                ]
              : []),
          ];

          return {html: updatedHtml, tags};
        },
      },
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
    ],
    // Pre-bundle pre-installed React hook libraries at boot so lazy discovery
    // with HMR disabled cannot split React across mismatched .vite/deps hashes.
    optimizeDeps: {
      include: ['react', 'react-dom', 'react-dom/client', 'lucide-react'],
    },
    resolve: {
      dedupe: ['react', 'react-dom'],
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
