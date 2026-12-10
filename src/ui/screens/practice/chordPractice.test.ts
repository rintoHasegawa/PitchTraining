import { describe, expect, test } from 'vitest'
import { createSeededRandom } from '../../../quiz/music/random.ts'
import type { ChordQuestion } from '../../../quiz/chord/generate.ts'
import { DEFAULT_CHORD_SETTINGS } from '../../../quiz/chord/settings.ts'
import type { ChordSettings } from '../../../quiz/chord/settings.ts'
import {
  createChordPractice,
  formatChordKey,
  formatChordNoteNames,
  formatChordOption,
} from './chordPractice.ts'

function settingsWith(overrides: Partial<ChordSettings>): ChordSettings {
  return { ...DEFAULT_CHORD_SETTINGS, ...overrides }
}

describe('createChordPractice の選択肢', () => {
  test('有効にした和音だけを選択肢にする', () => {
    const practice = createChordPractice(
      settingsWith({ chords: ['min', 'm7'] }),
      createSeededRandom(1),
      'solfege',
    )
    expect(practice.options).toEqual(['min', 'm7'])
  })

  test('設定の並びに関わらず，SPEC_02 の表の順に並べる', () => {
    const practice = createChordPractice(
      settingsWith({ chords: ['dim7', 'maj', 'm7', 'sus4', 'min'] }),
      createSeededRandom(1),
      'solfege',
    )
    expect(practice.options).toEqual(['maj', 'min', 'sus4', 'm7', 'dim7'])
  })

  test('10 種類すべてを有効にしたときは表の順に並ぶ', () => {
    const all = ['dim7', 'm7b5', 'm7', '7', 'maj7', 'sus4', 'aug', 'dim', 'min', 'maj'] as const
    const practice = createChordPractice(
      settingsWith({ chords: all }),
      createSeededRandom(1),
      'solfege',
    )
    expect(practice.options).toEqual([
      'maj',
      'min',
      'dim',
      'aug',
      'sus4',
      'maj7',
      '7',
      'm7',
      'm7b5',
      'dim7',
    ])
  })
})

describe('formatChordOption（ボタンの表示）', () => {
  test('マイナーセブンスは「マイナーセブンス（m7）」と短縮形を併記する', () => {
    expect(formatChordOption('m7')).toBe('マイナーセブンス（m7）')
  })

  test('どの和音も「名前（短縮形）」の形で表示し，名前は SPEC_02 の表どおり', () => {
    const names = {
      maj: 'メジャー',
      min: 'マイナー',
      dim: 'ディミニッシュ',
      aug: 'オーギュメント',
      sus4: 'サスフォー',
      maj7: 'メジャーセブンス',
      '7': 'セブンス',
      m7: 'マイナーセブンス',
      m7b5: 'マイナーセブンスフラットファイブ',
      dim7: 'ディミニッシュセブンス',
    } as const
    for (const [key, name] of Object.entries(names)) {
      expect(formatChordOption(key as keyof typeof names)).toMatch(
        new RegExp(`^${name}（[^（）]+）$`),
      )
    }
  })

  test('練習の選択肢の表示名も短縮形を併記する', () => {
    const practice = createChordPractice(DEFAULT_CHORD_SETTINGS, createSeededRandom(1), 'solfege')
    expect(practice.optionLabel('m7')).toBe('マイナーセブンス（m7）')
  })
})

describe('createChordPractice の出題と判定', () => {
  test('出題は有効にした和音からだけ選ぶ', () => {
    const practice = createChordPractice(
      settingsWith({ chords: ['min', 'm7'] }),
      createSeededRandom(11),
      'solfege',
    )
    let previous: ChordQuestion | null = null
    for (let i = 0; i < 100; i++) {
      const question: ChordQuestion = practice.generate(previous)
      expect(['min', 'm7']).toContain(question.questionKey)
      previous = question
    }
  })

  test('正解の和音を選ぶと正解，それ以外は不正解と判定する', () => {
    const practice = createChordPractice(
      settingsWith({ chords: ['min', 'm7'] }),
      createSeededRandom(13),
      'solfege',
    )
    const question = practice.generate(null)
    const wrong = question.questionKey === 'min' ? 'm7' : 'min'
    expect(practice.judge(question, question.questionKey)).toBe(true)
    expect(practice.judge(question, wrong)).toBe(false)
  })
})

