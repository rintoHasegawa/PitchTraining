import { describe, expect, test } from 'vitest'
import { CHORD_KEYS, CHORD_TONES } from '../music/chord.ts'
import type { ChordKey } from '../music/chord.ts'
import { createSeededRandom } from '../music/random.ts'
import { generateMany } from '../../test/generateMany.ts'
import { buildChordComparisonNotes, buildChordNotes, generateChordQuestion } from './generate.ts'
import type { ChordQuestion } from './generate.ts'
import { DEFAULT_CHORD_SETTINGS } from './settings.ts'
import type { ChordSettings } from './settings.ts'

const C2 = 36
const C3 = 48
const C4 = 60
const B4 = 71
const C6 = 84

const ROOT_RANGES = {
  narrow: { low: C4, high: B4 },
  normal: { low: C3, high: B4 },
} as const

const FOUR_NOTE_CHORDS: readonly ChordKey[] = ['maj7', '7', 'm7', 'm7b5', 'dim7']

function settingsWith(overrides: Partial<ChordSettings>): ChordSettings {
  return { ...DEFAULT_CHORD_SETTINGS, ...overrides }
}

function midisOf(notes: ChordQuestion['notes']): number[] {
  return notes.map((note) => note.midi)
}

function lowestOf(question: ChordQuestion): number {
  return Math.min(...midisOf(question.notes))
}

/** 根音から見た構成音（12 で割った余り）の集合 */
function toneSet(midis: readonly number[], rootMidi: number): number[] {
  return [...new Set(midis.map((midi) => (((midi - rootMidi) % 12) + 12) % 12))].sort(
    (a, b) => a - b,
  )
}

function expectedToneSet(chordKey: ChordKey): number[] {
  return [...new Set(CHORD_TONES[chordKey].map((tone) => tone % 12))].sort((a, b) => a - b)
}

const ALL_SETTINGS_VARIANTS = (['narrow', 'normal'] as const).flatMap((range) =>
  (['rootPosition', 'withInversions'] as const).map((inversionMode) =>
    settingsWith({
      chords: CHORD_KEYS,
      directions: ['harmonic', 'arpeggio'],
      inversionMode,
      range,
    }),
  ),
)

function pitchSetOf(question: { notes: readonly { midi: number }[] }): string {
  return [...question.notes.map((note) => note.midi)].sort((a, b) => a - b).join(',')
}

function isSameQuestion(
  a: { questionKey: string; notes: readonly { midi: number }[] },
  b: { questionKey: string; notes: readonly { midi: number }[] },
): boolean {
  return a.questionKey === b.questionKey && pitchSetOf(a) === pitchSetOf(b)
}

describe('buildChordNotes', () => {
  test('基本形では根音から構成音の半音数だけ上の音を鳴らす', () => {
    expect(midisOf(buildChordNotes(C4, 'm7', 0, 'harmonic'))).toEqual([60, 63, 67, 70])
  })

  test('同時では全部の音を 0 秒から 2.0 秒鳴らす', () => {
    for (const note of buildChordNotes(C4, 'maj7', 0, 'harmonic')) {
      expect(note).toMatchObject({ startSec: 0, durationSec: 2.0 })
    }
  })

  test('分散では低い音から順に 0.4 秒間隔で鳴らし始める', () => {
    const notes = buildChordNotes(C4, 'dim7', 0, 'arpeggio')
    expect(midisOf(notes)).toEqual([60, 63, 66, 69])
    notes.forEach((note, index) => {
      expect(note.startSec).toBeCloseTo(index * 0.4)
    })
  })

  test('分散では最後の音から 1.5 秒鳴らし，重ねた音も同時に鳴り終わる（三和音）', () => {
    const notes = buildChordNotes(C4, 'maj', 0, 'arpeggio')
    const last = notes[notes.length - 1]
    expect(last.startSec).toBeCloseTo(0.8)
    expect(last.durationSec).toBeCloseTo(1.5)
    for (const note of notes) {
      expect(note.startSec + note.durationSec).toBeCloseTo(0.8 + 1.5)
    }
  })

  test('分散では最後の音から 1.5 秒鳴らし，重ねた音も同時に鳴り終わる（四和音）', () => {
    const notes = buildChordNotes(C4, '7', 0, 'arpeggio')
    const last = notes[notes.length - 1]
    expect(last.startSec).toBeCloseTo(1.2)
    expect(last.durationSec).toBeCloseTo(1.5)
    for (const note of notes) {
      expect(note.startSec + note.durationSec).toBeCloseTo(1.2 + 1.5)
    }
  })

  test('転回形でも分散は低い音から順に鳴らす', () => {
    const notes = buildChordNotes(C4, 'maj', 1, 'arpeggio')
    const midis = midisOf(notes)
    expect(midis).toEqual([...midis].sort((a, b) => a - b))
    expect(toneSet(midis, C4)).toEqual(expectedToneSet('maj'))
  })
})

