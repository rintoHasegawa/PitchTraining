import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'

import type { MelodySettings } from '../../../quiz/melody/settings.ts'
import { createSeededRandom } from '../../../quiz/music/random.ts'
import {
  lastPlayedNotes,
  playedNotes,
  resetAudioMock,
} from '../../../test/homePracticeAudioMock.ts'
import { MelodyPracticeScreen } from './MelodyPracticeScreen.tsx'

// jsdom には Web Audio API が無いため，音層だけを差し替える（鳴らした音を記録する）
vi.mock('../../../audio/player.ts', () => import('../../../test/homePracticeAudioMock.ts'))

// SPEC_02「メロディの聴き取り」: C4〜C5 の白鍵 8 音
const NAME_BY_MIDI: Readonly<Record<number, string>> = {
  60: 'ド',
  62: 'レ',
  64: 'ミ',
  65: 'ファ',
  67: 'ソ',
  69: 'ラ',
  71: 'シ',
  72: '高いド',
}
const NOTE_NAMES = Object.values(NAME_BY_MIDI)

const SETTINGS: MelodySettings = {
  length: 3,
  leapLimit: 'third',
  tempo: 'normal',
  isFirstNoteShown: true,
  scale: 'major',
  keyMode: 'fixed',
  range: 'oneOctave',
}

type RenderOptions = {
  readonly settings?: MelodySettings
  readonly autoAdvance?: boolean
  readonly hasSaveError?: boolean
}

function renderMelody({
  settings = SETTINGS,
  autoAdvance = false,
  hasSaveError = false,
}: RenderOptions = {}) {
  const onAnswered = vi.fn()
  const onExit = vi.fn()
  render(
    <MelodyPracticeScreen
      settings={settings}
      notation="solfege"
      autoAdvance={autoAdvance}
      random={createSeededRandom(7)}
      hasSaveError={hasSaveError}
      onAnswered={onAnswered}
      onExit={onExit}
    />,
  )
  return { onAnswered, onExit }
}

/** 最後に鳴った音の並びの音名（問題の音を鳴らした直後に呼ぶ） */
function questionNames(): string[] {
  const notes = lastPlayedNotes()
  if (notes === undefined) throw new Error('音が鳴っていません')
  return notes.map((note) => {
    const name = NAME_BY_MIDI[note.midi]
    if (name === undefined) throw new Error(`メロディで使わない音です: ${note.midi}`)
    return name
  })
}

function otherName(name: string): string {
  const other = NOTE_NAMES.find((candidate) => candidate !== name)
  if (other === undefined) throw new Error('別の音がありません')
  return other
}

type User = ReturnType<typeof userEvent.setup>

/** 音名ボタンを渡した順にタップする */
async function tapNotes(user: User, names: readonly string[]): Promise<void> {
  for (const name of names) {
    await user.click(screen.getByRole('button', { name }))
  }
}

/** 表示済みの 1 音目に続けて残りの音を正しく入力し，回答を確定させる．問題の音名の並びを返す */
async function answerCorrectly(user: User): Promise<string[]> {
  const names = questionNames()
  await tapNotes(user, names.slice(1))
  return names
}

/** 入力した音の表示（位置ごとの文字列） */
function slotTexts(): string[] {
  const list = screen.getByRole('list', { name: '入力した音' })
  return within(list)
    .getAllByRole('listitem')
    .map((item) => item.textContent ?? '')
}

/**
 * 自動送りの時間を進めるために偽の時計を使う．
 * React Testing Library は操作の後に setTimeout(0) を待ち，偽の時計は `jest` があるときだけ自分で進める．
 * Vitest には `jest` が無いため，同じ名前で時計を進める関数を渡す（渡さないと操作の後で止まる）
 */
function setupWithFakeTimers() {
  vi.useFakeTimers()
  vi.stubGlobal('jest', { advanceTimersByTime: (ms: number) => vi.advanceTimersByTime(ms) })
  return userEvent.setup({ advanceTimers: (ms) => vi.advanceTimersByTime(ms) })
}

