import { svelte } from '@sveltejs/vite-plugin-svelte'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  base: '/party-games/',
  plugins: [
    svelte(),
    VitePWA({
      // 'prompt' so an update never reloads the page mid-game; App applies it on the home screen.
      registerType: 'prompt',
      includeAssets: ['icon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'Word Games',
        short_name: 'Word Games',
        description: 'Alias, Charades, crosswords and more: word games to play together.',
        theme_color: '#1C1B19',
        background_color: '#1C1B19', // splash screen
        // Standalone, not fullscreen: Android's fullscreen web apps came back from the app switcher with a
        // black strip over the status bar. The status bar takes the page's theme-color (set in App.svelte).
        display: 'standalone',
        orientation: 'portrait',
        start_url: '.',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
      },
    }),
  ],
})
