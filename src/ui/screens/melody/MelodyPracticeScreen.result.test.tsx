import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'

import type { MelodySettings } from '../../../quiz/melody/settings.ts'
import { createSeededRandom } from '../../../quiz/music/random.ts'
import { lastPlayedNotes, resetAudioMock } from '../../../test/homePracticeAudioMock.ts'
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

const SETTINGS: MelodySettings = {
  length: 3,
  leapLimit: 'third',
  tempo: 'normal',
  isFirstNoteShown: true,
  scale: 'major',
  keyMode: 'fixed',
  range: 'oneOctave',
}

function renderMelody(settings: MelodySettings = SETTINGS) {
  render(
    <MelodyPracticeScreen
      settings={settings}
      notation="solfege"
      autoAdvance={false}
      random={createSeededRandom(7)}
      onAnswered={vi.fn()}
      onExit={vi.fn()}
    />,
  )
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
  const other = Object.values(NAME_BY_MIDI).find((candidate) => candidate !== name)
  if (other === undefined) throw new Error('別の音がありません')
  return other
}

/** 要素の子の並び（要素の種類と文言） */
function childrenOf(element: Element): { tag: string; text: string }[] {
  return [...element.children].map((child) => ({
    tag: child.tagName,
    text: child.textContent ?? '',
  }))
}

/** 「もう一度聴く」・入力した音・結果の欄が入っている，画面中央の領域 */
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
describe('MelodyPracticeScreen の画面中央（「もう一度聴く」と結果の欄）の構造', () => {
  test('回答前は，section の中に「もう一度聴く」・調・入力した音・空の結果の欄がこの順に並ぶ', () => {
    renderMelody()
    const section = centerSection()
    expect(section.tagName).toBe('SECTION')
    expect(childrenOf(section).map((child) => child.tag)).toEqual(['BUTTON', 'P', 'OL', 'DIV'])
    expect(section.children[0]).toBe(screen.getByRole('button', { name: 'もう一度聴く' }))
    expect(section.children[0]).toHaveAttribute('type', 'button')
    expect(section.children[1]).toHaveTextContent('調: ド長調')
    expect(section.children[2]).toBe(screen.getByRole('list', { name: '入力した音' }))
    expect(section.children[3]).toBe(screen.getByRole('status'))
    expect(screen.getByRole('status').childNodes).toHaveLength(0)
  })

  test('調を表示しない半音階では，「もう一度聴く」・入力した音・結果の欄だけが並ぶ', () => {
    renderMelody({ ...SETTINGS, scale: 'chromatic' })
    expect(childrenOf(centerSection()).map((child) => child.tag)).toEqual(['BUTTON', 'OL', 'DIV'])
  })

  test('正解後は，結果の欄に「○ 正解」と「正解: …」の段落がこの順に並ぶ', async () => {
    const user = userEvent.setup()
    renderMelody()
    const names = questionNames()
    for (const name of names.slice(1)) {
      await user.click(screen.getByRole('button', { name }))
    }
    expect(childrenOf(screen.getByRole('status'))).toEqual([
      { tag: 'P', text: '○ 正解' },
      { tag: 'P', text: `正解: ${names.join('・')}` },
    ])
    expect(childrenOf(centerSection()).map((child) => child.tag)).toEqual([
      'BUTTON',
      'P',
      'OL',
      'DIV',
    ])
  })

  test('不正解後は，結果の欄に「× 不正解」と「正解: …」の段落がこの順に並ぶ', async () => {
    const user = userEvent.setup()
    renderMelody()
    const names = questionNames()
    const [, second = '', third = ''] = names
    await user.click(screen.getByRole('button', { name: second }))
    await user.click(screen.getByRole('button', { name: otherName(third) }))
    expect(childrenOf(screen.getByRole('status'))).toEqual([
      { tag: 'P', text: '× 不正解' },
      { tag: 'P', text: `正解: ${names.join('・')}` },
    ])
  })

  test('「次へ」で次の問題に進むと，結果の欄は空に戻る', async () => {
    const user = userEvent.setup()
    renderMelody()
    for (const name of questionNames().slice(1)) {
      await user.click(screen.getByRole('button', { name }))
    }
    await user.click(screen.getByRole('button', { name: '次へ' }))
    expect(screen.getByRole('status').childNodes).toHaveLength(0)
  })
})
