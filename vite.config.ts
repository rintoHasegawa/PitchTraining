import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig } from 'vitest/config'

// GitHub Pages では /<リポジトリ名>/ 配下で配信されるため，デプロイ時だけ BASE_PATH を渡す
const base = process.env.BASE_PATH ?? '/'

// https://vite.dev/config/
export default defineConfig({
  base,
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg'],
      manifest: {
        name: 'PitchTraining',
        short_name: 'PitchTraining',
        description: '通勤中に音感を鍛えるためのトレーニングアプリ',
        lang: 'ja',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#ffffff',
        theme_color: '#ffffff',
        icons: [{ src: 'favicon.svg', sizes: 'any', type: 'image/svg+xml' }],
      },
      workbox: {
        // 音源ファイルもオフラインで使えるよう事前キャッシュの対象に含める
        globPatterns: ['**/*.{js,css,html,svg,png,mp3,ogg,woff2}'],
      },
    }),
  ],
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
  },
})
