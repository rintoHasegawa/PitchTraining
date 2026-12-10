import { describe, expect, test } from 'vitest'
import { PITCH_CLASSES, midiToPitchClass } from '../music/note.ts'
import type { PitchClass } from '../music/note.ts'
import { createSeededRandom } from '../music/random.ts'
import { generateMany } from '../../test/generateMany.ts'
import { buildNoteComparisonNotes, buildNoteNotes, generateNoteQuestion } from './generate.ts'
import type { NoteQuestion } from './generate.ts'
import { DEFAULT_NOTE_SETTINGS } from './settings.ts'
import type { NoteSettings } from './settings.ts'

const C2 = 36
const C3 = 48
const C4 = 60
const B4 = 71
const B5 = 83
const C6 = 84

const RANGES = {
  narrow: { low: C4, high: B4 },
  normal: { low: C3, high: B4 },
  wide: { low: C2, high: B5 },
} as const

function settingsWith(overrides: Partial<NoteSettings>): NoteSettings {
  return { ...DEFAULT_NOTE_SETTINGS, ...overrides }
}

function makeQuestion(midi: number, hasReference: boolean): NoteQuestion {
  return {
    training: 'note',
    questionKey: midiToPitchClass(midi),
    notes: buildNoteNotes(midi, hasReference),
    detail: { midi, hasReference },
  }
}

describe('buildNoteNotes', () => {
  test('基準音ありでは C4 を 1.0 秒鳴らし，0.5 秒空けて問題の音を 1.0 秒鳴らす', () => {
    expect(buildNoteNotes(67, true)).toEqual([
      { midi: C4, startSec: 0, durationSec: 1.0 },
      { midi: 67, startSec: 1.5, durationSec: 1.0 },
    ])
  })

  test('基準音なしでは問題の音だけを 1.0 秒鳴らす', () => {
    expect(buildNoteNotes(67, false)).toEqual([{ midi: 67, startSec: 0, durationSec: 1.0 }])
  })
})

describe('buildNoteComparisonNotes', () => {
  test('問題と同じオクターブでタップした音名を鳴らす', () => {
    const question = makeQuestion(64, true) // E4
    expect(buildNoteComparisonNotes(question, 'A').map((n) => n.midi)).toEqual([69])
  })

  test('オクターブの端: B4 の問題で C をタップすると C4 を鳴らす', () => {
    expect(buildNoteComparisonNotes(makeQuestion(B4, false), 'C').map((n) => n.midi)).toEqual([C4])
  })

  test('オクターブの端: C2 の問題で B をタップすると B2 を鳴らす', () => {
    expect(buildNoteComparisonNotes(makeQuestion(C2, false), 'B').map((n) => n.midi)).toEqual([47])
  })

  test('基準音ありの問題でも，聴き比べでは基準音を鳴らさない', () => {
    expect(buildNoteComparisonNotes(makeQuestion(64, true), 'G')).toHaveLength(1)
  })

  test('鳴らす音の音名はタップした音名と一致する（12 音すべて）', () => {
    const question = makeQuestion(50, true)
    for (const pitchClass of PITCH_CLASSES) {
      const notes = buildNoteComparisonNotes(question, pitchClass)
      expect(notes).toHaveLength(1)
      expect(midiToPitchClass(notes[0].midi)).toBe(pitchClass)
      expect(notes[0].midi).toBeGreaterThanOrEqual(C3)
      expect(notes[0].midi).toBeLessThanOrEqual(59)
    }
  })
})

