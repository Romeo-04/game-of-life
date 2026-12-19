import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  base: '/game-of-life/',
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      // src/app/offline.ts registers the service worker.
      injectRegister: null,
      includeManifestIcons: false,
      manifest: {
        name: 'Chapter: Life RPG',
        short_name: 'Chapter',
        description: 'Finish real tasks. Level up.',
        display: 'standalone',
        background_color: '#08090c',
        theme_color: '#08090c',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // The boss is on Today in every arc, so its art is kept with the app.
        globPatterns: ['**/*.{html,js,css,woff2}', 'boss/*.webp'],
        // Arc art is large, so the app keeps only the active arc. See src/app/offline.ts.
        runtimeCaching: [{
          urlPattern: ({ url }) => url.pathname.includes('/arcs/'),
          handler: 'StaleWhileRevalidate',
          options: { cacheName: 'arc-art' },
        }],
      },
    }),
  ],
  test: { environment: 'jsdom', include: ['src/**/*.test.{ts,tsx}', 'scripts/**/*.test.mjs'] },
});
