import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig} from 'vite';
import {VitePWA} from 'vite-plugin-pwa';

export default defineConfig(() => {
  return {
    base: './',
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: ['favicon.ico', 'favicon.png', 'apple-touch-icon.png', 'icon.png', 'icon.svg'],
        manifest: {
          id: './',
          name: 'Midnight Magician - Shahani Rajib',
          short_name: 'Midnight',
          description: 'শাহানী রাজীব এর অফিসিয়াল মিডনাইট ম্যাজিশিয়ান ও বই সমগ্র',
          theme_color: '#0d0d17',
          background_color: '#0d0d17',
          display: 'standalone',
          orientation: 'portrait',
          start_url: './',
          scope: './',
          icons: [
            {
              src: 'pwa-192x192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: 'pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: 'pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        devOptions: {
          enabled: false,
        },
        workbox: {
          cleanupOutdatedCaches: true,
          skipWaiting: true,
          clientsClaim: true,
          maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
          globIgnores: [
            '**/assets/GimmickPage-*.js',
            '**/assets/KhosraNotepad-*.js',
            '**/assets/KhosraBillReceipt-*.js',
            '**/assets/pdfExport-*.js',
            '**/assets/jspdf.es.min-*.js',
            '**/assets/html2canvas.esm-*.js',
            '**/assets/index.es-*.js',
            '**/assets/purify.es-*.js',
          ],
          runtimeCaching: [
            {
              urlPattern: ({ sameOrigin, request }) => sameOrigin && request.destination === 'script',
              handler: 'NetworkFirst',
              options: {
                cacheName: 'optional-scripts',
                networkTimeoutSeconds: 4,
                expiration: { maxEntries: 40, maxAgeSeconds: 7 * 24 * 60 * 60 },
              },
            },
          ],
        },
      }),
    ],
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname || '.'),
      },
    },
    build: {
      chunkSizeWarningLimit: 5000,
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (!id.includes('node_modules')) return;
            if (id.includes('react-dom') || id.includes('node_modules/react/')) {
              return 'vendor-react';
            }
            if (id.includes('@firebase/firestore') || id.includes('firebase/firestore')) {
              return 'vendor-firestore';
            }
            if (id.includes('firebase') || id.includes('@firebase')) {
              return 'vendor-firebase';
            }
          },
        },
      },
    },
    server: {
      host: '0.0.0.0',
      port: process.env.PORT ? parseInt(process.env.PORT, 10) : 3000,
      strictPort: Boolean(process.env.PORT),
      allowedHosts: true as const,
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
    preview: {
      host: '0.0.0.0',
      port: process.env.PORT ? parseInt(process.env.PORT, 10) : 3000,
      strictPort: Boolean(process.env.PORT),
      allowedHosts: true as const,
    },
  };
});
