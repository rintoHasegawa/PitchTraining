// 動作確認ランナー: ビルドしたアプリをローカルで配信し，ヘッドレスブラウザでシナリオを実行する
// 使い方: node scripts/verify/run.mjs .verify/<概要>/scenario.mjs [--browser=webkit,chromium]
// 仕様は .claude/verify-profile.md を参照
import { mkdir, writeFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

const ROOT = path.resolve(import.meta.dirname, '../..')
const SCENARIO_DIR = path.join(ROOT, '.verify')
const ALLOWED_HOSTS = new Set(['localhost', '127.0.0.1'])
// 本番（GitHub Pages）には許可リストの設定に関わらず接続しない
const DENIED_HOST_SUFFIXES = ['github.io']
const BROWSERS = ['webkit', 'chromium']
const EXIT_FAILED = 1
const EXIT_UNVERIFIABLE = 2

function unverifiable(message) {
  console.error(`検証不能: ${message}`)
  process.exit(EXIT_UNVERIFIABLE)
}

function parseArgs(argv) {
  const scenarioArg = argv.find((arg) => !arg.startsWith('--'))
  const browserArg = argv.find((arg) => arg.startsWith('--browser='))
  const browsers = browserArg ? browserArg.slice('--browser='.length).split(',') : BROWSERS
  if (!scenarioArg) unverifiable('シナリオのパスを指定してください')
  const unknown = browsers.filter((name) => !BROWSERS.includes(name))
  if (unknown.length > 0) unverifiable(`未対応のブラウザです: ${unknown.join(', ')}`)
  const scenarioPath = path.resolve(scenarioArg)
  if (!scenarioPath.startsWith(SCENARIO_DIR + path.sep)) {
    unverifiable('シナリオは .verify/ の配下に置いてください')
  }
  if (!existsSync(scenarioPath)) unverifiable(`シナリオがありません: ${scenarioArg}`)
  return { scenarioPath, browsers }
}

function isAllowedUrl(url) {
  const { protocol, hostname } = new URL(url)
  if (!protocol.startsWith('http')) return true // data: / blob: 等はブラウザ内で完結する
  if (DENIED_HOST_SUFFIXES.some((suffix) => hostname.endsWith(suffix))) return false
  return ALLOWED_HOSTS.has(hostname)
}

// 鳴らした音を window.__audioLog に記録する（ヘッドレスでは音を聴けないため）
function installAudioLog() {
  window.__audioLog = []
  // 再生した AudioBuffer がどの音源ファイルから作られたかを追う（fetch → arrayBuffer → decodeAudioData）．
  // 音源の高さはファイル名で分かるため，再生速度（playbackRate・detune）と合わせて鳴らした音の高さを求められる
  const urlOfData = new WeakMap()
  const urlOfBuffer = new WeakMap()
  const originalArrayBuffer = Response.prototype.arrayBuffer
  Response.prototype.arrayBuffer = async function (...args) {
    const data = await originalArrayBuffer.apply(this, args)
    urlOfData.set(data, this.url)
    return data
  }
  if (window.BaseAudioContext) {
    const originalDecode = BaseAudioContext.prototype.decodeAudioData
    BaseAudioContext.prototype.decodeAudioData = function (data, ...rest) {
      const url = urlOfData.get(data)
      const result = originalDecode.call(this, data, ...rest)
      if (url && result) result.then((buffer) => urlOfBuffer.set(buffer, url)).catch(() => {}) // 失敗の扱いはアプリ側に任せる
      return result
    }
  }
  const sampleOf = (buffer) => {
    const url = buffer ? urlOfBuffer.get(buffer) : undefined
    return url ? decodeURIComponent(new URL(url).pathname.split('/').pop()) : undefined
  }
  const record = (kind, node, when) => {
    window.__audioLog.push({
      kind,
      when: when ?? 0,
      frequency: node.frequency?.value,
      playbackRate: node.playbackRate?.value,
      detune: node.detune?.value,
      duration: node.buffer?.duration,
      sample: sampleOf(node.buffer),
    })
  }
  for (const [kind, ctor] of [
    ['oscillator', window.OscillatorNode],
    ['buffer', window.AudioBufferSourceNode],
  ]) {
    if (!ctor) continue
    const original = ctor.prototype.start
    ctor.prototype.start = function (when, ...rest) {
      record(kind, this, when)
      return original.call(this, when, ...rest)
    }
  }
}

async function runInBrowser(name, { playwright, scenario, baseURL, outDir }) {
  const checks = []
  const logs = []
  const blocked = []
  let browser
  try {
    browser = await playwright[name].launch()
  } catch (error) {
    unverifiable(
      `${name} を起動できません（npx playwright install --with-deps ${name} が必要）: ${String(error.message).split('\n')[0]}`,
    )
  }
  try {
    const device = playwright.devices[name === 'webkit' ? 'iPhone 15' : 'Pixel 7']
    const context = await browser.newContext({ ...device, baseURL, locale: 'ja-JP' })
    await context.addInitScript(installAudioLog)
    await context.route('**/*', (route) => {
      const url = route.request().url()
      if (isAllowedUrl(url)) return route.continue()
      blocked.push(url)
      return route.abort('blockedbyclient')
    })
    const page = await context.newPage()
    page.on('console', (message) => logs.push(`[${message.type()}] ${message.text()}`))
    page.on('pageerror', (error) => logs.push(`[pageerror] ${error.message}`))

    let shotIndex = 0
    const screenshot = async (label) => {
      shotIndex += 1
      const file = `${name}-${String(shotIndex).padStart(2, '0')}-${label.replace(/[\\/:*?"<>|\s]+/g, '_')}.png`
      await page.screenshot({ path: path.join(outDir, file) }).catch(() => {})
      return file
    }
    // 1 チェック = 1 つの期待．失敗しても次のチェックへ進み，成否どちらでも証拠を残す
    const check = async (label, fn) => {
      const entry = { browser: name, name: label, ok: true }
      try {
        await fn()
      } catch (error) {
        entry.ok = false
        entry.error = String(error.message ?? error)
      }
      entry.screenshot = await screenshot(label)
      checks.push(entry)
      console.log(
        `${entry.ok ? 'PASS' : 'FAIL'} [${name}] ${label}${entry.ok ? '' : `\n     ${entry.error}`}`,
      )
    }
    const audioLog = () => page.evaluate(() => window.__audioLog)
    const clearAudioLog = () => page.evaluate(() => void (window.__audioLog.length = 0))

    try {
      await scenario({
        page,
        context,
        check,
        screenshot,
        audioLog,
        clearAudioLog,
        browserName: name,
      })
    } catch (error) {
      checks.push({
        browser: name,
        name: 'シナリオの実行',
        ok: false,
        error: String(error.stack ?? error),
      })
      console.log(`FAIL [${name}] シナリオが途中で止まりました\n     ${error.message}`)
    }
  } finally {
    // ブラウザごと破棄するため，検証で作ったデータ（IndexedDB 等）は残らない
    await browser.close()
  }
  return { checks, logs, blocked }
}

async function main() {
  const { scenarioPath, browsers } = parseArgs(process.argv.slice(2))
  if (!existsSync(path.join(ROOT, 'node_modules', 'playwright'))) {
    unverifiable('依存パッケージがありません（npm ci を実行してください）')
  }
  const playwright = await import('playwright')
  const { build, preview } = await import('vite')
  const scenario = (await import(pathToFileURL(scenarioPath).href)).default
  if (typeof scenario !== 'function') unverifiable('シナリオは関数を default export してください')

  const stamp = new Date().toISOString().replace(/[:.]/g, '-')
  const outDir = path.join(path.dirname(scenarioPath), `run-${stamp}`)
  const distDir = path.join(outDir, 'dist')
  await mkdir(outDir, { recursive: true })

  // 本番と同じ成果物（Service Worker を含む）を，この実行専用の場所にビルドして配信する
  await build({ root: ROOT, logLevel: 'warn', build: { outDir: distDir, emptyOutDir: true } })
  const server = await preview({
    root: ROOT,
    logLevel: 'warn',
    build: { outDir: distDir },
    preview: { port: 0, host: '127.0.0.1', strictPort: false },
  })
  const baseURL = server.resolvedUrls.local[0]

  const result = { scenario: path.relative(ROOT, scenarioPath), baseURL, checks: [], blocked: [] }
  const logLines = []
  try {
    for (const name of browsers) {
      const { checks, logs, blocked } = await runInBrowser(name, {
        playwright,
        scenario,
        baseURL,
        outDir,
      })
      result.checks.push(...checks)
      result.blocked.push(...blocked.map((url) => ({ browser: name, url })))
      logLines.push(...logs.map((line) => `[${name}] ${line}`))
    }
  } finally {
    // 止めるのは自分が起動した配信サーバーだけ
    await server.close()
  }

  const failed = result.checks.filter((entry) => !entry.ok)
  result.summary = { total: result.checks.length, failed: failed.length }
  await writeFile(path.join(outDir, 'result.json'), JSON.stringify(result, null, 2) + '\n')
  await writeFile(path.join(outDir, 'console.log'), logLines.join('\n') + '\n')
  console.log(`\n結果: ${result.summary.total - failed.length}/${result.summary.total} 件成功`)
  console.log(`出力先: ${path.relative(ROOT, outDir)}`)
  if (result.blocked.length > 0)
    console.log(`外部への接続を ${result.blocked.length} 件遮断しました（result.json 参照）`)
  process.exit(failed.length > 0 ? EXIT_FAILED : 0)
}

await main()
