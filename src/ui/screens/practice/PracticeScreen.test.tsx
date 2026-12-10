import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'

import { createSeededRandom } from '../../../quiz/music/random.ts'
import type { NoteSettings } from '../../../quiz/note/settings.ts'
import {
  lastPlayedNotes,
  playedNotes,
  resetAudioMock,
  setAudioRunning,
} from '../../../test/homePracticeAudioMock.ts'
import { createNotePractice } from './notePractice.ts'
import { PracticeScreen } from './PracticeScreen.tsx'

// jsdom には Web Audio API が無いため，音層だけを差し替える（鳴らした音を記録する）
vi.mock('../../../audio/player.ts', () => import('../../../test/homePracticeAudioMock.ts'))

const SOLFEGE_BY_SEMITONE: Readonly<Record<number, string>> = {
  0: 'ド',
  2: 'レ',
  4: 'ミ',
  5: 'ファ',
  7: 'ソ',
  9: 'ラ',
  11: 'シ',
}
const WHITE_KEY_NAMES = ['ド', 'レ', 'ミ', 'ファ', 'ソ', 'ラ', 'シ']

// 基準音なしにして，鳴った音が問題の音だけになるようにする
const WHITE_KEY_SETTINGS: NoteSettings = {
  pitchClasses: ['C', 'D', 'E', 'F', 'G', 'A', 'B'],
  hasReference: false,
  range: 'narrow',
}

type RenderOptions = {
  readonly settings?: NoteSettings
  readonly isAutoAdvance?: boolean
  readonly hasSaveError?: boolean
  readonly seed?: number
}

function renderPractice({
  settings = WHITE_KEY_SETTINGS,
  isAutoAdvance = true,
  hasSaveError = false,
  seed = 1,
}: RenderOptions = {}) {
  const onAnswered = vi.fn()
  const onExit = vi.fn()
  render(
    <PracticeScreen
      title="単音"
      definition={createNotePractice(settings, createSeededRandom(seed), 'solfege')}
      isAutoAdvance={isAutoAdvance}
      hasSaveError={hasSaveError}
      onAnswered={onAnswered}
      onExit={onExit}
    />,
  )
  return { onAnswered, onExit }
}

/** 問題として鳴った音（最後に鳴った音）の音名 */
function playedNoteName(notes: readonly { readonly midi: number }[] | undefined): string {
  const midi = notes?.at(-1)?.midi
  if (midi === undefined) throw new Error('音が鳴っていません')
  const name = SOLFEGE_BY_SEMITONE[midi % 12]
  if (name === undefined) throw new Error(`白鍵以外の音です: ${midi}`)
  return name
}

function wrongNameFor(correctName: string): string {
  const wrong = WHITE_KEY_NAMES.find((name) => name !== correctName)
  if (wrong === undefined) throw new Error('誤答の候補がありません')
  return wrong
}

/** 選択肢のボタンの名前（画面に並んだ順） */
function optionNames(): string[] {
  const controls = new Set(['終了', 'もう一度聴く', '次へ', 'タップして音を有効にする'])
  return screen
    .getAllByRole('button')
    .map((button) => button.textContent ?? '')
    .filter((name) => !controls.has(name))
}