describe('generateNoteQuestion', () => {
  test('練習の種類は note', () => {
    expect(generateNoteQuestion(DEFAULT_NOTE_SETTINGS, createSeededRandom(1), null).training).toBe(
      'note',
    )
  })

  test('正解のキーは問題の音の音名（オクターブを除く・シャープ表記）', () => {
    const settings = settingsWith({ pitchClasses: PITCH_CLASSES, range: 'wide' })
    for (const question of generateMany(
      generateNoteQuestion,
      settings,
      createSeededRandom(3),
      500,
    )) {
      expect(PITCH_CLASSES).toContain(question.questionKey)
      expect(midiToPitchClass(question.detail.midi)).toBe(question.questionKey)
    }
  })

  test('正解のキーは設定で有効にした音の中から選ばれる', () => {
    const settings = settingsWith({ pitchClasses: ['C#', 'F#', 'A'] })
    for (const question of generateMany(
      generateNoteQuestion,
      settings,
      createSeededRandom(5),
      300,
    )) {
      expect(['C#', 'F#', 'A']).toContain(question.questionKey)
    }
  })

  test('有効にした音はほぼ等しい確率で選ばれる', () => {
    const settings = settingsWith({ pitchClasses: ['C', 'E', 'G'], range: 'normal' })
    const counts: Partial<Record<PitchClass, number>> = {}
    const total = 6000
    for (const question of generateMany(
      generateNoteQuestion,
      settings,
      createSeededRandom(2024),
      total,
    )) {
      counts[question.questionKey] = (counts[question.questionKey] ?? 0) + 1
    }
    for (const key of ['C', 'E', 'G'] as const) {
      const ratio = (counts[key] ?? 0) / total
      expect(ratio).toBeGreaterThan(0.3)
      expect(ratio).toBeLessThan(0.37)
    }
  })

  for (const [rangeKey, range] of Object.entries(RANGES)) {
    test(`音域「${rangeKey}」では問題の音が音域内（端を含む）に収まり，両端も出る`, () => {
      const settings = settingsWith({
        pitchClasses: PITCH_CLASSES,
        range: rangeKey as NoteSettings['range'],
      })
      const midis = generateMany(generateNoteQuestion, settings, createSeededRandom(31), 3000).map(
        (q) => q.detail.midi,
      )
      for (const midi of midis) {
        expect(midi).toBeGreaterThanOrEqual(range.low)
        expect(midi).toBeLessThanOrEqual(range.high)
      }
      expect(midis).toContain(range.low)
      expect(midis).toContain(range.high)
    })
  }

  test('鳴らす音（基準音を含む）はすべて C2〜C6 に収まる', () => {
    const settings = settingsWith({ pitchClasses: PITCH_CLASSES, range: 'wide' })
    for (const question of generateMany(
      generateNoteQuestion,
      settings,
      createSeededRandom(9),
      1000,
    )) {
      for (const note of question.notes) {
        expect(note.midi).toBeGreaterThanOrEqual(C2)
        expect(note.midi).toBeLessThanOrEqual(C6)
      }
    }
  })

  test('基準音ありでは C4 → 問題の音の順に鳴らす', () => {
    const settings = settingsWith({ hasReference: true })
    for (const question of generateMany(
      generateNoteQuestion,
      settings,
      createSeededRandom(4),
      50,
    )) {
      expect(question.detail.hasReference).toBe(true)
      expect(question.notes).toEqual(buildNoteNotes(question.detail.midi, true))
    }
  })

  test('基準音なしでは問題の音だけを鳴らす', () => {
    const settings = settingsWith({ hasReference: false, range: 'wide' })
    for (const question of generateMany(
      generateNoteQuestion,
      settings,
      createSeededRandom(4),
      50,
    )) {
      expect(question.detail.hasReference).toBe(false)
      expect(question.notes).toEqual([
        { midi: question.detail.midi, startSec: 0, durationSec: 1.0 },
      ])
    }
  })

  test('同じ問題（音名と音の高さが同じ）は 2 問続けて出さない', () => {
    const settings = settingsWith({ pitchClasses: ['C', 'D'], range: 'normal' })
    const questions = generateMany(generateNoteQuestion, settings, createSeededRandom(8), 2000)
    for (let i = 1; i < questions.length; i++) {
      expect(questions[i].detail.midi).not.toBe(questions[i - 1].detail.midi)
    }
  })

  test('音名が 2 つで狭い音域（1 オクターブ）では，直前と違う音名を出す', () => {
    const settings = settingsWith({ pitchClasses: ['C', 'B'], range: 'narrow' })
    const previous = makeQuestion(C4, true)
    for (let seed = 0; seed < 50; seed++) {
      expect(generateNoteQuestion(settings, createSeededRandom(seed), previous).questionKey).toBe(
        'B',
      )
    }
  })

  test('音域が 1 オクターブより広ければ，同じ音名を別の高さで続けて出すことがある', () => {
    const settings = settingsWith({ pitchClasses: ['C', 'D'], range: 'wide' })
    const questions = generateMany(generateNoteQuestion, settings, createSeededRandom(10), 500)
    const hasSameKeyInRow = questions.some(
      (q, i) => i > 0 && q.questionKey === questions[i - 1].questionKey,
    )
    expect(hasSameKeyInRow).toBe(true)
  })

  test('問題の補足から同じ問題の音を作り直せる（もう一度聴くでも基準音から鳴らす）', () => {
    const settings = settingsWith({ pitchClasses: PITCH_CLASSES, range: 'wide' })
    for (const question of generateMany(
      generateNoteQuestion,
      settings,
      createSeededRandom(21),
      200,
    )) {
      expect(buildNoteNotes(question.detail.midi, question.detail.hasReference)).toEqual(
        question.notes,
      )
    }
  })

  test('同じ種の乱数からは同じ問題の並びになる', () => {
    const a = generateMany(generateNoteQuestion, DEFAULT_NOTE_SETTINGS, createSeededRandom(100), 20)
    const b = generateMany(generateNoteQuestion, DEFAULT_NOTE_SETTINGS, createSeededRandom(100), 20)
    expect(a).toEqual(b)
  })

  test('出題する音が空なら例外になる', () => {
    expect(() =>
      generateNoteQuestion(settingsWith({ pitchClasses: [] }), createSeededRandom(1), null),
    ).toThrow()
  })
})
