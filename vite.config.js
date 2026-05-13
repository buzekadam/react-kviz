import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg}'],
        // Nastavení cache pro GET requesty z API
        runtimeCaching: [
          {
            // Upravený regex, aby zachytil relativní cestu z proxy i absolutní v produkci
            urlPattern: /ajax0\/kvizapi\.php\?action=listQuestion/,
            handler: 'NetworkFirst',
            options: {
              cacheName: 'api-questions-cache',
              expiration: {
                maxEntries: 10,
                maxAgeSeconds: 60 * 60 * 24 // Cache na 24 hodin
              },
              cacheableResponse: {
                statuses: [0, 200]
              }
            }
          }
        ]
      },
      manifest: {
        name: 'Super Kvíz Aplikace',
        short_name: 'Kvíz',
        description: 'React kvízová aplikace s offline podporou',
        theme_color: '#ffffff',
        background_color: '#ffffff',
        display: 'standalone',
      }
    })
  ],
  // Tady je přidaná sekce pro obejití CORS při lokálním vývoji
  server: {
    proxy: {
      '/ajax0': {
        target: 'https://crm.skch.cz',
        changeOrigin: true,
        secure: false,
      }
    }
  }
})