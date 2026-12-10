// public/favicon.svg から，iPhone のホーム画面用と manifest 用の PNG アイコンを作る
// 使い方: node scripts/generateIcons.mjs（アイコンの図柄を変えた時だけ実行し，できた PNG をコミットする）
// SVG を PNG にするために，動作確認ランナーで使っている playwright の chromium で描画して撮影する

import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

import { chromium } from 'playwright'

const publicDir = fileURLToPath(new URL('../public/', import.meta.url))

// 背景を全面に塗り，図柄を中央の 80% の円（maskable の安全域）に収めてあるため，
// 同じ図柄を apple-touch-icon・通常のアイコン・maskable のアイコンに兼用できる
const ICONS = [
  { file: 'apple-touch-icon.png', sizePx: 180 },
  { file: 'pwa-192x192.png', sizePx: 192 },
  { file: 'pwa-512x512.png', sizePx: 512 },
]

const svg = await readFile(`${publicDir}favicon.svg`, 'utf8')
const browser = await chromium.launch()
try {
  for (const { file, sizePx } of ICONS) {
    const page = await browser.newPage({ viewport: { width: sizePx, height: sizePx } })
    await page.setContent(
      `<style>html,body{margin:0}svg{display:block;width:${sizePx}px;height:${sizePx}px}</style>${svg}`,
    )
    await page.screenshot({ path: `${publicDir}${file}`, omitBackground: false })
    await page.close()
    console.log(`${file} (${sizePx}x${sizePx}) を書き出しました`)
  }
} finally {
  await browser.close()
}
