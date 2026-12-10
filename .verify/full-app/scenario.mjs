// ステップ 1〜12 のまとめての動作確認: 4 種類の練習・結果・成績・設定・記録の削除・オフライン
import { writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect } from 'playwright/test'

const HERE = path.dirname(fileURLToPath(import.meta.url))

const PC = { C: 0, Cs: 1, D: 2, Ds: 3, E: 4, F: 5, Fs: 6, G: 7, Gs: 8, A: 9, As: 10, B: 11 }
function rawMidi(e) {
  const m = /^([A-G]s?)(\d)\.mp3$/.exec(e.sample ?? '')
  if (!m) throw new Error(`音源名を読めません: ${JSON.stringify(e)}`)
  const base = (Number(m[2]) + 1) * 12 + PC[m[1]]
  return base + 12 * Math.log2(e.playbackRate) + (e.detune ?? 0) / 100
}
function midiOf(e) {
  const raw = rawMidi(e)
  const r = Math.round(raw)
  if (Math.abs(raw - r) > 0.01) throw new Error(`音の高さが半音の整数になりません: ${raw}`)
  return r
}
function sampleOffset(e) {
  const m = /^([A-G]s?)(\d)\.mp3$/.exec(e.sample)
  return midiOf(e) - ((Number(m[2]) + 1) * 12 + PC[m[1]])
}

const INTERVAL_BY_SEMI = {
  1: '短 2 度',
  2: '長 2 度',
  3: '短 3 度',
  4: '長 3 度',
  5: '完全 4 度',
  6: '増 4 度',
  7: '完全 5 度',
  8: '短 6 度',
  9: '長 6 度',
  10: '短 7 度',
  11: '長 7 度',
  12: '完全 8 度',
}
const SOLFEGE = ['ド', 'ド#', 'レ', 'レ#', 'ミ', 'ファ', 'ファ#', 'ソ', 'ソ#', 'ラ', 'ラ#', 'シ']
const LETTER = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']
const CHORD_BY_SHAPE = {
  '4,7': 'メジャー（M）',
  '3,7': 'マイナー（m）',
  '3,6': 'ディミニッシュ（dim）',
  '4,8': 'オーギュメント（aug）',
  '5,7': 'サスフォー（sus4）',
}
const MELODY_MIDIS = [60, 62, 64, 65, 67, 69, 71, 72]
function melodyLabel(midi, letter = false) {
  const n = (letter ? LETTER : SOLFEGE)[midi % 12]
  return midi >= 72 ? `高い${n}` : n
}