describe('generateChordQuestion', () => {
  test('練習の種類は chord', () => {
    expect(
      generateChordQuestion(DEFAULT_CHORD_SETTINGS, createSeededRandom(1), null).training,
    ).toBe('chord')
  })

  test('鳴らす音は正解の和音の構成音でできている（転回形を含む）', () => {
    for (const settings of ALL_SETTINGS_VARIANTS) {
      for (const question of generateMany(
        generateChordQuestion,
        settings,
        createSeededRandom(11),
        300,
      )) {
        const midis = midisOf(question.notes)
        expect(midis).toHaveLength(CHORD_TONES[question.questionKey].length)
        expect(toneSet(midis, question.detail.rootMidi)).toEqual(
          expectedToneSet(question.questionKey),
        )
      }
    }
  })

  test('基本形のみでは一番低い音が根音になる', () => {
    const settings = settingsWith({ chords: CHORD_KEYS, inversionMode: 'rootPosition' })
    for (const question of generateMany(
      generateChordQuestion,
      settings,
      createSeededRandom(12),
      300,
    )) {
      expect(question.detail.inversion).toBe(0)
      expect(lowestOf(question)).toBe(question.detail.rootMidi)
    }
  })

  test('正解のキーは設定で有効にした和音の中から選ばれる', () => {
    const settings = settingsWith({ chords: ['sus4', 'm7b5', 'dim7'] })
    for (const question of generateMany(
      generateChordQuestion,
      settings,
      createSeededRandom(5),
      300,
    )) {
      expect(['sus4', 'm7b5', 'dim7']).toContain(question.questionKey)
    }
  })

  test('有効にした和音はほぼ等しい確率で選ばれる', () => {
    const settings = settingsWith({
      chords: ['maj', 'm7', 'dim7'],
      inversionMode: 'withInversions',
    })
    const counts: Partial<Record<ChordKey, number>> = {}
    const total = 6000
    for (const question of generateMany(
      generateChordQuestion,
      settings,
      createSeededRandom(2024),
      total,
    )) {
      counts[question.questionKey] = (counts[question.questionKey] ?? 0) + 1
    }
    for (const key of ['maj', 'm7', 'dim7'] as const) {
      const ratio = (counts[key] ?? 0) / total
      expect(ratio).toBeGreaterThan(0.3)
      expect(ratio).toBeLessThan(0.37)
    }
  })

  test('転回形を含む場合，三和音は基本形と 2 つの転回形がほぼ等しい確率で出る', () => {
    const settings = settingsWith({ chords: ['maj', 'min'], inversionMode: 'withInversions' })
    const counts = [0, 0, 0]
    const total = 6000
    for (const question of generateMany(
      generateChordQuestion,
      settings,
      createSeededRandom(7),
      total,
    )) {
      counts[question.detail.inversion]++
    }
    for (const count of counts) {
      expect(count / total).toBeGreaterThan(0.3)
      expect(count / total).toBeLessThan(0.37)
    }
  })

  test('転回形を含む場合，四和音は基本形と 3 つの転回形がほぼ等しい確率で出る', () => {
    const settings = settingsWith({
      chords: FOUR_NOTE_CHORDS,
      inversionMode: 'withInversions',
      range: 'narrow',
    })
    const counts = [0, 0, 0, 0]
    const total = 4000
    for (const question of generateMany(
      generateChordQuestion,
      settings,
      createSeededRandom(17),
      total,
    )) {
      counts[question.detail.inversion]++
    }
    for (const count of counts) {
      expect(count / total).toBeGreaterThan(0.21)
      expect(count / total).toBeLessThan(0.29)
    }
  })

  test('転回形では一番低い音が根音でない', () => {
    const settings = settingsWith({ chords: CHORD_KEYS, inversionMode: 'withInversions' })
    const inverted = generateMany(
      generateChordQuestion,
      settings,
      createSeededRandom(13),
      500,
    ).filter((q) => q.detail.inversion > 0)
    expect(inverted.length).toBeGreaterThan(0)
    for (const question of inverted) {
      expect(lowestOf(question)).toBeGreaterThan(question.detail.rootMidi)
    }
  })

  for (const [rangeKey, range] of Object.entries(ROOT_RANGES)) {
    test(`根音の音域「${rangeKey}」では根音が音域内（端を含む）に収まり，両端も出る`, () => {
      const settings = settingsWith({ range: rangeKey as ChordSettings['range'] })
      const roots = generateMany(generateChordQuestion, settings, createSeededRandom(31), 3000).map(
        (q) => q.detail.rootMidi,
      )
      for (const root of roots) {
        expect(root).toBeGreaterThanOrEqual(range.low)
        expect(root).toBeLessThanOrEqual(range.high)
      }
      expect(roots).toContain(range.low)
      expect(roots).toContain(range.high)
    })

    test(`根音の音域「${rangeKey}」で全種類・転回形を含めても根音は音域内`, () => {
      const settings = settingsWith({
        chords: CHORD_KEYS,
        inversionMode: 'withInversions',
        range: rangeKey as ChordSettings['range'],
      })
      for (const question of generateMany(
        generateChordQuestion,
        settings,
        createSeededRandom(32),
        500,
      )) {
        expect(question.detail.rootMidi).toBeGreaterThanOrEqual(range.low)
        expect(question.detail.rootMidi).toBeLessThanOrEqual(range.high)
      }
    })
  }

  test('鳴らす音はすべて C2〜C6 に収まる', () => {
    for (const settings of ALL_SETTINGS_VARIANTS) {
      for (const question of generateMany(
        generateChordQuestion,
        settings,
        createSeededRandom(41),
        300,
      )) {
        for (const midi of midisOf(question.notes)) {
          expect(midi).toBeGreaterThanOrEqual(C2)
          expect(midi).toBeLessThanOrEqual(C6)
        }
      }
    }
  })

  test('同時では全部の音を 2.0 秒同時に鳴らす', () => {
    const settings = settingsWith({ directions: ['harmonic'] })
    for (const question of generateMany(
      generateChordQuestion,
      settings,
      createSeededRandom(9),
      50,
    )) {
      expect(question.detail.direction).toBe('harmonic')
      for (const note of question.notes) {
        expect(note).toMatchObject({ startSec: 0, durationSec: 2.0 })
      }
    }
  })

  test('鳴らし方を複数選んだ場合は，問題ごとにその中から選ぶ', () => {
    const settings = settingsWith({ directions: ['harmonic', 'arpeggio'] })
    const seen = new Set(
      generateMany(generateChordQuestion, settings, createSeededRandom(12), 200).map(
        (q) => q.detail.direction,
      ),
    )
    expect(seen).toEqual(new Set(['harmonic', 'arpeggio']))
  })

  test('同じ問題（種類と鳴らす音の組が同じ）は 2 問続けて出さない（基本形のみ）', () => {
    const settings = settingsWith({ chords: ['maj', 'min'], range: 'narrow' })
    const questions = generateMany(generateChordQuestion, settings, createSeededRandom(8), 2000)
    for (let i = 1; i < questions.length; i++) {
      expect(isSameQuestion(questions[i], questions[i - 1])).toBe(false)
    }
  })

  test('同じ問題（種類と鳴らす音の組が同じ）は 2 問続けて出さない（転回形を含む・鳴らし方は区別しない）', () => {
    // SPEC_02「出題」: 和音は鳴らす音の組で比べる（転回形が違えば別の問題）．鳴らし方の違いは区別しない
    const settings = settingsWith({
      chords: ['maj', 'min'],
      directions: ['harmonic', 'arpeggio'],
      inversionMode: 'withInversions',
      range: 'narrow',
    })
    const questions = generateMany(generateChordQuestion, settings, createSeededRandom(8), 3000)
    for (let i = 1; i < questions.length; i++) {
      expect(isSameQuestion(questions[i], questions[i - 1])).toBe(false)
    }
  })

  test('問題の補足から同じ問題の音を作り直せる（もう一度聴く用）', () => {
    for (const settings of ALL_SETTINGS_VARIANTS) {
      for (const question of generateMany(
        generateChordQuestion,
        settings,
        createSeededRandom(21),
        200,
      )) {
        expect(
          buildChordNotes(
            question.detail.rootMidi,
            question.questionKey,
            question.detail.inversion,
            question.detail.direction,
          ),
        ).toEqual(question.notes)
      }
    }
  })

  test('同じ種の乱数からは同じ問題の並びになる', () => {
    const a = generateMany(
      generateChordQuestion,
      DEFAULT_CHORD_SETTINGS,
      createSeededRandom(100),
      20,
    )
    const b = generateMany(
      generateChordQuestion,
      DEFAULT_CHORD_SETTINGS,
      createSeededRandom(100),
      20,
    )
    expect(a).toEqual(b)
  })

  test('出題する和音・鳴らし方が空なら例外になる', () => {
    const random = createSeededRandom(1)
    expect(() => generateChordQuestion(settingsWith({ chords: [] }), random, null)).toThrow()
    expect(() => generateChordQuestion(settingsWith({ directions: [] }), random, null)).toThrow()
  })
})

