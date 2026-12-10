import { describe, expect, test } from 'vitest'
import { createSeededRandom } from '../../../quiz/music/random.ts'
import type { NoteQuestion } from '../../../quiz/note/generate.ts'
import { DEFAULT_NOTE_SETTINGS } from '../../../quiz/note/settings.ts'
import type { NoteSettings } from '../../../quiz/note/settings.ts'
import { createNotePractice, formatNoteKey } from './notePractice.ts'

function settingsWith(overrides: Partial<NoteSettings>): NoteSettings {
  return { ...DEFAULT_NOTE_SETTINGS, ...overrides }
}

describe('createNotePractice の選択肢', () => {
  test('有効にした音名だけを選択肢にする', () => {
    const practice = createNotePractice(
      settingsWith({ pitchClasses: ['C', 'G'] }),
      createSeededRandom(1),
      'solfege',
    )
    expect(practice.options).toEqual(['C', 'G'])
  })

  test('設定の並びに関わらず，低い順（ドからシ）に並べる', () => {
    const practice = createNotePractice(
      settingsWith({ pitchClasses: ['B', 'F#', 'C', 'A#', 'D'] }),
      createSeededRandom(1),
      'solfege',
    )
    expect(practice.options).toEqual(['C', 'D', 'F#', 'A#', 'B'])
  })

  test('12 音すべてを有効にしたときは C から B まで半音ずつ並ぶ', () => {
    const all = ['B', 'A#', 'A', 'G#', 'G', 'F#', 'F', 'E', 'D#', 'D', 'C#', 'C'] as const
    const practice = createNotePractice(
      settingsWith({ pitchClasses: all }),
      createSeededRandom(1),
      'letter',
    )
    expect(practice.options).toEqual([
      'C',
      'C#',
      'D',
      'D#',
      'E',
      'F',
      'F#',
      'G',
      'G#',
      'A',
      'A#',
      'B',
    ])
  })
})

describe('createNotePractice の表示名', () => {
  test('ドレミ表記では白鍵をドレミで表示する', () => {
    const practice = createNotePractice(DEFAULT_NOTE_SETTINGS, createSeededRandom(1), 'solfege')
    expect(practice.options.map(practice.optionLabel)).toEqual([
      'ド',
      'レ',
      'ミ',
      'ファ',
      'ソ',
      'ラ',
      'シ',
    ])
  })

  test('ドレミ表記では黒鍵を「ド#」のようにシャープで表示する', () => {
    const practice = createNotePractice(DEFAULT_NOTE_SETTINGS, createSeededRandom(1), 'solfege')
    expect(practice.optionLabel('C#')).toBe('ド#')
    expect(practice.optionLabel('F#')).toBe('ファ#')
    expect(practice.optionLabel('A#')).toBe('ラ#')
  })

  test('CDE 表記では「C」「C#」のように表示する', () => {
    const practice = createNotePractice(DEFAULT_NOTE_SETTINGS, createSeededRandom(1), 'letter')
    expect(practice.optionLabel('C')).toBe('C')
    expect(practice.optionLabel('C#')).toBe('C#')
    expect(practice.optionLabel('B')).toBe('B')
  })
})

describe('createNotePractice の出題と判定', () => {
  test('出題は有効にした音名からだけ選ぶ', () => {
    const practice = createNotePractice(
      settingsWith({ pitchClasses: ['C', 'G'] }),
      createSeededRandom(3),
      'solfege',
    )
    let previous: NoteQuestion | null = null
    for (let i = 0; i < 100; i++) {
      const question: NoteQuestion = practice.generate(previous)
      expect(['C', 'G']).toContain(question.questionKey)
      previous = question
    }
  })

  test('正解の音名を選ぶと正解，それ以外は不正解と判定する', () => {
    const practice = createNotePractice(
      settingsWith({ pitchClasses: ['C', 'G'] }),
      createSeededRandom(5),
      'solfege',
    )
    const question = practice.generate(null)
    const wrong = question.questionKey === 'C' ? 'G' : 'C'
    expect(practice.judge(question, question.questionKey)).toBe(true)
    expect(practice.judge(question, wrong)).toBe(false)
  })
})

describe('createNotePractice の聴き比べの音', () => {
  const practice = createNotePractice(DEFAULT_NOTE_SETTINGS, createSeededRandom(1), 'solfege')

  function question(midi: number, hasReference: boolean): NoteQuestion {
    return { training: 'note', questionKey: 'E', notes: [], detail: { midi, hasReference } }
  }

  test('問題と同じオクターブで選んだ音名の音を鳴らす（E4 の問題で G を選ぶと G4）', () => {
    const notes = practice.optionNotes(question(64, true), 'G')
    expect(notes.map((note) => note.midi)).toEqual([67])
  })

  test('問題がオクターブの端（B3）でも同じオクターブの音を鳴らす（C を選ぶと C3）', () => {
    const notes = practice.optionNotes(question(59, false), 'C')
    expect(notes.map((note) => note.midi)).toEqual([48])
  })

  test('聴き比べでは基準音を鳴らさない', () => {
    const notes = practice.optionNotes(question(64, true), 'G')
    expect(notes).toHaveLength(1)
  })
})

describe('formatNoteKey', () => {
  test('ドレミ表記ではシャープの音名を「ファ#」と表示する', () => {
    expect(formatNoteKey('F#', 'solfege')).toBe('ファ#')
  })

  test('CDE 表記ではそのまま「F#」と表示する', () => {
    expect(formatNoteKey('F#', 'letter')).toBe('F#')
  })

  test('音名でないキーはそのまま返す', () => {
    expect(formatNoteKey('Gb', 'solfege')).toBe('Gb')
    expect(formatNoteKey('', 'letter')).toBe('')
  })
})
