import fs from 'node:fs';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { defineConfig, type Plugin } from 'vite';

/**
 * Automatically injects exact hashed Hero LCP WebP <link rel="preload">
 * inside dist/index.html so the hero banner image is ready immediately on paint.
 */
function heroLcpPreloadPlugin(): Plugin {
  return {
    name: 'tradeheaven-hero-lcp-preload',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler(html, ctx) {
        const bundle = ctx.bundle;
        if (!bundle) return html;
        let heroUrl = '';
        for (const fileName of Object.keys(bundle)) {
          if (fileName.includes('b2b_global_logistics_hero_') && fileName.endsWith('.webp')) {
            heroUrl = '/' + fileName.replace(/^\/+/, '');
            break;
          }
        }
        if (!heroUrl) return html;
        const preloadTag = `<link rel="preload" as="image" type="image/webp" href="${heroUrl}" fetchpriority="high" />`;
        return html.replace('</head>', `    ${preloadTag}\n  </head>`);
      },
    },
  };
}

/**
 * Build-time automated performance & loader guardrail:
 * Fails compilation automatically if any artificial homepage boot delay,
 * lazy homepage shell/below-fold split, lazy homepage images, or fake #th-ssr-shell
 * replacing the Trade Heaven glowing TH hologram loader are introduced,
 * and flags any oversized (>350KB) emitted raster image asset.
 */
