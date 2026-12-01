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
        theme_color: '#161616',
        background_color: '#161616', // splash screen
        // Android can't recolour its system bars per theme for installed web apps, so hide them like a game.
        // iOS doesn't support fullscreen and falls back to standalone.
        display: 'fullscreen',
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
