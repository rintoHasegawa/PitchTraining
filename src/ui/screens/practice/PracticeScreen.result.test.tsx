import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'

import { DEFAULT_CHORD_SETTINGS } from '../../../quiz/chord/settings.ts'
import { createSeededRandom } from '../../../quiz/music/random.ts'
import type { NoteSettings } from '../../../quiz/note/settings.ts'
import { lastPlayedNotes, resetAudioMock } from '../../../test/homePracticeAudioMock.ts'
import { playedNoteName, wrongNameFor } from '../../../test/solfegeName.ts'
import { createChordPractice } from './chordPractice.ts'
import { createNotePractice } from './notePractice.ts'
import { PracticeScreen } from './PracticeScreen.tsx'

// jsdom には Web Audio API が無いため，音層だけを差し替える（鳴らした音を記録する）
vi.mock('../../../audio/player.ts', () => import('../../../test/homePracticeAudioMock.ts'))

// 基準音なしにして，鳴った音が問題の音だけになるようにする
const WHITE_KEY_SETTINGS: NoteSettings = {
  pitchClasses: ['C', 'D', 'E', 'F', 'G', 'A', 'B'],
  hasReference: false,
  range: 'narrow',
}

function renderNote() {
  render(
    <PracticeScreen
      title="単音"
      definition={createNotePractice(WHITE_KEY_SETTINGS, createSeededRandom(1), 'solfege')}
      isAutoAdvance={false}
      onAnswered={vi.fn()}
      onExit={vi.fn()}
    />,
  )
}

function renderChord() {
  render(
    <PracticeScreen
      title="和音"
      definition={createChordPractice(
        { ...DEFAULT_CHORD_SETTINGS, showNoteNames: true },
        createSeededRandom(1),
        'solfege',
      )}
      isAutoAdvance={false}
      onAnswered={vi.fn()}
      onExit={vi.fn()}
    />,
  )
}

/** 要素の子の並び（要素の種類と文言） */
function childrenOf(element: Element): { tag: string; text: string }[] {
  return [...element.children].map((child) => ({
    tag: child.tagName,
    text: child.textContent ?? '',
  }))
}

/** 「もう一度聴く」と結果の欄が入っている，画面中央の領域 */
function centerSection(): Element {
  const section = screen.getByRole('status').parentElement
  if (section === null) throw new Error('結果の欄の親がありません')
  return section
}

beforeEach(() => {
  resetAudioMock()
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

afterEach(() => {
  vi.restoreAllMocks()
})

// 現状の DOM の構造を固定する特性化テスト（見た目を変えないリファクタの安全網）
describe('PracticeScreen の画面中央（「もう一度聴く」と結果の欄）の構造', () => {
  test('回答前は，section の中に「もう一度聴く」のボタンと空の結果の欄がこの順に並ぶ', () => {
    renderNote()
    const section = centerSection()
    expect(section.tagName).toBe('SECTION')
    expect(childrenOf(section)).toEqual([
      { tag: 'BUTTON', text: 'もう一度聴く' },
      { tag: 'DIV', text: '' },
    ])
    expect(screen.getByRole('button', { name: 'もう一度聴く' })).toHaveAttribute('type', 'button')
    expect(section.children[1]).toBe(screen.getByRole('status'))
    expect(screen.getByRole('status').childNodes).toHaveLength(0)
  })

  test('正解後は，結果の欄に「○ 正解」と「正解: …」の段落がこの順に並ぶ', async () => {
    const user = userEvent.setup()
    renderNote()
    const correctName = playedNoteName(lastPlayedNotes())
    await user.click(screen.getByRole('button', { name: correctName }))
    expect(childrenOf(screen.getByRole('status'))).toEqual([
      { tag: 'P', text: '○ 正解' },
      { tag: 'P', text: `正解: ${correctName}` },
    ])
    expect(childrenOf(centerSection()).map((child) => child.tag)).toEqual(['BUTTON', 'DIV'])
  })

  test('不正解後は，結果の欄に「× 不正解」と「正解: …」の段落がこの順に並ぶ', async () => {
    const user = userEvent.setup()
    renderNote()
    const correctName = playedNoteName(lastPlayedNotes())
    await user.click(screen.getByRole('button', { name: wrongNameFor(correctName) }))
    expect(childrenOf(screen.getByRole('status'))).toEqual([
      { tag: 'P', text: '× 不正解' },
      { tag: 'P', text: `正解: ${correctName}` },
    ])
  })

  test('補足（和音の構成音）があるときは，3 つ目の段落として並ぶ', async () => {
    const user = userEvent.setup()
    renderChord()
    await user.click(screen.getByRole('button', { name: 'メジャー（M）' }))
    const children = childrenOf(screen.getByRole('status'))
    expect(children.map((child) => child.tag)).toEqual(['P', 'P', 'P'])
    expect(children[0]?.text).toMatch(/^(○ 正解|× 不正解)$/)
    expect(children[1]?.text).toMatch(/^正解: /)
    expect(children[2]?.text).toMatch(/^構成音: \S+・\S+・\S+$/)
  })

  test('「次へ」で次の問題に進むと，結果の欄は空に戻る', async () => {
    const user = userEvent.setup()
    renderNote()
    await user.click(screen.getByRole('button', { name: playedNoteName(lastPlayedNotes()) }))
    await user.click(screen.getByRole('button', { name: '次へ' }))
    expect(screen.getByRole('status').childNodes).toHaveLength(0)
  })
})
