// ミューテーションテスト（Stryker）専用の Vitest 設定．stryker.config.mjs から参照する
// 通常のテスト（npm run test）は vite.config.ts の設定を使う
import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    // 出題層は DOM を使わないため，jsdom と共通の setup は読み込まない
    environment: 'node',
    include: ['src/quiz/**/*.test.ts'],
    // ミュータントを埋め込んだコードは遅くなり，試行回数の多いテスト（出題の偏りの検証等）が
    // 既定の 5 秒を超えるため延ばす
    testTimeout: 60_000,
  },
})
