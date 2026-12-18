/// <reference types="vitest/config" />
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: false, // registered in src/lib/pwa.ts so we can show an "offline ready" notice
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'Bharat Explorer',
        short_name: 'Bharat Explorer',
        description: 'A travel checklist game for India: pin where you have been and prove it with photos.',
        lang: 'en-IN',
        theme_color: '#f4ecdb',
        background_color: '#f4ecdb',
        display: 'standalone',
        orientation: 'portrait',
        start_url: '/',
        icons: [
          { src: 'pwa-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'pwa-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Precache everything the app needs, including the bundled map and fonts, so it works offline after first load.
        globPatterns: ['**/*.{js,css,html,svg,png,woff2,webmanifest}'],
        // only the Latin font subsets are used by the UI; skip Cyrillic/Vietnamese/etc.
        globIgnores: ['**/*-{cyrillic,cyrillic-ext,greek,greek-ext,vietnamese}-*.woff2'],
        maximumFileSizeToCacheInBytes: 3 * 1024 * 1024,
        navigateFallback: 'index.html',
        cleanupOutdatedCaches: true,
      },
    }),
  ],
  // Inline (empty) PostCSS config: stops Vite from picking up a postcss.config.js in a parent folder.
  // Tailwind v4 runs through the Vite plugin above, not PostCSS.
  css: { postcss: {} },
  build: {
    // The India map topology (~375 KB) is bundled on purpose so the app works offline; it pushes the main chunk past 500 KB.
    chunkSizeWarningLimit: 1000,
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
})