describe('buildChordComparisonNotes', () => {
  test('タップした和音の構成音を，問題と同じ根音で鳴らす', () => {
    const settings = settingsWith({ chords: CHORD_KEYS })
    for (const question of generateMany(
      generateChordQuestion,
      settings,
      createSeededRandom(51),
      100,
    )) {
      for (const chordKey of CHORD_KEYS) {
        const midis = midisOf(buildChordComparisonNotes(question, chordKey))
        expect(midis).toHaveLength(CHORD_TONES[chordKey].length)
        expect(toneSet(midis, question.detail.rootMidi)).toEqual(expectedToneSet(chordKey))
      }
    }
  })

  test('転回形の問題では，タップした和音も同じ転回形で鳴らす（第 1 転回形のマイナーは 3 度が一番下）', () => {
    const question: ChordQuestion = {
      training: 'chord',
      questionKey: 'maj',
      notes: buildChordNotes(C4, 'maj', 1, 'harmonic'),
      detail: { rootMidi: C4, inversion: 1, direction: 'harmonic' },
    }
    expect(midisOf(buildChordComparisonNotes(question, 'min'))).toEqual([63, 67, 72])
  })

  test('問題と同じ鳴らし方で鳴らす', () => {
    const settings = settingsWith({ directions: ['arpeggio'] })
    const question = generateChordQuestion(settings, createSeededRandom(3), null)
    const notes = buildChordComparisonNotes(question, 'dim7')
    notes.forEach((note, index) => {
      expect(note.startSec).toBeCloseTo(index * 0.4)
      expect(note.startSec + note.durationSec).toBeCloseTo(1.2 + 1.5)
    })
  })

  test('問題と同じ和音をタップすると問題と同じ音を鳴らす', () => {
    for (const settings of ALL_SETTINGS_VARIANTS) {
      for (const question of generateMany(
        generateChordQuestion,
        settings,
        createSeededRandom(52),
        100,
      )) {
        expect(buildChordComparisonNotes(question, question.questionKey)).toEqual(question.notes)
      }
    }
  })

  test('出題中の和音をタップしたときの音もすべて C2〜C6 に収まる', () => {
    for (const settings of ALL_SETTINGS_VARIANTS) {
      for (const question of generateMany(
        generateChordQuestion,
        settings,
        createSeededRandom(53),
        200,
      )) {
        for (const chordKey of settings.chords) {
          for (const midi of midisOf(buildChordComparisonNotes(question, chordKey))) {
            expect(midi).toBeGreaterThanOrEqual(C2)
            expect(midi).toBeLessThanOrEqual(C6)
          }
        }
      }
    }
  })
})
