import { execSync } from 'node:child_process'

import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig } from 'vitest/config'

// GitHub Pages では /<リポジトリ名>/ 配下で配信されるため，デプロイ時だけ BASE_PATH を渡す
const base = process.env.BASE_PATH ?? '/'

// SPEC_01「アプリの設定画面」: 更新が反映されたかを確かめるため，ビルドした日時とコミットの短縮 ID を埋め込む
function readCommitHash(): string {
  // GitHub Actions では checkout の深さ等によらず確実に取れる GITHUB_SHA を優先する
  const githubSha = process.env.GITHUB_SHA
  if (githubSha !== undefined && githubSha !== '') {
    return githubSha.slice(0, 7)
  }
  try {
    return execSync('git rev-parse --short HEAD', { encoding: 'utf8', stdio: 'pipe' }).trim()
  } catch (error) {
    // git が無い環境（ソースを zip で受け取った等）でもビルドは止めない
    console.warn('コミットの短縮 ID を取得できませんでした', error)
    return 'unknown'
  }
}

// 背景色はアイコンと揃える（ホーム画面から起動した直後の表示で，ライト・ダークどちらでも浮かない色）
const BRAND_COLOR = '#0a4fb0'

// https://vite.dev/config/
export default defineConfig({
  base,
  define: {
    __BUILD_TIME__: JSON.stringify(new Date().toISOString()),
    __COMMIT_HASH__: JSON.stringify(readCommitHash()),
  },
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'PitchTraining',
        short_name: 'PitchTraining',
        description: '通勤中に音感を鍛えるためのトレーニングアプリ',
        lang: 'ja',
        display: 'standalone',
        orientation: 'portrait',
        background_color: BRAND_COLOR,
        theme_color: BRAND_COLOR,
        icons: [
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          // 図柄を中央の安全域に収めてあるため，同じ画像を maskable にも使う（scripts/generateIcons.mjs）
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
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
    // vi.spyOn で差し替えたものを各テストの前に元へ戻す（テストごとの後始末の書き忘れを防ぐ）
    restoreMocks: true,
  },
})