function oneShotHomepageGuardPlugin(): Plugin {
  return {
    name: 'tradeheaven-oneshot-homepage-guard',
    apply: 'build',
    buildStart() {
      const checks: Array<{ relPath: string; banned: Array<{ pattern: RegExp; reason: string }> }> = [
        {
          relPath: 'index.html',
          banned: [
            { pattern: /\bth-ssr-shell\b/, reason: 'index.html must show the Trade Heaven glowing TH hologram loader (#trade-heaven-initial-loader), not #th-ssr-shell' },
          ],
        },
        {
          relPath: 'src/App.tsx',
          banned: [
            { pattern: /\bisCleanHomepageBoot\b/, reason: 'Deferred homepage boot gate breaks one-shot loading' },
            { pattern: /\b(?:TradeHeavenFooter|TradeHeavenSocialBar|PlatformAnnouncementBanner|CustomerReviews|SEOManager|TradeHeavenDataLoader)\s*=\s*(?:React\.)?lazy(?:WithRetry)?\s*\(/, reason: 'Homepage shell/footer/loader components must be synchronously imported' },
          ],
        },
        {
          relPath: 'src/components/marketplace/TradeWheelHomePage.tsx',
          banned: [
            { pattern: /\bbelowFoldReady\b/, reason: 'Deferred below-the-fold timer breaks one-shot homepage loading' },
            { pattern: /\bReact\.lazy\b/, reason: 'TradeWheelHomePageBelowFold must render synchronously with HeroSection' },
          ],
        },
        {
          relPath: 'src/services/productImageManagerService.ts',
          banned: [
            { pattern: /\btriggerDeferredFullSync\b/, reason: 'Deferred image hydration timer causes staggered product images' },
          ],
        },
      ];

      const indexAbs = path.resolve(__dirname, 'index.html');
      if (fs.existsSync(indexAbs)) {
        const indexHtml = fs.readFileSync(indexAbs, 'utf8');
        if (!indexHtml.includes('id="trade-heaven-initial-loader"')) {
          this.error('[oneShotHomepageGuard] index.html must contain #trade-heaven-initial-loader (Trade Heaven glowing TH hologram)');
        }
      }

      for (const check of checks) {
        const abs = path.resolve(__dirname, check.relPath);
        if (!fs.existsSync(abs)) continue;
        const src = fs.readFileSync(abs, 'utf8');
        for (const rule of check.banned) {
          if (rule.pattern.test(src)) {
            this.error(`[oneShotHomepageGuard] ${check.relPath}: ${rule.reason}`);
          }
        }
      }
    },
    generateBundle(_options, bundle) {
      const oversized: string[] = [];
      for (const [fileName, output] of Object.entries(bundle)) {
        if (output.type === 'asset' && /\.(?:png|jpe?g|webp|gif)$/i.test(fileName)) {
          const byteLen =
            typeof output.source === 'string'
              ? Buffer.byteLength(output.source)
              : output.source.byteLength;
          if (byteLen > 350 * 1024) {
            oversized.push(`${fileName} (${Math.round(byteLen / 1024)}KB)`);
          }
        }
      }
      if (oversized.length > 0) {
        this.error(
          `[oneShotHomepageGuard] Oversized raster image(s) >350KB detected in bundle: ${oversized.join(', ')}. Compress to WebP before building.`
        );
      }
    },
  };
}

export default defineConfig(() => {
  return {
    plugins: [react(), tailwindcss(), heroLcpPreloadPlugin(), oneShotHomepageGuardPlugin()],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    optimizeDeps: {
      include: ['react', 'react-dom', 'lucide-react'],
      exclude: ['nodemailer'],
    },
    build: {
      target: 'es2020',
      minify: 'esbuild',
      cssCodeSplit: true,
      assetsInlineLimit: 2048,
      sourcemap: false,
      chunkSizeWarningLimit: 1200,
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (id.includes('vite/preload-helper') || id.includes('\0vite/')) {
              return 'vendor-react';
            }
            if (id.includes('node_modules')) {
              // Strict minimal React core runtime ONLY (~145KB raw / ~48KB gzip)
              if (
                id.includes('/node_modules/react/') ||
                id.includes('/node_modules/react-dom/') ||
                id.includes('/node_modules/scheduler/') ||
                id.includes('/node_modules/react-helmet-async/') ||
                id.includes('/node_modules/react-fast-compare/') ||
                id.includes('/node_modules/invariant/') ||
                id.includes('/node_modules/shallowequal/') ||
                id.includes('/node_modules/object-assign/')
              ) {
                return 'vendor-react';
              }
              // PDF / Canvas export & ALL its transitive dependencies
              if (
                id.includes('/jspdf') ||
                id.includes('/html2canvas/') ||
                id.includes('/canvg/') ||
                id.includes('/fflate/') ||
                id.includes('/pako/') ||
                id.includes('/dompurify/') ||
                id.includes('/fast-png/') ||
                id.includes('/iobuffer/') ||
                id.includes('/svg-pathdata/') ||
                id.includes('/stackblur-canvas/') ||
                id.includes('/rgbcolor/') ||
                id.includes('/core-js/') ||
                id.includes('/raf/') ||
                id.includes('/performance-now/')
              ) {
                return 'vendor-pdf';
              }
              // QR generator & its transitive dependencies
              if (id.includes('/qrcode') || id.includes('/dijkstrajs/')) {
                return 'vendor-qr';
              }
              // D3 + TopoJSON charts & transitive deps
              if (
                id.includes('/d3-') ||
                id.includes('/d3/') ||
                id.includes('/topojson-client/') ||
                id.includes('/victory-vendor/') ||
                id.includes('/@reduxjs/toolkit/') ||
                id.includes('/redux/') ||
                id.includes('/react-redux/') ||
                id.includes('/immer/') ||
                id.includes('/reselect/') ||
                id.includes('/decimal.js-light/') ||
                id.includes('/es-toolkit/') ||
                id.includes('/eventemitter3/') ||
                id.includes('/use-sync-external-store/') ||
                id.includes('/react-is/') ||
                id.includes('/react-smooth/') ||
                id.includes('/clsx/')
              ) {
                return 'vendor-charts';
              }
              if (id.includes('/lucide-react/')) {
                return 'vendor-icons';
              }
              // Let Rollup place any other library automatically into the lazy chunk that imports it!
              return undefined;
            }
            if (
              id.includes('/src/utils/b2bTradeSanitizer') ||
              id.includes('/src/utils/buyerVisualsAndMetrics') ||
              id.includes('/src/utils/realContactValidator')
            ) {
              return 'b2b-sanitizer';
            }
            if (id.includes('/src/data/worldCountriesAndBuyOrders')) {
              return 'world-countries';
            }
            if (
              id.includes('/src/data/mockData') ||
              id.includes('/src/data/mappedCatalogDatabase') ||
              id.includes('/src/data/normalizedDatabase') ||
              id.includes('/src/data/b2bTradeMetrics')
            ) {
              return 'b2b-catalog-data';
            }
            if (id.includes('/src/data/detailedVendorProfiles')) {
              return 'b2b-vendor-profiles';
            }
            if (id.includes('/src/utils/imageUrlUtils')) {
              return 'vendor-react';
            }
            if (id.includes('/src/services/visualProductImageService')) {
              return 'visual-image-studio';
            }
            if (id.includes('/src/data/translationsData')) {
              return 'app-translations';
            }
          },
        },
      },
    },
    server: {
      host: '0.0.0.0',
      port: 3000,
      hmr: false,
      ws: false,
      allowedHosts: true,
      watch: null,
    },
  };
});

