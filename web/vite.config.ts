import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

const api = process.env.API_PROXY ?? 'http://localhost:8787';
const DAY = 24 * 60 * 60;

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: false,
      includeAssets: ['icon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'Mon Atlas des Pépites',
        short_name: 'Pépites',
        description: 'Le patrimoine de France, à explorer et à cocher.',
        lang: 'fr',
        display: 'standalone',
        background_color: '#F5EFE6',
        theme_color: '#F5EFE6',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        clientsClaim: true,
        skipWaiting: true,
        // Seules les polices latines servent ici ; les autres se chargent à la demande.
        globPatterns: ['**/*.{js,css,html,svg,png}', '**/*-latin-wght-normal-*.woff2', '**/*-latin-ext-wght-normal-*.woff2'],
        navigateFallbackDenylist: [/^\/(places|regions|departments|geo)(\/|$)/],
        runtimeCaching: [
          {
            // Liste des lieux, régions et contours. Les fiches ouvertes sont gardées dans IndexedDB.
            urlPattern: ({ url }) => /\/(places|regions|departments|geo\/[\w-]+\.geojson)$/.test(url.pathname),
            handler: 'StaleWhileRevalidate',
            options: { cacheName: 'atlas', cacheableResponse: { statuses: [200] } },
          },
          {
            urlPattern: ({ url }) => /\/\d+\/\d+\/\d+(@2x)?\.(png|jpe?g|webp)$/.test(url.pathname),
            handler: 'CacheFirst',
            options: { cacheName: 'fond-de-carte', cacheableResponse: { statuses: [200] }, expiration: { maxEntries: 3000, maxAgeSeconds: 30 * DAY, purgeOnQuotaError: true } },
          },
          {
            urlPattern: ({ url }) => url.hostname === 'upload.wikimedia.org',
            handler: 'CacheFirst',
            options: { cacheName: 'photos', cacheableResponse: { statuses: [200] }, expiration: { maxEntries: 400, maxAgeSeconds: 90 * DAY, purgeOnQuotaError: true } },
          },
          {
            urlPattern: ({ url }) => url.hostname === 'fr.wikipedia.org',
            handler: 'StaleWhileRevalidate',
            options: { cacheName: 'textes', cacheableResponse: { statuses: [200] }, expiration: { maxEntries: 1000 } },
          },
        ],
      },
    }),
  ],
  worker: { format: 'es' },
  // En développement, le site relaie les appels d'API : le navigateur ne voit qu'une origine.
  server: { proxy: Object.fromEntries(['/places', '/regions', '/departments', '/geo'].map((path) => [path, api])) },
});