export default async function scenario({
  page,
  context,
  check,
  screenshot,
  audioLog,
  clearAudioLog,
  browserName,
}) {
  const observed = []
  const note = (label, data) => observed.push({ label, ...data })
  const btn = (name) => page.getByRole('button', { name, exact: true })

  async function waitLog(n, timeout = 5000) {
    await expect.poll(async () => (await audioLog()).length, { timeout }).toBeGreaterThanOrEqual(n)
    await page.waitForTimeout(300)
    const log = await audioLog()
    expect(log.length).toBe(n)
    for (const e of log) expect(e.kind).toBe('buffer')
    return [...log].sort((a, b) => a.when - b.when)
  }
  async function startTraining(name) {
    await clearAudioLog()
    await expect(btn(name)).toBeEnabled({ timeout: 20000 })
    await btn(name).click()
    await expect(btn('もう一度聴く')).toBeVisible()
  }
  async function goHome() {
    await expect(page.getByRole('heading', { name: 'PitchTraining' })).toBeVisible()
  }
  const cardOf = (name) => page.locator('li').filter({ has: btn(name) })
  const byWhen = (log) => [...log].sort((x, y) => x.when - y.when)
  // 正解時の自動送り: 回答直後に鳴らし直した問題の音（questionSec 秒）が鳴り終わってから 1 秒後に次の問題が鳴る
  // t0 は回答のクリック直前の時刻．回答直後の再生ログを読み終えてから呼ぶ
  async function waitAutoAdvance(t0, questionSec, n, label) {
    const delayMs = questionSec * 1000 + 1000
    await clearAudioLog()
    const early = t0 + delayMs - 500 - Date.now()
    if (early > 0) await page.waitForTimeout(early)
    expect((await audioLog()).length, '自動送りが「問題の長さ＋1 秒」より早い').toBe(0)
    await expect(page.getByText('○ 正解')).toBeVisible()
    await expect
      .poll(async () => (await audioLog()).length, { timeout: delayMs + 3000 })
      .toBeGreaterThanOrEqual(n)
    const elapsed = Date.now() - t0
    note(`${label}-autoadvance`, { elapsedMs: elapsed, expectedMs: delayMs })
    expect(elapsed).toBeGreaterThanOrEqual(delayMs)
    expect(elapsed).toBeLessThan(delayMs + 1500)
    await page.waitForTimeout(300)
    const log = await audioLog()
    expect(log.length).toBe(n)
    await expect(page.getByText('○ 正解')).toBeHidden()
    return byWhen(log)
  }

  // ---------- ホーム ----------
  // 作られた AudioContext を記録する（中断からの作り直しの確認用．インスタンスは本物のまま）
  await context.addInitScript(() => {
    window.__ctxs = []
    if (!window.AudioContext) return
    window.AudioContext = new Proxy(window.AudioContext, {
      construct(target, args, newTarget) {
        const c = Reflect.construct(target, args, newTarget)
        window.__ctxs.push(c)
        return c
      },
    })
  })

  await check(
    'ホーム: 見出し・4 枚のカード・今日の回答数 0 問・成績/設定ボタンが出る',
    async () => {
      await page.goto('./')
      await goHome()
      for (const n of ['音程', '単音', '和音', 'メロディ']) {
        await expect(btn(n)).toBeEnabled({ timeout: 20000 })
        await expect(btn(`${n}の設定`)).toBeVisible()
      }
      await expect(page.getByText('今日の回答数')).toContainText('0 問')
      await expect(btn('成績')).toBeVisible()
      await expect(btn('設定')).toBeVisible()
      note('home-card-texts', { texts: await page.locator('li').allInnerTexts() })
    },
  )

  // ---------- 1 問も答えずに終了 → ホーム ----------
  await check('音程: 1 問も答えずに「終了」するとホームに直接戻る', async () => {
    await startTraining('音程')
    await waitLog(2)
    await btn('終了').click()
    await goHome()
  })

  // ---------- 音程 ----------
  let intervalWrong = null
  await check(
    '音程: 1 問目が上行の 2 音で鳴り，半音数が初期設定の音程・音域 C3〜C5 に収まる',
    async () => {
      await startTraining('音程')
      const log = await waitLog(2)
      const [a, b] = log.map(midiOf)
      note('interval-q1', {
        midis: [a, b],
        whens: log.map((e) => e.when),
        samples: log.map((e) => e.sample),
        rates: log.map((e) => e.playbackRate),
      })
      expect(b).toBeGreaterThan(a)
      expect(log[1].when - log[0].when).toBeCloseTo(1.0, 2)
      expect([2, 4, 5, 7, 12]).toContain(b - a)
      expect(a).toBeGreaterThanOrEqual(48)
      expect(b).toBeLessThanOrEqual(72)
      for (const e of log) expect(Math.abs(sampleOffset(e))).toBeLessThanOrEqual(1)
      // 選択肢は有効な 5 種類を狭い順
      const options = await page.locator('section').last().getByRole('button').allInnerTexts()
      note('interval-options', { options })
      expect(options.slice(0, 5)).toEqual([
        '長 2 度',
        '長 3 度',
        '完全 4 度',
        '完全 5 度',
        '完全 8 度',
      ])
      // 正解を押す → ○ 正解 → 問題の 2 音が鳴り直す → 鳴り終わり（2 秒）＋1 秒後に次の問題が鳴る
      const answer = INTERVAL_BY_SEMI[b - a]
      await clearAudioLog()
      const t0 = Date.now()
      await btn(answer).click()
      await expect(page.getByText('○ 正解')).toBeVisible()
      await expect(page.getByText(`正解: ${answer}`)).toBeVisible()
      await expect(page.getByText('正解 1 / 1')).toBeVisible()
      await screenshot('interval-correct')
      const replay = await waitLog(2)
      note('interval-replay-correct', {
        midis: replay.map(midiOf),
        whens: replay.map((e) => e.when),
      })
      expect(replay.map(midiOf)).toEqual([a, b])
      expect(replay[1].when - replay[0].when).toBeCloseTo(1.0, 2)
      const next = await waitAutoAdvance(t0, 2.0, 2, 'interval')
      const [c, d] = next.map(midiOf)
      // 同じ問題を続けない（同じ音程で同じ低い音）
      expect(!(d - c === b - a && c === a)).toBe(true)
    },
  )

  await check(
    '音程: 誤答すると × 不正解と正解名が出て，問題の音が鳴り直し，自動で次へ進まない',
    async () => {
      const log = (await audioLog()).slice().sort((x, y) => x.when - y.when)
      const [a, b] = log.map(midiOf)
      const correct = INTERVAL_BY_SEMI[b - a]
      const wrong = ['長 2 度', '長 3 度', '完全 4 度', '完全 5 度', '完全 8 度'].find(
        (x) => x !== correct,
      )
      intervalWrong = { correct, wrong, a, b }
      await clearAudioLog()
      await btn(wrong).click()
      await expect(page.getByText('× 不正解')).toBeVisible()
      await expect(page.getByText(`正解: ${correct}`)).toBeVisible()
      await expect(page.getByText('正解 1 / 2')).toBeVisible()
      // 不正解でも問題の 2 音が鳴り直す
      const replay = await waitLog(2)
      expect(replay.map(midiOf)).toEqual([a, b])
      // 正解時の自動送りの時間（3 秒）を過ぎても次へ進まない
      await page.waitForTimeout(3500)
      expect((await audioLog()).length).toBe(2)
      await expect(page.getByText('× 不正解')).toBeVisible()
      await expect(btn('次へ')).toBeVisible()
    },
  )

  await check(
    '音程: 回答後に選択肢をタップすると同じ 1 音目からその音程が鳴り，成績は変わらない',
    async () => {
      const { a } = intervalWrong
      await clearAudioLog()
      await btn('完全 8 度').click()
      const log = await waitLog(2)
      note('interval-compare', { midis: log.map(midiOf) })
      expect(log.map(midiOf)).toEqual([a, a + 12])
      await expect(page.getByText('正解 1 / 2')).toBeVisible()
    },
  )

  await check('音程: 「もう一度聴く」で問題の 2 音が同じ高さで鳴り直す', async () => {
    const { a, b } = intervalWrong
    await clearAudioLog()
    await btn('もう一度聴く').click()
    const log = await waitLog(2)
    expect(log.map(midiOf)).toEqual([a, b])
  })

  await check(
    '音程: 「次へ」→「終了」で結果画面（2 問・1 問・50%・間違えた問題）が出る',
    async () => {
      await clearAudioLog()
      await btn('次へ').click()
      await waitLog(2)
      await btn('終了').click()
      await expect(page.getByRole('heading', { name: '音程の結果' })).toBeVisible()
      await expect(page.locator('dl')).toContainText('2 問')
      await expect(page.locator('dl')).toContainText('1 問')
      await expect(page.locator('dl')).toContainText('50%')
      await expect(
        page.getByText(`${intervalWrong.correct} → ${intervalWrong.wrong}と回答`),
      ).toBeVisible()
    },
  )

  await check('結果画面: 「ホームへ」で今日の回答数 2 問・音程の直近 7 日 50% が出る', async () => {
    await btn('ホームへ').click()
    await goHome()
    await expect(page.getByText('今日の回答数')).toContainText('2 問')
    await expect(cardOf('音程')).toContainText('50%')
  })

  // ---------- 単音 ----------
  let noteQ = null
  await check(
    '単音: 基準音 C4 → 0.5 秒空けて白鍵の音（C4〜B4）が鳴る．正解すると ○ 正解・鳴り直し・3.5 秒後に次へ',
    async () => {
      await startTraining('単音')
      const log = await waitLog(2)
      const [ref, q] = log.map(midiOf)
      note('note-q1', { midis: [ref, q], whens: log.map((e) => e.when) })
      expect(ref).toBe(60)
      expect(log[1].when - log[0].when).toBeCloseTo(1.5, 2)
      expect(q).toBeGreaterThanOrEqual(60)
      expect(q).toBeLessThanOrEqual(71)
      expect([0, 2, 4, 5, 7, 9, 11]).toContain(q % 12)
      const options = await page.locator('section').last().getByRole('button').allInnerTexts()
      note('note-options', { options })
      expect(options.slice(0, 7)).toEqual(['ド', 'レ', 'ミ', 'ファ', 'ソ', 'ラ', 'シ'])
      await clearAudioLog()
      const t0 = Date.now()
      await btn(SOLFEGE[q % 12]).click()
      await expect(page.getByText('○ 正解')).toBeVisible()
      await expect(page.getByText(`正解: ${SOLFEGE[q % 12]}`)).toBeVisible()
      const replay = await waitLog(2)
      expect(replay.map(midiOf)).toEqual([60, q])
      expect(replay[1].when - replay[0].when).toBeCloseTo(1.5, 2)
      // 基準音あり: 問題の長さ 2.5 秒 ＋ 1 秒
      await waitAutoAdvance(t0, 2.5, 2, 'note')
    },
  )

  await check(
    '単音: 誤答後に別の音名をタップすると問題と同じオクターブのその音が 1 つ鳴る',
    async () => {
      const log = (await audioLog()).slice().sort((x, y) => x.when - y.when)
      const q = midiOf(log[1])
      const wrongPc = q % 12 === 0 ? 2 : 0
      noteQ = { q, wrong: SOLFEGE[wrongPc], correct: SOLFEGE[q % 12] }
      await clearAudioLog()
      await btn(noteQ.wrong).click()
      await expect(page.getByText('× 不正解')).toBeVisible()
      const replay = await waitLog(2)
      expect(replay.map(midiOf)).toEqual([60, q])
      await clearAudioLog()
      await btn('シ').click()
      const cmp = await waitLog(1)
      expect(midiOf(cmp[0])).toBe(q - (q % 12) + 11)
      await btn('終了').click()
      await expect(page.getByRole('heading', { name: '単音の結果' })).toBeVisible()
      await expect(page.getByText(`${noteQ.correct} → ${noteQ.wrong}と回答`)).toBeVisible()
      await btn('ホームへ').click()
      await goHome()
      await expect(page.getByText('今日の回答数')).toContainText('4 問')
    },
  )

  // ---------- 和音 ----------
  await check(
    '和音: 3 音が同時に鳴り，構成音が初期設定の 4 種類（基本形）のどれかに一致し，正解できる',
    async () => {
      await startTraining('和音')
      const log = await waitLog(3)
      const ms = log.map(midiOf).sort((x, y) => x - y)
      note('chord-q1', { midis: ms, whens: log.map((e) => e.when) })
      expect(new Set(log.map((e) => e.when)).size).toBe(1)
      const shape = `${ms[1] - ms[0]},${ms[2] - ms[0]}`
      expect(['4,7', '3,7', '3,6', '4,8']).toContain(shape)
      expect(ms[0]).toBeGreaterThanOrEqual(48)
      expect(ms[0]).toBeLessThanOrEqual(71)
      const options = await page.locator('section').last().getByRole('button').allInnerTexts()
      note('chord-options', { options })
      await clearAudioLog()
      const t0 = Date.now()
      await btn(CHORD_BY_SHAPE[shape]).click()
      await expect(page.getByText('○ 正解')).toBeVisible()
      const replay = await waitLog(3)
      expect(replay.map(midiOf).sort((x, y) => x - y)).toEqual(ms)
      expect(new Set(replay.map((e) => e.when)).size).toBe(1)
      await waitAutoAdvance(t0, 2.0, 3, 'chord')
    },
  )

  let chordWrong = null
  await check(
    '和音: 誤答 → 結果画面に「正解 → 回答と回答」，聴き比べは同じ根音で鳴る',
    async () => {
      const ms = (await audioLog()).map(midiOf).sort((x, y) => x - y)
      const shape = `${ms[1] - ms[0]},${ms[2] - ms[0]}`
      const correct = CHORD_BY_SHAPE[shape]
      const wrong = shape === '4,7' ? 'マイナー（m）' : 'メジャー（M）'
      await clearAudioLog()
      await btn(wrong).click()
      await expect(page.getByText('× 不正解')).toBeVisible()
      const replay = (await waitLog(3)).map(midiOf).sort((x, y) => x - y)
      expect(replay).toEqual(ms)
      await expect(page.getByText(`正解: ${correct}`)).toBeVisible()
      await clearAudioLog()
      await btn('オーギュメント（aug）').click()
      const cmp = (await waitLog(3)).map(midiOf).sort((x, y) => x - y)
      expect(cmp).toEqual([ms[0], ms[0] + 4, ms[0] + 8])
      chordWrong = { correct: correct.replace(/（.*）/, ''), wrong: wrong.replace(/（.*）/, '') }
      await btn('終了').click()
      await expect(page.getByRole('heading', { name: '和音の結果' })).toBeVisible()
      await expect(
        page.getByText(`${chordWrong.correct} → ${chordWrong.wrong}と回答`),
      ).toBeVisible()
      await btn('ホームへ').click()
      await goHome()
    },
  )

  // ---------- メロディ ----------
  await check(
    'メロディ: 3 音が 0.6 秒間隔で鳴り，白鍵 C4〜C5・3 度以内．1 音目が表示済みで残りを入力すると正解',
    async () => {
      await startTraining('メロディ')
      const log = await waitLog(3)
      const ms = log.map(midiOf)
      note('melody-q1', { midis: ms, whens: log.map((e) => e.when) })
      expect(log[1].when - log[0].when).toBeCloseTo(0.6, 2)
      expect(log[2].when - log[1].when).toBeCloseTo(0.6, 2)
      for (const m of ms) expect(MELODY_MIDIS).toContain(m)
      for (let i = 1; i < ms.length; i++) {
        expect(
          Math.abs(MELODY_MIDIS.indexOf(ms[i]) - MELODY_MIDIS.indexOf(ms[i - 1])),
        ).toBeLessThanOrEqual(2)
      }
      const slots = page.getByRole('list', { name: '入力した音' }).getByRole('listitem')
      await expect(slots).toHaveCount(3)
      await expect(slots.nth(0)).toHaveText(melodyLabel(ms[0]))
      await expect(slots.nth(1)).toHaveText('？')
      await expect(btn('1 つ消す')).toBeDisabled()
      await btn(melodyLabel(ms[1])).click()
      await expect(btn('1 つ消す')).toBeEnabled()
      await clearAudioLog()
      const t0 = Date.now()
      await btn(melodyLabel(ms[2])).click()
      await expect(page.getByText('○ 正解')).toBeVisible()
      await expect(
        page.getByText(`正解: ${ms.map((m) => melodyLabel(m)).join('・')}`),
      ).toBeVisible()
      await screenshot('melody-correct')
      const replay = await waitLog(3)
      expect(replay.map(midiOf)).toEqual(ms)
      expect(replay[1].when - replay[0].when).toBeCloseTo(0.6, 2)
      // 3 音 × 0.6 秒 ＋ 1 秒
      await waitAutoAdvance(t0, 1.8, 3, 'melody')
    },
  )

  let melodyWrong = null
  await check(
    'メロディ: 「1 つ消す」で直前の入力が取り消され，誤答で位置ごとの ○/× と結果画面の行が出る',
    async () => {
      const ms = (await audioLog())
        .slice()
        .sort((x, y) => x.when - y.when)
        .map(midiOf)
      const wrongMidi = ms[1] === 60 ? 62 : 60
      const slots = page.getByRole('list', { name: '入力した音' }).getByRole('listitem')
      await btn(melodyLabel(wrongMidi)).click()
      await expect(slots.nth(1)).toHaveText(melodyLabel(wrongMidi))
      await btn('1 つ消す').click()
      await expect(slots.nth(1)).toHaveText('？')
      await btn('1 つ消す').isDisabled()
      await btn(melodyLabel(wrongMidi)).click()
      await clearAudioLog()
      await btn(melodyLabel(ms[2])).click()
      await expect(page.getByText('× 不正解')).toBeVisible()
      const replay = await waitLog(3)
      expect(replay.map(midiOf)).toEqual(ms)
      await expect(slots.nth(0)).toHaveText(`○ ${melodyLabel(ms[0])}`)
      await expect(slots.nth(1)).toHaveText(`× ${melodyLabel(wrongMidi)}`)
      await expect(slots.nth(2)).toHaveText(`○ ${melodyLabel(ms[2])}`)
      await screenshot('melody-wrong')
      // 回答後の音名タップは 1 音だけ鳴る
      await clearAudioLog()
      await btn('高いド').click()
      const cmp = await waitLog(1)
      expect(midiOf(cmp[0])).toBe(72)
      melodyWrong = [ms[0], wrongMidi, ms[2]].map((m) => melodyLabel(m)).join('・')
      await btn('終了').click()
      await expect(page.getByRole('heading', { name: 'メロディの結果' })).toBeVisible()
      await expect(page.getByText(`3 音 → ${melodyWrong}と回答`)).toBeVisible()
    },
  )

  await check('結果画面: 「もう一度」で同じ練習が始まり音が鳴る', async () => {
    await clearAudioLog()
    await btn('もう一度').click()
    await expect(btn('もう一度聴く')).toBeVisible()
    await expect(page.getByRole('heading', { name: 'メロディ' })).toBeVisible()
    await waitLog(3)
    await btn('終了').click()
    await goHome()
    await expect(page.getByText('今日の回答数')).toContainText('8 問')
  })

  // ---------- 成績 ----------
  await check(
    '成績: タブで切り替え，回答した練習の累計・直近 7 日・問題の種類ごとの行が出る',
    async () => {
      await btn('成績').click()
      await expect(page.getByRole('heading', { name: '成績' })).toBeVisible()
      const panel = page.getByRole('tabpanel')
      await expect(page.getByRole('tab', { name: '音程' })).toHaveAttribute('aria-selected', 'true')
      await expect(panel).toContainText('累計')
      await expect(panel).toContainText('50%')
      await expect(panel).toContainText('2 問')
      await expect(panel).toContainText('問題の種類ごとの正答率')
      note('records-interval', { text: await panel.innerText() })
      await screenshot('records-interval')
      for (const t of ['単音', '和音', 'メロディ']) {
        await page.getByRole('tab', { name: t }).click()
        await expect(page.getByRole('tab', { name: t })).toHaveAttribute('aria-selected', 'true')
        await expect(panel).toContainText('累計')
        note(`records-${t}`, { text: await panel.innerText() })
      }
      await expect(panel).toContainText('3 音')
      await btn('戻る').click()
      await goHome()
    },
  )

  // ---------- 練習の設定（音程） ----------
  await check(
    '音程の設定: 出題する音程を 2 つまで外すと残りは外せない．下行・狭いに変えるとホームの要約が変わる',
    async () => {
      await btn('音程の設定').click()
      await expect(page.getByRole('heading', { name: '音程の設定' })).toBeVisible()
      for (const n of ['長 2 度', '長 3 度', '完全 4 度'])
        await page.getByRole('checkbox', { name: n }).uncheck()
      await expect(page.getByRole('checkbox', { name: '完全 5 度' })).toBeDisabled()
      await expect(page.getByRole('checkbox', { name: '完全 8 度' })).toBeDisabled()
      await expect(page.getByRole('checkbox', { name: '完全 5 度' })).toBeChecked()
      await page.getByRole('checkbox', { name: '下行' }).check()
      await page.getByRole('checkbox', { name: '上行' }).uncheck()
      await expect(page.getByRole('checkbox', { name: '下行' })).toBeDisabled()
      await page.getByRole('button', { name: /^狭い/ }).click()
      await expect(page.getByRole('button', { name: /^狭い/ })).toHaveAttribute(
        'aria-pressed',
        'true',
      )
      await screenshot('interval-settings')
      await btn('戻る').click()
      await goHome()
      await expect(cardOf('音程')).toContainText('2 種類・下行')
    },
  )

  await check(
    '音程の設定: 再読み込みしても設定が残り，出題が 2 択・下行・C4〜C5 になる',
    async () => {
      await page.reload()
      await goHome()
      await expect(cardOf('音程')).toContainText('2 種類・下行')
      for (let i = 0; i < 3; i++) {
        await startTraining('音程')
        const log = await waitLog(2)
        const [a, b] = log.map(midiOf)
        note(`interval-settings-q${i}`, { midis: [a, b] })
        expect(a).toBeGreaterThan(b)
        expect([7, 12]).toContain(a - b)
        expect(b).toBeGreaterThanOrEqual(60)
        expect(a).toBeLessThanOrEqual(72)
        const options = await page.locator('section').last().getByRole('button').allInnerTexts()
        expect(options.filter((o) => o !== '次へ')).toEqual(['完全 5 度', '完全 8 度'])
        await btn('終了').click()
        await goHome()
      }
    },
  )

  await check('音程の設定: 「初期設定に戻す」で 5 種類・上行・ふつうに戻る', async () => {
    await btn('音程の設定').click()
    await btn('初期設定に戻す').click()
    await expect(page.getByRole('checkbox', { name: '長 2 度' })).toBeChecked()
    await expect(page.getByRole('checkbox', { name: '上行' })).toBeChecked()
    await expect(page.getByRole('checkbox', { name: '下行' })).not.toBeChecked()
    await expect(page.getByRole('button', { name: /^ふつう/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    await btn('戻る').click()
    await goHome()
    await expect(cardOf('音程')).toContainText('5 種類・上行')
  })

  // ---------- 練習の設定（単音・和音・メロディ） ----------
  await check('単音の設定: 基準音なしにすると問題の音だけ 1 つ鳴る', async () => {
    await btn('単音の設定').click()
    await btn('なし').click()
    await btn('戻る').click()
    await goHome()
    await expect(cardOf('単音')).toContainText('基準音なし')
    await startTraining('単音')
    const log = await waitLog(1)
    note('note-noref', { midis: log.map(midiOf) })
    await btn('終了').click()
    await goHome()
  })

  await check('和音の設定: 分散だけにすると 0.4 秒間隔で低い音から鳴る', async () => {
    await btn('和音の設定').click()
    await expect(page.getByRole('heading', { name: '和音の設定' })).toBeVisible()
    await page.getByRole('checkbox', { name: '分散' }).check()
    await page.getByRole('checkbox', { name: '同時' }).uncheck()
    await screenshot('chord-settings')
    await btn('戻る').click()
    await goHome()
    await expect(cardOf('和音')).toContainText('分散')
    await startTraining('和音')
    const log = await waitLog(3)
    const ms = log.map(midiOf)
    note('chord-arpeggio', { midis: ms, whens: log.map((e) => e.when) })
    expect(log[1].when - log[0].when).toBeCloseTo(0.4, 2)
    expect(log[2].when - log[1].when).toBeCloseTo(0.4, 2)
    expect(ms[0]).toBeLessThan(ms[1])
    expect(ms[1]).toBeLessThan(ms[2])
    await btn('終了').click()
    await goHome()
  })

  await check(
    'メロディの設定: 5 音・最初の音を表示しない・はやいにすると 5 音が 0.4 秒間隔で鳴り，枠が全部「？」',
    async () => {
      await btn('メロディの設定').click()
      await btn('5 音').click()
      await btn('しない').click()
      await btn('はやい').click()
      await btn('戻る').click()
      await goHome()
      await expect(cardOf('メロディ')).toContainText('5 音・3 度まで')
      await startTraining('メロディ')
      const log = await waitLog(5)
      note('melody-5', { midis: log.map(midiOf), whens: log.map((e) => e.when) })
      expect(log[1].when - log[0].when).toBeCloseTo(0.4, 2)
      const slots = page.getByRole('list', { name: '入力した音' }).getByRole('listitem')
      await expect(slots).toHaveCount(5)
      for (let i = 0; i < 5; i++) await expect(slots.nth(i)).toHaveText('？')
      await btn('終了').click()
      await goHome()
    },
  )

  // ---------- アプリの設定 ----------
  await check(
    'アプリの設定: 版数が表示される．CDE にすると単音の選択肢・メロディのボタンが C D E 表記になる',
    async () => {
      await btn('設定').click()
      await expect(page.getByRole('heading', { name: 'アプリの設定' })).toBeVisible()
      note('version', { text: await page.locator('section').last().innerText() })
      await btn('CDE').click()
      await expect(btn('CDE')).toHaveAttribute('aria-pressed', 'true')
      await screenshot('app-settings')
      await btn('戻る').click()
      await goHome()
      await startTraining('単音')
      const options = await page.locator('section').last().getByRole('button').allInnerTexts()
      note('note-options-letter', { options })
      expect(options.slice(0, 7)).toEqual(['C', 'D', 'E', 'F', 'G', 'A', 'B'])
      await btn('終了').click()
      await goHome()
      await btn('単音の設定').click()
      await expect(page.getByRole('checkbox', { name: 'C#' })).toBeVisible()
      await btn('戻る').click()
      await startTraining('メロディ')
      await expect(btn('高いC')).toBeVisible()
      await btn('終了').click()
      await goHome()
    },
  )

  await check(
    'アプリの設定: 自動で次へをオフにすると正解しても（鳴り直しの後も）次に進まない（CDE 表記で回答）',
    async () => {
      await btn('設定').click()
      await btn('オフ').click()
      await expect(btn('オフ')).toHaveAttribute('aria-pressed', 'true')
      await btn('戻る').click()
      await goHome()
      await startTraining('単音')
      const log = await waitLog(1)
      const q = midiOf(log[0])
      await clearAudioLog()
      await btn(LETTER[q % 12]).click()
      await expect(page.getByText('○ 正解')).toBeVisible()
      await expect(page.getByText(`正解: ${LETTER[q % 12]}`)).toBeVisible()
      const replay = await waitLog(1)
      expect(midiOf(replay[0])).toBe(q)
      // 自動送りが有効なら 2 秒（1 秒＋1 秒）で進むところ，3 秒待っても進まない
      await page.waitForTimeout(3000)
      expect((await audioLog()).length).toBe(1)
      await expect(page.getByText('○ 正解')).toBeVisible()
      await btn('終了').click()
      await expect(page.getByRole('heading', { name: '単音の結果' })).toBeVisible()
      await expect(page.getByText('間違えた問題はありません')).toBeVisible()
      await btn('ホームへ').click()
      await goHome()
    },
  )

  await check('アプリの設定: CDE のとき成績画面の行も C D E 表記になる', async () => {
    await btn('成績').click()
    await page.getByRole('tab', { name: '単音' }).click()
    const text = await page.getByRole('tabpanel').innerText()
    note('records-note-letter', { text })
    expect(text).not.toMatch(/ド|レ|ミ|ファ|ソ|ラ|シ/)
    await btn('戻る').click()
    await goHome()
  })

  // ---------- 記録の削除 ----------
  await check(
    '記録の削除: 「やめる」では消えず，「削除する」で消え，ホームと成績に反映される',
    async () => {
      await btn('設定').click()
      await btn('すべての成績を削除').click()
      await expect(page.getByText('すべての成績を削除しますか？')).toBeVisible()
      await screenshot('delete-confirm')
      await btn('やめる').click()
      await btn('戻る').click()
      await goHome()
      await expect(page.getByText('今日の回答数')).not.toContainText(' 0 問')
      await btn('設定').click()
      await btn('すべての成績を削除').click()
      await btn('削除する').click()
      await expect(page.getByText('すべての成績を削除しました')).toBeVisible()
      await btn('戻る').click()
      await goHome()
      await expect(page.getByText('今日の回答数')).toContainText('0 問')
      await btn('成績').click()
      for (const t of ['音程', '単音', '和音', 'メロディ']) {
        await page.getByRole('tab', { name: t }).click()
        await expect(page.getByText('まだ記録がありません')).toBeVisible()
      }
      await btn('戻る').click()
      await goHome()
    },
  )

  // ---------- 画面のロック・アプリの切り替え後の音声の作り直し ----------
  // visibilityState を hidden に差し替えて visibilitychange を発火し，visible に戻す
  async function simulateHidden() {
    await page.evaluate(() => {
      Object.defineProperty(document, 'visibilityState', {
        configurable: true,
        get: () => 'hidden',
      })
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => true })
      document.dispatchEvent(new Event('visibilitychange'))
      delete document.visibilityState
      delete document.hidden
      document.dispatchEvent(new Event('visibilitychange'))
    })
    expect(await page.evaluate(() => document.visibilityState)).toBe('visible')
  }
  const ctxInfo = () =>
    page.evaluate(() => ({
      created: window.__ctxs.length,
      states: window.__ctxs.map((c) => c.state),
    }))
  const notice = () => btn('タップして音を有効にする')
  let interrupted = null

  await check(
    '中断: 練習中に hidden → visible の後「もう一度聴く」を押すと「タップして音を有効にする」が出て，音は鳴らない',
    async () => {
      // 設定は自動で次へオフ・CDE・単音は基準音なし
      await startTraining('単音')
      const log = await waitLog(1)
      const q = midiOf(log[0])
      interrupted = { q, before: await ctxInfo(), questionWhen: log[0].when }
      await simulateHidden()
      await clearAudioLog()
      await btn('もう一度聴く').click()
      await expect(notice()).toBeVisible()
      await expect(page.getByText('音を再生できませんでした')).toBeVisible()
      await page.waitForTimeout(300)
      expect((await audioLog()).length).toBe(0)
    },
  )

  await check(
    '中断: 「タップして音を有効にする」を押すと AudioContext が作り直され，問題の音が再生ログに記録される',
    async () => {
      await clearAudioLog()
      await notice().click()
      const log = await waitLog(1)
      expect(midiOf(log[0])).toBe(interrupted.q)
      await expect(notice()).toBeHidden()
      const after = await ctxInfo()
      note('interrupt-ctx', { before: interrupted.before, after, replayWhen: log[0].when })
      expect(after.created).toBe(interrupted.before.created + 1)
      expect(after.states.at(-1)).toBe('running')
      await expect.poll(async () => (await ctxInfo()).states.at(-2)).toBe('closed')
      // もう一度聴くも，案内なしで鳴る
      await clearAudioLog()
      await btn('もう一度聴く').click()
      const again = await waitLog(1)
      expect(midiOf(again[0])).toBe(interrupted.q)
      await expect(notice()).toBeHidden()
    },
  )

  await check(
    '中断: 中断後に回答すると記録・正誤表示はされ，案内が出る．案内を押すと問題の音が鳴る',
    async () => {
      await simulateHidden()
      await clearAudioLog()
      await btn(LETTER[interrupted.q % 12]).click()
      await expect(page.getByText('○ 正解')).toBeVisible()
      await expect(notice()).toBeVisible()
      await page.waitForTimeout(300)
      expect((await audioLog()).length).toBe(0)
      await notice().click()
      const log = await waitLog(1)
      expect(midiOf(log[0])).toBe(interrupted.q)
      await btn('終了').click()
      await expect(page.getByRole('heading', { name: '単音の結果' })).toBeVisible()
      await expect(page.locator('dl')).toContainText('1 問')
    },
  )

  await check('中断: 結果画面で中断 →「もう一度」で案内なしに音が鳴る', async () => {
    await simulateHidden()
    await clearAudioLog()
    const before = await ctxInfo()
    await btn('もう一度').click()
    await expect(btn('もう一度聴く')).toBeVisible()
    await waitLog(1)
    await expect(notice()).toBeHidden()
    expect((await ctxInfo()).created).toBe(before.created + 1)
    await btn('終了').click()
    await goHome()
  })

  await check(
    '中断: ホームで中断 → カードから開始すると案内なしに音が鳴る（2 回続けて中断しても）',
    async () => {
      await simulateHidden()
      await simulateHidden()
      const before = await ctxInfo()
      await startTraining('和音')
      const log = await waitLog(3)
      expect(log.every((e) => e.sample)).toBe(true)
      await expect(notice()).toBeHidden()
      const after = await ctxInfo()
      note('interrupt-home-ctx', { before, after })
      expect(after.created).toBe(before.created + 1)
      await btn('終了').click()
      await goHome()
    },
  )

  await check('中断: 中断していなければ AudioContext は作り直されない', async () => {
    const before = await ctxInfo()
    await startTraining('和音')
    await waitLog(3)
    await btn('終了').click()
    await goHome()
    expect((await ctxInfo()).created).toBe(before.created)
  })

  await check(
    "中断: AudioContext が 'interrupted' になった（statechange）後も，案内 → タップで鳴る",
    async () => {
      await startTraining('単音')
      const log = await waitLog(1)
      const q = midiOf(log[0])
      await page.evaluate(() => {
        const c = window.__ctxs.at(-1)
        Object.defineProperty(c, 'state', { configurable: true, get: () => 'interrupted' })
        c.dispatchEvent(new Event('statechange'))
        delete c.state
      })
      await clearAudioLog()
      await btn('もう一度聴く').click()
      await expect(notice()).toBeVisible()
      await notice().click()
      const replay = await waitLog(1)
      expect(midiOf(replay[0])).toBe(q)
      await expect(notice()).toBeHidden()
      await btn('終了').click()
      await goHome()
    },
  )

  // ---------- オフライン ----------
  await check(
    'オフライン: Service Worker 登録後にオフラインで再読み込みしても練習が始まり音が鳴る',
    async () => {
      await page.evaluate(() => navigator.serviceWorker.ready)
      const cached = await page.evaluate(async () => {
        const out = []
        for (const k of await caches.keys()) {
          const c = await caches.open(k)
          out.push(...(await c.keys()).map((r) => r.url).filter((u) => u.includes('samples')))
        }
        return out.length
      })
      note('cached-samples', { count: cached })
      await context.setOffline(true)
      try {
        await page.reload()
        await goHome()
        await startTraining('和音')
        const log = await waitLog(3)
        expect(log.every((e) => e.sample)).toBe(true)
        await btn('終了').click()
        await goHome()
      } finally {
        await context.setOffline(false)
      }
    },
  )

  // ---------- 画面幅 ----------
  await check('表示: 狭い画面（320px）でホームと練習画面が横にはみ出さない', async () => {
    await page.setViewportSize({ width: 320, height: 568 })
    await goHome()
    let sw = await page.evaluate(() => document.documentElement.scrollWidth)
    expect(sw).toBeLessThanOrEqual(320)
    await screenshot('home-320')
    await startTraining('和音')
    sw = await page.evaluate(() => document.documentElement.scrollWidth)
    await screenshot('chord-320')
    expect(sw).toBeLessThanOrEqual(320)
    await btn('終了').click()
    await btn('成績').click()
    await screenshot('records-320')
    await btn('戻る').click()
  })

  await writeFile(
    path.join(HERE, `observed-${browserName}.json`),
    JSON.stringify(observed, null, 2),
  )
}