describe('createChordPractice の聴き比べの音', () => {
  const practice = createChordPractice(DEFAULT_CHORD_SETTINGS, createSeededRandom(1), 'solfege')

  function question(detail: ChordQuestion['detail']): ChordQuestion {
    return { training: 'chord', questionKey: 'maj', notes: [], detail }
  }

  test('同時の問題では，同じ根音で選んだ和音の音を同時に鳴らす', () => {
    const notes = practice.optionNotes(
      question({ rootMidi: 60, inversion: 0, direction: 'harmonic' }),
      'min',
    )
    expect(notes.map((note) => note.midi)).toEqual([60, 63, 67])
    expect(notes.every((note) => note.startSec === 0)).toBe(true)
  })

  test('分散の問題では，同じ根音で選んだ和音を低い音から順に鳴らす', () => {
    const notes = practice.optionNotes(
      question({ rootMidi: 48, inversion: 0, direction: 'arpeggio' }),
      'm7',
    )
    expect(notes.map((note) => note.midi)).toEqual([48, 51, 55, 58])
    expect(notes.map((note) => note.startSec)).toEqual(
      [0, 0.4, 0.8, 1.2].map((sec) => expect.closeTo(sec)),
    )
  })

  test('転回形の問題では，選んだ和音も同じ転回形で鳴らす（第 1 転回形のマイナーは 3 度が一番下）', () => {
    const notes = practice.optionNotes(
      question({ rootMidi: 60, inversion: 1, direction: 'harmonic' }),
      'min',
    )
    expect(notes.map((note) => note.midi)).toEqual([63, 67, 72])
  })
})

describe('formatChordKey', () => {
  test('和音のキーを名前にする', () => {
    expect(formatChordKey('m7')).toBe('マイナーセブンス')
    expect(formatChordKey('maj')).toBe('メジャー')
    expect(formatChordKey('7')).toBe('セブンス')
  })

  test('和音のキーでないものはそのまま返す', () => {
    expect(formatChordKey('m9')).toBe('m9')
    expect(formatChordKey('')).toBe('')
  })
})

describe('和音の構成音の表示', () => {
  function question(
    questionKey: ChordQuestion['questionKey'],
    detail: ChordQuestion['detail'],
  ): ChordQuestion {
    return { training: 'chord', questionKey, notes: [], detail }
  }

  test('基本形では根音から低い順に並べる（E メジャー: ミ・ソ#・シ）', () => {
    const q = question('maj', { rootMidi: 64, inversion: 0, direction: 'harmonic' })
    expect(formatChordNoteNames(q, 'solfege')).toBe('構成音: ミ・ソ#・シ')
  })

  test('音名の表記が CDE のときは C D E で表示する', () => {
    const q = question('m7', { rootMidi: 57, inversion: 0, direction: 'arpeggio' })
    expect(formatChordNoteNames(q, 'letter')).toBe('構成音: A・C・E・G')
  })

  test('転回形では鳴った音を低い順に並べる（C メジャーの第 1 転回形: ミ・ソ・ド）', () => {
    const q = question('maj', { rootMidi: 60, inversion: 1, direction: 'harmonic' })
    expect(formatChordNoteNames(q, 'solfege')).toBe('構成音: ミ・ソ・ド')
  })

  test('設定で「表示する」なら回答後の補足に構成音を出し，「表示しない」なら出さない', () => {
    const q = question('min', { rootMidi: 62, inversion: 0, direction: 'harmonic' })
    const shown = createChordPractice(DEFAULT_CHORD_SETTINGS, createSeededRandom(1), 'solfege')
    expect(shown.answerNote?.(q)).toBe('構成音: レ・ファ・ラ')
    const hidden = createChordPractice(
      settingsWith({ showNoteNames: false }),
      createSeededRandom(1),
      'solfege',
    )
    expect(hidden.answerNote?.(q) ?? null).toBeNull()
  })
})