/**
 * 自動送りの 1 秒を進めるために偽の時計を使う．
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

describe('PracticeScreen', () => {
  describe('画面の要素', () => {
    test('上部に練習名・「終了」・正答数／回答数を表示する', () => {
      renderPractice()
      expect(screen.getByRole('heading', { name: '単音' })).toBeInTheDocument()
      expect(screen.getByRole('button', { name: '終了' })).toBeInTheDocument()
      expect(screen.getByText('正解 0 / 0')).toBeInTheDocument()
    })

    test('回答前は「次へ」も正誤も表示しない', () => {
      renderPractice()
      expect(screen.queryByRole('button', { name: '次へ' })).not.toBeInTheDocument()
      expect(screen.getByRole('status')).toBeEmptyDOMElement()
    })

    test('「終了」で練習を終える', async () => {
      const user = userEvent.setup()
      const { onExit } = renderPractice()
      await user.click(screen.getByRole('button', { name: '終了' }))
      expect(onExit).toHaveBeenCalled()
    })
  })

  describe('音', () => {
    test('画面を開くと 1 問目の音が自動で鳴る', () => {
      renderPractice()
      expect(playedNotes()).toHaveLength(1)
    })

    test('「もう一度聴く」で同じ問題の音がもう一度鳴る', async () => {
      const user = userEvent.setup()
      renderPractice()
      await user.click(screen.getByRole('button', { name: 'もう一度聴く' }))
      await user.click(screen.getByRole('button', { name: 'もう一度聴く' }))
      expect(playedNotes()).toHaveLength(3)
      expect(playedNotes()[1]).toEqual(playedNotes()[0])
      expect(playedNotes()[2]).toEqual(playedNotes()[0])
    })

    test('「もう一度聴く」は正答数・回答数を変えない', async () => {
      const user = userEvent.setup()
      renderPractice()
      await user.click(screen.getByRole('button', { name: 'もう一度聴く' }))
      expect(screen.getByText('正解 0 / 0')).toBeInTheDocument()
    })

    test('基準音ありでは，基準音のドから鳴らす', () => {
      renderPractice({ settings: { ...WHITE_KEY_SETTINGS, hasReference: true } })
      const notes = playedNotes()[0]
      expect(notes).toHaveLength(2)
      expect(notes[0].midi).toBe(60)
    })
  })

  describe('選択肢の並べ方', () => {
    test('出題範囲で有効にした音だけを，低い順に並べる', () => {
      renderPractice({ settings: { ...WHITE_KEY_SETTINGS, pitchClasses: ['G', 'C', 'E'] } })
      expect(optionNames()).toEqual(['ド', 'ミ', 'ソ'])
    })

    test('選択肢が 2 つ（最小）でも表示できる', () => {
      renderPractice({ settings: { ...WHITE_KEY_SETTINGS, pitchClasses: ['C', 'D'] } })
      expect(optionNames()).toEqual(['ド', 'レ'])
    })

    test('次の問題に進んでも選択肢の並び順は変わらない', async () => {
      const user = userEvent.setup()
      renderPractice()
      const before = optionNames()
      for (let index = 0; index < 3; index++) {
        await user.click(screen.getByRole('button', { name: 'ド' }))
        await user.click(screen.getByRole('button', { name: '次へ' }))
        expect(optionNames()).toEqual(before)
      }
    })
  })

  describe('回答', () => {
    test('正解を選ぶと「○ 正解」と正解の名前を表示し，正答数が増える', async () => {
      const user = userEvent.setup()
      renderPractice({ isAutoAdvance: false })
      const correctName = playedNoteName(playedNotes()[0])
      await user.click(screen.getByRole('button', { name: correctName }))
      expect(screen.getByRole('status')).toHaveTextContent('○ 正解')
      expect(screen.getByRole('status')).toHaveTextContent(`正解: ${correctName}`)
      expect(screen.getByText('正解 1 / 1')).toBeInTheDocument()
    })

    test('誤答を選ぶと「× 不正解」と正解の名前を表示し，回答数だけが増える', async () => {
      const user = userEvent.setup()
      renderPractice()
      const correctName = playedNoteName(playedNotes()[0])
      await user.click(screen.getByRole('button', { name: wrongNameFor(correctName) }))
      expect(screen.getByRole('status')).toHaveTextContent('× 不正解')
      expect(screen.getByRole('status')).toHaveTextContent(`正解: ${correctName}`)
      expect(screen.getByText('正解 0 / 1')).toBeInTheDocument()
    })

    test('回答すると「次へ」が表示される', async () => {
      const user = userEvent.setup()
      renderPractice()
      const correctName = playedNoteName(playedNotes()[0])
      await user.click(screen.getByRole('button', { name: wrongNameFor(correctName) }))
      expect(screen.getByRole('button', { name: '次へ' })).toBeInTheDocument()
    })

    test('回答した結果を 1 問につき 1 回だけ記録に渡す', async () => {
      const user = userEvent.setup()
      const { onAnswered } = renderPractice()
      const correctName = playedNoteName(playedNotes()[0])
      const wrongName = wrongNameFor(correctName)
      await user.click(screen.getByRole('button', { name: wrongName }))
      // 回答後のタップは聴き比べなので記録しない
      await user.click(screen.getByRole('button', { name: correctName }))
      expect(onAnswered).toHaveBeenCalledTimes(1)
      expect(onAnswered).toHaveBeenCalledWith(expect.objectContaining({ correct: false }))
    })
  })

  describe('回答後の聴き比べ', () => {
    test('回答後に選択肢をタップすると，その音が鳴る', async () => {
      const user = userEvent.setup()
      renderPractice()
      const correctName = playedNoteName(playedNotes()[0])
      const wrongName = wrongNameFor(correctName)
      await user.click(screen.getByRole('button', { name: wrongName }))
      const countBefore = playedNotes().length
      await user.click(screen.getByRole('button', { name: wrongName }))
      expect(playedNotes()).toHaveLength(countBefore + 1)
      expect(playedNoteName(lastPlayedNotes())).toBe(wrongName)
    })

    test('聴き比べの音は問題と同じオクターブで鳴る', async () => {
      const user = userEvent.setup()
      renderPractice()
      const questionMidi = playedNotes()[0].at(-1)?.midi ?? 0
      const correctName = playedNoteName(playedNotes()[0])
      await user.click(screen.getByRole('button', { name: wrongNameFor(correctName) }))
      await user.click(screen.getByRole('button', { name: 'シ' }))
      const comparisonMidi = lastPlayedNotes()?.at(-1)?.midi ?? 0
      expect(Math.floor(comparisonMidi / 12)).toBe(Math.floor(questionMidi / 12))
    })

    test('回答後のタップでは回答・正誤・正答数が変わらない', async () => {
      const user = userEvent.setup()
      renderPractice()
      const correctName = playedNoteName(playedNotes()[0])
      await user.click(screen.getByRole('button', { name: wrongNameFor(correctName) }))
      await user.click(screen.getByRole('button', { name: correctName }))
      expect(screen.getByRole('status')).toHaveTextContent('× 不正解')
      expect(screen.getByText('正解 0 / 1')).toBeInTheDocument()
    })
  })

  describe('次へ', () => {
    test('「次へ」で次の問題の音が鳴り，正誤の表示が消える', async () => {
      const user = userEvent.setup()
      renderPractice()
      const correctName = playedNoteName(playedNotes()[0])
      await user.click(screen.getByRole('button', { name: wrongNameFor(correctName) }))
      const countBefore = playedNotes().length
      await user.click(screen.getByRole('button', { name: '次へ' }))
      expect(playedNotes()).toHaveLength(countBefore + 1)
      expect(screen.getByRole('status')).toBeEmptyDOMElement()
      expect(screen.queryByRole('button', { name: '次へ' })).not.toBeInTheDocument()
    })

    test('次の問題に進んでも正答数・回答数は引き継ぐ', async () => {
      const user = userEvent.setup()
      renderPractice({ isAutoAdvance: false })
      await user.click(screen.getByRole('button', { name: playedNoteName(lastPlayedNotes()) }))
      await user.click(screen.getByRole('button', { name: '次へ' }))
      const correctName = playedNoteName(lastPlayedNotes())
      await user.click(screen.getByRole('button', { name: wrongNameFor(correctName) }))
      expect(screen.getByText('正解 1 / 2')).toBeInTheDocument()
    })

    test('同じ問題を 2 問続けて出さない', async () => {
      const user = userEvent.setup()
      renderPractice()
      for (let index = 0; index < 10; index++) {
        const questionNotes = lastPlayedNotes()
        await user.click(screen.getByRole('button', { name: 'ド' }))
        await user.click(screen.getByRole('button', { name: '次へ' }))
        expect(lastPlayedNotes()).not.toEqual(questionNotes)
      }
    })
  })

  describe('回答後にもう一度鳴らす', () => {
    test('正解した直後に問題の音をもう一度鳴らす', async () => {
      const user = userEvent.setup()
      renderPractice()
      const questionNotes = lastPlayedNotes()
      await user.click(screen.getByRole('button', { name: playedNoteName(questionNotes) }))
      expect(playedNotes()).toHaveLength(2)
      expect(lastPlayedNotes()).toEqual(questionNotes)
    })

    test('不正解の直後にも問題の音をもう一度鳴らす', async () => {
      const user = userEvent.setup()
      renderPractice()
      const questionNotes = lastPlayedNotes()
      await user.click(
        screen.getByRole('button', { name: wrongNameFor(playedNoteName(questionNotes)) }),
      )
      expect(playedNotes()).toHaveLength(2)
      expect(lastPlayedNotes()).toEqual(questionNotes)
    })
  })

  describe('正解時の自動送り', () => {
    test('正解すると，もう一度鳴らした問題の音が鳴り終わってから 1 秒後に自動で次の問題へ進む', async () => {
      const user = setupWithFakeTimers()
      renderPractice({ isAutoAdvance: true })
      const questionNotes = lastPlayedNotes() ?? []
      const delayMs =
        Math.max(...questionNotes.map((note) => note.startSec + note.durationSec)) * 1000 + 1000
      await user.click(screen.getByRole('button', { name: playedNoteName(questionNotes) }))
      const countAfterAnswer = playedNotes().length

      act(() => {
        vi.advanceTimersByTime(delayMs - 1)
      })
      expect(screen.getByRole('status')).toHaveTextContent('○ 正解')
      expect(playedNotes()).toHaveLength(countAfterAnswer)

      act(() => {
        vi.advanceTimersByTime(1)
      })
      expect(screen.getByRole('status')).toBeEmptyDOMElement()
      expect(playedNotes()).toHaveLength(countAfterAnswer + 1)
      expect(screen.getByText('正解 1 / 1')).toBeInTheDocument()
    })

    test('音声が止まって「タップして音を有効にする」を出している間は，正解しても自動で進まない', async () => {
      const user = setupWithFakeTimers()
      renderPractice({ isAutoAdvance: true })
      const correctName = playedNoteName(lastPlayedNotes())
      setAudioRunning(false)
      await user.click(screen.getByRole('button', { name: correctName }))
      expect(screen.getByRole('button', { name: 'タップして音を有効にする' })).toBeInTheDocument()
      act(() => {
        vi.advanceTimersByTime(10000)
      })
      expect(screen.getByRole('status')).toHaveTextContent('○ 正解')
      expect(screen.getByRole('button', { name: '次へ' })).toBeInTheDocument()
    })

    test('不正解のときは自動で進まない', async () => {
      const user = setupWithFakeTimers()
      renderPractice({ isAutoAdvance: true })
      const correctName = playedNoteName(lastPlayedNotes())
      await user.click(screen.getByRole('button', { name: wrongNameFor(correctName) }))
      act(() => {
        vi.advanceTimersByTime(5000)
      })
      expect(screen.getByRole('status')).toHaveTextContent('× 不正解')
      expect(screen.getByRole('button', { name: '次へ' })).toBeInTheDocument()
    })

    test('自動送りが無効の設定では，正解しても自動で進まない', async () => {
      const user = setupWithFakeTimers()
      renderPractice({ isAutoAdvance: false })
      await user.click(screen.getByRole('button', { name: playedNoteName(lastPlayedNotes()) }))
      act(() => {
        vi.advanceTimersByTime(5000)
      })
      expect(screen.getByRole('status')).toHaveTextContent('○ 正解')
      expect(screen.getByRole('button', { name: '次へ' })).toBeInTheDocument()
    })

    test('自動送りを待たずに「次へ」を押しても，1 問だけ進む', async () => {
      const user = setupWithFakeTimers()
      renderPractice({ isAutoAdvance: true })
      await user.click(screen.getByRole('button', { name: playedNoteName(lastPlayedNotes()) }))
      await user.click(screen.getByRole('button', { name: '次へ' }))
      const countAfterNext = playedNotes().length
      act(() => {
        vi.advanceTimersByTime(2000)
      })
      expect(playedNotes()).toHaveLength(countAfterNext)
      expect(screen.getByRole('status')).toBeEmptyDOMElement()
    })
  })

  describe('エラーの表示', () => {
    test('記録を保存できなかったときは上部に知らせ，練習は続けられる', async () => {
      const user = userEvent.setup()
      renderPractice({ hasSaveError: true })
      expect(screen.getByRole('alert')).toHaveTextContent('記録を保存できませんでした')
      await user.click(screen.getByRole('button', { name: 'ド' }))
      expect(screen.getByText(/^正解 [01] \/ 1$/)).toBeInTheDocument()
    })

    test('保存に失敗していなければ保存の失敗を表示しない', () => {
      renderPractice()
      expect(screen.queryByText('記録を保存できませんでした')).not.toBeInTheDocument()
    })

    test('画面を開いたときに音声が止まっていれば「タップして音を有効にする」を出し，音は鳴らさない', () => {
      setAudioRunning(false)
      renderPractice()
      expect(screen.getByRole('button', { name: 'タップして音を有効にする' })).toBeInTheDocument()
      expect(playedNotes()).toHaveLength(0)
    })

    test('「タップして音を有効にする」で音声を開始すると，問題の音が鳴り表示が消える', async () => {
      setAudioRunning(false)
      const user = userEvent.setup()
      renderPractice()
      await user.click(screen.getByRole('button', { name: 'タップして音を有効にする' }))
      expect(playedNotes()).toHaveLength(1)
      expect(
        screen.queryByRole('button', { name: 'タップして音を有効にする' }),
      ).not.toBeInTheDocument()
    })

    test('練習中に音声が止まると，「もう一度聴く」で「タップして音を有効にする」を出す', async () => {
      const user = userEvent.setup()
      renderPractice()
      expect(
        screen.queryByRole('button', { name: 'タップして音を有効にする' }),
      ).not.toBeInTheDocument()
      setAudioRunning(false)
      await user.click(screen.getByRole('button', { name: 'もう一度聴く' }))
      expect(screen.getByRole('button', { name: 'タップして音を有効にする' })).toBeInTheDocument()
    })
  })
})
