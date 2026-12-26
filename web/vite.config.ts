import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

const DAY = 24 * 60 * 60;

export default defineConfig({
  // GitHub Pages sert le site dans un sous-dossier.
  base: process.env.BASE_PATH ?? '/',
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      // La nouvelle version attend l'accord de l'utilisateur : voir web/src/lib/updates.ts.
      registerType: 'prompt',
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
        // Seules les polices latines servent ici ; les autres se chargent à la demande.
        globPatterns: ['**/*.{js,css,html,svg,png,json}', '**/*-latin-wght-normal-*.woff2', '**/*-latin-ext-wght-normal-*.woff2'],
        // Le catalogue entier (data/atlas) et les contours suivent l'application : tout l'atlas est lisible sans réseau.
        maximumFileSizeToCacheInBytes: 20 * 1024 * 1024,
        runtimeCaching: [
          {
            // À part : le relief ne doit pas chasser le fond de carte.
            urlPattern: ({ url }) => url.pathname.includes('/elevation-tiles-prod/'),
            handler: 'CacheFirst',
            options: { cacheName: 'relief', cacheableResponse: { statuses: [200] }, expiration: { maxEntries: 800, maxAgeSeconds: 90 * DAY, purgeOnQuotaError: true } },
          },
          {
            urlPattern: ({ url }) => /\/\d+\/\d+\/\d+(@2x)?\.(png|jpe?g|webp)$/.test(url.pathname),
            handler: 'CacheFirst',
            options: { cacheName: 'fond-de-carte', cacheableResponse: { statuses: [200] }, expiration: { maxEntries: 3000, maxAgeSeconds: 30 * DAY, purgeOnQuotaError: true } },
          },
          {
            // À part : parcourir la liste ne doit pas chasser les grandes photos des fiches.
            urlPattern: ({ url }) => url.hostname === 'upload.wikimedia.org' && url.pathname.includes('/250px-'),
            handler: 'CacheFirst',
            options: { cacheName: 'miniatures', cacheableResponse: { statuses: [200] }, expiration: { maxEntries: 1500, maxAgeSeconds: 90 * DAY, purgeOnQuotaError: true } },
          },
          {
            urlPattern: ({ url }) => url.hostname === 'upload.wikimedia.org',
            handler: 'CacheFirst',
            options: { cacheName: 'photos', cacheableResponse: { statuses: [200] }, expiration: { maxEntries: 400, maxAgeSeconds: 90 * DAY, purgeOnQuotaError: true } },
          },
        ],
      },
    }),
  ],
  worker: { format: 'es' },
  build: {
    rolldownOptions: {
      // Les hébergeurs compressent toujours le .json, pas toujours le .geojson.
      output: { assetFileNames: ({ names }) => `assets/[name]-[hash]${names[0]?.endsWith('.geojson') ? '.json' : '[extname]'}` },
    },
  },
});