beforeEach(() => {
  resetAudioMock()
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('MelodyPracticeScreen', () => {
  describe('画面の要素', () => {
    test('上部に「終了」・練習名・正答数／回答数を表示する', () => {
      renderMelody()
      expect(screen.getByRole('button', { name: '終了' })).toBeInTheDocument()
      expect(screen.getByRole('heading', { name: 'メロディ' })).toBeInTheDocument()
      expect(screen.getByText('正解 0 / 0')).toBeInTheDocument()
    })

    test('1 オクターブ分（ド〜高いド）の音名ボタンを低い順に並べる', () => {
      renderMelody()
      const names = screen
        .getAllByRole('button')
        .map((button) => button.textContent ?? '')
        .filter((name) => NOTE_NAMES.includes(name))
      expect(names).toEqual(['ド', 'レ', 'ミ', 'ファ', 'ソ', 'ラ', 'シ', '高いド'])
    })

    test('「終了」で練習を終える', async () => {
      const user = userEvent.setup()
      const { onExit } = renderMelody()
      await user.click(screen.getByRole('button', { name: '終了' }))
      expect(onExit).toHaveBeenCalled()
    })
  })

  describe('音', () => {
    test('画面を開くと問題のメロディが自動で鳴る', () => {
      renderMelody()
      expect(playedNotes()).toHaveLength(1)
      expect(playedNotes()[0]).toHaveLength(3)
    })

    test('「もう一度聴く」で同じメロディがもう一度鳴る', async () => {
      const user = userEvent.setup()
      renderMelody()
      const question = playedNotes()[0]
      await user.click(screen.getByRole('button', { name: 'もう一度聴く' }))
      expect(playedNotes()).toHaveLength(2)
      expect(lastPlayedNotes()).toEqual(question)
    })

    test('入力中の音名ボタンのタップでは音を鳴らさず入力だけする', async () => {
      const user = userEvent.setup()
      renderMelody()
      await user.click(screen.getByRole('button', { name: 'ミ' }))
      expect(playedNotes()).toHaveLength(1)
    })
  })

  describe('最初の音の表示', () => {
    test('最初の音を表示する設定では，1 音目を入力済みとして表示し，残りは「？」にする', () => {
      renderMelody()
      const [first] = questionNames()
      expect(slotTexts()).toEqual([first, '？', '？'])
    })

    test('最初の音を表示しない設定では，すべて「？」にする', () => {
      renderMelody({ settings: { ...SETTINGS, isFirstNoteShown: false } })
      expect(slotTexts()).toEqual(['？', '？', '？'])
    })

    test('入力欄の数は音の数の設定と同じ', () => {
      renderMelody({ settings: { ...SETTINGS, length: 8 } })
      expect(slotTexts()).toHaveLength(8)
    })
  })

  describe('入力', () => {
    test('音名ボタンをタップした順に入力欄へ並ぶ', async () => {
      const user = userEvent.setup()
      renderMelody({ settings: { ...SETTINGS, length: 4 } })
      const [first] = questionNames()
      await user.click(screen.getByRole('button', { name: 'ソ' }))
      await user.click(screen.getByRole('button', { name: '高いド' }))
      expect(slotTexts()).toEqual([first, 'ソ', '高いド', '？'])
    })

    test('「1 つ消す」で直前の入力を取り消す', async () => {
      const user = userEvent.setup()
      renderMelody({ settings: { ...SETTINGS, length: 4 } })
      const [first] = questionNames()
      await user.click(screen.getByRole('button', { name: 'ソ' }))
      await user.click(screen.getByRole('button', { name: 'ラ' }))
      await user.click(screen.getByRole('button', { name: '1 つ消す' }))
      expect(slotTexts()).toEqual([first, 'ソ', '？', '？'])
    })

    test('表示した最初の音は「1 つ消す」で消せない', () => {
      renderMelody()
      expect(screen.getByRole('button', { name: '1 つ消す' })).toBeDisabled()
    })

    test('最初の音を表示しない設定では，何も入力していないとき「1 つ消す」を押せない', () => {
      renderMelody({ settings: { ...SETTINGS, isFirstNoteShown: false } })
      expect(screen.getByRole('button', { name: '1 つ消す' })).toBeDisabled()
    })

    test('入力すると「1 つ消す」を押せるようになる', async () => {
      const user = userEvent.setup()
      renderMelody()
      await user.click(screen.getByRole('button', { name: 'レ' }))
      expect(screen.getByRole('button', { name: '1 つ消す' })).toBeEnabled()
    })

    test('全部入力するまでは回答が確定しない', async () => {
      const user = userEvent.setup()
      renderMelody()
      await user.click(screen.getByRole('button', { name: 'レ' }))
      expect(screen.getByRole('status')).toBeEmptyDOMElement()
      expect(screen.getByText('正解 0 / 0')).toBeInTheDocument()
    })

    test('最初の音を表示しない設定では，1 音目から入力する', async () => {
      const user = userEvent.setup()
      renderMelody({ settings: { ...SETTINGS, isFirstNoteShown: false } })
      await user.click(screen.getByRole('button', { name: 'ファ' }))
      expect(slotTexts()).toEqual(['ファ', '？', '？'])
    })
  })

  describe('回答の確定と正誤', () => {
    test('全部正しく入力すると，その時点で「○ 正解」になり正答数が増える', async () => {
      const user = userEvent.setup()
      renderMelody()
      await answerCorrectly(user)
      expect(screen.getByRole('status')).toHaveTextContent('○ 正解')
      expect(screen.getByText('正解 1 / 1')).toBeInTheDocument()
    })

    test.each([
      { label: '正解', isCorrect: true },
      { label: '不正解', isCorrect: false },
    ])('回答した直後に問題のメロディをもう一度鳴らす（$label）', async ({ isCorrect }) => {
      const user = userEvent.setup()
      renderMelody()
      const questionNotes = lastPlayedNotes()
      const names = questionNames()
      await tapNotes(user, [names[1], isCorrect ? names[2] : otherName(names[2])])
      expect(lastPlayedNotes()).toEqual(questionNotes)
    })

    test('全部合っていれば，すべての位置に「○」を付ける', async () => {
      const user = userEvent.setup()
      renderMelody()
      const names = await answerCorrectly(user)
      expect(slotTexts()).toEqual(names.map((name) => `○ ${name}`))
    })

    test('1 つでも違えば「× 不正解」になり，回答数だけが増える', async () => {
      const user = userEvent.setup()
      renderMelody()
      const names = questionNames()
      await tapNotes(user, [names[1], otherName(names[2])])
      expect(screen.getByRole('status')).toHaveTextContent('× 不正解')
      expect(screen.getByText('正解 0 / 1')).toBeInTheDocument()
    })

    test('不正解のときは位置ごとの正誤（○・×）を表示する', async () => {
      const user = userEvent.setup()
      renderMelody()
      const names = questionNames()
      const wrong = otherName(names[1])
      await tapNotes(user, [wrong, names[2]])
      expect(slotTexts()).toEqual([`○ ${names[0]}`, `× ${wrong}`, `○ ${names[2]}`])
    })

    test('回答後は正解の並びを表示する', async () => {
      const user = userEvent.setup()
      renderMelody()
      const names = questionNames()
      await tapNotes(user, [otherName(names[1]), names[2]])
      expect(screen.getByRole('status')).toHaveTextContent(`正解: ${names.join('・')}`)
    })

    test('回答後は「1 つ消す」の代わりに「次へ」を出す', async () => {
      const user = userEvent.setup()
      renderMelody()
      await answerCorrectly(user)
      expect(screen.queryByRole('button', { name: '1 つ消す' })).not.toBeInTheDocument()
      expect(screen.getByRole('button', { name: '次へ' })).toBeInTheDocument()
    })

    test('回答した結果を，入力した音の並びとともに記録に渡す', async () => {
      const user = userEvent.setup()
      const { onAnswered } = renderMelody()
      await answerCorrectly(user)
      expect(onAnswered).toHaveBeenCalledWith(
        expect.objectContaining({ questionKey: 'len3', correct: true }),
      )
    })
  })

  describe('回答後の操作', () => {
    test('回答後に音名ボタンをタップすると，その音が鳴る', async () => {
      const user = userEvent.setup()
      renderMelody()
      await answerCorrectly(user)
      await user.click(screen.getByRole('button', { name: '高いド' }))
      expect(lastPlayedNotes()?.map((note) => note.midi)).toEqual([72])
    })

    test('回答後の音名ボタンのタップでは入力・正誤・正答数が変わらない', async () => {
      const user = userEvent.setup()
      renderMelody()
      const names = questionNames()
      await tapNotes(user, [names[1], otherName(names[2])])
      const slotsAfterAnswer = slotTexts()
      await user.click(screen.getByRole('button', { name: names[2] }))
      expect(slotTexts()).toEqual(slotsAfterAnswer)
      expect(screen.getByRole('status')).toHaveTextContent('× 不正解')
      expect(screen.getByText('正解 0 / 1')).toBeInTheDocument()
    })

    test('「次へ」で次のメロディが鳴り，入力欄が最初の音だけの状態に戻る', async () => {
      const user = userEvent.setup()
      renderMelody()
      const names = await answerCorrectly(user)
      await user.click(screen.getByRole('button', { name: '次へ' }))
      const nextNames = questionNames()
      expect(nextNames).not.toEqual(names)
      expect(slotTexts()).toEqual([nextNames[0], '？', '？'])
      expect(screen.getByRole('status')).toBeEmptyDOMElement()
      expect(screen.getByText('正解 1 / 1')).toBeInTheDocument()
    })
  })

  describe('正解時の自動送り', () => {
    test('自動送りと「次へ」が重なっても，最後に鳴る音は画面の問題の音になる', async () => {
      const user = setupWithFakeTimers()
      renderMelody({ autoAdvance: true })
      const questionNotes = lastPlayedNotes() ?? []
      const delayMs =
        Math.max(...questionNotes.map((note) => note.startSec + note.durationSec)) * 1000 + 1000
      await answerCorrectly(user)
      // 自動送りの時間が来た直後，画面が切り替わる前に「次へ」が押された状況を作る
      // （act で包まないことで，再描画の前の画面に残っている「次へ」を押せる）
      vi.advanceTimersByTime(delayMs)
      await user.click(screen.getByRole('button', { name: '次へ' }))
      // 保留中の再描画は本物の時計で動くので，本物の時計に戻して次の問題の表示を待つ
      vi.useRealTimers()
      await waitFor(() => expect(screen.getByRole('status')).toBeEmptyDOMElement())

      const heardNotes = lastPlayedNotes()
      await userEvent.setup().click(screen.getByRole('button', { name: 'もう一度聴く' }))
      expect(lastPlayedNotes()).toEqual(heardNotes)
    })
  })

  describe('音階・調・音域', () => {
    const NON_NOTE_BUTTONS = ['終了', 'もう一度聴く', '1 つ消す', '次へ']

    /** 音名ボタンの文字（画面の並び順） */
    function noteButtonNames(): string[] {
      return screen
        .getAllByRole('button')
        .map((button) => button.textContent ?? '')
        .filter((name) => !NON_NOTE_BUTTONS.includes(name))
    }

    test('長音階では調を表示する（C のみなら「調: ド長調」）', () => {
      renderMelody()
      expect(screen.getByText('調: ド長調')).toBeInTheDocument()
    })

    test('短音階では調を表示する（C のみなら「調: ド短調」）', () => {
      renderMelody({ settings: { ...SETTINGS, scale: 'minor' } })
      expect(screen.getByText('調: ド短調')).toBeInTheDocument()
    })

    test('半音階では調を表示しない', () => {
      renderMelody({ settings: { ...SETTINGS, scale: 'chromatic', keyMode: 'random' } })
      expect(screen.queryByText(/^調:/)).not.toBeInTheDocument()
    })

    test('半音階・1 オクターブでは，ド〜高いドの 13 音のボタンを低い順に並べる', () => {
      renderMelody({ settings: { ...SETTINGS, scale: 'chromatic' } })
      expect(noteButtonNames()).toEqual([
        'ド',
        'ド#',
        'レ',
        'レ#',
        'ミ',
        'ファ',
        'ファ#',
        'ソ',
        'ソ#',
        'ラ',
        'ラ#',
        'シ',
        '高いド',
      ])
    })

    test('長音階・2 オクターブでは，低いド〜高いドの 15 音のボタンを低い順に並べる', () => {
      renderMelody({ settings: { ...SETTINGS, range: 'twoOctaves' } })
      expect(noteButtonNames()).toEqual([
        '低いド',
        '低いレ',
        '低いミ',
        '低いファ',
        '低いソ',
        '低いラ',
        '低いシ',
        'ド',
        'レ',
        'ミ',
        'ファ',
        'ソ',
        'ラ',
        'シ',
        '高いド',
      ])
    })

    test('短音階（C のみ）・1 オクターブでは，ハ短調の 8 音のボタンを並べる', () => {
      renderMelody({ settings: { ...SETTINGS, scale: 'minor' } })
      expect(noteButtonNames()).toEqual(['ド', 'レ', 'レ#', 'ファ', 'ソ', 'ソ#', 'ラ#', '高いド'])
    })

    test('調がランダムなら，ボタンは表示した調の主音から始まり，1 オクターブ上の主音で終わる', () => {
      renderMelody({ settings: { ...SETTINGS, keyMode: 'random' } })
      const keyText = screen.getByText(/^調: .+長調$/).textContent ?? ''
      const tonic = keyText.replace(/^調: /, '').replace(/長調$/, '')
      const names = noteButtonNames()
      expect(names).toHaveLength(8)
      expect(names[0]).toBe(tonic)
      expect(names.at(-1)).toBe(`高い${tonic}`)
    })

    test('主和音のある問題（ハ短調）では，画面を開くと主和音（ド・レ#・ソ）を鳴らしてからメロディを鳴らす', () => {
      renderMelody({ settings: { ...SETTINGS, scale: 'minor' } })
      const notes = lastPlayedNotes() ?? []
      expect(notes).toHaveLength(6)
      expect(notes.slice(0, 3).map((note) => note.midi)).toEqual([60, 63, 67])
      expect(notes.slice(0, 3).every((note) => note.startSec === 0)).toBe(true)
      expect(notes.slice(3).every((note) => note.startSec >= 1.5)).toBe(true)
    })

    test('主和音のある問題で「もう一度聴く」を押すと，主和音を含めて同じ音が鳴る', async () => {
      const user = userEvent.setup()
      renderMelody({ settings: { ...SETTINGS, scale: 'minor' } })
      const question = lastPlayedNotes()
      await user.click(screen.getByRole('button', { name: 'もう一度聴く' }))
      expect(playedNotes()).toHaveLength(2)
      expect(lastPlayedNotes()).toEqual(question)
      expect(
        lastPlayedNotes()
          ?.slice(0, 3)
          .map((note) => note.midi),
      ).toEqual([60, 63, 67])
    })
    test('主和音のある問題では，回答した直後にも主和音を含めて問題の音を鳴らす', async () => {
      const user = userEvent.setup()
      renderMelody({ settings: { ...SETTINGS, scale: 'minor' } })
      const question = lastPlayedNotes()
      await user.click(screen.getByRole('button', { name: 'ド' }))
      await user.click(screen.getByRole('button', { name: 'ド' }))
      expect(screen.getByRole('status')).not.toBeEmptyDOMElement()
      expect(lastPlayedNotes()).toEqual(question)
    })
  })

  describe('エラーの表示', () => {
    test('記録を保存できなかったときは上部に知らせる', () => {
      renderMelody({ hasSaveError: true })
      expect(screen.getByRole('alert')).toHaveTextContent('記録を保存できませんでした')
    })
  })
})
